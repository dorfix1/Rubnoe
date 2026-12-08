class Player {
  constructor(camera) {
    this.cam = camera; camera.rotation.order = 'YXZ';
    this.pos = new THREE.Vector3(0, 0, -1.5);
    this.yaw = 0; this.pitch = 0; this.crouch = false;
    this.eye = 1.6; this.r = 0.4; this.bob = 0; this.moving = false;
  }
  look(dx, dy) {
    this.yaw -= dx * 0.005;
    this.pitch = Math.max(-1.3, Math.min(1.3, this.pitch - dy * 0.005));
  }
  update(dt, mv, run, move) {
    const n = Math.hypot(mv.x, mv.y), l = Math.min(1, n);
    this.moving = l > 0.15;
    const sp = (this.crouch ? 1.3 : run ? 4.2 : 2.4) * l;
    if (this.moving) {
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw), mx = mv.x / n, my = mv.y / n;
      move(this.pos, (-s * my + c * mx) * sp * dt, (-c * my - s * mx) * sp * dt, this.r);
      this.bob += dt * sp * 2.2;
    }
    this.eye += ((this.crouch ? 1.0 : 1.6) - this.eye) * Math.min(1, dt * 8);
    this.cam.position.set(this.pos.x, this.eye + (this.moving ? Math.sin(this.bob) * 0.035 : 0), this.pos.z);
    this.cam.rotation.set(this.pitch, this.yaw, 0);
  }
}
