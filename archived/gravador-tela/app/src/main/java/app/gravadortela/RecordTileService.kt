package app.gravadortela

import android.annotation.SuppressLint
import android.app.PendingIntent
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

/** Bloco das Configurações Rápidas: inicia ou para a gravação sem abrir o app. */
class RecordTileService : TileService() {

    override fun onStartListening() {
        super.onStartListening()
        update()
    }

    @SuppressLint("StartActivityAndCollapseDeprecated")
    override fun onClick() {
        super.onClick()
        if (RecorderState.status.active) {
            RecorderService.send(this, RecorderService.ACTION_STOP)
            return
        }
        val intent = ProjectionActivity.intent(this)
        if (Build.VERSION.SDK_INT >= 34) {
            startActivityAndCollapse(PendingIntent.getActivity(this, 0, intent, PendingIntent.FLAG_IMMUTABLE))
        } else {
            @Suppress("DEPRECATION") startActivityAndCollapse(intent)
        }
    }

    private fun update() {
        val tile = qsTile ?: return
        val active = RecorderState.status.active
        tile.state = if (active) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
        tile.label = if (active) "Parar gravação" else getString(R.string.tile_label)
        if (Build.VERSION.SDK_INT >= 30) {
            tile.stateDescription = when (RecorderState.status) {
                RecorderState.Status.RECORDING -> "Gravando"
                RecorderState.Status.PAUSED -> "Pausado"
                else -> null
            }
        }
        tile.updateTile()
    }
}
