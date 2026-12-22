# Sigilo — Cofre de Texto

A text encryptor and decryptor in a single self-contained `index.html`. Sigilo turns a text into a map of stars with a cipher invented for this app, then locks it in a `.zip` with your password. The interface is in Portuguese. Everything runs in the browser; the page's security policy blocks all network access.

## How to use

1. **Encriptar:** write a text, or open or drop a `.txt` file (up to 5 MB). Choose a password. Sigilo downloads a `.zip`.
2. **Desencriptar:** choose the `.zip` and type the password. Sigilo shows the text and gives you the original `.txt`, byte for byte and with its original name.

A lost password can't be recovered.

## A Cifra do Planetário

| Step | What happens |
| --- | --- |
| Big Bang | The password and a random salt (PBKDF2-SHA-256, 300,000 rounds, then HKDF) create the starting position and speed of 7 planets and a "zodiac", a shuffled table of 256 signs. |
| Comet trip | Each byte passes twice through the zodiac, shifted by the light of the planets. The encrypted byte then pulls one planet off its orbit, so each letter changes everything after it. |
| Eclipse | When two planets align, two signs of the zodiac swap places and a planet starts moving backwards. |
| Black hole | Every byte moves to another place in the text. |
| Sky | Each byte becomes one of the 256 Braille characters, 64 per line. |

The full sequence is trip, black hole, trip backwards, black hole, trip. Changing one letter changes the whole sky. Random "cosmic dust" is added to the text, so the same text never gives the same result and its exact length is hidden.

## Security

- **The zip is the protection to rely on.** It uses the standard AES-256 (WinZip AE-2) with authentication. The Cifra do Planetário is an original design made for fun and has never been audited. It uses separately derived keys, so it doesn't weaken the AES layer.
- **The password is strengthened first.** The zip standard stretches passwords with only 1,000 rounds of SHA-1, which makes guessing cheap. Sigilo first runs the password through PBKDF2-SHA-256 (600,000 rounds, salted with the zip's own salt) and uses the result, in hexadecimal, as the zip password.
- **Use a long password anyway.** Strengthening makes each guess slower, but it doesn't save a common word or a date. Five or more randomly chosen words are a good choice.
- The `.zip` contains a single `ceu.txt` with the star map. The original file name is encrypted inside it, but the `.zip` itself is named after the original file; rename it if the name is private.

## Technical notes

- The `.zip` follows the AES standard, but other programs will reject your password, because the real zip password is the strengthened one. Open it in Sigilo.
- Files from the first version, which used the password directly, still open. So does a `ceu.txt` extracted from one of them.
- Files are handled as bytes. UTF-8, UTF-16 and Windows-1252 are recognised for display. A file edited in the app is saved as UTF-8.
- The page needs Web Crypto, so open it over `https`, on `localhost` or directly from disk.

## Tests

```
node --test sigilo/tests/core.test.mjs
```
