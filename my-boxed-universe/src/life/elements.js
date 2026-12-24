// The eight elements that dragons, and those who carry their blood, are born to. c: colour of its light, breath: what comes
// out of a dragon's mouth. The six wells of the land (mortal/magic.js) are something else.
export const AFFINITY = {
  air: { n: 'Air', c: [206, 232, 240], breath: 'gale' }, water: { n: 'Water', c: [70, 170, 226], breath: 'flood' }, plant: { n: 'Plants', c: [120, 206, 84], breath: 'thorns' }, earth: { n: 'Earth', c: [196, 140, 84], breath: 'gravel' }, fire: { n: 'Fire', c: [255, 132, 48], breath: 'fire' },
  light: { n: 'Light', c: [255, 238, 176], breath: 'beam' }, shadow: { n: 'Shadow', c: [122, 78, 190], breath: 'dark' }, plasma: { n: 'Plasma', c: [232, 110, 255], breath: 'arc' },
};
export const ELS = Object.keys(AFFINITY);
// Extremely rare. Whoever has one of them has no other, and it rules the colours of the dragon, whatever its body.
export const RULING = ['light', 'shadow', 'plasma'], COMMON = ELS.filter((e) => !RULING.includes(e));
