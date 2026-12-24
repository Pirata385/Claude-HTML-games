// Runs before the game, only inside the Android app.
(() => {
  // No "tap here for fullscreen" tip: the app is always fullscreen.
  for (const k of ['fullscreenEnabled', 'webkitFullscreenEnabled']) Object.defineProperty(document, k, { configurable: true, get: () => false });

  // A WebView cannot download a blob: hand exported boxes and creatures to the app to save.
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!window.AndroidApp || !this.download || !this.href.startsWith('blob:')) return click.call(this);
    const name = this.download;
    fetch(this.href).then((r) => r.blob()).then((blob) => {
      const reader = new FileReader();
      reader.onload = () => window.AndroidApp.save(name, reader.result.slice(reader.result.indexOf(',') + 1));
      reader.readAsDataURL(blob);
    });
  };

  // The Back button of the phone is Escape to the game; on the bench with nothing open it leaves the app.
  window.androidBack = () => {
    if (document.querySelector('.layer.menu') && !document.querySelector('.shade')) return false;
    for (const type of ['keydown', 'keyup']) document.body.dispatchEvent(new KeyboardEvent(type, { key: 'Escape', code: 'Escape', bubbles: true }));
    return true;
  };
})();
