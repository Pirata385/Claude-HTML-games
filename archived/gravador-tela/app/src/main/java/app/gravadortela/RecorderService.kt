package app.gravadortela

import android.Manifest
import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.graphics.drawable.Icon
import android.hardware.display.DisplayManager
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.provider.MediaStore
import android.util.DisplayMetrics
import android.util.Log
import android.view.Display
import android.widget.Toast
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors
import kotlin.math.min
import kotlin.math.roundToInt

class RecorderService : Service() {

    private val main = Handler(Looper.getMainLooper())
    private val worker = Executors.newSingleThreadExecutor()
    private var projection: MediaProjection? = null
    private var engine: ScreenRecorderEngine? = null
    private var pfd: ParcelFileDescriptor? = null
    private var itemUri: Uri? = null
    private var fileName = ""
    private var wantsAudio = false
    private var screenReceiver: BroadcastReceiver? = null
    private var countdownLeft = 0

    private val projectionCallback = object : MediaProjection.Callback() {
        override fun onStop() {
            main.post { stopRecording() }
        }
    }

    private val countdownTick = object : Runnable {
        override fun run() {
            if (RecorderState.status != RecorderState.Status.COUNTDOWN) return
            if (countdownLeft <= 0) {
                beginRecording()
            } else {
                RecorderState.set(RecorderState.Status.COUNTDOWN, countdownLeft)
                updateNotification()
                countdownLeft--
                main.postDelayed(this, 1000)
            }
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START -> handleStart(intent)
            ACTION_STOP -> stopRecording()
            ACTION_PAUSE -> pause()
            ACTION_RESUME -> resume()
            ACTION_TOGGLE_PAUSE -> if (RecorderState.status == RecorderState.Status.PAUSED) resume() else pause()
            else -> if (!RecorderState.status.active) stopSelf()
        }
        return START_NOT_STICKY
    }

    private fun handleStart(intent: Intent) {
        if (RecorderState.status.capturing || RecorderState.status == RecorderState.Status.COUNTDOWN ||
            RecorderState.status == RecorderState.Status.STOPPING
        ) return

        val code = intent.getIntExtra(EXTRA_CODE, 0)
        val data: Intent? = if (Build.VERSION.SDK_INT >= 33) {
            intent.getParcelableExtra(EXTRA_DATA, Intent::class.java)
        } else {
            @Suppress("DEPRECATION") intent.getParcelableExtra(EXTRA_DATA)
        }
        if (data == null) { failAndStop("Permissão de captura inválida"); return }

        val s = Settings(this)
        wantsAudio = s.audioSource != Settings.AUDIO_NONE &&
            checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

        RecorderState.set(RecorderState.Status.PREPARING)
        try {
            var type = ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
            if (wantsAudio && Build.VERSION.SDK_INT >= 30) type = type or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
            startForeground(App.NOTIF_RECORDING, buildNotification(), type)
        } catch (e: Exception) {
            Log.e(TAG, "startForeground", e)
            failAndStop("Não foi possível iniciar o serviço de gravação")
            return
        }

        val mpm = getSystemService(MediaProjectionManager::class.java)
        val proj = try { mpm.getMediaProjection(code, data) } catch (e: Exception) { null }
        if (proj == null) { failAndStop("Não foi possível obter a captura de tela"); return }
        projection = proj
        proj.registerCallback(projectionCallback, main)

        countdownLeft = s.countdown
        RecorderState.set(RecorderState.Status.COUNTDOWN, countdownLeft)
        if (countdownLeft <= 0) {
            // Pequena espera para a caixa de diálogo do sistema sumir antes de capturar.
            main.postDelayed(countdownTick, 400)
        } else {
            main.post(countdownTick)
        }
    }

    private fun beginRecording() {
        val proj = projection ?: return
        val s = Settings(this)
        try {
            val cfg = buildConfig(s, wantsAudio)
            fileName = "Gravacao_" + SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(Date()) + ".mp4"
            val values = ContentValues().apply {
                put(MediaStore.Video.Media.DISPLAY_NAME, fileName)
                put(MediaStore.Video.Media.MIME_TYPE, "video/mp4")
                put(MediaStore.Video.Media.RELATIVE_PATH, "Movies/${App.SAVE_FOLDER}")
                put(MediaStore.Video.Media.IS_PENDING, 1)
            }
            val collection = MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
            val uri = contentResolver.insert(collection, values) ?: throw IllegalStateException("Sem acesso ao armazenamento")
            itemUri = uri
            val fd = contentResolver.openFileDescriptor(uri, "rw") ?: throw IllegalStateException("Não foi possível criar o arquivo")
            pfd = fd

            val e = ScreenRecorderEngine(proj, cfg, fd.fileDescriptor)
            engine = e
            val warning = e.start()
            RecorderState.onRecordingStarted()
            updateNotification()
            if (s.stopOnScreenOff) registerScreenOff()
            warning?.let { toast(it) }
        } catch (e: Exception) {
            Log.e(TAG, "falha ao iniciar", e)
            toast("Falha ao iniciar a gravação: ${e.message ?: e.javaClass.simpleName}")
            cleanupAfterFailure()
        }
    }

    private fun buildConfig(s: Settings, audio: Boolean): RecordingConfig {
        val dm = getSystemService(DisplayManager::class.java)
        val display = dm.getDisplay(Display.DEFAULT_DISPLAY)
        val metrics = DisplayMetrics()
        @Suppress("DEPRECATION") display.getRealMetrics(metrics)
        var w = metrics.widthPixels
        var h = metrics.heightPixels
        when (s.orientation) {
            1 -> if (w > h) { val t = w; w = h; h = t }
            2 -> if (h > w) { val t = w; w = h; h = t }
        }
        val res = s.resolution
        val shortSide = min(w, h)
        if (res in 1 until shortSide) {
            val f = res.toFloat() / shortSide
            w = (w * f).roundToInt()
            h = (h * f).roundToInt()
        }
        return RecordingConfig(
            width = w and 1.inv(),
            height = h and 1.inv(),
            dpi = metrics.densityDpi,
            fps = s.fps,
            bitrate = s.videoBitrate * 1_000_000,
            hevc = s.hevc,
            audioSource = if (audio) s.audioSource else Settings.AUDIO_NONE,
            sampleRate = s.sampleRate,
            channels = if (s.stereo) 2 else 1,
            audioBitrate = s.audioBitrate * 1000,
            micGain = s.micGain / 100f,
            internalGain = s.internalGain / 100f,
            noiseSuppression = s.noiseSuppression,
        )
    }

    private fun pause() {
        if (RecorderState.status != RecorderState.Status.RECORDING) return
        engine?.pause()
        RecorderState.onPaused()
        updateNotification()
    }

    private fun resume() {
        if (RecorderState.status != RecorderState.Status.PAUSED) return
        engine?.resume()
        RecorderState.onResumed()
        updateNotification()
    }

    private fun stopRecording() {
        val st = RecorderState.status
        if (st == RecorderState.Status.IDLE || st == RecorderState.Status.STOPPING) {
            if (st == RecorderState.Status.IDLE) stopSelf()
            return
        }
        main.removeCallbacks(countdownTick)
        unregisterScreenOff()
        RecorderState.set(RecorderState.Status.STOPPING)
        updateNotification()

        val e = engine
        engine = null
        val uri = itemUri
        val fd = pfd
        val proj = projection
        val name = fileName
        itemUri = null; pfd = null; projection = null

        worker.execute {
            val ok = try { e?.stop() ?: false } catch (ex: Exception) { Log.e(TAG, "stop", ex); false }
            try { fd?.close() } catch (_: Exception) {}
            if (uri != null) {
                try {
                    if (ok) {
                        contentResolver.update(uri, ContentValues().apply { put(MediaStore.Video.Media.IS_PENDING, 0) }, null, null)
                    } else {
                        contentResolver.delete(uri, null, null)
                    }
                } catch (ex: Exception) {
                    Log.e(TAG, "finalizar arquivo", ex)
                }
            }
            try { proj?.unregisterCallback(projectionCallback) } catch (_: Exception) {}
            try { proj?.stop() } catch (_: Exception) {}

            main.post {
                RecorderState.set(RecorderState.Status.IDLE)
                if (ok && uri != null) notifySaved(uri, name)
                else if (e != null) toast("A gravação ficou vazia e foi descartada")
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
            }
        }
    }

    private fun cleanupAfterFailure() {
        unregisterScreenOff()
        val e = engine; engine = null
        try { e?.stop() } catch (_: Exception) {}
        try { pfd?.close() } catch (_: Exception) {}
        itemUri?.let { try { contentResolver.delete(it, null, null) } catch (_: Exception) {} }
        itemUri = null; pfd = null
        try { projection?.unregisterCallback(projectionCallback) } catch (_: Exception) {}
        try { projection?.stop() } catch (_: Exception) {}
        projection = null
        RecorderState.set(RecorderState.Status.IDLE)
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun failAndStop(msg: String) {
        toast(msg)
        cleanupAfterFailure()
    }

    private fun registerScreenOff() {
        val r = object : BroadcastReceiver() {
            override fun onReceive(c: Context?, i: Intent?) { stopRecording() }
        }
        val filter = IntentFilter(Intent.ACTION_SCREEN_OFF)
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(r, filter, RECEIVER_NOT_EXPORTED) else registerReceiver(r, filter)
        screenReceiver = r
    }

    private fun unregisterScreenOff() {
        screenReceiver?.let { try { unregisterReceiver(it) } catch (_: Exception) {} }
        screenReceiver = null
    }

    // ------------------------------------------------------------ notificações

    private fun servicePI(action: String, req: Int): PendingIntent = PendingIntent.getService(
        this, req, Intent(this, RecorderService::class.java).setAction(action),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    private fun action(icon: Int, title: String, pi: PendingIntent) =
        Notification.Action.Builder(Icon.createWithResource(this, icon), title, pi).build()

    private fun buildNotification(): Notification {
        val open = PendingIntent.getActivity(
            this, 0, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val b = Notification.Builder(this, App.CH_RECORDING)
            .setSmallIcon(R.drawable.ic_stat_rec)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setCategory(Notification.CATEGORY_SERVICE)
            .setContentIntent(open)
        if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)

        val stop = action(R.drawable.ic_stop, "Parar", servicePI(ACTION_STOP, 1))
        when (RecorderState.status) {
            RecorderState.Status.COUNTDOWN -> {
                b.setContentTitle("Iniciando em ${RecorderState.countdown}…")
                b.addAction(action(R.drawable.ic_close, "Cancelar", servicePI(ACTION_STOP, 1)))
            }
            RecorderState.Status.RECORDING -> {
                b.setContentTitle("Gravando a tela")
                b.setUsesChronometer(true)
                b.setShowWhen(true)
                b.setWhen(System.currentTimeMillis() - RecorderState.elapsedMs())
                b.addAction(action(R.drawable.ic_pause, "Pausar", servicePI(ACTION_PAUSE, 2)))
                b.addAction(stop)
            }
            RecorderState.Status.PAUSED -> {
                b.setContentTitle("Gravação pausada — ${RecorderState.formatElapsed()}")
                b.setShowWhen(false)
                b.addAction(action(R.drawable.ic_play, "Retomar", servicePI(ACTION_RESUME, 3)))
                b.addAction(stop)
            }
            RecorderState.Status.STOPPING -> b.setContentTitle("Salvando gravação…")
            else -> b.setContentTitle("Preparando gravação…")
        }
        if (FloatingService.isHiddenByUser()) {
            b.addAction(action(R.drawable.ic_eye, "Mostrar menu", FloatingService.showPendingIntent(this)))
        }
        return b.build()
    }

    private fun updateNotification() {
        if (RecorderState.status == RecorderState.Status.IDLE) return
        getSystemService(NotificationManager::class.java).notify(App.NOTIF_RECORDING, buildNotification())
    }

    private fun notifySaved(uri: Uri, name: String) {
        val view = Intent(Intent.ACTION_VIEW).setDataAndType(uri, "video/mp4")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        val share = Intent.createChooser(
            Intent(Intent.ACTION_SEND).setType("video/mp4").putExtra(Intent.EXTRA_STREAM, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION),
            "Compartilhar gravação"
        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        val flags = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        val list = Intent(this, RecordingsActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        val n = Notification.Builder(this, App.CH_SAVED)
            .setSmallIcon(R.drawable.ic_stat_rec)
            .setContentTitle("Gravação salva")
            .setContentText("$name • Filmes/${App.SAVE_FOLDER}")
            .setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(this, 10, view, flags))
            .addAction(action(R.drawable.ic_share, "Compartilhar", PendingIntent.getActivity(this, 11, share, flags)))
            .addAction(action(R.drawable.ic_folder, "Gravações", PendingIntent.getActivity(this, 12, list, flags)))
            .build()
        try {
            getSystemService(NotificationManager::class.java).notify(App.NOTIF_SAVED, n)
        } catch (_: SecurityException) {
        }
        toast("Gravação salva em Filmes/${App.SAVE_FOLDER}")
    }

    private fun toast(msg: String) {
        main.post { Toast.makeText(applicationContext, msg, Toast.LENGTH_LONG).show() }
    }

    override fun onDestroy() {
        main.removeCallbacksAndMessages(null)
        unregisterScreenOff()
        worker.shutdown()
        super.onDestroy()
    }

    companion object {
        private const val TAG = "RecorderService"
        const val ACTION_START = "app.gravadortela.START"
        const val ACTION_STOP = "app.gravadortela.STOP"
        const val ACTION_PAUSE = "app.gravadortela.PAUSE"
        const val ACTION_RESUME = "app.gravadortela.RESUME"
        const val ACTION_TOGGLE_PAUSE = "app.gravadortela.TOGGLE_PAUSE"
        const val EXTRA_CODE = "code"
        const val EXTRA_DATA = "data"

        fun send(ctx: Context, action: String) {
            try {
                ctx.startService(Intent(ctx, RecorderService::class.java).setAction(action))
            } catch (e: Exception) {
                Log.w(TAG, "send $action", e)
            }
        }
    }
}
