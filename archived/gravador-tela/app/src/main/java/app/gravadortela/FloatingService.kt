package app.gravadortela

import android.annotation.SuppressLint
import android.app.Notification
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.Icon
import android.hardware.display.DisplayManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.DisplayMetrics
import android.util.TypedValue
import android.view.Display
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import kotlin.math.abs

/**
 * Botão flutuante arrastável (sobreposição) com os controles do gravador.
 * Toque: abre/fecha o menu. Arraste: move e encaixa na borda mais próxima.
 * Pode ficar transparente (opacidade 0 = invisível, mas tocável), ser ocultado durante a gravação
 * ou ser escondido pelo usuário e trazido de volta pela notificação.
 */
class FloatingService : Service() {

    private lateinit var ctx: Context
    private lateinit var wm: WindowManager
    private lateinit var settings: Settings
    private lateinit var params: WindowManager.LayoutParams
    private lateinit var root: LinearLayout
    private lateinit var bubble: FrameLayout
    private lateinit var bubbleIcon: ImageView
    private lateinit var bubbleText: TextView
    private lateinit var menu: LinearLayout
    private var attached = false
    private var expanded = false
    private val main = Handler(Looper.getMainLooper())

    private val stateListener: () -> Unit = { refresh() }
    private val ticker = object : Runnable {
        override fun run() {
            if (RecorderState.status == RecorderState.Status.RECORDING) {
                bubbleText.text = RecorderState.formatElapsed()
                main.postDelayed(this, 500)
            }
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        instance = this
        settings = Settings(this)
        val display = getSystemService(DisplayManager::class.java).getDisplay(Display.DEFAULT_DISPLAY)
        ctx = if (Build.VERSION.SDK_INT >= 30) {
            createDisplayContext(display).createWindowContext(WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, null)
        } else this
        wm = ctx.getSystemService(WindowManager::class.java)
        startAsForeground()
        buildViews()
        RecorderState.addListener(stateListener)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (!android.provider.Settings.canDrawOverlays(this)) {
            stopSelf()
            return START_NOT_STICKY
        }
        when (intent?.action) {
            ACTION_SHOW -> { hiddenByUser = false; attach() }
            ACTION_HIDE -> { hiddenByUser = true; collapse() }
            ACTION_CLOSE -> { closeForGood(); return START_NOT_STICKY }
            else -> attach()
        }
        refresh()
        startAsForeground() // atualiza as ações da notificação
        return START_STICKY
    }

    private fun startAsForeground() {
        val flags = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        val toggle = if (hiddenByUser) ACTION_SHOW else ACTION_HIDE
        val togglePI = PendingIntent.getService(this, 20, Intent(this, FloatingService::class.java).setAction(toggle), flags)
        val closePI = PendingIntent.getService(this, 21, Intent(this, FloatingService::class.java).setAction(ACTION_CLOSE), flags)
        val recordPI = PendingIntent.getActivity(this, 22, ProjectionActivity.intent(this), flags)
        val openPI = PendingIntent.getActivity(
            this, 23, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), flags
        )
        val n = Notification.Builder(this, App.CH_FLOATING)
            .setSmallIcon(R.drawable.ic_stat_rec)
            .setContentTitle("Menu flutuante ativo")
            .setContentText(if (hiddenByUser) "Oculto — toque em Mostrar para trazê-lo de volta" else "Toque no botão flutuante para gravar")
            .setOngoing(true)
            .setContentIntent(openPI)
            .addAction(Notification.Action.Builder(Icon.createWithResource(this, R.drawable.ic_record), "Gravar", recordPI).build())
            .addAction(
                Notification.Action.Builder(
                    Icon.createWithResource(this, if (hiddenByUser) R.drawable.ic_eye else R.drawable.ic_eye_off),
                    if (hiddenByUser) "Mostrar" else "Ocultar", togglePI
                ).build()
            )
            .addAction(Notification.Action.Builder(Icon.createWithResource(this, R.drawable.ic_close), "Fechar", closePI).build())
            .build()
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(App.NOTIF_FLOATING, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(App.NOTIF_FLOATING, n)
        }
    }

    private fun dp(v: Float) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, ctx.resources.displayMetrics).toInt()

    private fun circle(fill: Int, stroke: Int = 0) = GradientDrawable().apply {
        shape = GradientDrawable.OVAL
        setColor(fill)
        if (stroke != 0) setStroke(dp(2.5f), stroke)
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun buildViews() {
        root = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        bubble = FrameLayout(ctx)
        bubbleIcon = ImageView(ctx).apply { scaleType = ImageView.ScaleType.FIT_CENTER }
        bubbleText = TextView(ctx).apply {
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            typeface = android.graphics.Typeface.DEFAULT_BOLD
        }
        bubble.addView(bubbleIcon, FrameLayout.LayoutParams(-1, -1).apply { gravity = Gravity.CENTER })
        bubble.addView(bubbleText, FrameLayout.LayoutParams(-1, -1).apply { gravity = Gravity.CENTER })
        root.addView(bubble)

        menu = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            visibility = View.GONE
            background = GradientDrawable().apply {
                cornerRadius = dp(28f).toFloat()
                setColor(0xF0202228.toInt())
            }
            setPadding(dp(6f), dp(4f), dp(6f), dp(4f))
        }
        root.addView(menu, LinearLayout.LayoutParams(-2, -2).apply { marginStart = dp(6f); marginEnd = dp(6f) })

        applySize()
        bubble.setOnTouchListener(DragListener())

        params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        )
        applySide()
        params.y = settings.bubbleY
    }

    private fun applySize() {
        val size = when (settings.floatingSize) { 0 -> 44f; 2 -> 64f; else -> 54f }
        val px = dp(size)
        bubble.layoutParams = LinearLayout.LayoutParams(px, px)
        val pad = dp(size / 4.2f)
        bubbleIcon.setPadding(pad, pad, pad, pad)
        bubbleText.setTextSize(TypedValue.COMPLEX_UNIT_DIP, size / 4.6f)
    }

    private fun applySide() {
        val right = settings.bubbleRight
        params.gravity = Gravity.TOP or if (right) Gravity.END else Gravity.START
        params.x = 0
        root.layoutDirection = if (right) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
    }

    private fun attach() {
        if (attached) return
        try {
            wm.addView(root, params)
            attached = true
        } catch (e: Exception) {
            stopSelf()
        }
    }

    private fun detach() {
        if (!attached) return
        try { wm.removeView(root) } catch (_: Exception) {}
        attached = false
    }

    /** Reaplica configurações (opacidade, tamanho) e o estado da gravação na interface. */
    fun refresh() {
        if (!::root.isInitialized) return
        applySize()
        val st = RecorderState.status
        val hideRec = settings.hideFloatingWhileRecording && (st.capturing || st == RecorderState.Status.STOPPING)
        root.visibility = if (hiddenByUser || hideRec) View.GONE else View.VISIBLE
        root.alpha = if (expanded) 1f else settings.floatingOpacity / 100f

        main.removeCallbacks(ticker)
        bubbleText.text = ""
        bubbleIcon.setImageDrawable(null)
        when (st) {
            RecorderState.Status.COUNTDOWN -> {
                bubble.background = circle(0xE6202124.toInt(), 0xFFFFB020.toInt())
                bubbleText.text = RecorderState.countdown.toString()
            }
            RecorderState.Status.RECORDING -> {
                bubble.background = circle(0xE6202124.toInt(), 0xFFFF4757.toInt())
                main.post(ticker)
            }
            RecorderState.Status.PAUSED -> {
                bubble.background = circle(0xE6202124.toInt(), 0xFFFFB020.toInt())
                bubbleIcon.setImageResource(R.drawable.ic_pause)
            }
            RecorderState.Status.PREPARING, RecorderState.Status.STOPPING -> {
                bubble.background = circle(0xE6202124.toInt(), 0xFF9AA0A8.toInt())
                bubbleText.text = "…"
            }
            else -> {
                bubble.background = circle(0xE6202124.toInt(), 0x55FFFFFF)
                bubbleIcon.setImageResource(R.drawable.ic_record)
            }
        }
        if (expanded) buildMenu()
        if (attached) try { wm.updateViewLayout(root, params) } catch (_: Exception) {}
    }

    private fun menuButton(icon: Int, tint: Int, onClick: () -> Unit): View {
        val size = dp(42f)
        return ImageView(ctx).apply {
            setImageResource(icon)
            setColorFilter(tint)
            val p = dp(10f)
            setPadding(p, p, p, p)
            background = circle(0x22FFFFFF)
            layoutParams = LinearLayout.LayoutParams(size, size).apply { marginStart = dp(3f); marginEnd = dp(3f) }
            setOnClickListener { onClick() }
        }
    }

    private fun buildMenu() {
        menu.removeAllViews()
        val st = RecorderState.status
        val white = Color.WHITE
        if (st.capturing || st == RecorderState.Status.COUNTDOWN) {
            menu.addView(menuButton(R.drawable.ic_stop, 0xFFFF4757.toInt()) {
                collapse(); RecorderService.send(this, RecorderService.ACTION_STOP)
            })
        } else if (st == RecorderState.Status.IDLE) {
            menu.addView(menuButton(R.drawable.ic_record, 0xFFFF4757.toInt()) {
                collapse(); startActivity(ProjectionActivity.intent(this))
            })
        }
        if (st.capturing) {
            val paused = st == RecorderState.Status.PAUSED
            menu.addView(menuButton(if (paused) R.drawable.ic_play else R.drawable.ic_pause, white) {
                collapse(); RecorderService.send(this, RecorderService.ACTION_TOGGLE_PAUSE)
            })
        }
        menu.addView(menuButton(R.drawable.ic_eye_off, white) {
            hiddenByUser = true
            collapse()
            startAsForeground()
        })
        menu.addView(menuButton(R.drawable.ic_home, white) {
            collapse()
            startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        })
        if (!st.active) {
            menu.addView(menuButton(R.drawable.ic_close, white) { closeForGood() })
        }
    }

    private fun toggleMenu() {
        expanded = !expanded
        menu.visibility = if (expanded) View.VISIBLE else View.GONE
        refresh()
    }

    private fun collapse() {
        expanded = false
        if (::menu.isInitialized) menu.visibility = View.GONE
        refresh()
    }

    private fun closeForGood() {
        settings.floatingEnabled = false
        hiddenByUser = false
        detach()
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun screenWidth(): Int {
        val m = DisplayMetrics()
        @Suppress("DEPRECATION")
        getSystemService(DisplayManager::class.java).getDisplay(Display.DEFAULT_DISPLAY).getRealMetrics(m)
        return m.widthPixels
    }

    private inner class DragListener : View.OnTouchListener {
        private val slop = ViewConfiguration.get(ctx).scaledTouchSlop
        private var downX = 0f
        private var downY = 0f
        private var startX = 0
        private var startY = 0
        private var dragging = false

        @SuppressLint("ClickableViewAccessibility")
        override fun onTouch(v: View, e: MotionEvent): Boolean {
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    downX = e.rawX; downY = e.rawY
                    val loc = IntArray(2)
                    bubble.getLocationOnScreen(loc)
                    startX = loc[0]
                    startY = params.y
                    dragging = false
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = e.rawX - downX
                    val dy = e.rawY - downY
                    if (!dragging && (abs(dx) > slop || abs(dy) > slop)) {
                        dragging = true
                        if (expanded) { expanded = false; menu.visibility = View.GONE }
                        root.alpha = 1f
                        root.layoutDirection = View.LAYOUT_DIRECTION_LTR
                        params.gravity = Gravity.TOP or Gravity.START
                    }
                    if (dragging) {
                        params.x = (startX + dx).toInt()
                        params.y = (startY + dy).toInt().coerceAtLeast(0)
                        try { wm.updateViewLayout(root, params) } catch (_: Exception) {}
                    }
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    if (dragging) {
                        val center = params.x + bubble.width / 2
                        settings.bubbleRight = center > screenWidth() / 2
                        settings.bubbleY = params.y
                        applySide()
                        refresh()
                    } else if (e.actionMasked == MotionEvent.ACTION_UP) {
                        toggleMenu()
                    }
                    dragging = false
                }
            }
            return true
        }
    }

    override fun onDestroy() {
        RecorderState.removeListener(stateListener)
        main.removeCallbacksAndMessages(null)
        detach()
        if (instance === this) instance = null
        super.onDestroy()
    }

    companion object {
        const val ACTION_SHOW = "app.gravadortela.FLOAT_SHOW"
        const val ACTION_HIDE = "app.gravadortela.FLOAT_HIDE"
        const val ACTION_CLOSE = "app.gravadortela.FLOAT_CLOSE"

        @SuppressLint("StaticFieldLeak")
        var instance: FloatingService? = null
            private set

        @Volatile
        private var hiddenByUser = false

        fun isRunning() = instance != null
        fun isHiddenByUser() = instance != null && hiddenByUser

        fun start(ctx: Context, action: String = ACTION_SHOW) {
            if (!android.provider.Settings.canDrawOverlays(ctx)) return
            try {
                ctx.startForegroundService(Intent(ctx, FloatingService::class.java).setAction(action))
            } catch (_: Exception) {
            }
        }

        fun stop(ctx: Context) {
            instance?.closeForGood() ?: ctx.stopService(Intent(ctx, FloatingService::class.java))
        }

        fun showPendingIntent(ctx: Context): PendingIntent = PendingIntent.getService(
            ctx, 24, Intent(ctx, FloatingService::class.java).setAction(ACTION_SHOW),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
    }
}
