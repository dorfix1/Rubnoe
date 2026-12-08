const $ = id => document.getElementById(id);
const QUALITY = {low: {pr: .6, shadow: false, fog: .1}, medium: {pr: .85, shadow: false, fog: .07}, high: {pr: 1, shadow: true, fog: .06}};
let quality = localStorage.getItem('q') || 'medium';
const st = {trust_nazar: 0, suspicion: 0, noise: 0, prisoners_saved: 0, palych_aggression: 0, truth_found: 0, hasKey: false};

// ---------- сцена ----------
const renderer = new THREE.WebGLRenderer({canvas: $('c'), antialias: false});
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x050808);
const camera = new THREE.PerspectiveCamera(70, 1, .1, 60); scene.add(camera);
const flash = new THREE.SpotLight(0xfff2cc, 1.7, 24, .55, .6, 1);
flash.position.set(.2, -.2, 0); flash.target.position.set(0, 0, -5); camera.add(flash, flash.target);
scene.add(new THREE.AmbientLight(0x30403f, 1.0));
function applyQuality() {
  const q = QUALITY[quality];
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * q.pr);
  renderer.shadowMap.enabled = q.shadow; flash.castShadow = q.shadow;
  scene.fog = new THREE.FogExp2(0x050808, q.fog); resize();
}
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);

// ---------- уровень (временные модели) ----------
const colliders = [];
const mat = c => new THREE.MeshLambertMaterial({color: c});
const M = {wall: mat(0x56635e), floor: mat(0x2c3330), metal: mat(0x7a8a88), cell: mat(0x2b2220), door: mat(0x5a3b2a), crate: mat(0x8a6a2a), water: new THREE.MeshLambertMaterial({color: 0x2a6a9a, transparent: true, opacity: .7}), fish: mat(0xb9c4c8)};
function box(x, y, z, w, h, d, m, col = true) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y + h / 2, z); b.castShadow = b.receiveShadow = true; scene.add(b);
  let c = null; if (col) { c = {x1: x - w / 2, x2: x + w / 2, z1: z - d / 2, z2: z + d / 2}; colliders.push(c); } return {mesh: b, col: c};
}
const wallX = (x, a, b) => box(x, 0, (a + b) / 2, .3, 3, Math.abs(a - b), M.wall);
const wallZ = (z, a, b) => box((a + b) / 2, 0, z, Math.abs(a - b), 3, .3, M.wall);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 48), M.floor); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -23); floor.receiveShadow = true; scene.add(floor);
const ceil = new THREE.Mesh(new THREE.PlaneGeometry(20, 48), M.wall); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 3, -23); scene.add(ceil);
// коридор
wallX(-2, 0, -20); wallX(2, 0, -20); wallZ(0, -2, 2);
for (let i = 0; i < 4; i++) { box(-1.88, 0, -3 - i * 4.5, .1, 2.2, 1.3, M.cell, false); box(1.88, 0, -3 - i * 4.5, .1, 2.2, 1.3, M.cell, false); }
// рыбный цех
wallZ(-20, -9, -2); wallZ(-20, 2, 9); wallX(-9, -20, -40); wallX(9, -20, -40); wallZ(-40, -9, -1.2); wallZ(-40, 1.2, 9);
[[-5, -26], [5, -26], [-5, -32], [5, -32]].forEach(p => box(p[0], 0, p[1], 3, 1, 1.2, M.metal));
box(0, 0, -30, .8, 3, .8, M.wall); box(8.3, 0, -24, 1.2, 1.4, 4, M.water); box(-8.3, 0, -26, 1.2, 1.4, 4, M.water);
const fg = new THREE.SphereGeometry(.18, 6, 4);
for (let i = 0; i < 14; i++) { const f = new THREE.Mesh(fg, M.fish); f.scale.set(2.4, .8, .6); f.position.set(-7 + (i % 7) * 2.3, 2.1, -23 - Math.floor(i / 7) * 9 - (i % 3)); f.rotation.y = i; scene.add(f); }
const keyCrate = box(-7, 0, -37, .9, .6, .9, M.crate); const keyMesh = keyCrate.mesh;
// выход
const door = box(0, 0, -40, 2.4, 2.6, .2, M.door);
wallX(-1.2, -40, -46); wallX(1.2, -40, -46); wallZ(-46, -1.2, 1.2);
const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3), new THREE.MeshBasicMaterial({color: 0xcfe8ff})); glow.position.set(0, 1.5, -45.8); scene.add(glow);
// свет
const lampA = new THREE.PointLight(0x88ccaa, .7, 16); lampA.position.set(0, 2.6, -9); scene.add(lampA);
const lampB = new THREE.PointLight(0x99aa88, .8, 20); lampB.position.set(0, 2.6, -30); scene.add(lampB);

// ---------- коллизии ----------
function hit(x, z, r) { for (const c of colliders) if (x > c.x1 - r && x < c.x2 + r && z > c.z1 - r && z < c.z2 + r) return true; return false; }
function move(p, dx, dz, r) { if (!hit(p.x + dx, p.z, r)) p.x += dx; if (!hit(p.x, p.z + dz, r)) p.z += dz; }
function los(a, b) { for (let i = 1; i < 8; i++) { const t = i / 8; if (hit(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, .05)) return false; } return true; }

// ---------- игрок и Палыч ----------
const player = new Player(camera);
const monster = new Monster(scene, {x: 6, z: -36}, [{x: -6, z: -24}, {x: 6, z: -24}, {x: 6, z: -36}, {x: -5, z: -36}]);
let over = false, started = false, radioOn = false, run = false, doorOpen = false, stage = 0, last = 0;
const env = {move, los, onChase() { st.palych_aggression++; say('palych_near'); }, caught() { finish('Палыч поймал тебя', 'Он слышит каждый шаг. Не бегай рядом и выключай рацию.'); }};

// ---------- диалоги ----------
let queue = [], playing = false, cur = null, talkT = 0, choiceOn = false;
const sub = $('sub');
function say(id) { const d = DIALOGUES[id]; if (!d) return; (Array.isArray(d) ? d : [d]).forEach(l => queue.push(l)); pump(); }
function pump() {
  if (playing || choiceOn || !queue.length || !radioOn) return;
  cur = queue.shift(); playing = true;
  sub.innerHTML = '<b>' + cur.who + ':</b> ' + cur.text; sub.style.display = 'block';
  if (cur.voice) { try { new Audio(cur.voice).play(); } catch (e) {} }
  talkT = Math.max(2.8, cur.text.length * .07);
  if (cur.options) showChoices(cur);
}
function showChoices(l) {
  choiceOn = true; const box = $('choices'); box.innerHTML = '';
  l.options.forEach(o => {
    const b = document.createElement('button'); b.textContent = o.label;
    b.onclick = () => {
      for (const k in o.set) st[k] += o.set[k];
      box.innerHTML = ''; choiceOn = false; playing = false; sub.style.display = 'none';
      queue.unshift(...o.reply); pump();
    }; box.appendChild(b);
  });
}
function stopLine() { if (playing && cur && !choiceOn) queue.unshift(cur); if (!choiceOn) { playing = false; sub.style.display = 'none'; } }
const setObj = t => $('obj').textContent = t;
function toast(t) { setObj(t); }

// ---------- предметы ----------
const items = [
  {x: -7, z: -37, label: () => 'Взять ключ-карту', on: () => !st.hasKey, act() {
    st.hasKey = true; keyMesh.visible = false; colliders.splice(colliders.indexOf(keyCrate.col), 1);
    say('key'); setObj('Открой дверь в конце цеха'); monster.hear(-7, -37); }},
  {x: 0, z: -39, label: () => st.hasKey ? 'Открыть дверь' : 'Заперто (нужна ключ-карта)', on: () => !doorOpen, act() {
    if (!st.hasKey) return toast('Заперто. Нужна ключ-карта.');
    doorOpen = true; door.mesh.visible = false; colliders.splice(colliders.indexOf(door.col), 1); setObj('Выходи!'); }}
];
let near = null;

// ---------- управление ----------
const mv = {x: 0, y: 0}, keys = {};
const stick = $('stick'), knob = $('knob'); let sId = null, sC = {x: 0, y: 0}, lId = null, lP = {x: 0, y: 0};
function stickUpd(t) {
  let dx = t.clientX - sC.x, dy = t.clientY - sC.y; const R = 50, l = Math.hypot(dx, dy);
  if (l > R) { dx *= R / l; dy *= R / l; }
  knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; mv.x = dx / R; mv.y = -dy / R;
}
stick.addEventListener('touchstart', e => { const t = e.changedTouches[0]; sId = t.identifier; const r = stick.getBoundingClientRect(); sC = {x: r.left + r.width / 2, y: r.top + r.height / 2}; stickUpd(t); e.preventDefault(); }, {passive: false});
$('look').addEventListener('touchstart', e => { const t = e.changedTouches[0]; lId = t.identifier; lP = {x: t.clientX, y: t.clientY}; e.preventDefault(); }, {passive: false});
addEventListener('touchmove', e => {
  for (const t of e.changedTouches) {
    if (t.identifier === sId) stickUpd(t);
    if (t.identifier === lId) { player.look(t.clientX - lP.x, t.clientY - lP.y); lP = {x: t.clientX, y: t.clientY}; }
  } e.preventDefault();
}, {passive: false});
const endT = e => { for (const t of e.changedTouches) {
  if (t.identifier === sId) { sId = null; mv.x = mv.y = 0; knob.style.transform = ''; }
  if (t.identifier === lId) lId = null; } };
addEventListener('touchend', endT); addEventListener('touchcancel', endT);
const press = (id, down, up) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); down(); }); if (up) ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => b.addEventListener(n, up)); };
press('bRun', () => { run = true; $('bRun').classList.add('on'); }, () => { run = false; $('bRun').classList.remove('on'); });
press('bCrouch', () => { player.crouch = !player.crouch; $('bCrouch').classList.toggle('on', player.crouch); });
press('bUse', () => { if (near) near.act(); });
press('bRadio', () => {
  radioOn = !radioOn; $('bRadio').classList.toggle('on', radioOn);
  if (radioOn) { if (stage === 0) { stage = 1; setObj('Иди по коридору в рыбный цех'); } pump(); } else stopLine();
});
// клавиатура — только для проверки на компьютере
addEventListener('keydown', e => { keys[e.code] = 1; if (e.code === 'KeyE' && near) near.act(); if (e.code === 'KeyR') $('bRadio').dispatchEvent(new Event('pointerdown')); if (e.code === 'KeyC') $('bCrouch').dispatchEvent(new Event('pointerdown')); });
addEventListener('keyup', e => keys[e.code] = 0);

// ---------- меню и финал ----------
document.querySelectorAll('.q').forEach(b => { b.classList.toggle('sel', b.dataset.q === quality); b.onclick = () => { quality = b.dataset.q; localStorage.setItem('q', quality); document.querySelectorAll('.q').forEach(x => x.classList.toggle('sel', x === b)); applyQuality(); }; });
$('start').onclick = () => {
  $('menu').classList.add('hidden'); try { document.documentElement.requestFullscreen(); } catch (e) {}
  started = true; last = performance.now(); setObj('Включи рацию 📻'); setTimeout(() => say('intro'), 1200);
};
$('again').onclick = () => location.reload();
function finish(t, p) { if (over) return; over = true; $('ovT').textContent = t; $('ovP').innerHTML = p; $('over').classList.remove('hidden'); }

// ---------- цикл ----------
function loop(t) {
  requestAnimationFrame(loop); if (!started || over) return;
  const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
  const inp = {x: mv.x + (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), y: mv.y + (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0)};
  player.update(dt, inp, run || keys.ShiftLeft, move);
  let noise = player.moving ? (player.crouch ? .12 : (run || keys.ShiftLeft) ? .9 : .45) : 0;
  if (radioOn && playing) noise += .3; st.noise = noise;
  monster.update(dt, player, noise, env);
  $('danger').style.opacity = monster.state === 'chase' ? .7 : 0;
  if (playing && !choiceOn) { talkT -= dt; if (talkT <= 0) { playing = false; sub.style.display = 'none'; pump(); } }
  $('bRadio').classList.toggle('pulse', !radioOn && queue.length > 0);
  lampB.intensity = .8 + (Math.random() < .04 ? Math.random() * -.6 : 0);
  near = null; for (const i of items) if (i.on() && Math.hypot(i.x - player.pos.x, i.z - player.pos.z) < 2.2) { near = i; break; }
  $('bUse').classList.toggle('dis', !near); $('bUse').textContent = near ? 'Взять' : '—';
  if (near && stage >= 2) setObj(near.label());
  if (stage < 2 && player.pos.z < -20.8) { stage = 2; setObj('Найди ключ-карту'); say('workshop'); say('trust'); }
  if (doorOpen && player.pos.z < -42.5) { say('exit'); finish('Конец первой сцены', 'Доверие Назару: ' + st.trust_nazar + ' · Подозрение: ' + st.suspicion + '<br>Агрессия Палыча: ' + st.palych_aggression); }
  renderer.render(scene, camera);
}
applyQuality(); requestAnimationFrame(loop);
