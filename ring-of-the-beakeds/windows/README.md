# Ring of The Beakeds for Windows

A portable Windows program (`RingOfTheBeakeds-Portable-2.6.2.exe`, about 120 MB, 64-bit Windows 10 or 11) that runs the game in its own window, offline. It is the same game as the Android app (version 2.6.2): a small [Electron](https://www.electronjs.org/) wrapper around `../index.html`, `../js/` and `../music/`, which are copied in when it is built, so this folder holds no copy of the game.

## Playing

Double-click the `.exe`: no installer, nothing to set up. (A portable Electron program unpacks itself into a temporary folder each time it starts, so the first seconds take a moment.)

- **F11** switches full screen on and off. The app hides the game's full-screen buttons and its "All games" button (the game leaves them out when `window.RotbDesktop` is set, by `app/preload.js`; the web game still has them): closing the window quits.
- Saves live in the program's own storage (`%APPDATA%\Ring of The Beakeds`), in the same six slots as the web game, and stay put between runs and between versions. They are not shared with a browser or with the phone: carry one over with **Export** and **Import** (the disk button on the title screen), which use the usual Windows "save as" and "open" dialogs and the same `.rotb` files as the Android app.
- Renaming a bird and **Paste text…** open a small dialog (Electron has no `window.prompt`, so `app/main.js` adds one).
- Windows may show a blue "Windows protected your PC" (SmartScreen) page the first time, because the `.exe` is not code-signed: choose **More info**, then **Run anyway**.

## Build

Needs Node.js 18+ and internet the first time (it downloads Electron and the packaging tools). On Linux, macOS or Windows (Git Bash):

```
bash ring-of-the-beakeds/windows/build.sh
```

The `.exe` is written to `ring-of-the-beakeds/windows/build/` (that folder, and `node_modules/`, are ignored by git). Building on Linux needs no Wine: the program is not code-signed and has the stock Electron icon inside the `.exe` file (the game's rooster is used for the window and the taskbar).

## Releasing an update

Pull the latest game, raise `version` in `package.json` and in `app/package.json`, and run `build.sh`. Keep `ORIGIN` in `app/main.js` (`rotb://game`) as it is: a phone or a browser knows saved data by its origin, so changing it would leave the saves behind.

## Files

```
build.sh              stages app/ + the game and runs electron-builder
builder.json          electron-builder settings (portable target, x64)
package.json          the build tooling (electron, electron-builder)
app/main.js           the window: serves the game from rotb://game, F11, window.prompt dialog
app/preload.js        sets window.RotbDesktop and gives the page a window.prompt
app/prompt.html       the dialog's page (and prompt-preload.js)
app/package.json      the app's name and version
res/icon.png, icon.ico   the rooster icon (made from android/res/drawable-xxxhdpi/icon.png)
```
