package app.gravadortela

import android.Manifest
import android.app.Activity
import android.app.AlertDialog
import android.app.RecoverableSecurityException
import android.content.ContentUris
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.text.format.DateFormat
import android.text.format.Formatter
import android.util.Size
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ListView
import android.widget.TextView
import android.widget.Toast
import java.util.concurrent.Executors

/** Lista as gravações salvas em Filmes/GravadorDeTela: tocar, compartilhar e excluir. */
class RecordingsActivity : Activity() {

    private data class Item(val uri: Uri, val name: String, val durationMs: Long, val size: Long, val dateSec: Long)

    private val items = ArrayList<Item>()
    private val thumbs = HashMap<Uri, Bitmap?>()
    private val io = Executors.newFixedThreadPool(2)
    private val main = Handler(Looper.getMainLooper())
    private lateinit var list: ListView
    private lateinit var empty: TextView
    private val adapter = Adapter()
    private var pendingDelete: Uri? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val dp = { v: Float -> Ui.dp(this, v) }
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Ui.BG)
            setPadding(dp(12f), dp(8f), dp(12f), 0)
        }
        Ui.applyInsets(root)
        val header = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        header.addView(Ui.text(this, "Minhas gravações", 22f, bold = true), LinearLayout.LayoutParams(0, -2, 1f))
        header.addView(Ui.text(this, "Fechar", 14f, Ui.ACCENT, bold = true).apply {
            setPadding(dp(12f), dp(12f), dp(4f), dp(12f))
            setOnClickListener { finish() }
        })
        root.addView(header)
        empty = Ui.text(this, "Nenhuma gravação ainda.", 15f, Ui.MUTED).apply {
            gravity = Gravity.CENTER
            setPadding(0, dp(48f), 0, 0)
            visibility = View.GONE
        }
        root.addView(empty, LinearLayout.LayoutParams(-1, -2))
        list = ListView(this).apply {
            divider = null
            dividerHeight = dp(8f)
            clipToPadding = false
            setPadding(0, dp(8f), 0, dp(24f))
            adapter = this@RecordingsActivity.adapter
            setOnItemClickListener { _, _, pos, _ -> play(items[pos]) }
            setOnItemLongClickListener { _, _, pos, _ -> options(items[pos]); true }
        }
        root.addView(list, LinearLayout.LayoutParams(-1, 0, 1f))
        setContentView(root)

        val perm = if (Build.VERSION.SDK_INT >= 33) Manifest.permission.READ_MEDIA_VIDEO else Manifest.permission.READ_EXTERNAL_STORAGE
        // Só é necessária para ver vídeos gravados antes de uma reinstalação; pede uma única vez.
        val prefs = getSharedPreferences("settings", MODE_PRIVATE)
        if (checkSelfPermission(perm) != PackageManager.PERMISSION_GRANTED && !prefs.getBoolean("askedMedia", false)) {
            prefs.edit().putBoolean("askedMedia", true).apply()
            requestPermissions(arrayOf(perm), 1)
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        load()
    }

    override fun onResume() {
        super.onResume()
        load()
    }

    private fun load() {
        io.execute {
            val result = ArrayList<Item>()
            val proj = arrayOf(
                MediaStore.Video.Media._ID, MediaStore.Video.Media.DISPLAY_NAME, MediaStore.Video.Media.DURATION,
                MediaStore.Video.Media.SIZE, MediaStore.Video.Media.DATE_ADDED
            )
            try {
                contentResolver.query(
                    MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), proj,
                    "${MediaStore.Video.Media.RELATIVE_PATH} LIKE ?", arrayOf("Movies/${App.SAVE_FOLDER}%"),
                    "${MediaStore.Video.Media.DATE_ADDED} DESC"
                )?.use { c ->
                    while (c.moveToNext()) {
                        val id = c.getLong(0)
                        result += Item(
                            ContentUris.withAppendedId(MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), id),
                            c.getString(1) ?: "?", c.getLong(2), c.getLong(3), c.getLong(4)
                        )
                    }
                }
            } catch (_: Exception) {
            }
            main.post {
                items.clear(); items += result
                adapter.notifyDataSetChanged()
                empty.visibility = if (items.isEmpty()) View.VISIBLE else View.GONE
            }
        }
    }

    private fun play(it: Item) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(it.uri, "video/mp4").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
        } catch (_: Exception) {
            Toast.makeText(this, "Nenhum reprodutor de vídeo encontrado", Toast.LENGTH_SHORT).show()
        }
    }

    private fun share(it: Item) {
        val send = Intent(Intent.ACTION_SEND).setType("video/mp4").putExtra(Intent.EXTRA_STREAM, it.uri)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        startActivity(Intent.createChooser(send, "Compartilhar gravação"))
    }

    private fun options(it: Item) {
        AlertDialog.Builder(this, android.R.style.Theme_Material_Dialog_Alert)
            .setTitle(it.name)
            .setItems(arrayOf("Reproduzir", "Compartilhar", "Excluir")) { _, which ->
                when (which) {
                    0 -> play(it)
                    1 -> share(it)
                    2 -> confirmDelete(it)
                }
            }
            .show()
    }

    private fun confirmDelete(it: Item) {
        AlertDialog.Builder(this, android.R.style.Theme_Material_Dialog_Alert)
            .setTitle("Excluir gravação?")
            .setMessage(it.name)
            .setPositiveButton("Excluir") { _, _ -> delete(it.uri) }
            .setNegativeButton("Cancelar", null)
            .show()
    }

    private fun delete(uri: Uri) {
        try {
            contentResolver.delete(uri, null, null)
            load()
        } catch (e: SecurityException) {
            // Arquivo criado por uma instalação anterior do app: o sistema pede confirmação.
            try {
                val sender = if (Build.VERSION.SDK_INT >= 30) {
                    MediaStore.createDeleteRequest(contentResolver, listOf(uri)).intentSender
                } else {
                    (e as? RecoverableSecurityException)?.userAction?.actionIntent?.intentSender
                }
                if (sender != null) {
                    pendingDelete = if (Build.VERSION.SDK_INT >= 30) null else uri
                    startIntentSenderForResult(sender, 2, null, 0, 0, 0)
                } else {
                    Toast.makeText(this, "Sem permissão para excluir", Toast.LENGTH_SHORT).show()
                }
            } catch (_: Exception) {
                Toast.makeText(this, "Não foi possível excluir", Toast.LENGTH_SHORT).show()
            }
        }
    }

    @Deprecated("API de Activity da plataforma")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        @Suppress("DEPRECATION") super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == 2 && resultCode == RESULT_OK) {
            pendingDelete?.let { try { contentResolver.delete(it, null, null) } catch (_: Exception) {} }
            pendingDelete = null
            load()
        }
    }

    override fun onDestroy() {
        io.shutdownNow()
        super.onDestroy()
    }

    private fun formatDuration(ms: Long): String {
        val t = ms / 1000
        return if (t >= 3600) "%d:%02d:%02d".format(t / 3600, (t % 3600) / 60, t % 60) else "%d:%02d".format(t / 60, t % 60)
    }

    private inner class Adapter : BaseAdapter() {
        override fun getCount() = items.size
        override fun getItem(position: Int) = items[position]
        override fun getItemId(position: Int) = position.toLong()

        override fun getView(position: Int, convertView: View?, parent: ViewGroup?): View {
            val ctx = this@RecordingsActivity
            val dp = { v: Float -> Ui.dp(ctx, v) }
            val row = (convertView as? LinearLayout) ?: LinearLayout(ctx).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                background = Ui.rounded(Ui.CARD, 14f, ctx)
                setPadding(dp(10f), dp(10f), dp(10f), dp(10f))
                addView(ImageView(ctx).apply {
                    scaleType = ImageView.ScaleType.CENTER_CROP
                    background = Ui.rounded(0xFF2A2D34.toInt(), 8f, ctx)
                    clipToOutline = true
                }, LinearLayout.LayoutParams(dp(64f), dp(64f)))
                addView(LinearLayout(ctx).apply {
                    orientation = LinearLayout.VERTICAL
                    setPadding(dp(12f), 0, 0, 0)
                    addView(Ui.text(ctx, "", 15f, bold = true).apply { maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.MIDDLE })
                    addView(Ui.text(ctx, "", 13f, Ui.MUTED))
                }, LinearLayout.LayoutParams(0, -2, 1f))
                addView(ImageView(ctx).apply {
                    setImageResource(R.drawable.ic_share)
                    setColorFilter(Ui.MUTED)
                    val p = dp(10f)
                    setPadding(p, p, p, p)
                    isFocusable = false
                }, LinearLayout.LayoutParams(dp(44f), dp(44f)))
            }
            val it = items[position]
            val thumb = row.getChildAt(0) as ImageView
            val texts = row.getChildAt(1) as LinearLayout
            (texts.getChildAt(0) as TextView).text = it.name
            val date = DateFormat.format("dd/MM/yyyy HH:mm", it.dateSec * 1000)
            (texts.getChildAt(1) as TextView).text =
                "${formatDuration(it.durationMs)} • ${Formatter.formatShortFileSize(ctx, it.size)} • $date"
            row.getChildAt(2).setOnClickListener { _ -> share(it) }

            thumb.tag = it.uri
            if (thumbs.containsKey(it.uri)) {
                thumb.setImageBitmap(thumbs[it.uri])
            } else {
                thumb.setImageDrawable(null)
                io.execute {
                    val bmp = try { contentResolver.loadThumbnail(it.uri, Size(192, 192), null) } catch (_: Exception) { null }
                    main.post {
                        thumbs[it.uri] = bmp
                        if (thumb.tag == it.uri) thumb.setImageBitmap(bmp)
                    }
                }
            }
            return row
        }
    }
}
