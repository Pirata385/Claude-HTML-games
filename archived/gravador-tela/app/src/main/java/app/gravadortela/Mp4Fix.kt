package app.gravadortela

import android.util.Log
import java.io.FileDescriptor
import java.io.FileInputStream
import java.io.FileOutputStream
import java.nio.ByteBuffer
import java.nio.channels.FileChannel

/**
 * Ajustes no MP4 depois de fechado pelo MediaMuxer.
 *
 * Quando o vídeo muda de resolução no meio (rotação), o cabeçalho da trilha de vídeo ('tkhd') ainda
 * declara o tamanho do início. O player padrão do Android (MediaPlayer) usa esse tamanho para forçar
 * a proporção da imagem e espreme a parte na outra orientação. Com largura/altura 0 no 'tkhd'
 * (valor permitido: "sem tamanho de apresentação definido"), o player usa o tamanho real de cada
 * quadro e acompanha a troca de orientação.
 */
object Mp4Fix {
    private const val TAG = "Mp4Fix"
    private const val MAX_MOOV = 64L * 1024 * 1024

    /** Zera a largura/altura de apresentação da trilha de vídeo. Retorna true se alterou. */
    fun clearVideoDisplaySize(fd: FileDescriptor): Boolean {
        // Os streams não são fechados de propósito: fechar fecharia o descritor, que é de quem chamou.
        val input = FileInputStream(fd).channel
        val output = FileOutputStream(fd).channel
        return try {
            val size = input.size()
            var pos = 0L
            while (pos + 8 <= size) {
                val (boxSize, type, hdr) = readHeader(input, pos, size) ?: return false
                if (type == "moov") {
                    if (boxSize > MAX_MOOV) return false
                    val moov = ByteBuffer.allocate((boxSize - hdr).toInt())
                    readFully(input, moov, pos + hdr)
                    val rel = findVideoTkhdSizeOffset(moov) ?: return false
                    output.write(ByteBuffer.wrap(ByteArray(8)), pos + hdr + rel)
                    output.force(false)
                    return true
                }
                pos += boxSize
            }
            false
        } catch (e: Exception) {
            Log.w(TAG, "ajuste do tkhd", e)
            false
        }
    }

    private fun readHeader(ch: FileChannel, pos: Long, end: Long): Triple<Long, String, Int>? {
        val b = ByteBuffer.allocate(16)
        readFully(ch, b, pos, minOf(16L, end - pos).toInt())
        var size = b.getInt(0).toLong() and 0xffffffffL
        val type = String(ByteArray(4) { b.get(4 + it) }, Charsets.ISO_8859_1)
        var hdr = 8
        if (size == 1L) { size = b.getLong(8); hdr = 16 }
        if (size == 0L) size = end - pos
        if (size < hdr || pos + size > end) return null
        return Triple(size, type, hdr)
    }

    private fun readFully(ch: FileChannel, b: ByteBuffer, pos: Long, len: Int = b.remaining()) {
        b.limit(b.position() + len)
        var p = pos
        while (b.hasRemaining()) {
            val n = ch.read(b, p)
            if (n < 0) throw java.io.EOFException()
            p += n
        }
        b.flip()
    }

    /** Filhos de uma caixa dentro de [buf] entre [start] e [end]: (tipo, início do conteúdo, fim). */
    private fun children(buf: ByteBuffer, start: Int, end: Int): List<Triple<String, Int, Int>> {
        val out = ArrayList<Triple<String, Int, Int>>()
        var p = start
        while (p + 8 <= end) {
            var size = buf.getInt(p).toLong() and 0xffffffffL
            val type = String(ByteArray(4) { buf.get(p + 4 + it) }, Charsets.ISO_8859_1)
            var hdr = 8
            if (size == 1L) { size = buf.getLong(p + 8); hdr = 16 }
            if (size == 0L) size = (end - p).toLong()
            if (size < hdr || p + size > end) break
            out += Triple(type, p + hdr, (p + size).toInt())
            p += size.toInt()
        }
        return out
    }

    /** Posição (dentro do conteúdo do 'moov') dos campos largura/altura do 'tkhd' da trilha de vídeo. */
    private fun findVideoTkhdSizeOffset(moov: ByteBuffer): Int? {
        for ((type, s, e) in children(moov, 0, moov.limit())) {
            if (type != "trak") continue
            val kids = children(moov, s, e)
            val tkhd = kids.firstOrNull { it.first == "tkhd" } ?: continue
            val mdia = kids.firstOrNull { it.first == "mdia" } ?: continue
            val hdlr = children(moov, mdia.second, mdia.third).firstOrNull { it.first == "hdlr" } ?: continue
            val handler = String(ByteArray(4) { moov.get(hdlr.second + 8 + it) }, Charsets.ISO_8859_1)
            if (handler != "vide") continue
            val version = moov.get(tkhd.second).toInt()
            // versão/flags (4) + tempos e id (20 ou 32) + reservado (8) + camada, grupo, volume, reservado (8) + matriz (36)
            val off = tkhd.second + 4 + (if (version == 1) 32 else 20) + 8 + 8 + 36
            if (off + 8 > tkhd.third) return null
            return off
        }
        return null
    }
}
