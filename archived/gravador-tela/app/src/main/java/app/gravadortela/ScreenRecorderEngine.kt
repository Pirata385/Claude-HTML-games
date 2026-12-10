package app.gravadortela

import android.annotation.SuppressLint
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioPlaybackCaptureConfiguration
import android.media.AudioRecord
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.MediaMuxer
import android.media.MediaRecorder
import android.media.audiofx.NoiseSuppressor
import android.media.projection.MediaProjection
import android.os.Bundle
import android.util.Log
import android.view.Surface
import java.io.FileDescriptor
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt

data class RecordingConfig(
    val width: Int,
    val height: Int,
    val dpi: Int,
    val fps: Int,
    /** bits/s; 0 = automático. */
    val bitrate: Int,
    val hevc: Boolean,
    val audioSource: Int,
    val sampleRate: Int,
    val channels: Int,
    val audioBitrate: Int,
    val micGain: Float,
    val internalGain: Float,
    val noiseSuppression: Boolean,
)

/**
 * Captura a tela via MediaProjection -> VirtualDisplay -> MediaCodec (superfície de entrada),
 * captura/mixa áudio (microfone e/ou áudio interno) -> AAC e grava tudo num MP4 com MediaMuxer.
 * Suporta pausa/retomada ajustando os carimbos de tempo.
 *
 * Rotação: [rotate] troca o codificador por um novo no tamanho da nova orientação e redimensiona a
 * tela virtual, mas continua escrevendo na MESMA trilha de vídeo do mesmo MP4. A configuração do
 * codificador (SPS/PPS, ou VPS/SPS/PPS no H.265) vai embutida em todos os quadros-chave, que é como
 * o H.264/H.265 sinaliza mudança de resolução no meio do fluxo; repetir em cada quadro-chave faz o
 * player acertar o tamanho também ao pular para qualquer ponto do vídeo. Assim o arquivo é um só,
 * cada orientação fica em tela cheia na resolução nativa e o áudio não é interrompido.
 */
class ScreenRecorderEngine(
    private val projection: MediaProjection,
    private val cfg: RecordingConfig,
    private val output: FileDescriptor,
) {
    /** O arquivo MP4 de saída (MediaMuxer), com buffer até as trilhas estarem prontas. */
    private inner class Sink(fd: FileDescriptor, private var expectAudio: Boolean) {
        private val muxer = MediaMuxer(fd, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
        private val lock = Any()
        private var videoTrack = -1
        private var audioTrack = -1
        private var started = false
        private var finished = false
        private val pending = ArrayList<Triple<Boolean, ByteBuffer, MediaCodec.BufferInfo>>()
        private var pendingBytes = 0L
        private var wroteVideo = false

        fun onFormat(video: Boolean, fmt: MediaFormat) {
            synchronized(lock) {
                if (started || finished) return
                if (video && videoTrack < 0) videoTrack = muxer.addTrack(fmt)
                if (!video && audioTrack < 0) audioTrack = muxer.addTrack(fmt)
                maybeStart()
            }
        }

        fun noAudio() {
            synchronized(lock) {
                expectAudio = false
                if (!finished) maybeStart()
            }
        }

        private fun maybeStart() {
            if (started || videoTrack < 0) return
            if (expectAudio && audioTrack < 0) return
            muxer.start()
            started = true
            for ((v, b, i) in pending) put(v, b, i)
            pending.clear()
            pendingBytes = 0
        }

        fun write(video: Boolean, buf: ByteBuffer, info: MediaCodec.BufferInfo) {
            synchronized(lock) {
                if (finished) return
                if (!started) {
                    if (pendingBytes > 64L * 1024 * 1024) return
                    buf.position(info.offset)
                    buf.limit(info.offset + info.size)
                    val copy = ByteBuffer.allocate(info.size)
                    copy.put(buf)
                    copy.flip()
                    val ci = MediaCodec.BufferInfo().apply { set(0, info.size, info.presentationTimeUs, info.flags) }
                    pending += Triple(video, copy, ci)
                    pendingBytes += info.size
                    return
                }
                put(video, buf, info)
            }
        }

        private fun put(video: Boolean, buf: ByteBuffer, info: MediaCodec.BufferInfo) {
            val track = if (video) videoTrack else audioTrack
            if (track < 0) return
            buf.position(info.offset)
            buf.limit(info.offset + info.size)
            muxer.writeSampleData(track, buf, info)
            if (video) wroteVideo = true
        }

        /** Finaliza o arquivo. Retorna true se ficou um MP4 válido com vídeo. */
        fun finish(): Boolean {
            synchronized(lock) {
                if (finished) return false
                finished = true
                var ok = false
                if (started) {
                    ok = try { muxer.stop(); wroteVideo } catch (e: Exception) { Log.w(TAG, "muxer.stop", e); false }
                }
                try { muxer.release() } catch (_: Exception) {}
                pending.clear()
                return ok
            }
        }
    }

    /** Uma sessão do codificador de vídeo (troca a cada rotação). */
    private class VideoSegment(val codec: MediaCodec, val surface: Surface) {
        var thread: Thread? = null
        @Volatile var ending = false
    }

    private lateinit var sink: Sink
    private var segment: VideoSegment? = null
    /** Último carimbo de tempo de vídeo escrito (compartilhado entre as sessões do codificador). */
    @Volatile private var lastVideoPts = -1L
    /** Houve troca de tamanho durante a gravação. */
    @Volatile private var rotated = false
    private var virtualDisplay: VirtualDisplay? = null
    private var audio: AudioPipeline? = null
    @Volatile private var audioActive = false
    private val switchLock = Any()

    @Volatile private var paused = false
    @Volatile private var pausedTotalUs = 0L
    @Volatile private var waitKeyframe = false
    @Volatile private var resumeUs = 0L
    @Volatile private var stopping = false
    private var pauseStartUs = 0L

    /** Tamanho efetivamente usado agora (pode ser ajustado ao que o codificador suporta). */
    @Volatile var finalWidth = cfg.width; private set
    @Volatile var finalHeight = cfg.height; private set
    var usedHevc = cfg.hevc; private set

    private fun nowUs() = System.nanoTime() / 1000

    /** Inicia a gravação. Retorna um aviso (ex.: áudio indisponível) ou null. */
    fun start(): String? {
        val warnings = ArrayList<String>()

        if (cfg.audioSource != Settings.AUDIO_NONE) {
            try {
                val a = AudioPipeline()
                a.prepare()?.let { warnings += it }
                audio = a
                audioActive = true
            } catch (e: Exception) {
                Log.w(TAG, "áudio indisponível", e)
                warnings += "Áudio indisponível: gravando sem som"
            }
        }

        sink = Sink(output, audioActive)
        val codec = createVideoCodec(cfg.width, cfg.height, warnings)
        val surface = codec.createInputSurface()
        codec.start()

        virtualDisplay = projection.createVirtualDisplay(
            "GravadorDeTela", finalWidth, finalHeight, cfg.dpi,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, surface, null, null
        )

        segment = startSegment(codec, surface)
        audio?.start()
        return warnings.takeIf { it.isNotEmpty() }?.joinToString("\n")
    }

    private fun startSegment(codec: MediaCodec, surface: Surface): VideoSegment {
        val seg = VideoSegment(codec, surface)
        seg.thread = Thread({ videoLoop(seg) }, "video-enc").also { it.start() }
        return seg
    }

    /**
     * Passa a gravar no tamanho [reqW]x[reqH] (nova orientação), no mesmo arquivo.
     * Bloqueante (use fora da thread principal).
     */
    fun rotate(reqW: Int, reqH: Int) {
        synchronized(switchLock) {
            if (stopping) throw IllegalStateException("gravação já parada")
            val old = segment ?: throw IllegalStateException("sem vídeo ativo")
            val oldW = finalWidth
            val oldH = finalHeight

            // Prepara o codificador novo enquanto o antigo ainda grava (é a parte mais demorada).
            val codec = try {
                createVideoCodec(reqW, reqH, ArrayList())
            } catch (e: Exception) {
                finalWidth = oldW; finalHeight = oldH
                throw e
            }
            val surface = codec.createInputSurface()
            codec.start()

            // O codificador antigo precisa terminar de escrever antes do novo começar: depois da
            // configuração nova no fluxo, nenhum quadro do tamanho antigo pode aparecer.
            val vd = virtualDisplay
            vd?.surface = null
            endSegment(old)
            vd?.resize(finalWidth, finalHeight, cfg.dpi)
            vd?.surface = surface
            segment = startSegment(codec, surface)
            if (finalWidth != oldW || finalHeight != oldH) rotated = true
        }
    }

    private fun endSegment(seg: VideoSegment) {
        seg.ending = true
        try { seg.codec.signalEndOfInputStream() } catch (_: Exception) {}
        try { seg.thread?.join(4000) } catch (_: InterruptedException) {}
        try { seg.codec.stop() } catch (_: Exception) {}
        try { seg.codec.release() } catch (_: Exception) {}
        try { seg.surface.release() } catch (_: Exception) {}
    }

    private fun createVideoCodec(reqW: Int, reqH: Int, warnings: MutableList<String>): MediaCodec {
        var mime = if (usedHevc) MediaFormat.MIMETYPE_VIDEO_HEVC else MediaFormat.MIMETYPE_VIDEO_AVC
        var codec = try {
            MediaCodec.createEncoderByType(mime)
        } catch (e: Exception) {
            if (mime == MediaFormat.MIMETYPE_VIDEO_HEVC) {
                warnings += "H.265 não suportado neste aparelho: usando H.264"
                mime = MediaFormat.MIMETYPE_VIDEO_AVC
                usedHevc = false
                MediaCodec.createEncoderByType(mime)
            } else throw e
        }

        val attempts = listOf(1f, 0.75f, 0.5f)
        var lastError: Exception? = null
        for ((i, factor) in attempts.withIndex()) {
            try {
                val caps = codec.codecInfo.getCapabilitiesForType(mime).videoCapabilities
                val (w, h) = fitSize(caps, (reqW * factor).roundToInt(), (reqH * factor).roundToInt())
                var bitrate = if (cfg.bitrate > 0) cfg.bitrate else autoBitrate(w, h, cfg.fps, mime)
                bitrate = caps.bitrateRange.clamp(bitrate)

                val fmt = MediaFormat.createVideoFormat(mime, w, h).apply {
                    setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface)
                    setInteger(MediaFormat.KEY_BIT_RATE, bitrate)
                    setInteger(MediaFormat.KEY_FRAME_RATE, cfg.fps)
                    setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1)
                    // Repete o último quadro quando a tela está parada, para o vídeo não "congelar" o tempo.
                    setLong(MediaFormat.KEY_REPEAT_PREVIOUS_FRAME_AFTER, 1_000_000L / cfg.fps)
                    // Limita os quadros enviados ao codificador ao FPS escolhido (a tela pode rodar a 90/120 Hz).
                    setFloat(MediaFormat.KEY_MAX_FPS_TO_ENCODER, cfg.fps.toFloat())
                }
                codec.configure(fmt, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
                finalWidth = w
                finalHeight = h
                if (i > 0) warnings += "Resolução reduzida para ${w}x$h (limite do codificador)"
                return codec
            } catch (e: Exception) {
                Log.w(TAG, "configure falhou (fator $factor)", e)
                lastError = e
                try { codec.release() } catch (_: Exception) {}
                codec = MediaCodec.createEncoderByType(mime)
            }
        }
        codec.release()
        throw lastError ?: IllegalStateException("Codificador de vídeo indisponível")
    }

    private fun fitSize(caps: MediaCodecInfo.VideoCapabilities, w0: Int, h0: Int): Pair<Int, Int> {
        var w = w0 and 1.inv()
        var h = h0 and 1.inv()
        repeat(12) {
            if (caps.isSizeSupported(w, h)) return w to h
            val w16 = (w + 8) / 16 * 16
            val h16 = (h + 8) / 16 * 16
            if (caps.isSizeSupported(w16, h16)) return w16 to h16
            w = ((w * 0.9f).roundToInt()) and 1.inv()
            h = ((h * 0.9f).roundToInt()) and 1.inv()
        }
        return w to h
    }

    private fun autoBitrate(w: Int, h: Int, fps: Int, mime: String): Int {
        var b = (w.toLong() * h * fps * 0.1).toLong()
        if (mime == MediaFormat.MIMETYPE_VIDEO_HEVC) b = (b * 0.7).toLong()
        return b.coerceIn(1_500_000L, 40_000_000L).toInt()
    }

    fun pause() {
        if (paused) return
        pauseStartUs = nowUs()
        paused = true
    }

    fun resume() {
        if (!paused) return
        val n = nowUs()
        pausedTotalUs += n - pauseStartUs
        resumeUs = n
        waitKeyframe = true
        paused = false
        try {
            segment?.codec?.setParameters(Bundle().apply { putInt(MediaCodec.PARAMETER_KEY_REQUEST_SYNC_FRAME, 0) })
        } catch (_: Exception) {}
    }

    /** Para tudo e finaliza o arquivo. Retorna true se o MP4 ficou válido. Bloqueante. */
    fun stop(): Boolean {
        synchronized(switchLock) {
            stopping = true
            try { audio?.stop() } catch (e: Exception) { Log.w(TAG, "stop áudio", e) }
            segment?.let { seg ->
                seg.ending = true
                try { seg.codec.signalEndOfInputStream() } catch (_: Exception) {}
                try { seg.thread?.join(4000) } catch (_: InterruptedException) {}
            }
            try { virtualDisplay?.release() } catch (_: Exception) {}
            segment?.let { seg ->
                try { seg.codec.stop() } catch (_: Exception) {}
                try { seg.codec.release() } catch (_: Exception) {}
                try { seg.surface.release() } catch (_: Exception) {}
            }
            segment = null
            val ok = if (::sink.isInitialized) sink.finish() else false
            // Com troca de tamanho: tira o tamanho fixo do cabeçalho para o player seguir cada quadro.
            if (ok && rotated) Mp4Fix.clearVideoDisplaySize(output)
            return ok
        }
    }

    // ------------------------------------------------------------------ amostras

    private fun onAudioFormat(fmt: MediaFormat) {
        sink.onFormat(false, fmt)
    }

    private fun audioFailed() {
        audioActive = false
        sink.noAudio()
    }

    // ------------------------------------------------------------------ vídeo

    private fun videoLoop(seg: VideoSegment) {
        val codec = seg.codec
        val info = MediaCodec.BufferInfo()
        var started = false
        var config: ByteArray? = null
        var stopDeadline = 0L
        while (true) {
            if ((stopping || seg.ending) && stopDeadline == 0L) stopDeadline = System.nanoTime() + 3_000_000_000L
            val idx = try {
                codec.dequeueOutputBuffer(info, 10_000)
            } catch (e: Exception) {
                break
            }
            when {
                idx == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
                    val fmt = codec.outputFormat
                    if (config == null) config = configFromFormat(fmt)
                    // Só a primeira sessão define a trilha; as seguintes vão na mesma trilha.
                    sink.onFormat(true, fmt)
                }
                idx >= 0 -> {
                    val eos = info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0
                    val buf = codec.getOutputBuffer(idx)
                    val isConfig = info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0
                    if (isConfig && info.size > 0 && buf != null) {
                        buf.position(info.offset)
                        buf.limit(info.offset + info.size)
                        config = ByteArray(info.size).also { buf.get(it) }
                    } else if (info.size > 0 && buf != null) {
                        val raw = info.presentationTimeUs
                        val key = info.flags and MediaCodec.BUFFER_FLAG_KEY_FRAME != 0
                        var drop = paused
                        // Cada sessão do codificador precisa começar num quadro-chave.
                        if (!drop && !started && !key) drop = true
                        if (!drop && waitKeyframe) {
                            if (key && raw >= resumeUs) waitKeyframe = false else drop = true
                        }
                        if (!drop) {
                            var pts = raw - pausedTotalUs
                            if (pts <= lastVideoPts) pts = lastVideoPts + 1
                            lastVideoPts = pts
                            val cfgBytes = config
                            if (key && cfgBytes != null) {
                                // Configuração (SPS/PPS) embutida antes de cada quadro-chave.
                                buf.position(info.offset)
                                buf.limit(info.offset + info.size)
                                val merged = ByteBuffer.allocate(cfgBytes.size + info.size)
                                merged.put(cfgBytes)
                                merged.put(buf)
                                merged.flip()
                                val mi = MediaCodec.BufferInfo().apply { set(0, merged.limit(), pts, info.flags) }
                                sink.write(true, merged, mi)
                            } else {
                                info.presentationTimeUs = pts
                                sink.write(true, buf, info)
                            }
                            started = true
                        }
                    }
                    codec.releaseOutputBuffer(idx, false)
                    if (eos) break
                }
                else -> if (stopDeadline != 0L && System.nanoTime() > stopDeadline) break
            }
        }
    }

    /** Configuração do codificador (csd-0 + csd-1, com códigos de início) a partir do formato de saída. */
    private fun configFromFormat(fmt: MediaFormat): ByteArray? {
        val parts = listOf("csd-0", "csd-1", "csd-2").mapNotNull { k ->
            fmt.getByteBuffer(k)?.let { b -> val d = b.duplicate(); ByteArray(d.remaining()).also { d.get(it) } }
        }
        if (parts.isEmpty()) return null
        val out = java.io.ByteArrayOutputStream()
        parts.forEach { out.write(it) }
        return out.toByteArray()
    }

    // ------------------------------------------------------------------ áudio

    private inner class AudioPipeline {
        private val rate = cfg.sampleRate
        private val ch = cfg.channels
        private var mic: AudioRecord? = null
        private var micCh = 1
        private var internal: AudioRecord? = null
        private var intCh = 1
        private var noise: NoiseSuppressor? = null
        private lateinit var codec: MediaCodec
        private var thread: Thread? = null
        @Volatile private var running = false
        private val info = MediaCodec.BufferInfo()

        /** Cria as fontes de áudio e o codificador AAC. Retorna um aviso ou null. */
        fun prepare(): String? {
            var warn: String? = null
            val src = cfg.audioSource
            val wantMic = src == Settings.AUDIO_MIC || src == Settings.AUDIO_BOTH
            val wantInt = src == Settings.AUDIO_INTERNAL || src == Settings.AUDIO_BOTH
            if (wantInt) {
                try {
                    val (r, c) = buildRecord(internal = true)
                    internal = r; intCh = c
                } catch (e: Exception) {
                    Log.w(TAG, "áudio interno", e)
                    warn = "Não foi possível capturar o áudio interno"
                }
            }
            if (wantMic) {
                try {
                    val (r, c) = buildRecord(internal = false)
                    mic = r; micCh = c
                    if (cfg.noiseSuppression && NoiseSuppressor.isAvailable()) {
                        noise = NoiseSuppressor.create(r.audioSessionId)?.also { it.enabled = true }
                    }
                } catch (e: Exception) {
                    Log.w(TAG, "microfone", e)
                    warn = "Não foi possível usar o microfone"
                }
            }
            if (mic == null && internal == null) throw IllegalStateException(warn ?: "Sem fonte de áudio")

            val fmt = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, rate, ch).apply {
                setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
                setInteger(MediaFormat.KEY_BIT_RATE, cfg.audioBitrate)
                setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, FRAMES * ch * 2 * 2)
            }
            codec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC)
            codec.configure(fmt, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
            codec.start()
            return warn
        }

        @SuppressLint("MissingPermission") // verificada antes de iniciar o serviço
        private fun buildRecord(internal: Boolean): Pair<AudioRecord, Int> {
            val options = if (ch == 2) listOf(2, 1) else listOf(1)
            for (c in options) {
                val mask = if (c == 2) AudioFormat.CHANNEL_IN_STEREO else AudioFormat.CHANNEL_IN_MONO
                val min = AudioRecord.getMinBufferSize(rate, mask, AudioFormat.ENCODING_PCM_16BIT)
                if (min <= 0) continue
                val format = AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(rate)
                    .setChannelMask(mask)
                    .build()
                val size = max(min * 2, FRAMES * c * 2 * 8)
                val rec = try {
                    val b = AudioRecord.Builder().setAudioFormat(format).setBufferSizeInBytes(size)
                    if (internal) {
                        val conf = AudioPlaybackCaptureConfiguration.Builder(projection)
                            .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
                            .addMatchingUsage(AudioAttributes.USAGE_GAME)
                            .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
                            .build()
                        b.setAudioPlaybackCaptureConfig(conf)
                    } else {
                        b.setAudioSource(MediaRecorder.AudioSource.MIC)
                    }
                    b.build()
                } catch (e: Exception) {
                    Log.w(TAG, "AudioRecord ($c canais)", e)
                    null
                }
                if (rec != null && rec.state == AudioRecord.STATE_INITIALIZED) return rec to c
                rec?.release()
            }
            throw IllegalStateException("AudioRecord não inicializou")
        }

        fun start() {
            running = true
            thread = Thread({
                try {
                    loop()
                } catch (e: Exception) {
                    Log.e(TAG, "falha no áudio", e)
                    audioFailed()
                } finally {
                    release()
                }
            }, "audio-enc").also { it.start() }
        }

        fun stop() {
            running = false
            thread?.join(4000)
        }

        private fun release() {
            try { mic?.stop() } catch (_: Exception) {}
            try { internal?.stop() } catch (_: Exception) {}
            mic?.release(); internal?.release(); noise?.release()
            try { codec.stop() } catch (_: Exception) {}
            try { codec.release() } catch (_: Exception) {}
        }

        private fun loop() {
            val out = ShortArray(FRAMES * ch)
            val micBuf = mic?.let { ShortArray(FRAMES * micCh) }
            val intBuf = internal?.let { ShortArray(FRAMES * intCh) }
            val both = mic != null && internal != null
            val fifo = if (both) ShortFifo(FRAMES * intCh * 32) else null
            val tmp = if (both) ShortArray(FRAMES * intCh * 4) else null
            val maxFifo = rate * intCh / 5 // ~200 ms
            val micGain = cfg.micGain
            val intGain = cfg.internalGain

            mic?.startRecording()
            internal?.startRecording()

            val chunkUs = FRAMES * 1_000_000L / rate
            var base = -1L
            var count = 0L
            var lastPts = -1L

            while (running) {
                if (mic != null && !readFully(mic!!, micBuf!!)) throw IllegalStateException("leitura do microfone falhou")
                if (internal != null) {
                    if (both) {
                        val n = internal!!.read(tmp!!, 0, tmp.size, AudioRecord.READ_NON_BLOCKING)
                        if (n > 0) fifo!!.write(tmp, n)
                        fifo!!.read(intBuf!!)
                        fifo.trimTo(maxFifo)
                    } else if (!readFully(internal!!, intBuf!!)) {
                        throw IllegalStateException("leitura do áudio interno falhou")
                    }
                }

                // Mixagem com ganho e limitação.
                for (i in 0 until FRAMES) {
                    for (c in 0 until ch) {
                        var s = 0f
                        if (micBuf != null) s += sample(micBuf, micCh, i, c) * micGain
                        if (intBuf != null) s += sample(intBuf, intCh, i, c) * intGain
                        out[i * ch + c] = when {
                            s > 32767f -> 32767
                            s < -32768f -> -32768
                            else -> s.toInt().toShort()
                        }
                    }
                }

                if (paused) { base = -1; continue }

                val now = nowUs() - pausedTotalUs
                if (base < 0 || abs(base + count * 1_000_000L / rate - (now - chunkUs)) > 200_000) {
                    base = now - chunkUs
                    count = 0
                }
                var pts = base + count * 1_000_000L / rate
                if (pts <= lastPts) pts = lastPts + 1
                lastPts = pts
                count += FRAMES
                feed(out, pts, eos = false)
            }
            feed(null, max(lastPts + chunkUs, 0), eos = true)
            drain(untilEos = true)
        }

        private fun sample(buf: ShortArray, srcCh: Int, i: Int, c: Int): Float = when {
            srcCh == ch -> buf[i * ch + c].toFloat()
            srcCh == 1 -> buf[i].toFloat()
            else -> (buf[i * 2] + buf[i * 2 + 1]) / 2f // estéreo -> mono
        }

        private fun readFully(rec: AudioRecord, buf: ShortArray): Boolean {
            var off = 0
            while (off < buf.size) {
                val n = rec.read(buf, off, buf.size - off)
                if (n < 0) return false
                if (n == 0 && !running) { buf.fill(0, off); return true }
                off += n
            }
            return true
        }

        private fun feed(data: ShortArray?, pts: Long, eos: Boolean) {
            val deadline = System.nanoTime() + 1_000_000_000L
            while (true) {
                val idx = codec.dequeueInputBuffer(10_000)
                if (idx >= 0) {
                    val ib = codec.getInputBuffer(idx)!!
                    ib.clear()
                    if (eos || data == null) {
                        codec.queueInputBuffer(idx, 0, 0, pts, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                    } else {
                        ib.order(ByteOrder.nativeOrder()).asShortBuffer().put(data)
                        codec.queueInputBuffer(idx, 0, data.size * 2, pts, 0)
                    }
                    break
                }
                drain(untilEos = false)
                if (System.nanoTime() > deadline) return
            }
            drain(untilEos = false)
        }

        private fun drain(untilEos: Boolean) {
            val deadline = System.nanoTime() + 2_000_000_000L
            while (true) {
                val idx = codec.dequeueOutputBuffer(info, if (untilEos) 10_000 else 0)
                when {
                    idx == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> onAudioFormat(codec.outputFormat)
                    idx >= 0 -> {
                        val buf = codec.getOutputBuffer(idx)
                        val isConfig = info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0
                        if (!isConfig && info.size > 0 && buf != null) sink.write(false, buf, info)
                        codec.releaseOutputBuffer(idx, false)
                        if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) return
                    }
                    else -> if (!untilEos || System.nanoTime() > deadline) return
                }
            }
        }
    }

    /** FIFO circular simples de amostras, usada para alinhar o áudio interno ao relógio do microfone. */
    private class ShortFifo(capacity: Int) {
        private val data = ShortArray(capacity)
        private var head = 0
        private var size = 0

        fun write(src: ShortArray, n: Int) {
            for (i in 0 until n) {
                if (size == data.size) { head = (head + 1) % data.size; size-- }
                data[(head + size) % data.size] = src[i]
                size++
            }
        }

        /** Lê exatamente dst.size amostras; completa com silêncio se faltar. */
        fun read(dst: ShortArray) {
            val n = minOf(size, dst.size)
            for (i in 0 until n) dst[i] = data[(head + i) % data.size]
            head = (head + n) % data.size
            size -= n
            if (n < dst.size) dst.fill(0, n)
        }

        fun trimTo(max: Int) {
            if (size > max) {
                val drop = size - max
                head = (head + drop) % data.size
                size = max
            }
        }
    }

    companion object {
        private const val TAG = "GravadorEngine"
        private const val FRAMES = 1024
    }
}
