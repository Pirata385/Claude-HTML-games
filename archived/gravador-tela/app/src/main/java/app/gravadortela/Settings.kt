package app.gravadortela

import android.content.Context

/** Preferências do usuário, guardadas em SharedPreferences. */
class Settings(context: Context) {
    private val p = context.getSharedPreferences("settings", Context.MODE_PRIVATE)

    private fun int(key: String, def: Int) = p.getInt(key, def)
    private fun bool(key: String, def: Boolean) = p.getBoolean(key, def)
    private fun put(key: String, v: Int) = p.edit().putInt(key, v).apply()
    private fun put(key: String, v: Boolean) = p.edit().putBoolean(key, v).apply()

    // ---- Vídeo ----
    /** Lado menor do vídeo em pixels; 0 = resolução nativa da tela. */
    var resolution: Int get() = int("resolution", 1080); set(v) = put("resolution", v)
    var fps: Int get() = int("fps", 30); set(v) = put("fps", v)
    /** Bitrate de vídeo em Mbps; 0 = automático. */
    var videoBitrate: Int get() = int("videoBitrate", 0); set(v) = put("videoBitrate", v)
    var hevc: Boolean get() = bool("hevc", false); set(v) = put("hevc", v)
    /** 0 = automática, 1 = retrato, 2 = paisagem. */
    var orientation: Int get() = int("orientation", 0); set(v) = put("orientation", v)
    /**
     * Na orientação automática: ao girar a tela durante a gravação, o vídeo muda para o tamanho
     * da nova orientação no mesmo arquivo (true) ou mantém o tamanho do início com bordas (false).
     */
    var rotateFollow: Boolean get() = bool("rotateFollow", true); set(v) = put("rotateFollow", v)

    // ---- Áudio ----
    var audioSource: Int get() = int("audioSource", AUDIO_INTERNAL); set(v) = put("audioSource", v)
    /** Ganho em %, 0..300. */
    var micGain: Int get() = int("micGain", 100); set(v) = put("micGain", v)
    var internalGain: Int get() = int("internalGain", 100); set(v) = put("internalGain", v)
    var sampleRate: Int get() = int("sampleRate", 48000); set(v) = put("sampleRate", v)
    var stereo: Boolean get() = bool("stereo", true); set(v) = put("stereo", v)
    /** kbps. */
    var audioBitrate: Int get() = int("audioBitrate", 192); set(v) = put("audioBitrate", v)
    var noiseSuppression: Boolean get() = bool("noiseSuppression", false); set(v) = put("noiseSuppression", v)

    // ---- Gravação ----
    var countdown: Int get() = int("countdown", 3); set(v) = put("countdown", v)
    var stopOnScreenOff: Boolean get() = bool("stopOnScreenOff", false); set(v) = put("stopOnScreenOff", v)

    // ---- Menu flutuante ----
    var floatingEnabled: Boolean get() = bool("floatingEnabled", false); set(v) = put("floatingEnabled", v)
    /** Opacidade do botão recolhido, 0..100 (0 = invisível, mas ainda tocável). */
    var floatingOpacity: Int get() = int("floatingOpacity", 90); set(v) = put("floatingOpacity", v)
    var hideFloatingWhileRecording: Boolean get() = bool("hideWhileRec", false); set(v) = put("hideWhileRec", v)
    /** 0 = pequeno, 1 = médio, 2 = grande. */
    var floatingSize: Int get() = int("floatingSize", 1); set(v) = put("floatingSize", v)
    var bubbleRight: Boolean get() = bool("bubbleRight", true); set(v) = put("bubbleRight", v)
    var bubbleY: Int get() = int("bubbleY", 400); set(v) = put("bubbleY", v)

    companion object {
        const val AUDIO_NONE = 0
        const val AUDIO_MIC = 1
        const val AUDIO_INTERNAL = 2
        const val AUDIO_BOTH = 3
    }
}
