// What a people can do in each era, and the moods the whole world goes through.
// at: knowledge needed. cap: how many the same field feeds. army: strength of one soldier.
export const ERAS = [
  { name: 'Stone Age', at: 0, cap: 0.36, army: 0.5, boats: false, reach: 0.55 },
  { name: 'Bronze Age', at: 60, cap: 0.6, army: 1, boats: true, reach: 0.65 },
  { name: 'Iron Age', at: 150, cap: 0.85, army: 1.7, boats: true, reach: 0.78 },
  { name: 'Age of Castles', at: 280, cap: 1.25, army: 2.6, boats: true, reach: 0.9 },
  { name: 'Age of Sails', at: 450, cap: 1.8, army: 4.2, boats: true, reach: 1 },
  { name: 'Industrial Age', at: 700, cap: 3, army: 9, boats: true, reach: 1.25 },
  { name: 'Modern Age', at: 1050, cap: 4.8, army: 18, boats: true, reach: 1.6 },
];
export const LAST = ERAS.length - 1, STEAM = 5, MODERN = 6;
// temp shifts the climate (-1..1 scale), crop the harvest, sky the number of showers and storms.
export const AGES = {
  calm: { name: 'Age of Calm', temp: 0, crop: 1, tech: 1, sky: 1, storm: 0.6, beasts: 1, wrath: 0.5, note: 'Mild years. Peoples grow and quarrel in peace.' },
  sun: { name: 'Age of Sun', temp: 0.28, crop: 0.86, tech: 1.05, sky: 0.3, storm: 0.3, beasts: 0.95, wrath: 1, note: 'Heat and drought. Forests burn easily, snow retreats.' },
  rain: { name: 'Age of Rain', temp: -0.04, crop: 1.18, tech: 1, sky: 2.4, storm: 2, beasts: 1.15, wrath: 0.8, note: 'Full rivers, rich harvests and long storms.' },
  ice: { name: 'Age of Ice', temp: -0.42, crop: 0.62, tech: 0.95, sky: 1.2, storm: 0.6, beasts: 0.85, wrath: 0.6, note: 'Snow creeps down from the hills. The hungry go to war.' },
  ash: { name: 'Age of Ash', temp: -0.12, crop: 0.7, tech: 0.9, sky: 0.8, storm: 1.4, beasts: 0.8, wrath: 3, note: 'A dim bulb, restless ground and mountains that smoke.' },
  wonder: { name: 'Age of Wonder', temp: 0.03, crop: 1.08, tech: 1.5, sky: 1, storm: 0.5, beasts: 1.1, wrath: 0.4, note: 'Lights in the woods. New ideas come easily.' },
  beasts: { name: 'Age of Beasts', temp: 0.08, crop: 0.95, tech: 0.95, sky: 1.2, storm: 0.8, beasts: 1.9, wrath: 0.6, note: 'Herds swell and the hunters grow bold.' },
};
export const AGE_IDS = Object.keys(AGES);
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const seasonOf = (year) => Math.floor((year % 1) * 4) & 3;
// Warmth of the season on the same scale as the climate map.
export const seasonHeat = (year) => 0.13 * Math.sin(((year % 1) - 0.125) * Math.PI * 2);
export { HOURS as HOURS_PER_YEAR } from './calendar.js';
