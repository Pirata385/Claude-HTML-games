// How long a year is. Everything that grows, ages, rules and dies is counted in years; a season lasts one day, or three in a
// box that was opened that way. Whoever lives in such a box grows exactly as old, and sees three times as many mornings.
// What people count in days (a field, a fleece, a letter on its way, coal in a furnace) takes as many days as anywhere.
// There is one box open at a time, so there is one calendar. The numbers change when a box is opened, and never while it is.
export const LONGEST = 3; // days in a season, at the most
export let LONG = 1, DAYS = 4, HOURS = 96, SECS = 5760, DAY = 1 / 4, HOUR = 1 / 96; // days in a season; days, hours and seconds in a year; a day and an hour in years
export const seasonDays = (n) => (n === LONGEST ? LONGEST : 1); // of whatever a file says
export function keepTime(n) { LONG = seasonDays(n); DAYS = 4 * LONG; HOURS = 24 * DAYS; SECS = HOURS * 60; DAY = 1 / DAYS; HOUR = 1 / HOURS; return LONG; }
// The number of the day, counted from the beginning of the world, and which day of its season it is: 1 to LONG
export const dayIn = (year) => Math.floor(year * DAYS), dayOfSeason = (year) => (((Math.floor(year * DAYS + 1e-9) % LONG) + LONG) % LONG) + 1;
