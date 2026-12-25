// Four-wheel rover. Every wheel has its own spring, grip and contact with the real terrain height, under the world's real gravity.
import * as THREE from 'three';
import * as SH from './shaders.js';
const V3 = THREE.Vector3, QT = THREE.Quaternion;
const M = { mass: 620, rest: .34, rad: .44, hx: 1.02, hz: 1.28, I: new V3(520, 640, 300) };
const wheels = [[-M.hx, .12, -M.hz], [M.hx, .12, -M.hz], [-M.hx, .12, M.hz], [M.hx, .12, M.hz]];
export const EYE = new V3(-.42, 1.42, .28);

function build() {
  const g = new THREE.Group(), S = (c, r = .6, m = .1, e) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...(e ? { emissive: e, emissiveIntensity: 1 } : {}) });
  const dark = S(0x23282d, .7), al = S(0xaeb6bb, .42, .35), gold = S(0xb98a35, .38, .4), seat = S(0x4a5258, .95), orange = S(0xc96a24, .55), mesh = S(0x8b9094, .5, .4), lens = S(0xfff3d8, .2, 0, 0xffe9bd), glow = new THREE.MeshBasicMaterial({ color: 0x9fe8d8 });
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, p = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.frustumCulled = false; o.layers.enable(3); p.add(o); return o; }, box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
  const tube = (pts, r, m) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p)), false, 'catmullrom', .15); return add(new THREE.TubeGeometry(c, pts.length * 5, r, 8), m, 0, 0, 0); };
  // frame and deck
  add(box(1.5, .10, 2.9), dark, 0, .30, 0); add(box(1.42, .02, 1.1), S(0x59626a, .75, .2), 0, .36, -.05); for (const s of [-1, 1]) { tube([[s * .80, .34, 1.52], [s * .82, .36, .3], [s * .80, .40, -1.0], [s * .55, .46, -1.62], [0, .47, -1.72]], .038, al); add(box(.05, .16, 2.7), al, s * .74, .33, 0); }
  add(box(.98, .24, .62), gold, 0, .50, 1.18); add(box(.44, .30, .50), S(0xd9dcdc, .6), -.36, .76, 1.18); add(box(.40, .22, .46), orange, .34, .72, 1.2); add(box(.7, .10, .38), gold, 0, .48, -1.34);
  // seats
  for (const s of [-1, 1]) { add(box(.50, .07, .50), seat, s * .42, .70, .42, -.08); add(box(.50, .66, .07), seat, s * .42, 1.03, .72, -.2); tube([[s * .17, .36, .2], [s * .17, .66, .2], [s * .17, .68, .66], [s * .17, 1.36, .82], [s * .67, 1.36, .82], [s * .67, .68, .66], [s * .67, .66, .2], [s * .67, .36, .2]], .018, al); }
  // console
  add(box(.07, .42, .07), al, 0, .57, -.48); const con = add(box(.62, .30, .10), dark, 0, .80, -.50, -.72); con.scale.setScalar(.62); add(box(.54, .22, .004), S(0x0b1a22, .25, 0, 0x0a2a33), 0, .012, .053, 0, 0, 0, con); for (let i = 0; i < 5; i++) add(box(.06, .03 + i * .022, .004), glow, -.18 + i * .09, -.05 + i * .011, .057, 0, 0, 0, con); add(cyl(.014, .018, .2), dark, 0, .80, -.12, -.25); add(new THREE.SphereGeometry(.034, 12, 10), orange, 0, .90, -.145);
  // masts: dish, camera, lights
  add(cyl(.018, .022, 1.25), al, .70, 1.05, 1.30); const dish = add(new THREE.SphereGeometry(.44, 28, 10, 0, 6.2832, 0, .82), gold.clone(), .70, 1.52, 1.30, 1.05, 0, .25); dish.material.side = THREE.DoubleSide; add(cyl(.006, .006, .34), al, .70, 1.86, 1.16, .5); add(cyl(.012, .012, .7), al, .62, .62, -1.42); add(box(.14, .10, .12), S(0xe8eaea, .5), .62, .98, -1.42); add(cyl(.03, .03, .05), dark, .62, .98, -1.50, Math.PI / 2);
  for (const s of [-1, 1]) { add(cyl(.075, .06, .08, 18), dark, s * .42, .56, -1.66, Math.PI / 2); add(new THREE.CircleGeometry(.066, 18), lens, s * .42, .56, -1.702, 0, Math.PI, 0); add(box(.10, .04, .02), S(0x7a1512, .4, 0, 0x7a1512), s * .6, .42, 1.50); }
  // wheels: woven rims with chevron treads, as on the Apollo rover
  const wh = wheels.map(([x, y, z], i) => { const st = new THREE.Group(), sp = new THREE.Group(); st.add(sp); g.add(st); st.position.set(x, y, z); const W = .25; const tire = new THREE.CylinderGeometry(M.rad - .012, M.rad - .012, W, 30, 1, true); tire.rotateZ(Math.PI / 2); const t = add(tire, mesh.clone(), 0, 0, 0, 0, 0, 0, sp); t.material.side = THREE.DoubleSide; for (const s of [-1, 1]) { const rr = new THREE.TorusGeometry(M.rad - .02, .014, 6, 30); rr.rotateY(Math.PI / 2); add(rr, al, s * W / 2, 0, 0, 0, 0, 0, sp); }
    const N = 18, tr = new THREE.InstancedMesh(new THREE.BoxGeometry(W * .54, .013, .05), dark, N * 2), m4 = new THREE.Matrix4(), e = new THREE.Euler(); for (let k = 0; k < N; k++) for (let s = 0; s < 2; s++) { const a = k / N * 6.2832; m4.makeRotationX(a).multiply(new THREE.Matrix4().makeTranslation((s ? 1 : -1) * W * .24, M.rad - .004, 0)).multiply(new THREE.Matrix4().makeRotationY((s ? 1 : -1) * .5)); tr.setMatrixAt(k * 2 + s, m4); } tr.frustumCulled = false; tr.layers.enable(3); sp.add(tr);
    const hub = new THREE.CylinderGeometry(.13, .13, W * .7, 16); hub.rotateZ(Math.PI / 2); add(hub, gold, 0, 0, 0, 0, 0, 0, sp); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; add(box(.02, M.rad - .05, .035), al, 0, Math.cos(a) * M.rad / 2, Math.sin(a) * M.rad / 2, a, 0, 0, sp); }
    const f = new THREE.CylinderGeometry(M.rad + .09, M.rad + .09, W + .07, 20, 1, true, -1.15, 2.3); f.rotateZ(Math.PI / 2); const fd = add(f, orange.clone(), 0, 0, 0, Math.PI / 2 * 0, 0, 0, st); fd.material.side = THREE.DoubleSide; const arm = add(box(Math.abs(x) - .7 + .1, .05, .09), al, -Math.sign(x) * .22, 0, 0, 0, 0, 0, st); return { st, sp, arm, fd, a: 0, y }; });
  return { g, wh };
}

export class Marks { // footprints and tracks, newest replacing oldest
  constructor(n, light) { const geo = new THREE.PlaneGeometry(1, 1, 1, 1).rotateX(-Math.PI / 2); this.n = n; this.a = new Float32Array(n * 4); geo.setAttribute('mk', new THREE.InstancedBufferAttribute(this.a, 4)); this.m = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ vertexShader: SH.markVS, fragmentShader: SH.markFS, transparent: true, depthWrite: false, uniforms: { aSun: { value: new V3(0, 0, 1) }, toB: { value: new THREE.Matrix3() } } }), n); this.m.frustumCulled = false; this.m.count = 0; this.m.renderOrder = 1; this.i = 0; this.b = null; this.org = null; }
  put(b, p, dir, up, w, l, kind, k = 1) {
    if (this.b !== b || !this.org || Math.hypot(p[0] - this.org[0], p[1] - this.org[1], p[2] - this.org[2]) > 3000) { this.m.removeFromParent(); b.group.add(this.m); this.b = b; this.org = p.slice(); this.m.position.set(...p); this.m.count = 0; this.i = 0; }
    const X = new V3().crossVectors(up, dir).normalize(), Z = new V3().crossVectors(X, up), m = new THREE.Matrix4().makeBasis(X.multiplyScalar(w), new V3().copy(up), Z.multiplyScalar(l)); m.setPosition(p[0] - this.org[0], p[1] - this.org[1], p[2] - this.org[2]); this.m.setMatrixAt(this.i, m); this.a[this.i * 4] = kind; this.a[this.i * 4 + 1] = k; this.i = (this.i + 1) % this.n; this.m.count = Math.min(this.n, Math.max(this.m.count, this.i || this.n)); this.m.instanceMatrix.needsUpdate = true; this.m.geometry.attributes.mk.needsUpdate = true;
  }
  clear() { this.m.removeFromParent(); this.b = null; this.m.count = 0; this.i = 0; }
}

class Dust { // grains fly in clean arcs where there is no air, and hang in clouds where there is
  constructor(n) { this.n = n; this.p = new Float32Array(n * 3); this.k = new Float32Array(n); this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.i = 0; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('k', new THREE.BufferAttribute(this.k, 1)); this.u = { col: { value: new THREE.Color(.5, .45, .4) }, px: { value: 600 }, big: { value: 1 } };
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: `attribute float k;varying float a;uniform float px,big;void main(){vec4 w=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*w;${SH.LOGZ}a=k;gl_PointSize=k<=0.?0.:clamp(px*(big>1.?(.25+(1.-k)*1.3):.05)/max(-w.z,.3),1.,150.);}`, fragmentShader: `precision highp float;varying float a;uniform vec3 col;uniform float big;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;gl_FragColor=vec4(col,a*(1.-r*r)*(big>1.?.16:.75));}` })); this.m.frustumCulled = false; this.m.renderOrder = 3; }
  add(x, y, z, vx, vy, vz) { const i = this.i = (this.i + 1) % this.n, j = i * 3; this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz; this.life[i] = 1; }
  step(dt, up, g, air) { const dr = air ? Math.exp(-dt * 2.6) : 1, f = air ? g * .04 : g, L = air ? .55 : Math.min(1.2, g * .16 + .25); for (let i = 0, j = 0; i < this.n; i++, j += 3) { if (this.life[i] <= 0) { this.k[i] = 0; continue; } this.life[i] -= dt * L; this.v[j] = this.v[j] * dr - up.x * f * dt; this.v[j + 1] = this.v[j + 1] * dr - up.y * f * dt; this.v[j + 2] = this.v[j + 2] * dr - up.z * f * dt; this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt; this.k[i] = Math.max(0, this.life[i]); } this.m.geometry.attributes.position.needsUpdate = this.m.geometry.attributes.k.needsUpdate = true; }
}

export class Rover {
  constructor(marks) { const { g, wh } = build(); this.g = g; this.wh = wh; this.marks = marks; this.dust = new Dust(260); this.on = false; this.v = new V3(); this.w = new V3(); this.q = new QT(); this.km = 0; this.lastT = wheels.map(() => null); this.view = new QT(); }
  place(b, pB, q) { this.b = b; const d = new V3(...pB).normalize(), h = b.R + b.ground([d.x, d.y, d.z]) + M.rad + M.rest * .7; this.p = [d.x * h, d.y * h, d.z * h]; this.q.copy(q); this.view.copy(q); this.v.set(0, 0, 0); this.w.set(0, 0, 0); this.steer = 0; this.org = this.p.slice(); b.group.add(this.g, this.dust.m); this.dust.life.fill(0); this.dust.m.position.set(...this.org); this.on = true; this.lastT.fill(null); this.sync(); }
  remove() { this.g.removeFromParent(); this.dust.m.removeFromParent(); this.on = false; }
  sync() { this.g.position.set(...this.p); this.g.quaternion.copy(this.q); }
  step(dt, thr, st, boost, hop, col) {
    const b = this.b, n = Math.max(3, Math.ceil(dt / .012)), h = dt / n, g = b.gm / (this.p[0] ** 2 + this.p[1] ** 2 + this.p[2] ** 2), k = M.mass * Math.max(g, .5) / (4 * .11) + 900, c = .62 * 2 * Math.sqrt(k * M.mass / 4); this.steer += (st * (.55 / (1 + this.v.length() * .07)) - this.steer) * Math.min(1, dt * 7);
    const up = new V3(), a = new V3(), r = new V3(), f = new V3(), vel = new V3(), F = new V3(), T = new V3(), fw = new V3(), sd = new V3(), dd = [0, 0, 0], iq = new QT(), top = (this.top || 13) + boost * 17; this.air = true; this.slip = 0;
    if (hop && this.wasG) this.v.addScaledVector(up.set(...this.p).normalize(), Math.min(4.2, 1.2 + g * .35));
    for (let s = 0; s < n; s++) {
      up.set(...this.p).normalize(); F.copy(up).multiplyScalar(-g * M.mass); T.set(0, 0, 0); let grounded = 0; const hs = [];
      for (let i = 0; i < 4; i++) { const w = wheels[i]; r.set(...w).applyQuaternion(this.q); a.set(this.p[0] + r.x, this.p[1] + r.y, this.p[2] + r.z); const l = a.length(); dd[0] = a.x / l; dd[1] = a.y / l; dd[2] = a.z / l; hs.push({ ha: l - b.R - b.ground(dd), r: r.clone() }); }
      // ground plane under the wheels, for the contact normal
      const q = (i, y) => hs[i].r.clone().addScaledVector(up, -hs[i].ha); const nA = q(1).sub(q(2)), nB = q(0).sub(q(3)), N = nA.cross(nB).normalize(); if (N.dot(up) < 0) N.negate(); this.N = N;
      for (let i = 0; i < 4; i++) {
        const o = hs[i], comp = M.rest + M.rad - o.ha; this.wh[i].c = Math.max(-.12, Math.min(M.rest, comp)); if (comp <= 0) { this.wh[i].hit = false; continue; }
        grounded++; this.wh[i].hit = true; r.copy(o.r).addScaledVector(up, -o.ha); vel.copy(this.w).applyQuaternion(this.q).cross(r).add(this.v); const vn = vel.dot(N), Fn = Math.max(0, k * comp + (comp > M.rest ? k * 4 * (comp - M.rest) : 0) - c * vn);
        fw.set(0, 0, -1); if (i < 2) fw.applyAxisAngle(new V3(0, 1, 0), -this.steer); else fw.applyAxisAngle(new V3(0, 1, 0), this.steer * .35); fw.applyQuaternion(this.q).addScaledVector(N, -fw.dot(N)).normalize(); sd.crossVectors(N, fw);
        const vf = vel.dot(fw), vs = vel.dot(sd), grip = (Fn + M.mass * .35) * .95; let fx = thr ? thr * M.mass * (1.25 * ((this.top || 13) / 13) ** .7 + boost * 1.6) * Math.max(0, 1 - Math.sign(thr) * vf / top) : -Math.max(-1, Math.min(1, vf * 1.5)) * M.mass * .34, fy = -vs * M.mass / 4 / h * .16; if (thr && Math.sign(thr) !== Math.sign(vf) && Math.abs(vf) > .6) fx += thr * M.mass * 1.1; const m = Math.hypot(fx, fy); if (m > grip) { fx *= grip / m; fy *= grip / m; this.slip = Math.max(this.slip, m / grip - 1); }
        f.copy(N).multiplyScalar(Fn).addScaledVector(fw, fx).addScaledVector(sd, fy); F.add(f); T.add(r.cross(f)); this.wh[i].vf = vf; if (s === n - 1) this.wh[i].at = [this.p[0] + o.r.x - up.x * o.ha, this.p[1] + o.r.y - up.y * o.ha, this.p[2] + o.r.z - up.z * o.ha];
      }
      if (grounded) this.air = false; const u2 = new V3(0, 1, 0).applyQuaternion(this.q); T.addScaledVector(u2.clone().cross(grounded ? N : up), M.mass * (grounded ? .9 : 2.2)); // gyros keep it upright in the air
      this.v.addScaledVector(F, h / M.mass); iq.copy(this.q).invert(); T.applyQuaternion(iq); this.w.x += T.x / M.I.x * h; this.w.y += T.y / M.I.y * h; this.w.z += T.z / M.I.z * h; this.w.multiplyScalar(Math.exp(-h * (grounded ? 2.2 : 1.2))); if (this.w.length() > 5) this.w.setLength(5);
      for (let j = 0; j < 3; j++) this.p[j] += this.v.getComponent(j) * h; const wl = this.w.length(); if (wl > 1e-5) this.q.multiply(new QT().setFromAxisAngle(this.w.clone().divideScalar(wl), wl * h)).normalize();
      const l = Math.hypot(...this.p), gh = b.R + b.ground([this.p[0] / l, this.p[1] / l, this.p[2] / l]) + .30; if (l < gh) { const kf = gh / l; this.p = this.p.map(x => x * kf); const vn = this.v.dot(up); if (vn < 0) this.v.addScaledVector(up, -vn * 1.05); this.v.multiplyScalar(Math.exp(-h * 3)); }
    }
    this.wasG = !this.air; up.set(...this.p).normalize(); const u2 = new V3(0, 1, 0).applyQuaternion(this.q); this.tip = u2.dot(up) < .25 ? (this.tip || 0) + dt : 0; if (this.tip > 1.4) { this.q.premultiply(new QT().setFromUnitVectors(u2, up)).normalize(); this.p = this.p.map(x => x * (1 + 1 / Math.hypot(...this.p))); this.w.set(0, 0, 0); this.tip = 0; }
    const sp = this.v.length(); this.km += sp * dt / 1000; this.sync();
    this.wh.forEach((w, i) => { w.st.position.y = wheels[i][1] - M.rest + (w.c ?? 0); w.st.rotation.y = i < 2 ? this.steer * -1 : this.steer * .35; w.a -= (w.vf || 0) * dt / M.rad; w.sp.rotation.x = w.a; w.arm.position.y = .05 - (w.c ?? 0) * .3;
      if (w.hit && w.at) { const L = this.lastT[i], d = L ? new V3(w.at[0] - L[0], w.at[1] - L[1], w.at[2] - L[2]) : null; if (!L || d.length() > 4) this.lastT[i] = w.at.slice(); else if (d.length() > .42) { this.marks.put(b, w.at.map((x, j) => (x + L[j]) / 2), d.clone().normalize(), this.N, .27, d.length() * 1.04, 1); this.lastT[i] = w.at.slice(); }
        const e = Math.min(1, (sp - 1.5) / 9) + Math.min(.6, this.slip * .2); if (e > 0 && Math.random() < e * dt * 60 * .55) { const R3 = () => Math.random() - .5, vx = this.v, s = b.atm ? .25 : .55; this.dust.add(w.at[0] - this.org[0] + R3() * .2, w.at[1] - this.org[1] + R3() * .2, w.at[2] - this.org[2] + R3() * .2, vx.x * s * .5 + up.x * (.6 + Math.random() * sp * .22) + R3() * 1.2, vx.y * s * .5 + up.y * (.6 + Math.random() * sp * .22) + R3() * 1.2, vx.z * s * .5 + up.z * (.6 + Math.random() * sp * .22) + R3() * 1.2); } } else this.lastT[i] = null; });
    if (Math.hypot(this.p[0] - this.org[0], this.p[1] - this.org[1], this.p[2] - this.org[2]) > 2500) { this.org = this.p.slice(); this.dust.m.position.set(...this.org); this.dust.life.fill(0); }
    if (col) this.dust.u.col.value.copy(col); this.dust.u.big.value = b.atm ? 2 : 1; this.dust.step(dt, up, g, !!b.atm);
    const lev = new QT().setFromUnitVectors(new V3(0, 1, 0).applyQuaternion(this.q), up).multiply(this.q), tgt = lev.slerp(this.q, .55); this.view.slerp(tgt, 1 - Math.exp(-dt * 7)); return sp; // the seat smooths out the bumps, which keeps VR comfortable
  }
  eye(q) { const e = EYE.clone().applyQuaternion(this.q); return [this.p[0] + e.x, this.p[1] + e.y, this.p[2] + e.z]; }
}
