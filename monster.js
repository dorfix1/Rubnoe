// Синагог Палыч. Состояния: patrol, investigate, chase, search, return
class Monster {
  constructor(scene, start, wps) {
    this.pos = new THREE.Vector3(start.x, 0, start.z);
    this.wps = wps; this.wi = 0; this.state = 'patrol'; this.t = 0;
    this.target = null; this.rot = 0; this.lostT = 0;
    this.group = new THREE.Group(); scene.add(this.group);
    const dark = new THREE.MeshLambertMaterial({color: 0x151a1c}), red = new THREE.MeshBasicMaterial({color: 0xff2200});
    const add = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); this.group.add(b); };
    add(.8, 1.3, .5, 0, 1.1, 0, dark); add(.45, .5, .45, 0, 2, 0, dark);
    add(.1, .08, .05, -.12, 2.02, .23, red); add(.1, .08, .05, .12, 2.02, .23, red);
    add(.18, 1.4, .2, -.55, 1, .1, dark); add(.18, 1.4, .2, .55, 1, .1, dark);
    useModel('palych', this.group);
  }
  hear(x, z) { if (this.state === 'patrol' || this.state === 'return') { this.state = 'investigate'; this.target = {x, z}; } }
  goto(x, z, sp, dt, env) {
    const dx = x - this.pos.x, dz = z - this.pos.z, l = Math.hypot(dx, dz);
    if (l < 0.4) return true;
    const s = Math.min(sp * dt, l);
    env.move(this.pos, dx / l * s, dz / l * s, 0.45);
    this.rot = Math.atan2(dx, dz); return false;
  }
  update(dt, P, noise, env) {
    const dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, d = Math.hypot(dx, dz);
    const sees = d < (P.crouch ? 4.5 : 9) && (dx * Math.sin(this.rot) + dz * Math.cos(this.rot)) / (d || 1) > 0.25 && env.los(this.pos, P.pos);
    const hears = noise > 0 && d < noise * 14;
    if (this.state !== 'chase') {
      if (sees || (hears && d < 4)) { this.state = 'chase'; this.lostT = 0; this.target = {x: P.pos.x, z: P.pos.z}; env.onChase(); }
      else if (hears) { this.state = 'investigate'; this.target = {x: P.pos.x, z: P.pos.z}; }
    } else {
      if (sees || hears) { this.lostT = 0; this.target = {x: P.pos.x, z: P.pos.z}; } else this.lostT += dt;
      if (this.lostT > 4 || d > 20) { this.state = 'search'; this.t = 4; }
    }
    switch (this.state) {
      case 'patrol': {
        if (this.t > 0) { this.t -= dt; break; }
        const w = this.wps[this.wi];
        if (this.goto(w.x, w.z, 1.4, dt, env)) { this.wi = (this.wi + 1) % this.wps.length; this.t = 0.8; }
        break; }
      case 'investigate':
        if (this.goto(this.target.x, this.target.z, 2.2, dt, env)) { this.state = 'search'; this.t = 4; } break;
      case 'chase':
        this.goto(this.target.x, this.target.z, 3.4, dt, env);
        if (d < 1.2) env.caught(); break;
      case 'search':
        this.t -= dt; this.rot += dt * 1.5;
        if (this.t <= 0) {
          let b = 0, bd = 1e9;
          this.wps.forEach((w, i) => { const q = Math.hypot(w.x - this.pos.x, w.z - this.pos.z); if (q < bd) { bd = q; b = i; } });
          this.wi = b; this.state = 'return';
        } break;
      case 'return': {
        const w = this.wps[this.wi];
        if (this.goto(w.x, w.z, 1.8, dt, env)) { this.state = 'patrol'; this.t = 0; }
        break; }
    }
    this.group.position.copy(this.pos); this.group.rotation.y = this.rot;
  }
}
