package app.gravadortela

import android.annotation.SuppressLint
import android.content.ComponentName
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.service.quicksettings.TileService
import java.util.concurrent.CopyOnWriteArraySet

/** Estado global da gravação, compartilhado por serviços, telas e o bloco de configurações rápidas. */
@SuppressLint("StaticFieldLeak") // guarda apenas o applicationContext
object RecorderState {
    enum class Status {
        IDLE, PREPARING, COUNTDOWN, RECORDING, PAUSED, STOPPING;

        val active get() = this != IDLE
        val capturing get() = this == RECORDING || this == PAUSED
    }

    lateinit var appContext: Context

    @Volatile
    var status = Status.IDLE
        private set
    @Volatile
    var countdown = 0
        private set

    private var startElapsed = 0L
    private var pausedAccum = 0L
    private var pauseStart = 0L

    private val main = Handler(Looper.getMainLooper())
    private val listeners = CopyOnWriteArraySet<() -> Unit>()

    fun addListener(l: () -> Unit) { listeners += l }
    fun removeListener(l: () -> Unit) { listeners -= l }

    fun set(s: Status, cd: Int = 0) {
        status = s
        countdown = cd
        changed()
    }

    fun onRecordingStarted() {
        startElapsed = SystemClock.elapsedRealtime()
        pausedAccum = 0
        set(Status.RECORDING)
    }

    fun onPaused() {
        pauseStart = SystemClock.elapsedRealtime()
        set(Status.PAUSED)
    }

    fun onResumed() {
        pausedAccum += SystemClock.elapsedRealtime() - pauseStart
        set(Status.RECORDING)
    }

    fun elapsedMs(): Long = when (status) {
        Status.RECORDING -> SystemClock.elapsedRealtime() - startElapsed - pausedAccum
        Status.PAUSED -> pauseStart - startElapsed - pausedAccum
        else -> 0L
    }

    fun formatElapsed(): String {
        val total = elapsedMs() / 1000
        val h = total / 3600
        val m = (total % 3600) / 60
        val s = total % 60
        return if (h > 0) "%d:%02d:%02d".format(h, m, s) else "%02d:%02d".format(m, s)
    }

    private fun changed() {
        val run = {
            listeners.forEach { it() }
            if (::appContext.isInitialized) {
                try {
                    TileService.requestListeningState(
                        appContext, ComponentName(appContext, RecordTileService::class.java)
                    )
                } catch (_: Exception) {
                }
            }
        }
        if (Looper.myLooper() == Looper.getMainLooper()) run() else main.post(run)
    }
}
