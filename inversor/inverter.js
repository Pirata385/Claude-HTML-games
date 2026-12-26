/* Colour and light inversion, shared by the page and the Node tests.
 *
 * For each pixel let k = max(r,g,b) + min(r,g,b) (twice the HSL lightness).
 *   luz: c + 255 - k   flips lightness, keeps hue and chroma
 *   cor: k - c         flips hue to its complement, keeps lightness
 * Both stay inside 0..255 (no clipping), each undoes itself, and together
 * they equal the plain negative 255 - c.
 */
(function (root) {
  function invertPixels(data, { cor = false, luz = false } = {}) {
    const out = new Uint8ClampedArray(data);
    if (!cor && !luz) return out;
    for (let i = 0; i < out.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const k = Math.max(r, g, b) + Math.min(r, g, b);
      for (let c = 0; c < 3; c++) {
        const v = data[i + c];
        out[i + c] = cor && luz ? 255 - v : cor ? k - v : v + 255 - k;
      }
    }
    return out;
  }

  // Scale (width, height) down, if needed, so it has at most maxPixels pixels.
  function fitSize(width, height, maxPixels) {
    const scale = Math.min(1, Math.sqrt(maxPixels / (width * height)));
    return { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) };
  }

  const api = { invertPixels, fitSize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Inverter = api;
})(this);
