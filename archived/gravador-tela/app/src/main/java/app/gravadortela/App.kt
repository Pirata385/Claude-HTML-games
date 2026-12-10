package app.gravadortela

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager

class App : Application() {
    override fun onCreate() {
        super.onCreate()
        RecorderState.appContext = applicationContext
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel(CH_RECORDING, "Gravação em andamento", NotificationManager.IMPORTANCE_LOW).apply {
                setShowBadge(false)
            }
        )
        nm.createNotificationChannel(
            NotificationChannel(CH_SAVED, "Gravações salvas", NotificationManager.IMPORTANCE_DEFAULT)
        )
        nm.createNotificationChannel(
            NotificationChannel(CH_FLOATING, "Menu flutuante", NotificationManager.IMPORTANCE_MIN).apply {
                setShowBadge(false)
            }
        )
    }

    companion object {
        const val CH_RECORDING = "recording"
        const val CH_SAVED = "saved"
        const val CH_FLOATING = "floating"
        const val NOTIF_RECORDING = 1
        const val NOTIF_FLOATING = 2
        const val NOTIF_SAVED = 3
        const val SAVE_FOLDER = "GravadorDeTela"
    }
}
