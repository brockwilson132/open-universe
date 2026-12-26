// The real solar system: orbits (JPL approximate elements), poles, sizes, moons, spacecraft and places to stand.
import { PLACES } from './places.js';
import { MORE } from './mapdata.js';
export const AU = 149597870700, PC = 3.0856775814913673e16, LY = 9.4607304725808e15, G = 6.6743e-11, D = Math.PI / 180;
export const ME = 5.9722e24, RE = 6371000, MJ = 1.89813e27, RJ = 69911000, RS = 695700000, MS = 1.98847e30;
const el = (a, e, i, L, w, O, r) => ({ a, e, i, L, w, O, r });
const atm = (H, tR, tM, o = {}) => ({ H, tR, tM, g: .76, ...o });
// atmosphere: scale height (m), vertical optical depth per colour, haze depth, sky boost
const earthAir = atm(8500, [.046, .108, .265], .05, { p: 1 }), marsAir = atm(11100, [.010, .014, .018], .34, { mie: [1.0, .72, .46], g: .62, p: .006 }), venusAir = atm(15900, [.05, .07, .09], 1.3, { mie: [1, .74, .36], g: .45, p: 92 }), titanAir = atm(21000, [.03, .035, .03], 1.7, { mie: [1, .62, .22], g: .4, p: 1.45 });
const gas = (H, t, m) => atm(H, t, .06, { mie: m, thin: 1 });
// name, parent, R km, mass kg, tex, kind, extra
export const BODIES = [
  { n: 'Mercury', R: 2439.7, M: 3.3011e23, T: 440, kind: 'rock', dem: 'mercury', crater: .55, tint: [1, .96, .9], el: el(.38709927, .20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, [.00000037, .00001906, -.00594749, 149472.67411175, .16047689, -.12534081]), pole: [281.01, 61.41, 329.55, 6.1385025] },
  { n: 'Venus', R: 6051.8, M: 4.8675e24, T: 737, kind: 'rock', dem: 'venus', rough: .8, atm: venusAir, clouds: 'venus-clouds', cloudH: 60000, cloudA: 1, tint: [1, .82, .6], el: el(.72333566, .00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, [.0000039, -.00004107, -.0007889, 58517.81538729, .00268329, -.27769418]), pole: [272.76, 67.16, 160.2, -1.4813688] },
  { n: 'Earth', R: 6371, M: 5.9722e24, T: 288, kind: 'rock', dem: 'earth', sea: 0, demAt: 'dem/earth.hgz', rugged: 'dem/earth_r.bin', rough: .85, atm: earthAir, clouds: 'earth_clouds', cloudH: 9000, cloudA: .92, night: 'earth_night', el: el(1.00000261, .01671123, -.00001531, 100.46457166, 102.93768193, 0, [.00000562, -.00004392, -.01294668, 35999.37244981, .32327364, 0]), pole: [0, 90, 190.147, 360.9856235] },
  { n: 'Moon', p: 'Earth', R: 1737.4, M: 7.342e22, T: 220, kind: 'rock', dem: 'moon', crater: .95, tint: [1.45, 1.42, 1.38], luna: 1, a: 384400, P: 27.321661 },
  { n: 'Mars', R: 3389.5, M: 6.4171e23, T: 210, kind: 'rock', dem: 'mars', crater: .28, atm: marsAir, tint: [1.08, .95, .85], el: el(1.52371034, .0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, [.00001847, .00007882, -.00813131, 19140.30268499, .44441088, -.29257343]), pole: [317.68, 52.89, 176.63, 350.89198226] },
  { n: 'Phobos', p: 'Mars', R: 11.2, M: 1.066e16, T: 233, kind: 'lump', crater: .6, a: 9376, P: .31891 },
  { n: 'Deimos', p: 'Mars', R: 6.2, M: 1.476e15, T: 233, kind: 'lump', crater: .4, a: 23463, P: 1.26244 },
  { n: 'Vesta', R: 262.7, M: 2.59e20, T: 170, kind: 'lump', lumpy: .25, crater: .7, el: el(2.3617, .0887, 7.142, 0, 0, 103.81, [0, 0, 0, 9918.6, 0, 0]), M0: [20.86, 151.2], pole: [309, 42, 285, 1617.333] },
  { n: 'Ceres', R: 469.7, M: 9.3835e20, T: 168, kind: 'rock', dem: 'ceres', crater: .6, el: el(2.7675, .0785, 10.59, 0, 0, 80.3, [0, 0, 0, 7820, 0, 0]), M0: [77.37, 73.6], pole: [291.4, 66.8, 170.6, 952.1532] },
  { n: 'Eros', R: 8.42, M: 6.687e15, T: 227, kind: 'lump', crater: .5, el: el(1.4583, .2227, 10.83, 0, 0, 304.3, [0, 0, 0, 20442, 0, 0]), M0: [320, 178.8], pole: [11.4, 17.2, 326, 1639.4] },
  { n: 'Itokawa', R: .165, M: 3.51e10, T: 206, kind: 'lump', el: el(1.3241, .2801, 1.621, 0, 0, 69.08, [0, 0, 0, 23627, 0, 0]), M0: [100, 162.8], pole: [90, -66, 0, 712] },
  { n: 'Ryugu', R: .448, M: 4.5e11, T: 250, kind: 'lump', el: el(1.1896, .1902, 5.884, 0, 0, 251.6, [0, 0, 0, 27750, 0, 0]), M0: [30, 211.4], pole: [96, -66, 0, 1132] },
  { n: 'Bennu', R: .245, M: 7.329e10, T: 259, kind: 'lump', el: el(1.1264, .2037, 6.035, 0, 0, 2.061, [0, 0, 0, 30110, 0, 0]), M0: [101.7, 66.22], pole: [85.5, -60.4, 0, 2011] },
  { n: 'Jupiter', R: 69911, M: 1.89813e27, T: 165, kind: 'gas', flat: .065, atm: gas(27000, [.02, .03, .05], [1, .9, .75]), el: el(5.202887, .04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, [-.00011607, -.00013253, -.00183714, 3034.74612775, .21252668, .20469106]), pole: [268.06, 64.5, 284.95, 870.536] },
  { n: 'Io', p: 'Jupiter', R: 1821.6, M: 8.93e22, T: 110, kind: 'lava', amp: 2400, tint: [1, .97, .8], L: [106.077, 203.48895579], a: 421700, P: 1.769138 },
  { n: 'Europa', p: 'Jupiter', tint: [.74, .73, .70], R: 1560.8, M: 4.8e22, T: 102, kind: 'ice', amp: 900, rough: .8, L: [175.732, 101.374724735], a: 671034, P: 3.551181 },
  { n: 'Ganymede', p: 'Jupiter', R: 2634.1, M: 1.4819e23, T: 110, kind: 'ice', amp: 1700, crater: .5, L: [120.559, 50.317609207], a: 1070412, P: 7.154553 },
  { n: 'Callisto', p: 'Jupiter', R: 2410.3, M: 1.0759e23, T: 134, kind: 'rock', amp: 1600, crater: .8, L: [84.445, 21.571071177], a: 1882709, P: 16.689017 },
  { n: 'Saturn', R: 58232, M: 5.6834e26, T: 134, kind: 'gas', flat: .098, rings: { tex: 'saturn_rings', a: 74500, b: 140500, op: 1 }, atm: gas(59500, [.02, .03, .03], [1, .92, .72]), el: el(9.53667594, .05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, [-.0012506, -.00050991, .00193609, 1222.49362201, -.41897216, -.28867794]), pole: [40.59, 83.54, 38.9, 810.7939] },
  { n: 'Mimas', p: 'Saturn', R: 198.2, M: 3.7493e19, T: 64, kind: 'rock', amp: 3000, crater: .9, a: 185540, P: .942 },
  { n: 'Enceladus', p: 'Saturn', tint: [.78, .8, .84], R: 252.1, M: 1.08e20, T: 75, kind: 'ice', amp: 900, a: 238040, P: 1.370218 },
  { n: 'Tethys', p: 'Saturn', R: 531.1, M: 6.17e20, T: 86, kind: 'rock', dem: 'tethys', crater: .6, a: 294670, P: 1.887802 },
  { n: 'Dione', p: 'Saturn', R: 561.4, M: 1.095e21, T: 87, kind: 'rock', dem: 'dione', crater: .6, a: 377420, P: 2.736915 },
  { n: 'Rhea', p: 'Saturn', R: 763.8, M: 2.307e21, T: 76, kind: 'rock', amp: 3200, crater: .85, a: 527070, P: 4.518212 },
  { n: 'Titan', p: 'Saturn', R: 2574.7, M: 1.3452e23, T: 94, kind: 'rock', amp: 900, rough: .7, atm: titanAir, tint: [1.05, .85, .6], a: 1221870, P: 15.945421 },
  { n: 'Iapetus', p: 'Saturn', R: 734.5, M: 1.8056e21, T: 110, kind: 'rock', amp: 6000, crater: .85, a: 3560820, P: 79.3215 },
  { n: 'Phoebe', p: 'Saturn', R: 106.5, M: 8.29e18, T: 75, kind: 'lump', lumpy: .3, crater: .8, a: 12952000, P: -550.6 },
  { n: 'Uranus', R: 25362, M: 8.681e25, T: 76, kind: 'gas', flat: .023, rings: { tex: 'uranus_rings', a: 41800, b: 51200, op: .5 }, atm: gas(27700, [.02, .05, .08], [.7, .95, 1]), el: el(19.18916464, .04725744, .77263783, 313.23810451, 170.9542763, 74.01692503, [-.00196176, -.00004397, -.00242939, 428.48202785, .40805281, .04240589]), pole: [257.31, -15.18, 203.81, -501.1600928] },
  { n: 'Miranda', p: 'Uranus', R: 235.8, M: 6.4e19, T: 60, kind: 'ice', amp: 7000, crater: .5, a: 129390, P: 1.413479 },
  { n: 'Ariel', p: 'Uranus', R: 578.9, M: 1.251e21, T: 60, kind: 'ice', amp: 4000, crater: .6, a: 191020, P: 2.520379 },
  { n: 'Umbriel', p: 'Uranus', R: 584.7, M: 1.275e21, T: 75, kind: 'rock', amp: 3000, crater: .85, a: 266300, P: 4.144177 },
  { n: 'Titania', p: 'Uranus', R: 788.4, M: 3.4e21, T: 70, kind: 'ice', amp: 4000, crater: .65, a: 435910, P: 8.705872 },
  { n: 'Oberon', p: 'Uranus', R: 761.4, M: 3.076e21, T: 75, kind: 'rock', amp: 5000, crater: .8, a: 583520, P: 13.463239 },
  { n: 'Neptune', R: 24622, M: 1.02413e26, T: 72, kind: 'gas', flat: .017, atm: gas(19700, [.02, .05, .11], [.5, .75, 1]), el: el(30.06992276, .00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, [.00026291, .00005105, .00035372, 218.45945325, -.32241464, -.00508664]), pole: [299.36, 43.46, 253.18, 536.3128] },
  { n: 'Triton', p: 'Neptune', R: 1353.4, M: 2.139e22, T: 38, kind: 'ice', amp: 900, a: 354759, P: -5.876854, inc: 23 },
  { n: 'Pluto', R: 1188.3, M: 1.303e22, T: 44, kind: 'ice', dem: 'pluto', crater: .3, atm: atm(50000, [.004, .008, .02], .01, { p: 1e-5 }), el: el(39.48211675, .2488273, 17.14001206, 238.92903833, 224.06891629, 110.30393684, [-.00031596, .0000517, .00004818, 145.20780515, -.04062942, -.01183482]), pole: [132.99, -6.16, 302.695, 56.3625225] },
  { n: 'Charon', p: 'Pluto', R: 606, M: 1.586e21, T: 53, kind: 'ice', dem: 'charon', crater: .5, a: 19591, P: 6.38723 },
  { n: 'Arrokoth', R: 9.0, M: 7.5e14, T: 42, kind: 'lump', el: el(44.581, .0418, 2.4512, 0, 0, 158.998, [0, 0, 0, 120.9, 0, 0]), M0: [316.6, 174.4], pole: [317.5, -24.9, 0, 543] },
];
export const jd = t => t / 86400000 + 2440587.5;
const eps = 23.4392911 * D, ce = Math.cos(eps), se = Math.sin(eps);
export const ecl2eq = v => [v[0], v[1] * ce - v[2] * se, v[1] * se + v[2] * ce];
export function kepler(M, e) { M = ((M + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; let E = e > .8 ? Math.PI : M + e * Math.sin(M); for (let i = 0; i < 12; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); return E; }
export function orbit(a, e, i, O, w, M) {    // degrees in, ecliptic position out (same unit as a)
  const E = kepler(M * D, e), x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(w * D), sw = Math.sin(w * D), cO = Math.cos(O * D), sO = Math.sin(O * D), ci = Math.cos(i * D), si = Math.sin(i * D);
  return [(cw * cO - sw * sO * ci) * x + (-sw * cO - cw * sO * ci) * y, (cw * sO + sw * cO * ci) * x + (-sw * sO + cw * cO * ci) * y, sw * si * x + cw * si * y];
}
export function planetPos(b, JD) {
  const T = (JD - 2451545) / 36525, q = b.el, r = q.r;
  const a = q.a + r[0] * T, e = q.e + r[1] * T, i = q.i + r[2] * T;
  if (b.M0) return ecl2eq(orbit(a * AU, e, i, q.O, b.M0[1], b.M0[0] + r[3] * (JD - 2459600.5) / 36525));
  const L = q.L + r[3] * T, w = q.w + r[4] * T, O = q.O + r[5] * T;
  return ecl2eq(orbit(a * AU, e, i, O, w - O, L - w));
}
// Moon: the main terms of the ELP series (Meeus), good to about 0.01 degrees, so real eclipses happen where and when they should.
const MT = [ // D, M, M', F, longitude (1e-6 deg), distance (m)
  0,0,1,0,6288774,-20905355, 2,0,-1,0,1274027,-3699111, 2,0,0,0,658314,-2955968, 0,0,2,0,213618,-569925, 0,1,0,0,-185116,48888, 0,0,0,2,-114332,-3149, 2,0,-2,0,58793,246158, 2,-1,-1,0,57066,-152138, 2,0,1,0,53322,-170733, 2,-1,0,0,45758,-204586, 0,1,-1,0,-40923,-129620,
  1,0,0,0,-34720,108743, 0,1,1,0,-30383,104755, 2,0,0,-2,15327,10321, 0,0,1,2,-12528,0, 0,0,1,-2,10980,79661, 4,0,-1,0,10675,-34782, 0,0,3,0,10034,-23210, 4,0,-2,0,8548,-21636, 2,1,-1,0,-7888,24208, 2,1,0,0,-6766,30824, 1,0,-1,0,-5163,-8379],
  MB = [0,0,0,1,5128122, 0,0,1,1,280602, 0,0,1,-1,277693, 2,0,0,-1,173237, 2,0,-1,1,55413, 2,0,-1,-1,46271, 2,0,0,1,32573, 0,0,2,1,17198, 2,0,1,-1,9266, 0,0,2,-1,8822, 2,-1,0,-1,8216, 2,0,-2,-1,4324, 2,0,1,1,4200];
export function moonPos(JD) {
  const T = (JD + .0008 - 2451545) / 36525, d = (297.8501921 + 445267.1114034 * T) * D, m = (357.5291092 + 35999.0502909 * T) * D, n = (134.9633964 + 477198.8675055 * T) * D, f = (93.272095 + 483202.0175233 * T) * D;
  let l = 218.3164477 + (481267.88123421 - 1.396971) * T, b = 0, r = 385000560;   // minus precession: everything else is in the J2000 frame
  for (let i = 0; i < MT.length; i += 6) { const a = MT[i] * d + MT[i + 1] * m + MT[i + 2] * n + MT[i + 3] * f; l += MT[i + 4] * 1e-6 * Math.sin(a); r += MT[i + 5] * Math.cos(a); }
  for (let i = 0; i < MB.length; i += 5) b += MB[i + 4] * 1e-6 * Math.sin(MB[i] * d + MB[i + 1] * m + MB[i + 2] * n + MB[i + 3] * f);
  b += -.002235 * Math.sin(l * D) + .01305 * T * Math.sin((l - 174.87) * D);   // small terms, and the slow tilt of the ecliptic
  l *= D; b *= D; return ecl2eq([r * Math.cos(b) * Math.cos(l), r * Math.cos(b) * Math.sin(l), r * Math.sin(b)]);
}
export const dirRD = (ra, de) => [Math.cos(de * D) * Math.cos(ra * D), Math.cos(de * D) * Math.sin(ra * D), Math.sin(de * D)];

// Real places. h = metres above ground on arrival.
export const SITES = [
  { n: 'Apollo 11, Tranquility Base', b: 'Moon', lat: .67408, lon: 23.47297, m: 'lm', mh: 7, fig: 1, y: 1969, txt: 'First crewed landing on another world. Armstrong and Aldrin spent 21.5 hours here.' },
  { n: 'Apollo 15, Hadley Rille', b: 'Moon', lat: 26.13222, lon: 3.63386, m: 'lm', mh: 7, fig: 1, y: 1971, dem: 'apollo15', txt: 'Terrain scanned from lunar orbit. The canyon to the west is Hadley Rille, about 300 m deep.' },
  { n: 'Apollo 17, Taurus-Littrow', b: 'Moon', lat: 20.1908, lon: 30.77168, m: 'lm', mh: 7, fig: 1, y: 1972, dem: 'apollo17', txt: 'Terrain scanned from lunar orbit. The last place humans walked on the Moon.' },
  { n: 'Tycho Crater', b: 'Moon', lat: -43.3, lon: -11.36, txt: '85 km wide, about 108 million years old.' },
  { n: 'Perseverance, Jezero Crater', b: 'Mars', lat: 18.4447, lon: 77.4508, m: 'perseverance', mh: 2.2, y: 2021, txt: 'An ancient river delta. Perseverance landed here to collect samples.' },
  { n: 'Ingenuity, Wright Brothers Field', b: 'Mars', lat: 18.4475, lon: 77.4495, m: 'ingenuity', mh: .49, y: 2021, txt: 'First powered flight on another planet: 72 flights in air under 1% as thick as ours.' },
  { n: 'Gale Crater and Mount Sharp', b: 'Mars', lat: -4.5895, lon: 137.4417, dem: 'gale', y: 2012, txt: 'Real crater terrain. Mount Sharp rises about 5 km to the south.' },
  { n: 'Opportunity, Meridiani Planum', b: 'Mars', lat: -1.9462, lon: -5.5266, m: 'opportunity', mh: 1.5, y: 2004, txt: 'Planned for 90 days. It drove for 14 years.' },
  { n: 'Viking 1, Chryse Planitia', b: 'Mars', lat: 22.27, lon: -47.95, m: 'viking', mh: 2.1, y: 1976, txt: 'First long-lived lander on Mars.' },
  { n: 'Olympus Mons', b: 'Mars', lat: 18.4, lon: -133.2, txt: 'Tallest volcano known, about 22 km high.' },
  { n: 'Valles Marineris', b: 'Mars', lat: -9.6, lon: -71.5, txt: 'A canyon system over 4,000 km long.' },
  { n: 'Huygens landing site', b: 'Titan', lat: -10.573, lon: 167.6, m: 'huygens', mh: 1.6, y: 2005, txt: 'Farthest landing ever made.' },
  { n: 'Pele volcano', b: 'Io', lat: -18.7, lon: 104.7, off: 110, txt: 'Sulfur shoots 300 km high, into space, and rains back down.' },
  { n: 'Prometheus volcano', b: 'Io', lat: -1.5, lon: -153.9, off: 60, txt: 'A plume about 100 km tall that has erupted for decades.' },
  { n: 'Tiger stripes geysers', b: 'Enceladus', lat: -80.5, lon: 72, off: 28, txt: 'Jets of salty ocean water. They feed one of the rings of Saturn.' },
  { n: 'Hili geyser', b: 'Triton', lat: -57, lon: 28, off: 7, txt: 'Dark nitrogen plume 8 km tall, seen by Voyager 2 in 1989.' },
  { n: 'Mount Everest', b: 'Earth', lat: 27.9881, lon: 86.9250, txt: 'The highest point on Earth, 8,849 m. Mountains measured to about 1 km, finer shapes are imagined.' },
  { n: 'Grand Canyon', b: 'Earth', lat: 36.0400, lon: -112.1000, txt: 'South rim. The canyon is measured to about 1 km, finer shapes are imagined.' },
  { n: 'Sputnik Planitia', b: 'Pluto', lat: 20, lon: 172, txt: "Pluto's heart: a glacier of frozen nitrogen." },
];
SITES.push(...PLACES, ...MORE); { const o = BODIES.map(b => b.n); SITES.sort((a, b) => (a.b === 'Earth' ? -1 : o.indexOf(a.b)) - (b.b === 'Earth' ? -1 : o.indexOf(b.b))); }   // grouped by world, Earth first
const y0 = 2460676.5; // 1 Jan 2025
export const CRAFT = [
  { n: 'International Space Station', m: 'iss', size: 109, orb: 'Earth', alt: 420, inc: 51.6, P: .0644, txt: 'Lived in without a break since November 2000.' },
  { n: 'Hubble Space Telescope', m: 'hubble', size: 13.2, orb: 'Earth', alt: 515, inc: 28.5, P: .0659, ph: 120, txt: 'Launched in 1990.' },
  { n: 'James Webb Space Telescope', m: 'jwst', size: 21, l2: 1, txt: '1.5 million km from Earth, in permanent shade behind its sunshield.' },
  { n: 'Juno', m: 'juno', size: 20, orb: 'Jupiter', alt: 90000, inc: 90, P: 1.2, txt: 'Mapping the inside of Jupiter since 2016.' },
  { n: 'Voyager 1', m: 'voyager', size: 13, far: d => [257.6, 12.4, 165.7 + 3.57 * (d - y0) / 365.25], txt: 'Farthest human-made object. It carries the Golden Record.' },
  { n: 'Voyager 2', m: 'voyager', size: 13, far: d => [301.5, -59.6, 138.6 + 3.2 * (d - y0) / 365.25], txt: 'The only craft to visit all four giant planets.' },
  { n: 'Pioneer 10', m: 'pioneer', size: 6, far: d => [79.3, 26.1, 136.3 + 2.5 * (d - y0) / 365.25], txt: 'First to cross the asteroid belt. Silent since 2003.' },
  { n: 'Parker Solar Probe', m: 'parker', size: 3, sol: [.388, .882, 88], txt: 'Fastest object ever built: 192 km per second.' },
];
