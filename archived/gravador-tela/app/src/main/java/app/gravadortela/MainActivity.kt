package app.gravadortela

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Switch
import android.widget.TextView
import android.widget.Toast
import android.provider.Settings as SysSettings

class MainActivity : Activity() {

    private lateinit var s: Settings
    private lateinit var status: TextView
    private lateinit var recordBtn: TextView
    private lateinit var pauseBtn: TextView
    private lateinit var floatingSwitch: Switch
    private lateinit var micSlider: View
    private lateinit var intSlider: View
    private lateinit var rotateRow: View
    private var waitingOverlayPermission = false
    private var syncing = false
    private val main = Handler(Looper.getMainLooper())

    private val stateListener: () -> Unit = { updateStatus() }
    private val ticker = object : Runnable {
        override fun run() {
            updateStatus()
            if (RecorderState.status == RecorderState.Status.RECORDING) main.postDelayed(this, 500)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        s = Settings(this)
        val dp = { v: Float -> Ui.dp(this, v) }

        val scroll = ScrollView(this).apply { setBackgroundColor(Ui.BG); isFillViewport = true }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16f), dp(12f), dp(16f), dp(28f))
        }
        scroll.addView(col)
        Ui.applyInsets(scroll)

        // ---------- Cabeçalho e botões principais
        col.addView(Ui.text(this, "Gravador de Tela", 26f, bold = true).apply { setPadding(dp(4f), dp(8f), 0, 0) })
        status = Ui.text(this, "", 14f, Ui.MUTED).apply { setPadding(dp(4f), dp(2f), 0, dp(14f)) }
        col.addView(status)

        recordBtn = Ui.pill(this, "", Ui.ACCENT).apply {
            setOnClickListener {
                if (RecorderState.status.active) RecorderService.send(this@MainActivity, RecorderService.ACTION_STOP)
                else startActivity(ProjectionActivity.intent(this@MainActivity))
            }
        }
        col.addView(recordBtn, LinearLayout.LayoutParams(-1, -2))
        pauseBtn = Ui.pill(this, "Pausar", 0xFF2A2D34.toInt()).apply {
            setOnClickListener { RecorderService.send(this@MainActivity, RecorderService.ACTION_TOGGLE_PAUSE) }
        }
        col.addView(pauseBtn, LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(10f) })

        val listBtn = Ui.pill(this, "Minhas gravações", 0xFF2A2D34.toInt()).apply {
            setOnClickListener { startActivity(Intent(this@MainActivity, RecordingsActivity::class.java)) }
        }
        col.addView(listBtn, LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(10f) })

        // ---------- Vídeo
        val video = Ui.Section(this, col, "Vídeo / qualidade de imagem")
        val resValues = listOf(0, 1440, 1080, 720, 540, 480, 360)
        video.spinner(
            "Resolução", listOf("Nativa da tela", "1440p (QHD)", "1080p (Full HD)", "720p (HD)", "540p", "480p", "360p"),
            resValues.indexOf(s.resolution).coerceAtLeast(0)
        ) { s.resolution = resValues[it] }

        val fpsValues = listOf(15, 24, 30, 48, 60, 90, 120)
        video.spinner("Taxa de quadros", fpsValues.map { "$it fps" }, indexOr(fpsValues, s.fps, 2)) {
            s.fps = fpsValues[it]
        }

        val brValues = listOf(0, 1, 2, 4, 6, 8, 12, 16, 24, 32, 50)
        video.spinner(
            "Qualidade (bitrate de vídeo)",
            brValues.map { if (it == 0) "Automática (recomendada)" else "$it Mbps" },
            brValues.indexOf(s.videoBitrate).coerceAtLeast(0)
        ) { s.videoBitrate = brValues[it] }

        video.spinner(
            "Codificador", listOf("H.264 (mais compatível)", "H.265 / HEVC (arquivos menores)"),
            if (s.hevc) 1 else 0
        ) { s.hevc = it == 1 }

        video.spinner("Orientação do vídeo", listOf("Automática (acompanha o celular)", "Sempre retrato", "Sempre paisagem"), s.orientation) {
            s.orientation = it
            rotateRow.visibility = if (it == 0) View.VISIBLE else View.GONE
        }
        rotateRow = video.spinner(
            "Ao girar o celular durante a gravação",
            listOf("Girar o vídeo junto (tela cheia)", "Manter o formato do início (com bordas pretas)"),
            if (s.rotateFollow) 0 else 1
        ) { s.rotateFollow = it == 0 }.parent as View
        rotateRow.visibility = if (s.orientation == 0) View.VISIBLE else View.GONE
        video.note("Valores acima do que o aparelho suporta são ajustados automaticamente. Telas de 90/120 Hz são limitadas ao FPS escolhido. Na orientação automática, ao girar o celular o vídeo muda de formato junto, no mesmo arquivo e em tela cheia. Se algum app mostrar esse vídeo esticado, use “Manter o formato do início”.")

        // ---------- Áudio
        val audio = Ui.Section(this, col, "Áudio")
        audio.spinner(
            "Fonte de áudio",
            listOf("Sem áudio", "Microfone", "Áudio interno (sons do aparelho)", "Áudio interno + microfone"),
            s.audioSource
        ) {
            s.audioSource = it
            updateAudioVisibility()
            if (it != Settings.AUDIO_NONE && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 5)
            }
        }
        micSlider = audio.slider("Volume do microfone", 0, 300, s.micGain, { "$it%" }) { s.micGain = it }
        intSlider = audio.slider("Volume do áudio interno", 0, 200, s.internalGain, { "$it%" }) { s.internalGain = it }

        val rates = listOf(44100, 48000)
        audio.spinner("Taxa de amostragem", listOf("44,1 kHz", "48 kHz"), indexOr(rates, s.sampleRate, 1)) {
            s.sampleRate = rates[it]
        }
        audio.spinner("Canais", listOf("Mono", "Estéreo"), if (s.stereo) 1 else 0) { s.stereo = it == 1 }
        val abr = listOf(64, 96, 128, 160, 192, 256, 320)
        audio.spinner("Bitrate de áudio", abr.map { "$it kbps" }, indexOr(abr, s.audioBitrate, 4)) {
            s.audioBitrate = abr[it]
        }
        audio.switch("Redução de ruído do microfone", "Usa o supressor de ruído do aparelho, se houver", s.noiseSuppression) {
            s.noiseSuppression = it
        }
        audio.note("O áudio interno funciona no Android 10+. Alguns apps (ex.: chamadas e certos streamings) bloqueiam a captura e ficam em silêncio.")
        updateAudioVisibility()

        // ---------- Menu flutuante
        val fl = Ui.Section(this, col, "Menu flutuante")
        floatingSwitch = fl.switch("Mostrar menu flutuante", "Botão arrastável para gravar, pausar e parar de qualquer app", s.floatingEnabled) {
            onFloatingToggled(it)
        }
        fl.slider("Opacidade do botão", 0, 100, s.floatingOpacity, { if (it == 0) "Invisível" else "$it%" }) {
            s.floatingOpacity = it
            FloatingService.instance?.refresh()
        }
        fl.spinner("Tamanho do botão", listOf("Pequeno", "Médio", "Grande"), s.floatingSize) {
            s.floatingSize = it
            FloatingService.instance?.refresh()
        }
        fl.switch("Ocultar durante a gravação", "O botão some enquanto grava; controle pela notificação ou pelo bloco rápido", s.hideFloatingWhileRecording) {
            s.hideFloatingWhileRecording = it
            FloatingService.instance?.refresh()
        }
        fl.note("Com opacidade em 0 o botão fica invisível (e fora do vídeo), mas continua tocável no mesmo lugar. Pelo menu ou pela notificação você também pode ocultá-lo por completo.")

        // ---------- Gravação
        val rec = Ui.Section(this, col, "Gravação")
        val cds = listOf(0, 3, 5, 10)
        rec.spinner("Contagem regressiva", cds.map { if (it == 0) "Sem contagem" else "$it segundos" }, cds.indexOf(s.countdown).coerceAtLeast(0)) {
            s.countdown = cds[it]
        }
        rec.switch("Parar ao desligar a tela", null, s.stopOnScreenOff) { s.stopOnScreenOff = it }
        rec.note("Os vídeos são salvos em Filmes/${App.SAVE_FOLDER} e aparecem na galeria. Dica: adicione o bloco \"Gravar tela\" às Configurações Rápidas para iniciar/parar sem o botão flutuante.")

        col.addView(Ui.text(this, "v${packageManager.getPackageInfo(packageName, 0).versionName}", 12f, Ui.MUTED).apply {
            gravity = Gravity.CENTER
            setPadding(0, dp(20f), 0, 0)
        }, LinearLayout.LayoutParams(-1, -2))

        setContentView(scroll)
    }

    /** Posição do valor salvo na lista; se não existir, usa a posição padrão. */
    private fun indexOr(list: List<Int>, value: Int, default: Int): Int =
        list.indexOf(value).let { if (it >= 0) it else default }

    private fun updateAudioVisibility() {
        val src = s.audioSource
        micSlider.visibility = if (src == Settings.AUDIO_MIC || src == Settings.AUDIO_BOTH) View.VISIBLE else View.GONE
        intSlider.visibility = if (src == Settings.AUDIO_INTERNAL || src == Settings.AUDIO_BOTH) View.VISIBLE else View.GONE
    }

    private fun onFloatingToggled(on: Boolean) {
        if (syncing) return
        if (!on) {
            s.floatingEnabled = false
            FloatingService.stop(this)
            return
        }
        s.floatingEnabled = true
        if (SysSettings.canDrawOverlays(this)) {
            FloatingService.start(this)
        } else {
            waitingOverlayPermission = true
            Toast.makeText(this, "Permita \"Sobrepor a outros apps\" para o Gravador de Tela", Toast.LENGTH_LONG).show()
            startActivity(Intent(SysSettings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
        }
    }

    override fun onResume() {
        super.onResume()
        RecorderState.addListener(stateListener)
        if (waitingOverlayPermission) {
            waitingOverlayPermission = false
            if (!SysSettings.canDrawOverlays(this)) {
                s.floatingEnabled = false
                Toast.makeText(this, "Sem a permissão de sobreposição o menu flutuante não funciona", Toast.LENGTH_LONG).show()
            }
        }
        if (s.floatingEnabled && !SysSettings.canDrawOverlays(this)) s.floatingEnabled = false
        if (s.floatingEnabled && !FloatingService.isRunning()) FloatingService.start(this)
        syncing = true
        floatingSwitch.isChecked = s.floatingEnabled
        syncing = false
        if (Build.VERSION.SDK_INT >= 33 && !askedNotif &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            askedNotif = true
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 6)
        }
        updateStatus()
    }

    override fun onPause() {
        RecorderState.removeListener(stateListener)
        main.removeCallbacks(ticker)
        super.onPause()
    }

    private fun updateStatus() {
        val st = RecorderState.status
        status.text = when (st) {
            RecorderState.Status.IDLE -> "Pronto para gravar"
            RecorderState.Status.PREPARING -> "Preparando…"
            RecorderState.Status.COUNTDOWN -> "Começando em ${RecorderState.countdown}…"
            RecorderState.Status.RECORDING -> "● Gravando — ${RecorderState.formatElapsed()}"
            RecorderState.Status.PAUSED -> "❚❚ Pausado — ${RecorderState.formatElapsed()}"
            RecorderState.Status.STOPPING -> "Salvando…"
        }
        recordBtn.text = if (st.active) "■  Parar gravação" else "●  Iniciar gravação"
        pauseBtn.visibility = if (st.capturing) View.VISIBLE else View.GONE
        pauseBtn.text = if (st == RecorderState.Status.PAUSED) "▶  Retomar" else "❚❚  Pausar"
        main.removeCallbacks(ticker)
        if (st == RecorderState.Status.RECORDING) main.postDelayed(ticker, 500)
    }

    companion object {
        private var askedNotif = false
    }
}
