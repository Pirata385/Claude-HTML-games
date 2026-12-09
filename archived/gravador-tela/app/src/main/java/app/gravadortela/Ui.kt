package app.gravadortela

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.widget.AdapterView
import android.widget.ArrayAdapter
import android.widget.LinearLayout
import android.widget.SeekBar
import android.widget.Spinner
import android.widget.Switch
import android.widget.TextView

/** Pequenos construtores de interface feitos em código (sem XML de layout nem bibliotecas). */
object Ui {
    const val BG = 0xFF101114.toInt()
    const val CARD = 0xFF1B1D22.toInt()
    const val ACCENT = 0xFFFF4757.toInt()
    const val TEXT = 0xFFECEDEF.toInt()
    const val MUTED = 0xFF9AA0A8.toInt()

    fun dp(ctx: Context, v: Float) =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, ctx.resources.displayMetrics).toInt()

    fun rounded(color: Int, radius: Float, ctx: Context) = GradientDrawable().apply {
        setColor(color)
        cornerRadius = dp(ctx, radius).toFloat()
    }

    fun text(ctx: Context, s: String, size: Float = 15f, color: Int = TEXT, bold: Boolean = false) =
        TextView(ctx).apply {
            text = s
            setTextColor(color)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, size)
            if (bold) typeface = Typeface.DEFAULT_BOLD
        }

    /** Aplica as margens das barras do sistema (o Android 15 desenha atrás delas). */
    fun applyInsets(v: View) {
        val l = v.paddingLeft; val t = v.paddingTop; val r = v.paddingRight; val b = v.paddingBottom
        v.setOnApplyWindowInsetsListener { view, insets ->
            if (Build.VERSION.SDK_INT >= 30) {
                val i = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
                view.setPadding(l + i.left, t + i.top, r + i.right, b + i.bottom)
            } else {
                @Suppress("DEPRECATION")
                view.setPadding(
                    l + insets.systemWindowInsetLeft, t + insets.systemWindowInsetTop,
                    r + insets.systemWindowInsetRight, b + insets.systemWindowInsetBottom
                )
            }
            insets
        }
    }

    class Section(val ctx: Context, parent: LinearLayout, title: String) {
        val body = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            background = rounded(CARD, 16f, ctx)
            val p = dp(ctx, 16f)
            setPadding(p, dp(ctx, 8f), p, dp(ctx, 8f))
        }

        init {
            parent.addView(text(ctx, title.uppercase(), 12f, ACCENT, bold = true).apply {
                letterSpacing = 0.08f
                setPadding(dp(ctx, 6f), dp(ctx, 20f), 0, dp(ctx, 8f))
            })
            parent.addView(body, LinearLayout.LayoutParams(-1, -2))
        }

        private fun row(): LinearLayout = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, dp(ctx, 8f), 0, dp(ctx, 8f))
            body.addView(this, LinearLayout.LayoutParams(-1, -2))
        }

        fun note(s: String) {
            body.addView(text(ctx, s, 12.5f, MUTED).apply { setPadding(0, dp(ctx, 4f), 0, dp(ctx, 8f)) })
        }

        fun spinner(label: String, options: List<String>, selected: Int, onSelect: (Int) -> Unit): Spinner {
            val r = row()
            r.addView(text(ctx, label, 13f, MUTED))
            val sp = Spinner(ctx, Spinner.MODE_DROPDOWN)
            val adapter = object : ArrayAdapter<String>(ctx, android.R.layout.simple_spinner_item, options) {
                override fun getView(position: Int, convertView: View?, parent: ViewGroup): View =
                    (super.getView(position, convertView, parent) as TextView).apply {
                        setTextColor(TEXT); setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
                        setPadding(0, dp(ctx, 4f), 0, dp(ctx, 4f))
                    }
            }
            adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item)
            sp.adapter = adapter
            sp.setSelection(selected.coerceIn(0, options.size - 1), false)
            sp.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
                override fun onItemSelected(p: AdapterView<*>?, v: View?, pos: Int, id: Long) = onSelect(pos)
                override fun onNothingSelected(p: AdapterView<*>?) {}
            }
            r.addView(sp, LinearLayout.LayoutParams(-1, -2))
            return sp
        }

        fun slider(label: String, min: Int, max: Int, value: Int, format: (Int) -> String, onChange: (Int) -> Unit): View {
            val r = row()
            val head = LinearLayout(ctx).apply { orientation = LinearLayout.HORIZONTAL }
            head.addView(text(ctx, label, 13f, MUTED), LinearLayout.LayoutParams(0, -2, 1f))
            val valueText = text(ctx, format(value), 13f, TEXT, bold = true)
            head.addView(valueText)
            r.addView(head)
            val sb = SeekBar(ctx).apply {
                this.max = max - min
                progress = value - min
                setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                    override fun onProgressChanged(s: SeekBar?, p: Int, fromUser: Boolean) {
                        valueText.text = format(p + min)
                        if (fromUser) onChange(p + min)
                    }
                    override fun onStartTrackingTouch(s: SeekBar?) {}
                    override fun onStopTrackingTouch(s: SeekBar?) {}
                })
            }
            r.addView(sb, LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(ctx, 6f) })
            return r
        }

        fun switch(label: String, sub: String?, checked: Boolean, onChange: (Boolean) -> Unit): Switch {
            val r = row()
            val line = LinearLayout(ctx).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
            val texts = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL }
            texts.addView(text(ctx, label, 15f))
            if (sub != null) texts.addView(text(ctx, sub, 12.5f, MUTED))
            line.addView(texts, LinearLayout.LayoutParams(0, -2, 1f))
            val sw = Switch(ctx).apply { isChecked = checked }
            sw.setOnCheckedChangeListener { _, c -> onChange(c) }
            line.addView(sw)
            r.addView(line)
            return sw
        }
    }

    fun pill(ctx: Context, label: String, color: Int, textColor: Int = Color.WHITE) = TextView(ctx).apply {
        text = label
        gravity = Gravity.CENTER
        setTextColor(textColor)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        typeface = Typeface.DEFAULT_BOLD
        background = rounded(color, 28f, ctx)
        val p = dp(ctx, 14f)
        setPadding(p, p, p, p)
        isClickable = true
        isFocusable = true
    }
}
