// What worlds and stars are made of. Every result says whether it was measured or is an estimate.
export const EL = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U'.split(' ');
export function cellOf(i) { const Z = i + 1; if (Z <= 2) return [Z === 1 ? 0 : 17, 0]; if (Z <= 10) return [Z < 5 ? Z - 3 : Z + 7, 1]; if (Z <= 18) return [Z < 13 ? Z - 11 : Z - 1, 2]; if (Z <= 36) return [Z - 19, 3]; if (Z <= 54) return [Z - 37, 4]; if (Z <= 56) return [Z - 55, 5]; if (Z <= 71) return [Z - 57 + 2.5, 7.3]; if (Z <= 86) return [Z - 69, 5]; if (Z <= 88) return [Z - 87, 6]; return [Z - 89 + 2.5, 8.3]; }
export const NAMES = { H: 'Hydrogen', He: 'Helium', C: 'Carbon', N: 'Nitrogen', O: 'Oxygen', Ne: 'Neon', Na: 'Sodium', Mg: 'Magnesium', Al: 'Aluminum', Si: 'Silicon', S: 'Sulfur', Cl: 'Chlorine', Ar: 'Argon', K: 'Potassium', Ca: 'Calcium', Ti: 'Titanium', Fe: 'Iron', Ni: 'Nickel', Cr: 'Chromium', Mn: 'Manganese', H2: 'Hydrogen', N2: 'Nitrogen', O2: 'Oxygen', H2O: 'Water', CO2: 'Carbon dioxide', CO: 'Carbon monoxide', CH4: 'Methane', NH3: 'Ammonia', SO2: 'Sulfur dioxide', H2S: 'Hydrogen sulfide', SiO: 'Silicon monoxide', SiO2: 'Quartz', NaCl: 'Salt', TiO: 'Titanium oxide', C2H6: 'Ethane', S8: 'Sulfur', Na2CO3: 'Carbonate salt', H2SO4: 'Sulfuric acid', VO: 'Vanadium oxide', V: 'Vanadium' };
export const atoms = f => [...f.matchAll(/([A-Z][a-z]?)\d*/g)].map(m => m[1]).filter(a => EL.includes(a));
const L = s => s.split(' ').map(q => { const [k, v] = q.split(':'); return [k, v === undefined ? null : +v]; });
const icy = 'H2O', bas = 'O:43 Si:22 Fe:10 Mg:8 Al:7 Ca:6 S:1';
// air: percent by volume. ground: percent by weight. No number = detected, amount unknown.
const K = {
  Mercury: ['', 'O:42 Si:25 Mg:12 Al:7 Ca:5 S:2.3 Fe:1.5 Na:3'], Venus: ['CO2:96.5 N2:3.5 SO2:0.015', 'O:43 Si:21 Al:8 Fe:7 Mg:7 Ca:5 K:3'], Earth: ['N2:78 O2:21 Ar:0.93 CO2:0.043', 'O:46 Si:28 Al:8 Fe:5.6 Ca:4 Na:2.4 Mg:2.3 K:2'], Moon: ['', 'O:43 Si:21 Al:10 Ca:9 Fe:9 Mg:6 Ti:1.5'],
  Mars: ['CO2:95 N2:2.6 Ar:1.9 O2:0.17 CO:0.06', 'O:43 Si:21 Fe:14 Mg:5 Al:5 Ca:4.5 S:2.5 Cl:0.7'], Jupiter: ['H2:90 He:10 CH4:0.3 NH3:0.03', ''], Saturn: ['H2:96 He:3.3 CH4:0.45 NH3:0.012', ''], Uranus: ['H2:83 He:15 CH4:2.3', ''], Neptune: ['H2:80 He:19 CH4:1.5', ''],
  Titan: ['N2:95 CH4:4.9 H2:0.1', 'H2O CH4 C2H6'], Io: ['SO2 NaCl SO', 'S8 SO2 O Si Mg Fe'], Europa: ['', 'H2O NaCl H2SO4 CO2'], Ganymede: ['', 'H2O CO2 O2'], Callisto: ['', 'H2O CO2'], Enceladus: ['', 'H2O H2 CO2 CH4 NH3 NaCl'], Triton: ['N2 CH4 CO', 'N2 CH4 CO CO2 H2O'], Pluto: ['N2:99 CH4:0.5 CO:0.05', 'N2 CH4 CO H2O'], Charon: ['', 'H2O NH3'], Ceres: ['', 'H2O Na2CO3 NH3 Mg Fe C'], Vesta: ['', 'O Si Fe Mg Ca Al'],
  Eros: ['', 'O Si Mg Fe Al Ca'], Itokawa: ['', 'O Si Mg Fe'], Ryugu: ['', 'O Si Fe Mg C H S'], Bennu: ['', 'O Si Fe Mg C N S'], Arrokoth: ['', 'H2O C'],
};
for (const n of ['Mimas', 'Tethys', 'Dione', 'Rhea', 'Iapetus', 'Phoebe', 'Miranda', 'Ariel', 'Umbriel', 'Titania', 'Oberon']) K[n] = ['', icy];
// Published detections in planets of other stars
const D = { 'WASP-39 b': 'H2O CO2 CO SO2 Na K', 'HD 189733 A b': 'H2O CO2 CO H2S Na', 'HD 209458 b': 'H2O CO Na H', 'K2-18 b': 'CH4 CO2', 'WASP-121 b': 'H2O CO SiO CH4 Fe Mg', 'WASP-76 b': 'Fe Na Ca', 'WASP-107 b': 'H2O CO2 CO SO2 CH4 NH3 He', 'WASP-96 b': 'H2O Na', 'WASP-17 b': 'H2O SiO2', 'WASP-69 b': 'He H2O Na', 'HAT-P-11 b': 'H2O He', 'WASP-18 b': 'H2O', 'HR 8799 b': 'H2O CO CH4', 'HR 8799 c': 'H2O CO CO2', 'HR 8799 d': 'CO CO2', 'HR 8799 e': 'CO CO2 H2O', 'beta Pic b': 'H2O CO', 'Gliese 3470 b': 'H2O SO2 CH4 CO2', 'WASP-43 b': 'H2O', 'TOI-270 d': 'CH4 CO2', 'Gliese 436 b': 'H' };
const NOAIR = ['TRAPPIST-1 b', 'TRAPPIST-1 c'];
export function planetScan(b, feh) {
  const out = { air: [], ground: [], airS: 'est', groundS: 'est', none: false };
  const k = !b.sys || b.sys.sol ? K[b.n] : null;
  if (b.sys?.sol) { if (k) { out.air = L(k[0]).filter(x => x[0]); out.ground = L(k[1]).filter(x => x[0]); out.airS = out.groundS = 'ok'; out.none = !k[0] && b.kind !== 'gas'; } else { out.ground = L('O Si Fe Mg'); out.none = true; out.airS = 'ok'; } return out; }
  const g = b.kind === 'gas', T = b.T, RE = b.R / 6371000, rho = b.M / (4 / 3 * Math.PI * b.R ** 3), det = b.real && D[b.n];
  if (det) { out.air = L(det); out.airS = 'ok'; } else if (b.real && NOAIR.includes(b.n)) { out.none = true; out.airS = 'ok'; }
  else if (g) { const nep = RE < 6; out.air = nep ? [['H2', 80], ['He', 17]] : [['H2', 86], ['He', 13]]; out.air.push(...(T > 1900 ? [['H2O'], ['CO'], ['Na'], ['K'], ['Fe'], ['TiO']] : T > 1000 ? [['H2O'], ['CO'], ['Na'], ['K']] : T > 300 ? [['H2O'], ['CH4'], ['CO2']] : [['CH4'], ['NH3']]).map(x => [x[0], null])); }
  else if (b.atm) out.air = b.sea !== undefined ? L('N2 H2O CO2') : T < 190 ? L('N2 CH4') : L('CO2 N2'); else { out.none = true; }
  if (!g) { const m = 10 ** (feh || 0), fe = Math.min(45, Math.max(4, (T > 1000 ? 12 : 9) * m * Math.max(.6, Math.min(2.2, rho / 5500)))), s = (100 - fe) / 91; out.ground = T < 190 ? [['H2O', null], ['O', null], ['Si', null], ['Mg', null]] : [['O', 44 * s], ['Si', 22 * s], ['Fe', fe], ['Mg', 13 * s], ['Al', 4 * s], ['Ca', 4 * s], ['S', 1.5 * s]].map(([a, v]) => [a, +v.toPrecision(2)]); }
  const M = b.est || []; if (b.real && !M.includes('size') && !M.includes('mass')) { const w = b.M / 5.9722e24, rk = w ** .27; out.bulk = g ? 'gas' : RE < rk * .93 ? 'iron' : RE < rk * 1.12 ? 'rock' : 'ice'; }
  return out;
}
// Lines you would see in the star's rainbow: element, wavelength nm, peak temperature, width of that peak
const LINES = [['H', 656.3, 9500, .42], ['H', 486.1, 9500, .42], ['H', 434.0, 9500, .42], ['H', 410.2, 9500, .42], ['He', 587.6, 22000, .32], ['He', 447.1, 22000, .32], ['He', 468.6, 38000, .25], ['Ca', 393.4, 5200, .42], ['Ca', 396.8, 5200, .42], ['Ca', 422.7, 3900, .3], ['Na', 589.0, 4000, .42], ['Na', 589.6, 4000, .42], ['Mg', 517.3, 4700, .38], ['Mg', 518.4, 4700, .38], ['Fe', 527.0, 5000, .4], ['Fe', 438.4, 5000, .4], ['Fe', 495.8, 5000, .4], ['Fe', 540.6, 4800, .4], ['TiO', 616, 3000, .24], ['TiO', 665, 3000, .24], ['TiO', 705, 3000, .24], ['Si', 412.8, 13000, .25]];
export function starScan(ph, feh, sun, ci) {
  const T = ph.T, wd = ph.R < .05, m = 10 ** (feh ?? 0), w = wd ? [['H', null]] : [['H', 73.8], ['He', 24.9], ['O', .57], ['C', .24], ['Ne', .13], ['Fe', .13], ['N', .069], ['Si', .067], ['Mg', .071], ['S', .031]];
  const sc = w.map(([a, v]) => [a, v === null ? null : +(a === 'H' || a === 'He' ? v : v * m).toPrecision(2)]);
  const lines = LINES.map(([a, l, t, s]) => [a, l, Math.exp(-((Math.log(T / t) / s) ** 2)) * (wd && a !== 'H' ? 0 : a === 'H' || a === 'He' ? 1 : Math.min(1.25, m ** .5))]).filter(x => x[2] > .06);
  return { star: sc, lines, state: sun ? 'ok' : feh != null ? 'fe' : 'est', feh, T, seen: [...new Set(lines.filter(x => x[2] > .3).flatMap(x => atoms(x[0])))] };
}
export const wlRGB = l => { let r = 0, g = 0, b = 0; if (l < 440) { r = (440 - l) / 60; b = 1; } else if (l < 490) { g = (l - 440) / 50; b = 1; } else if (l < 510) { g = 1; b = (510 - l) / 20; } else if (l < 580) { r = (l - 510) / 70; g = 1; } else if (l < 645) { r = 1; g = (645 - l) / 65; } else r = 1; const f = l < 420 ? .35 + .65 * (l - 380) / 40 : l > 680 ? .3 + .7 * (730 - l) / 50 : 1; return [r, g, b].map(v => Math.round(255 * Math.max(0, v * f) ** .8)); };
