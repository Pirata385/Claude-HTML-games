# Windows version

A portable `.exe`: the built game inside a small Electron shell. It needs no installation and no internet.

## Build

From this folder, with Node 22 or newer (works on Windows and Linux):

```
npm install
npm run dist      -> release/My-Boxed-Universe-<version>.exe
```

It packs `../dist`, so after a change in `../src` run `npm run build` in the game folder first. The version in `package.json` has to match the game's.

`npm start` runs the same shell without packing it.

## Notes

- Saves are kept in `%APPDATA%\My Boxed Universe`, so the `.exe` can be moved or replaced without losing them.
- F11 switches full screen, as do the game's own buttons.
- The `.exe` is not signed. Windows SmartScreen may warn on the first start: "More info", then "Run anyway".
- The `.exe` is not committed because of its size.
