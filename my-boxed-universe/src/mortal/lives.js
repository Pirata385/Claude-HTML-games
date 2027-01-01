// The lives a player has in one world: up to eight, each kept where it was left with everything it has, while one of them or the god
// is being played. Each is a page of the book (book.js: lives), and uid says which is which. Pure rules.
export const MOST = 8;
// All but the one that is being played now. m: whoever that is, or null for the god
export const others = (book, m = null) => book.lives.filter((q) => !m || q.uid !== m.uid);
// Is there no room for another one?
export const full = (book, m = null) => others(book, m).length + (m && !m.divine ? 1 : 0) >= MOST;
// A life is put down: in place of its older page, or as a new one.
export function keep(book, o) { const i = book.lives.findIndex((q) => q.uid === o.uid); if (i >= 0) book.lives[i] = o; else book.lives.push(o); return o; }
// It is over, or it went to another world.
export function drop(book, uid) { book.lives = book.lives.filter((q) => q.uid !== uid); }
