// The periodic table: all 118 elements with real (rounded) data.
// Columns: symbol name atomic-mass Pauling-electronegativity melting-K boiling-K density-g/cm3
//          crustal-abundance-ppm covalent-radius-pm
// 0 means "unknown / not applicable" (noble gases have no Pauling value; superheavies are estimates).
(function (root) {
  const PR = root.PR = root.PR || {};
  const DATA = `
H Hydrogen 1.008 2.20 14.01 20.28 0.00009 1400 31
He Helium 4.0026 0 0.95 4.22 0.00018 0.008 28
Li Lithium 6.94 0.98 453.7 1615 0.534 20 128
Be Beryllium 9.012 1.57 1560 2742 1.85 2.8 96
B Boron 10.81 2.04 2349 4200 2.34 10 84
C Carbon 12.011 2.55 3823 4098 2.267 200 76
N Nitrogen 14.007 3.04 63.15 77.36 0.00125 19 71
O Oxygen 15.999 3.44 54.36 90.2 0.00143 461000 66
F Fluorine 18.998 3.98 53.53 85.03 0.0017 585 57
Ne Neon 20.18 0 24.56 27.07 0.0009 0.005 58
Na Sodium 22.99 0.93 370.9 1156 0.971 23600 166
Mg Magnesium 24.305 1.31 923 1363 1.738 23300 141
Al Aluminium 26.982 1.61 933.5 2792 2.70 82300 121
Si Silicon 28.085 1.90 1687 3538 2.329 282000 111
P Phosphorus 30.974 2.19 317.3 550 1.823 1050 107
S Sulfur 32.06 2.58 388.4 717.8 2.07 350 105
Cl Chlorine 35.45 3.16 171.6 239.1 0.0032 145 102
Ar Argon 39.95 0 83.8 87.3 0.00178 3.5 106
K Potassium 39.098 0.82 336.5 1032 0.862 20900 203
Ca Calcium 40.078 1.00 1115 1757 1.54 41500 176
Sc Scandium 44.956 1.36 1814 3109 2.985 22 170
Ti Titanium 47.867 1.54 1941 3560 4.506 5650 160
V Vanadium 50.942 1.63 2183 3680 6.0 120 153
Cr Chromium 51.996 1.66 2180 2944 7.19 102 139
Mn Manganese 54.938 1.55 1519 2334 7.21 950 139
Fe Iron 55.845 1.83 1811 3134 7.874 56300 132
Co Cobalt 58.933 1.88 1768 3200 8.90 25 126
Ni Nickel 58.693 1.91 1728 3186 8.908 84 124
Cu Copper 63.546 1.90 1357.8 2835 8.96 60 132
Zn Zinc 65.38 1.65 692.7 1180 7.14 70 122
Ga Gallium 69.723 1.81 302.9 2673 5.91 19 122
Ge Germanium 72.63 2.01 1211 3106 5.323 1.5 120
As Arsenic 74.922 2.18 1090 887 5.727 1.8 119
Se Selenium 78.971 2.55 494 958 4.81 0.05 120
Br Bromine 79.904 2.96 265.8 332 3.10 2.4 120
Kr Krypton 83.798 3.00 115.8 119.9 0.00375 0.0001 116
Rb Rubidium 85.468 0.82 312.5 961 1.532 90 220
Sr Strontium 87.62 0.95 1050 1655 2.64 370 195
Y Yttrium 88.906 1.22 1799 3609 4.472 33 190
Zr Zirconium 91.224 1.33 2128 4682 6.52 165 175
Nb Niobium 92.906 1.60 2750 5017 8.57 20 164
Mo Molybdenum 95.95 2.16 2896 4912 10.28 1.2 154
Tc Technetium 98 1.90 2430 4538 11.0 0 147
Ru Ruthenium 101.07 2.20 2607 4423 12.45 0.001 146
Rh Rhodium 102.91 2.28 2237 3968 12.41 0.001 142
Pd Palladium 106.42 2.20 1828 3236 12.02 0.015 139
Ag Silver 107.87 1.93 1234.9 2435 10.49 0.075 145
Cd Cadmium 112.41 1.69 594.2 1040 8.65 0.15 144
In Indium 114.82 1.78 429.7 2345 7.31 0.25 142
Sn Tin 118.71 1.96 505.1 2875 7.265 2.3 139
Sb Antimony 121.76 2.05 903.8 1860 6.697 0.2 139
Te Tellurium 127.6 2.10 722.7 1261 6.24 0.001 138
I Iodine 126.9 2.66 386.9 457.4 4.93 0.45 139
Xe Xenon 131.29 2.60 161.4 165.1 0.0059 0.00003 140
Cs Caesium 132.91 0.79 301.6 944 1.93 3 244
Ba Barium 137.33 0.89 1000 2170 3.51 425 215
La Lanthanum 138.91 1.10 1193 3737 6.162 39 207
Ce Cerium 140.12 1.12 1068 3716 6.77 66.5 204
Pr Praseodymium 140.91 1.13 1208 3793 6.77 9.2 203
Nd Neodymium 144.24 1.14 1297 3347 7.01 41.5 201
Pm Promethium 145 1.13 1315 3273 7.26 0 199
Sm Samarium 150.36 1.17 1345 2067 7.52 7 198
Eu Europium 151.96 1.20 1099 1802 5.244 2 198
Gd Gadolinium 157.25 1.20 1585 3546 7.90 6.2 196
Tb Terbium 158.93 1.20 1629 3503 8.23 1.2 194
Dy Dysprosium 162.5 1.22 1680 2840 8.54 5.2 192
Ho Holmium 164.93 1.23 1734 2993 8.79 1.3 192
Er Erbium 167.26 1.24 1802 3141 9.066 3.5 189
Tm Thulium 168.93 1.25 1818 2223 9.32 0.52 190
Yb Ytterbium 173.05 1.10 1097 1469 6.90 3.2 187
Lu Lutetium 174.97 1.27 1925 3675 9.84 0.8 187
Hf Hafnium 178.49 1.30 2506 4876 13.31 3 175
Ta Tantalum 180.95 1.50 3290 5731 16.69 2 170
W Tungsten 183.84 2.36 3695 5828 19.25 1.25 162
Re Rhenium 186.21 1.90 3459 5869 21.02 0.0007 151
Os Osmium 190.23 2.20 3306 5285 22.59 0.0015 144
Ir Iridium 192.22 2.20 2719 4701 22.56 0.001 141
Pt Platinum 195.08 2.28 2041.4 4098 21.45 0.005 136
Au Gold 196.97 2.54 1337.3 3129 19.3 0.004 136
Hg Mercury 200.59 2.00 234.3 629.9 13.53 0.085 132
Tl Thallium 204.38 1.62 577 1746 11.85 0.85 145
Pb Lead 207.2 1.87 600.6 2022 11.34 14 146
Bi Bismuth 208.98 2.02 544.7 1837 9.78 0.0085 148
Po Polonium 209 2.00 527 1235 9.20 0 140
At Astatine 210 2.20 575 610 6.4 0 150
Rn Radon 222 2.20 202 211.3 0.00973 0 150
Fr Francium 223 0.79 300 950 1.87 0 260
Ra Radium 226 0.90 973 2010 5.5 0.0000009 221
Ac Actinium 227 1.10 1323 3471 10.07 0 215
Th Thorium 232.04 1.30 2023 5061 11.72 9.6 206
Pa Protactinium 231.04 1.50 1841 4300 15.37 0.0000014 200
U Uranium 238.03 1.38 1405.3 4404 19.1 2.7 196
Np Neptunium 237 1.36 917 4273 20.45 0 190
Pu Plutonium 244 1.28 912.5 3501 19.82 0 187
Am Americium 243 1.13 1449 2880 13.67 0 180
Cm Curium 247 1.28 1613 3383 13.51 0 169
Bk Berkelium 247 1.30 1259 2900 14.78 0 168
Cf Californium 251 1.30 1173 1743 15.1 0 168
Es Einsteinium 252 1.30 1133 1269 8.84 0 165
Fm Fermium 257 1.30 1800 0 9.7 0 167
Md Mendelevium 258 1.30 1100 0 10.3 0 173
No Nobelium 259 1.30 1100 0 9.9 0 176
Lr Lawrencium 266 1.30 1900 0 15.6 0 161
Rf Rutherfordium 267 0 2400 5800 23.2 0 157
Db Dubnium 268 0 0 0 29.3 0 149
Sg Seaborgium 269 0 0 0 35.0 0 143
Bh Bohrium 270 0 0 0 37.1 0 141
Hs Hassium 277 0 0 0 41.0 0 134
Mt Meitnerium 278 0 0 0 37.4 0 129
Ds Darmstadtium 281 0 0 0 34.8 0 128
Rg Roentgenium 282 0 0 0 28.7 0 121
Cn Copernicium 285 0 283 340 14.0 0 122
Nh Nihonium 286 0 700 1430 16.0 0 136
Fl Flerovium 289 0 284 0 11.4 0 143
Mc Moscovium 290 0 670 1400 13.5 0 162
Lv Livermorium 293 0 700 1100 12.9 0 175
Ts Tennessine 294 0 700 883 7.2 0 165
Og Oganesson 294 0 325 450 7.2 0 157`;

  // Log10 solar-photosphere abundances (H = 12), Asplund et al. 2009, for the light elements that
  // build planets. Heavier ones are estimated from crustal abundance below.
  const SOLAR = { H: 12, He: 10.93, Li: 1.05, Be: 1.38, B: 2.7, C: 8.43, N: 7.83, O: 8.69, F: 4.56, Ne: 7.93,
    Na: 6.24, Mg: 7.6, Al: 6.45, Si: 7.51, P: 5.41, S: 7.12, Cl: 5.5, Ar: 6.4, K: 5.03, Ca: 6.34, Sc: 3.15,
    Ti: 4.95, V: 3.93, Cr: 5.64, Mn: 5.43, Fe: 7.5, Co: 4.99, Ni: 6.22, Cu: 4.19, Zn: 4.56 };

  // Homonuclear single-bond energies D(A–A) in kJ/mol where they are measured; used by Pauling's rule.
  const HOMO = { H: 436, Li: 105, B: 293, C: 346, N: 167, O: 142, F: 155, Na: 72, Si: 222, P: 201, S: 226,
    Cl: 242, K: 53, Ge: 188, As: 146, Se: 172, Br: 193, Rb: 49, Sn: 146, Sb: 121, Te: 126, I: 151, Cs: 44,
    Fe: 118, Cu: 201, Ag: 163, Au: 226, Zn: 30, Mg: 30, Ca: 30, Hg: 8, Pb: 86, Bi: 200, Ga: 113, Al: 133,
    Ni: 204, Co: 167, Mn: 42, Cr: 152, Ti: 118, V: 242, Mo: 436, W: 666, Pt: 307, Pd: 136, Be: 59 };

  // Standard periodic-table position from Z.
  function position(Z) {
    const starts = [1, 3, 11, 19, 37, 55, 87, 119];
    let period = 1;
    while (period < 7 && Z >= starts[period]) period++;
    const i = Z - starts[period - 1];
    let group = 0, fblock = false;
    if (period === 1) group = Z === 1 ? 1 : 18;
    else if (period <= 3) group = i < 2 ? i + 1 : i + 11;
    else if (period <= 5) group = i + 1;
    else { // 6 and 7 with f-block
      if (i < 2) group = i + 1;
      else if (i < 17) { group = 3; fblock = true; } // La..Lu / Ac..Lr
      else group = i - 14 + 1;
    }
    return { period, group, fblock, fIndex: fblock ? i - 2 : -1 };
  }

  function category(Z, g, fblock) {
    if (fblock) return Z < 87 ? 'lanthanide' : 'actinide';
    if (g === 18) return 'noble gas';
    if (Z === 1 || [6, 7, 8, 15, 16, 34].includes(Z)) return 'nonmetal';
    if ([9, 17, 35, 53, 85, 117].includes(Z)) return 'halogen';
    if (g === 1) return 'alkali metal';
    if (g === 2) return 'alkaline earth';
    if ([5, 14, 32, 33, 51, 52].includes(Z)) return 'metalloid';
    if (g >= 3 && g <= 12) return 'transition metal';
    return 'post-transition metal';
  }

  // Valence electrons and the usual number of bonds an atom forms.
  function valence(g, fblock) {
    if (fblock) return { ve: 3, bonds: 3 };
    if (g <= 2) return { ve: g, bonds: g };
    if (g <= 12) return { ve: g, bonds: g <= 4 ? g : g >= 11 ? (g === 11 ? 1 : 2) : 3 };
    const ve = g - 10;
    return { ve, bonds: g === 18 ? 0 : g === 13 ? 3 : g === 14 ? 4 : 18 - g };
  }

  const CAT_COLOR = { 'nonmetal': '#7ec850', 'noble gas': '#c06cf0', 'alkali metal': '#e8664a', 'alkaline earth': '#f0a04a',
    'transition metal': '#d9b26a', 'post-transition metal': '#8fa9b8', 'metalloid': '#58b8a8', 'halogen': '#e6e25a',
    'lanthanide': '#e58ab8', 'actinide': '#c46a8a' };
  // CPK-ish colours for the molecular view.
  const CPK = { H: '#f4f4f4', C: '#3c3c44', N: '#3b5de0', O: '#e8432e', F: '#8fe060', Cl: '#3fd04a', Br: '#9a2a1a',
    I: '#7a2aa0', S: '#f2d23a', P: '#f08a20', Na: '#ab5cf2', K: '#8f40d4', Mg: '#4ae04a', Ca: '#4a8a4a', Fe: '#e07a30',
    Si: '#d8b898', Al: '#bfa6a6', Zn: '#7d80b0', Cu: '#c88033', He: '#d9ffff', Ne: '#b3e3f5', Ar: '#80d1e3', Ni: '#50d050' };

  const ELEMENTS = [];
  const BY_SYMBOL = {};
  DATA.trim().split('\n').forEach((line, idx) => {
    const p = line.trim().split(/\s+/);
    const Z = idx + 1;
    const pos = position(Z);
    const cat = category(Z, pos.group, pos.fblock);
    const v = valence(pos.group, pos.fblock);
    const el = {
      Z, sym: p[0], name: p[1], mass: +p[2], chi: +p[3], mp: +p[4], bp: +p[5], density: +p[6],
      crust: +p[7], rcov: +p[8], period: pos.period, group: pos.group, fblock: pos.fblock, fIndex: pos.fIndex,
      category: cat, ve: v.ve, maxBonds: v.bonds,
      metal: !['nonmetal', 'noble gas', 'halogen', 'metalloid'].includes(cat),
      radioactive: Z === 43 || Z === 61 || Z >= 84,
      estimated: Z >= 100,
    };
    el.solar = SOLAR[el.sym] !== undefined ? SOLAR[el.sym]
      : (el.crust > 0 ? Math.log10(el.crust) - 1.6 : (el.radioactive ? -3 : -1));
    // Homonuclear bond energy: measured where known, else estimated from cohesion (boiling point).
    el.dHomo = HOMO[el.sym] !== undefined ? HOMO[el.sym]
      : (el.category === 'noble gas' ? 0 : PR_clamp((el.bp || 1500) * 0.04, 15, 300));
    el.color = CPK[el.sym] || CAT_COLOR[cat];
    el.catColor = CAT_COLOR[cat];
    ELEMENTS.push(el);
    BY_SYMBOL[el.sym] = el;
  });
  function PR_clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  PR.ELEMENTS = ELEMENTS;
  PR.EL = BY_SYMBOL;
  PR.CAT_COLOR = CAT_COLOR;
  PR.elIndex = (sym) => BY_SYMBOL[sym].Z - 1;
})(typeof window !== 'undefined' ? window : globalThis);
