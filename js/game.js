import * as THREE from '../vendor/three.module.min.js';
import { HINTS, decodeHint } from './hints.js?v=30';
import { createMusic } from './music.js?v=30';

// =====================================================================
// 設定
// =====================================================================
const PLAYER_NAME = 'けい';
const SAVE_KEY = 'kei-xmas-egg-v1';
const SPEED_SCALE = 0.45;                 // 表示スピード → 1秒あたりの移動距離
const BOUNDS = { minX: -29, maxX: 29, minZ: -71, maxZ: 35 };
const BASE = { minX: -11, maxX: 11, minZ: 25, maxZ: 35 };
const SPAWN = new THREE.Vector3(0, 0, 29);
const NEST = new THREE.Vector3(0, 0, -24);
const NEST_R = 11;
const WALL_Z = -38.5;                     // 奥のエリアとの境目
const TRAIN_MAX = 24;                     // ランニングマシーンで上げられるスピードの上限
const TM = { x: 14.5, z: 21 };            // ランニングマシーンの場所
const TM_LEVELS = [
  { name: 'Lv1 ふつう',     gain: 1, cap: 4,  color: 0x42a5f5, css: '#64b5f6' },
  { name: 'Lv2 ブロンズ',   gain: 2, cap: 8,  color: 0xcd7f32, css: '#e0a060' },
  { name: 'Lv3 シルバー',   gain: 2, cap: 12, color: 0xcfd8dc, css: '#eceff1' },
  { name: 'Lv4 ゴールド',   gain: 3, cap: 16, color: 0xffc107, css: '#ffd54a' },
  { name: 'Lv5 ダイヤ',     gain: 3, cap: 20, color: 0x4dd0e1, css: '#80deea' },
  { name: 'Lv6 レインボー', gain: 4, cap: 24, color: 0xffffff, css: '#fff', rainbow: true },
];

const EGG_DEFS = [
  { name: 'Legendary', css: '#f0a500', color: 0xffc83d, spot: 0xd62828, size: 0.75, carry: 0.80, pet: 'snowman',  petName: '雪だるま', emoji: '⛄' },
  { name: 'Mythic',    css: '#e53935', color: 0xe53935, spot: 0xffd54a, size: 0.80, carry: 0.77, pet: 'cake',     petName: 'クリスマスケーキ', emoji: '🎂' },
  { name: 'Cosmic',    css: '#8e44ff', color: 0x4a1a8c, spot: 0x4dd0e1, size: 0.85, glow: 0x2a0a55, carry: 0.74, pet: 'ginger',   petName: 'ジンジャーマン', emoji: '🍪' },
  { name: 'Secret',    css: '#111111', color: 0x1a1a1a, spot: 0xffffff, size: 0.90, labelBg: 'rgba(0,0,0,0.9)', labelColor: '#ffffff', carry: 0.71, pet: 'tree',     petName: 'クリスマスツリー', emoji: '🎄' },
  { name: 'Eternal',   css: '#00bcd4', color: 0x7fe7f5, spot: 0xffffff, size: 0.95, carry: 0.68, pet: 'reindeer', petName: 'トナカイ', emoji: '🦌', glow: 0x0a5560 },
  { name: 'Divine',    css: 'rainbow', color: 0xffc928, spot: 0xffffff, size: 1.15, carry: 0.62, pet: 'santa',    petName: 'サンタ',   emoji: '🎅', divine: true },
];

const params = new URLSearchParams(location.search);
if (params.has('reset')) {
  localStorage.removeItem(SAVE_KEY);
  history.replaceState(null, '', location.pathname);
}

let save = loadSave();
function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (s && Array.isArray(s.got) && s.got.length === 6) {
      s.train = Math.max(0, Math.min(TRAIN_MAX, s.train | 0));
      s.tmRank = Math.max(0, Math.min(TM_LEVELS.length - 1, s.tmRank | 0));
      return s;
    }
  } catch (e) { /* 壊れていたら最初から */ }
  return { got: [false, false, false, false, false, false], train: 0, tmRank: 0 };
}
function writeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* noop */ } }
const countFive = () => save.got.slice(0, 5).filter(Boolean).length;
const countAll = () => save.got.filter(Boolean).length;
const WAVE2 = [3, 4]; // Secret と Eternal は、最初の3つを全部取ったあとに出現
const wave2Open = () => (save.got[0] && save.got[1] && save.got[2]) || save.got[3] || save.got[4];
const divineMode = () => countFive() === 5 && !save.got[5];

// =====================================================================
// レンダラー・シーン
// =====================================================================
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fd3ff);
scene.fog = new THREE.Fog(0x9fd3ff, 50, 100);

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 250);
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  // 縦長の画面（iPhone）では上下の視野を広げて、横の見える範囲を確保する
  camera.fov = camera.aspect < 1 ? Math.min(80, 2 * Math.atan(Math.tan(25 * Math.PI / 180) * 0.8 / camera.aspect) * 180 / Math.PI) : 50;
  camera.updateProjectionMatrix();
  document.body.classList.toggle('phone', Math.min(w, h) < 600);
  document.body.classList.toggle('portrait', h > w);
}
window.addEventListener('resize', resize);
resize();

const hemi = new THREE.HemisphereLight(0xffffff, 0x8aa0c0, 1.3);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.7);
sun.position.set(18, 35, 14);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 48, bottom: -48, near: 1, far: 120 });
sun.shadow.bias = -0.0008;
scene.add(sun);

// =====================================================================
// ヘルパー
// =====================================================================
const matCache = new Map();
function mat(color) {
  if (!matCache.has(color)) matCache.set(color, new THREE.MeshLambertMaterial({ color }));
  return matCache.get(color);
}
function box(w, h, d, color, x = 0, y = 0, z = 0, parent = scene) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
function cyl(rt, rb, h, color, x = 0, y = 0, z = 0, parent = scene, seg = 24) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color));
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
const RAINBOW = ['#ff4d4d', '#ffb84d', '#fff04d', '#4dff88', '#4dc3ff', '#c04dff'];
function textSprite(text, { color = '#fff', bg = 'rgba(0,0,0,0.45)', px = 56, height = 0.8, rainbow = false } = {}) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const font = `900 ${px}px "Hiragino Maru Gothic ProN","Hiragino Sans","Arial Rounded MT Bold",sans-serif`;
  ctx.font = font;
  const m = ctx.measureText(text);
  const tw = Math.max(m.width, (m.actualBoundingBoxLeft || 0) + (m.actualBoundingBoxRight || 0));
  const w = Math.ceil(tw + px * 1.0);
  const h = Math.ceil(px * 1.5);
  c.width = w; c.height = h;
  ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (bg) { ctx.fillStyle = bg; roundRectPath(ctx, 0, 0, w, h, h * 0.3); ctx.fill(); }
  ctx.lineWidth = px * 0.16; ctx.lineJoin = 'round'; ctx.strokeStyle = '#000';
  ctx.strokeText(text, w / 2, h / 2 + px * 0.05);
  if (rainbow) {
    const g = ctx.createLinearGradient(px * 0.4, 0, w - px * 0.4, 0);
    RAINBOW.forEach((col, i) => g.addColorStop(i / (RAINBOW.length - 1), col));
    ctx.fillStyle = g;
  } else ctx.fillStyle = color;
  ctx.fillText(text, w / 2, h / 2 + px * 0.05);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
  s.scale.set(height * w / h, height, 1);
  s.userData.w = height * w / h; s.userData.h = height;
  s.renderOrder = 999;
  return s;
}
const distXZ = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const inBase = p => p.x > BASE.minX && p.x < BASE.maxX && p.z > BASE.minZ && p.z < BASE.maxZ;
const inNest = p => distXZ(p, NEST) < NEST_R + 0.5;

// =====================================================================
// ステージ
// =====================================================================
const obstacles = []; // {x, z, r}

const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 180), new THREE.MeshLambertMaterial({ color: 0xf3f7fc }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// 陣地から巣への雪の道
const path = new THREE.Mesh(new THREE.PlaneGeometry(5, 40), new THREE.MeshLambertMaterial({ color: 0xdfe8f3 }));
path.rotation.x = -Math.PI / 2;
path.position.set(0, 0.01, 4);
path.receiveShadow = true;
scene.add(path);

// --- けいの陣地 ---
box(23, 0.2, 11, 0xffffff, 0, 0.1, 30);
box(22, 0.3, 10, 0x4da3ff, 0, 0.15, 30);
const baseSign = textSprite(`${PLAYER_NAME}の陣地`, { px: 72, height: 2.2, bg: 'rgba(31,111,209,0.85)' });
baseSign.position.set(0, 2.6, 37.5);
baseSign.material.depthTest = true;
scene.add(baseSign);
const slotPos = i => new THREE.Vector3(-8.75 + i * 3.5, 0, 32.3);
for (let i = 0; i < 6; i++) {
  const p = slotPos(i);
  cyl(0.85, 0.95, 0.5, i === 5 ? 0xfff2a8 : 0xffffff, p.x, 0.55, p.z);
}

// --- サンタの巣 ---
const nestFloor = cyl(NEST_R, NEST_R, 0.2, 0xb3202a, NEST.x, 0.1, NEST.z, scene, 64);
nestFloor.castShadow = false;
cyl(NEST_R - 0.6, NEST_R - 0.6, 0.22, 0xc62f3a, NEST.x, 0.11, NEST.z, scene, 64).castShadow = false;
cyl(3, 3, 0.26, 0xffd54a, NEST.x, 0.13, NEST.z, scene, 40).castShadow = false;
for (let i = 0; i < 20; i++) {
  const a = (i / 20) * Math.PI * 2;
  const x = NEST.x + Math.cos(a) * (NEST_R + 0.7), z = NEST.z + Math.sin(a) * (NEST_R + 0.7);
  cyl(0.25, 0.25, 2.2, i % 2 ? 0xffffff : 0xe53935, x, 1.1, z, scene, 10);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), mat(i % 2 ? 0xe53935 : 0xffffff));
  top.position.set(x, 2.3, z); scene.add(top);
}
const nestSign = textSprite('😈 ブラック・トナカイのソリ置き場', { px: 72, height: 1.8, bg: 'rgba(20,20,26,0.9)' });
nestSign.position.set(NEST.x - NEST_R - 4.5, 3.2, NEST.z + 4);
nestSign.material.depthTest = true;
scene.add(nestSign);
const kindSign = textSprite('🦌 トナカイのソリ置き場', { px: 72, height: 1.8, bg: 'rgba(170,40,40,0.9)' });
kindSign.position.copy(nestSign.position); kindSign.material.depthTest = true; kindSign.visible = false;
scene.add(kindSign);

function pedestalPos(i) {
  if (i === 5) return new THREE.Vector3(0, 0, -64);
  // 手前（陣地側）ほどレアリティが低い
  const P = [[0, 6.5], [-5, 3.5], [5, 1], [-4, -4], [4, -6.5]];
  return new THREE.Vector3(NEST.x + P[i][0], 0, NEST.z + P[i][1]);
}
const PED_H = [1, 1, 1, 1, 1, 2.4];
for (let i = 0; i < 6; i++) {
  const p = pedestalPos(i);
  if (i === 5) continue; // ディバインの台座は出現時に作る
  cyl(0.95, 1.1, PED_H[i], 0xf5d06b, p.x, PED_H[i] / 2, p.z);
}
// 台座の当たり判定（台座のとなりに立ってぬすむ）
for (let i = 0; i < 5; i++) { const p = pedestalPos(i); obstacles.push({ x: p.x, z: p.z, r: 1.0 }); }

// トナカイの寝床（わら）
box(3.4, 0.3, 3.4, 0xd9b44a, NEST.x, 0.15, NEST.z + 2);
box(2.8, 0.18, 2.8, 0xf2d77a, NEST.x, 0.38, NEST.z + 2);

// ===== 奥のエリア（聖なるエリア） =====
const holyFloor = new THREE.Mesh(new THREE.BoxGeometry(60, 0.12, 33), new THREE.MeshStandardMaterial({ color: 0xfff6e0, roughness: 0.5 }));
holyFloor.position.set(0, 0.06, -55.5); holyFloor.receiveShadow = true; scene.add(holyFloor);
box(4.6, 0.13, 24, 0xffd54a, 0, 0.07, -51).castShadow = false;
box(4.0, 0.15, 24, 0xb71c1c, 0, 0.08, -51).castShadow = false;
const orbMat = new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffc107, emissiveIntensity: 0.9 });
for (const z of [-44, -52, -60, -68]) for (const x of [-10, 10]) {
  cyl(0.7, 0.85, 6, 0xfffdf5, x, 3, z, scene, 16);
  cyl(1.05, 1.05, 0.4, 0xffd54a, x, 6.2, z, scene, 16);
  cyl(1.05, 1.05, 0.3, 0xffd54a, x, 0.15, z, scene, 16);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), orbMat); orb.position.set(x, 6.9, z); scene.add(orb);
  obstacles.push({ x, z, r: 0.95 });
}
// サンタのベッド
const SANTA_BED = new THREE.Vector3(0, 0, -49.9); // 足の位置（頭は奥側）
box(2.6, 0.5, 5.2, 0x111116, 0, 0.25, -52.1);
box(2.4, 0.12, 5.0, 0x5a0d0d, 0, 0.52, -52.1);
box(1.9, 0.4, 1.0, 0xffffff, 0, 0.7, -54.1);
// ディバインの祭壇
cyl(6.4, 6.4, 0.16, 0xffd54a, 0, 0.08, -64, scene, 48).castShadow = false;
cyl(6.0, 6.0, 0.18, 0x1a1f4d, 0, 0.09, -64, scene, 48).castShadow = false;
cyl(3.0, 3.2, 0.4, 0xfffaf0, 0, 0.2, -64, scene, 40);
cyl(2.2, 2.4, 0.4, 0xffd54a, 0, 0.6, -64, scene, 40);
const altar = cyl(1.2, 1.4, 1.6, 0xffffff, 0, 1.6, -64, scene, 32);
altar.material = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x332a10, metalness: 0.3, roughness: 0.3 });
obstacles.push({ x: 0, z: -64, r: 1.5 });
const holySign = textSprite('✨ 聖なるエリア ✨', { px: 72, height: 2.4, bg: 'rgba(214,160,0,0.9)' });
holySign.position.set(0, 4.8, -71); holySign.material.depthTest = true; scene.add(holySign);

// ===== 氷のかべと門 =====
const wallMat = new THREE.MeshStandardMaterial({ color: 0xcfeeff, roughness: 0.2, metalness: 0.1, emissive: 0x0d2233 });
for (let x = -30; x <= 30; x += 2) {
  if (Math.abs(x) < 5) continue;
  const h = 3 + (Math.abs(x) % 4 === 0 ? 0.6 : 0);
  const b = new THREE.Mesh(new THREE.BoxGeometry(2.05, h, 1.4), wallMat);
  b.position.set(x, h / 2, WALL_Z); b.castShadow = true; b.receiveShadow = true; scene.add(b);
  obstacles.push({ x, z: WALL_Z, r: 1.1 });
}
box(1.25, 5.6, 1.78, 0xc62828, -5, 2.8, WALL_Z); box(1.25, 5.6, 1.78, 0xc62828, 5, 2.8, WALL_Z);
// 金のかざり（赤い横木と面が重なってチラつかないように、少し上・少し大きめに）
box(1.6, 0.5, 2.0, 0xffd54a, -5, 6.0, WALL_Z); box(1.6, 0.5, 2.0, 0xffd54a, 5, 6.0, WALL_Z);
box(11.4, 0.8, 1.7, 0xc62828, 0, 5.6, WALL_Z);
const doorL = new THREE.Group(); doorL.position.set(-4.4, 0, WALL_Z); scene.add(doorL);
const doorR = new THREE.Group(); doorR.position.set(4.4, 0, WALL_Z); scene.add(doorR);
for (const [door, sd] of [[doorL, 1], [doorR, -1]]) {
  box(4.4, 4.4, 0.35, 0x8e1b1b, sd * 2.2, 2.2, 0, door);
  box(4.4, 0.3, 0.4, 0xffd54a, sd * 2.2, 3.6, 0, door);
  box(4.4, 0.3, 0.4, 0xffd54a, sd * 2.2, 0.8, 0, door);
  box(0.3, 0.8, 0.45, 0xffd54a, sd * 0.4, 2.2, 0, door);
}
for (const x of [-3.3, -1.1, 1.1, 3.3]) obstacles.push({ x, z: WALL_Z, r: 1.1, gate: true });
let gateSign = null, gateOpen = false, gateAnim = 1;
function setGateSign(text, bg) {
  if (gateSign) scene.remove(gateSign);
  gateSign = textSprite(text, { px: 60, height: 1.3, bg });
  gateSign.position.set(0, 7.1, WALL_Z); scene.add(gateSign);
}
setGateSign('🔒 プレゼントを5こ盗むと開く', 'rgba(0,0,0,0.6)');
function openGate(instant) {
  if (gateOpen) return;
  gateOpen = true;
  for (let i = obstacles.length - 1; i >= 0; i--) if (obstacles[i].gate) obstacles.splice(i, 1);
  gateAnim = instant ? 1 : 0;
  setGateSign('🔓 奥のエリア', 'rgba(214,160,0,0.9)');
}

// --- 木・プレゼント箱・雪だるま ---
function makeTree(x, z, s = 1, collide = true) {
  const g = new THREE.Group();
  cyl(0.35 * s, 0.45 * s, 1.2 * s, 0x7a4a24, 0, 0.6 * s, 0, g, 8);
  const greens = [0x1f7a3a, 0x23894a, 0x2a9a55];
  for (let k = 0; k < 3; k++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry((2.0 - k * 0.5) * s, 1.9 * s, 8), mat(greens[k]));
    cone.position.y = (1.7 + k * 1.15) * s; cone.castShadow = true; g.add(cone);
  }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.35 * s), new THREE.MeshLambertMaterial({ color: 0xffd700, emissive: 0x665500 }));
  star.position.y = 4.9 * s; g.add(star);
  const balls = [0xe53935, 0xffd54a, 0x42a5f5, 0xffffff];
  for (let k = 0; k < 6; k++) {
    const a = k * 2.2 + x, hy = 1.3 + (k % 3) * 1.1;
    const rr = (1.75 - (k % 3) * 0.5) * 0.8 * s;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.17 * s, 8, 6), mat(balls[k % 4]));
    b.position.set(Math.cos(a) * rr, hy * s, Math.sin(a) * rr); g.add(b);
  }
  g.position.set(x, 0, z);
  scene.add(g);
  if (collide) obstacles.push({ x, z, r: 1.3 * s });
}
function makeGift(x, z, color, ribbon) {
  const g = new THREE.Group();
  box(1.9, 1.6, 1.9, color, 0, 0.8, 0, g);
  box(1.95, 1.62, 0.35, ribbon, 0, 0.8, 0, g);
  box(0.35, 1.62, 1.95, ribbon, 0, 0.8, 0, g);
  box(0.9, 0.35, 0.35, ribbon, 0, 1.75, 0, g).rotation.y = 0.6;
  g.position.set(x, 0, z); g.rotation.y = x * 0.37;
  scene.add(g);
  obstacles.push({ x, z, r: 1.3 });
}
function makeSnowman(x, z) {
  const g = new THREE.Group();
  const s1 = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 12), mat(0xffffff)); s1.position.y = 1; s1.castShadow = true; g.add(s1);
  const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), mat(0xffffff)); s2.position.y = 2.6; s2.castShadow = true; g.add(s2);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.5, 8), mat(0xff8a00)); nose.rotation.x = Math.PI / 2; nose.position.set(0, 2.6, 0.9); g.add(nose);
  box(0.12, 0.12, 0.05, 0x222222, -0.25, 2.85, 0.68, g); box(0.12, 0.12, 0.05, 0x222222, 0.25, 2.85, 0.68, g);
  cyl(0.55, 0.55, 0.6, 0x222222, 0, 3.55, 0, g); cyl(0.8, 0.8, 0.08, 0x222222, 0, 3.25, 0, g);
  box(1.6, 0.2, 0.3, 0xe53935, 0, 2.0, 0.2, g);
  g.position.set(x, 0, z); scene.add(g);
  obstacles.push({ x, z, r: 1.2 });
}
[[-14, -8], [-6, -4], [5, -9], [14, -3], [-18, 4], [-9, 8], [0, 4], [10, 7], [19, 10], [-14, 15], [-4, 16], [7, 17], [21, 15],
 [-20, -16], [20, -16], [-23, 21], [23, 22], [-25, -30], [25, -30]].forEach(([x, z]) => makeTree(x, z));
function makeRock(x, z, s = 1) {
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1.3 * s, 0), mat(0xdbe7f5));
  m.scale.set(1, 0.7, 1); m.position.set(x, 0.6 * s, z); m.rotation.set(x, z, 0);
  m.castShadow = true; m.receiveShadow = true; scene.add(m);
  const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0 * s, 0), mat(0xffffff));
  cap.scale.set(1, 0.45, 1); cap.position.set(x, 1.15 * s, z); scene.add(cap);
  obstacles.push({ x, z, r: 1.3 * s });
}
makeRock(-2, -12);
makeRock(10, -15);
makeRock(-11, -1, 1.1);
makeRock(3, 11);
makeSnowman(-13.5, 21.5);

// --- ランニングマシーン ---
const beltTex = (() => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#1f1f1f'; x.fillRect(0, 0, 64, 64);
  x.fillStyle = '#3d3d3d'; for (let i = 0; i < 64; i += 16) x.fillRect(0, i, 64, 6);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 5); t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const tmFrameMat = new THREE.MeshStandardMaterial({ color: 0x42a5f5, roughness: 0.4, metalness: 0.3 });
const treadmill = (() => {
  const g = new THREE.Group();
  const part = (w, h, d, x, y, z, m = tmFrameMat) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  part(2.9, 0.4, 4.6, 0, 0.2, 0);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 4.3), new THREE.MeshLambertMaterial({ map: beltTex }));
  belt.position.y = 0.43; belt.receiveShadow = true; g.add(belt);
  part(0.18, 1.8, 0.18, -1.25, 1.1, -2.1); part(0.18, 1.8, 0.18, 1.25, 1.1, -2.1);
  part(2.68, 0.18, 0.18, 0, 1.95, -2.1);
  part(0.14, 0.14, 1.7, -1.25, 1.55, -1.3); part(0.14, 0.14, 1.7, 1.25, 1.55, -1.3);
  part(1.5, 0.72, 0.22, 0, 2.3, -2.15, mat(0x263238)).rotation.x = -0.4;
  part(1.2, 0.45, 0.05, 0, 2.32, -2.02, new THREE.MeshBasicMaterial({ color: 0x00e676 })).rotation.x = -0.4;
  g.position.set(TM.x, 0, TM.z);
  scene.add(g);
  return { g, label: null, upSign: null };
})();
// --- ランクアップできるときの赤い矢印（ロブロックス風の誘導） ---
const guideMat = new THREE.MeshStandardMaterial({ color: 0xff1f1f, emissive: 0xb00000, emissiveIntensity: 0.6, roughness: 0.4 });
const tmArrow = new THREE.Group();
{
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.1, 4), guideMat); head.rotation.x = Math.PI; head.rotation.y = Math.PI / 4; head.position.y = 0.55;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 0.5), guideMat); shaft.position.y = 1.6;
  tmArrow.add(head, shaft);
  tmArrow.traverse(o => { if (o.isMesh) o.castShadow = true; });
}
tmArrow.position.set(TM.x, 3.6, TM.z + 0.6); tmArrow.scale.setScalar(1.3); tmArrow.visible = false; scene.add(tmArrow);
// 地面の矢印の列（プレイヤー → ランニングマシーン）
const chevShape = new THREE.Shape();
chevShape.moveTo(0, 0.6); chevShape.lineTo(0.7, 0); chevShape.lineTo(0.7, -0.4); chevShape.lineTo(0, 0.2); chevShape.lineTo(-0.7, -0.4); chevShape.lineTo(-0.7, 0); chevShape.closePath();
const chevGeo = new THREE.ShapeGeometry(chevShape); chevGeo.rotateX(-Math.PI / 2);
const chevMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false });
const chevrons = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(chevGeo, chevMat); m.renderOrder = 5; m.scale.setScalar(1.4); m.visible = false; scene.add(m); return m; });
// 赤い矢印の行き先（なければ null）。y は空中の矢印の高さ
const G_TM = { x: TM.x, z: TM.z + 0.6, y: 3.6 }, G_GATE = { x: 0, z: WALL_Z - 3, y: 5 }, G_DIVINE = { x: 0, z: -64, y: 5.2 }, G_SANTA = { x: 0, z: -47, y: 4 };
function guideTarget(pp) {
  if (boss.active) {
    if (boss.phase !== 3) return null;
    if (f2.carry) return { x: PURE_POS.x, z: PURE_POS.z, y: 4.6 };
    if (f2.shield && f2dp.visible) return { x: DP_POS.x, z: DP_POS.z, y: 4.4 };
    return null;
  }
  // ランクアップできるとき ＋ いちばん最初（まだ何も盗んでいなくて、きたえきっていないとき）
  // ランクアップできるとき・トレーニングがMAXになっていないとき
  if (!save.got[5] && (canRankUp() || (save.train | 0) < trainCap())) return player.carrying ? 'hide' : G_TM;
  if (!divineMode() || save.got[5]) return null;
  if (player.carrying) return player.carrying.def.divine ? { x: SPAWN.x, z: SPAWN.z, y: 3 } : null;
  if (save.boss === 1 && !save.sword) return null; // クロウのところへは矢印なし
  if (pp.z > WALL_Z - 1) return G_GATE; // まずは聖なるエリアへ
  return save.boss === 2 ? G_DIVINE : G_SANTA;
}
function updateGuide(dt, pp) {
  let tg = started && !cine && !hatching && !modalOpen ? guideTarget(pp) : null;
  const hideChev = tg === 'hide';
  if (hideChev) tg = G_TM;
  const show = !!tg;
  tmArrow.visible = show;
  treadmill.upSign.visible = canRankUp();
  treadmill.maxSign.visible = !canRankUp() && (save.train | 0) >= trainCap();
  if (treadmill.maxSign.visible) treadmill.maxSign.position.y = 2.3 + Math.sin(clockT * 4) * 0.12;
  if (show) { tmArrow.position.set(tg.x, tg.y + Math.abs(Math.sin(clockT * 3)) * 1.0, tg.z); tmArrow.rotation.y += dt * 2; }
  const dx = (tg ? tg.x : 0) - pp.x, dz = (tg ? tg.z : 0) - pp.z, d = Math.hypot(dx, dz);
  const path = show && !hideChev && d > 4.5;
  const ux = dx / (d || 1), uz = dz / (d || 1), yaw = Math.atan2(-ux, -uz);
  const off = (clockT * 2.2) % 1.8;
  chevrons.forEach((c, i) => {
    const t = 1.6 + i * 1.8 + off;
    c.visible = path && t < d - 2;
    if (!c.visible) return;
    c.position.set(pp.x + ux * t, 0.2, pp.z + uz * t); // 聖なるエリアの床（高さ0.12）より上に
    c.rotation.y = yaw;
  });
  chevMat.opacity = 0.65 + Math.sin(clockT * 6) * 0.25;
}

function refreshTreadmill() {
  const lv = TM_LEVELS[save.tmRank];
  if (!lv.rainbow) tmFrameMat.color.setHex(lv.color);
  tmFrameMat.emissive.setHex(save.tmRank >= 4 ? 0x223344 : 0x000000);
  if (treadmill.label) treadmill.g.remove(treadmill.label);
  treadmill.label = textSprite(`${lv.name}  +${lv.gain}/秒`, lv.rainbow ? { px: 52, height: 0.75, rainbow: true } : { px: 52, height: 0.75, color: lv.css });
  treadmill.label.position.set(0, 4.7, -2.1);
  treadmill.g.add(treadmill.label);
  if (!treadmill.upSign) {
    treadmill.upSign = textSprite('▲ ランクアップ！', { px: 60, height: 1.0, color: '#ffffff', bg: 'rgba(30,160,70,0.95)' });
    treadmill.upSign.position.set(0, 2.3, 3.4); // マシーンの手前
    treadmill.g.add(treadmill.upSign);
    treadmill.maxSign = textSprite('★ トレーニング MAX！', { px: 60, height: 1.0, color: '#3a2a00', bg: 'rgba(255,200,0,0.95)' });
    treadmill.maxSign.position.set(0, 2.3, 3.4);
    treadmill.g.add(treadmill.maxSign);
  }
  treadmill.upSign.visible = canRankUp();
}
const canRankUp = () => save.tmRank < Math.min(TM_LEVELS.length - 1, countAll());
const trainCap = () => TM_LEVELS[save.tmRank].cap;
const tmSign = textSprite('🏃 トレーニング', { px: 64, height: 1.2, bg: 'rgba(255,111,0,0.85)' });
tmSign.position.set(TM.x, 6.0, TM.z - 2.1);
scene.add(tmSign);

// 頭の上に浮かぶ「+1」などの文字
const floaters = [];
refreshTreadmill();
function rankUp() {
  if (!canRankUp()) return;
  save.tmRank++;
  writeSave();
  refreshTreadmill();
  const lv = TM_LEVELS[save.tmRank];
  sfx.hatch();
  confetti(50);
  const ft = textSprite('RANK UP!', { px: 72, height: 1.2, rainbow: true, bg: null });
  ft.position.set(TM.x, 4.5, TM.z - 1); scene.add(ft); floaters.push({ s: ft, t: 0 });
  toast(`⬆️ <b>${lv.name}</b> にランクアップ！`, 2200);
}
function floatText(text, color) {
  const s = textSprite(text, { px: 64, height: 0.9, color, bg: null });
  s.position.set(player.g.position.x, 4.6, player.g.position.z);
  scene.add(s);
  floaters.push({ s, t: 0 });
}
makeSnowman(15, 31);
// まわりの飾りの森（当たり判定なし）
for (let x = -36; x <= 36; x += 6) { makeTree(x, -76, 1.3, false); makeTree(x + 3, 40, 1.3, false); }
for (let z = -72; z <= 36; z += 6) { makeTree(-34, z, 1.3, false); makeTree(34, z + 3, 1.3, false); }

// 雪
const SNOW_N = 700;
const snowGeo = new THREE.BufferGeometry();
const snowPos = new Float32Array(SNOW_N * 3);
for (let i = 0; i < SNOW_N; i++) {
  snowPos[i * 3] = (Math.random() - 0.5) * 80;
  snowPos[i * 3 + 1] = Math.random() * 25;
  snowPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
}
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, transparent: true, opacity: 0.9 }));
scene.add(snow);

// タップ地点のマーカー
const marker = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.7, 24), new THREE.MeshBasicMaterial({ color: 0x00e676, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
marker.rotation.x = -Math.PI / 2; marker.visible = false;
scene.add(marker);

// =====================================================================
// キャラクター（ブロック体型）
// =====================================================================
function makeBlocky(c) {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const legL = new THREE.Group(); legL.position.set(-0.28, 1, 0); box(0.5, 1, 0.55, c.pants, 0, -0.5, 0, legL); body.add(legL);
  const legR = new THREE.Group(); legR.position.set(0.28, 1, 0); box(0.5, 1, 0.55, c.pants, 0, -0.5, 0, legR); body.add(legR);
  box(1.12, 1.1, 0.6, c.shirt, 0, 1.55, 0, body);
  const armL = new THREE.Group(); armL.position.set(-0.8, 2.05, 0); box(0.45, 0.8, 0.5, c.shirt, 0, -0.35, 0, armL); box(0.42, 0.3, 0.47, c.skin, 0, -0.9, 0, armL); body.add(armL);
  const armR = new THREE.Group(); armR.position.set(0.8, 2.05, 0); box(0.45, 0.8, 0.5, c.shirt, 0, -0.35, 0, armR); box(0.42, 0.3, 0.47, c.skin, 0, -0.9, 0, armR); body.add(armR);
  const head = new THREE.Group(); head.position.set(0, 2.55, 0);
  box(0.82, 0.82, 0.82, c.skin, 0, 0, 0, head);
  box(0.13, 0.18, 0.03, 0x1b1b1b, -0.18, 0.08, 0.42, head);
  box(0.13, 0.18, 0.03, 0x1b1b1b, 0.18, 0.08, 0.42, head);
  box(0.32, 0.07, 0.03, 0x1b1b1b, 0, -0.17, 0.42, head);
  body.add(head);
  scene.add(g);
  return { g, body, legL, legR, armL, armR, head, phase: 0, arms: 0 };
}
function animateBlocky(ch, moving, rate, dt, armsUp = false) {
  if (moving) ch.phase += dt * rate;
  const a = moving ? Math.sin(ch.phase) * 0.8 : 0;
  const k = Math.min(1, dt * 14);
  ch.legL.rotation.x += (a - ch.legL.rotation.x) * k;
  ch.legR.rotation.x += (-a - ch.legR.rotation.x) * k;
  const armT = armsUp ? -Math.PI * 0.92 : null;
  ch.armL.rotation.x += ((armT ?? -a * 0.8) - ch.armL.rotation.x) * k;
  ch.armR.rotation.x += ((armT ?? a * 0.8) - ch.armR.rotation.x) * k;
  ch.body.position.y = moving ? Math.abs(Math.sin(ch.phase)) * 0.1 : 0;
}

// --- けい ---
// 毛並みのテクスチャ（灰色・背中に濃いすじ）
function furTexture(base, dark, light, stripe) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 256, 128);
  if (stripe) { // u=0.75 が背中
    const g = x.createLinearGradient(150, 0, 234, 0);
    g.addColorStop(0, 'rgba(40,40,40,0)'); g.addColorStop(0.5, 'rgba(40,40,40,0.75)'); g.addColorStop(1, 'rgba(40,40,40,0)');
    x.fillStyle = g; x.fillRect(150, 0, 84, 128);
  }
  for (let i = 0; i < 2600; i++) {
    x.strokeStyle = Math.random() < 0.5 ? dark : light;
    x.globalAlpha = 0.25 + Math.random() * 0.35;
    const px = Math.random() * 256, py = Math.random() * 128;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + (Math.random() - 0.5) * 3, py + 3 + Math.random() * 4); x.stroke();
  }
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  return t;
}
function makeHamster() {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const furMat = new THREE.MeshLambertMaterial({ map: furTexture('#8c8a88', '#5a5856', '#b5b2ae', true) });
  const headMat = new THREE.MeshLambertMaterial({ map: furTexture('#8f8d8a', '#605e5b', '#b9b6b2', false) });
  const lightMat = new THREE.MeshLambertMaterial({ map: furTexture('#c4c1bd', '#9c9995', '#e2dfdb', false) });
  const pinkMat = new THREE.MeshLambertMaterial({ color: 0xd9a8a2 });
  const footMat = new THREE.MeshLambertMaterial({ color: 0xe9e3df });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.05, metalness: 0.2 });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const ball = (r, m, x, y, z, sx = 1, sy = 1, sz = 1, parent = body) => {
    const o = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), m);
    o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; parent.add(o); return o;
  };
  // からだ・おなか
  ball(1, furMat, 0, 1.2, 0, 0.95, 1.1, 0.85);
  ball(0.8, lightMat, 0, 1.05, 0.3, 0.85, 1.0, 0.6);
  // 足
  const legL = new THREE.Group(); legL.position.set(-0.4, 0.42, 0.12); body.add(legL);
  const legR = new THREE.Group(); legR.position.set(0.4, 0.42, 0.12); body.add(legR);
  ball(0.2, footMat, 0, -0.24, 0.06, 1.1, 1.0, 1.4, legL);
  ball(0.2, footMat, 0, -0.24, 0.06, 1.1, 1.0, 1.4, legR);
  // 前足（胸の前）
  const armL = new THREE.Group(); armL.position.set(-0.5, 1.55, 0.55); body.add(armL);
  const armR = new THREE.Group(); armR.position.set(0.5, 1.55, 0.55); body.add(armR);
  ball(0.17, pinkMat, 0, -0.22, 0.05, 1, 1.5, 1, armL);
  ball(0.17, pinkMat, 0, -0.22, 0.05, 1, 1.5, 1, armR);
  // あたま
  const head = new THREE.Group(); head.position.set(0, 2.15, 0.05); body.add(head);
  ball(0.82, headMat, 0, 0, 0, 1.08, 0.92, 0.95, head);
  ball(0.36, lightMat, -0.42, -0.25, 0.45, 1, 0.85, 0.8, head);
  ball(0.36, lightMat, 0.42, -0.25, 0.45, 1, 0.85, 0.8, head);
  for (const sd of [-1, 1]) {
    ball(0.31, eyeMat, sd * 0.4, 0.1, 0.56, 1, 1.05, 0.6, head);
    ball(0.045, shineMat, sd * 0.4 + 0.1, 0.24, 0.73, 1, 1, 1, head);
    ball(0.26, headMat, sd * 0.6, 0.62, -0.05, 1, 1, 0.45, head);
    ball(0.16, pinkMat, sd * 0.6, 0.62, 0.02, 1, 1, 0.4, head);
  }
  ball(0.09, pinkMat, 0, -0.1, 0.8, 1.2, 0.9, 1, head);
  scene.add(g);
  return { g, body, legL, legR, armL, armR, head, phase: 0, arms: 0 };
}
const player = makeHamster();
const playerTag = textSprite(PLAYER_NAME, { px: 60, height: 0.9 });
playerTag.position.y = 3.6; player.g.add(playerTag);
player.g.position.copy(SPAWN);
player.g.rotation.y = Math.PI;

// --- サンタ ---
const evilEyeMat = new THREE.MeshStandardMaterial({ color: 0xff1a1a, emissive: 0xff0000, emissiveIntensity: 1.2 });
function evilEyes(parent, x, y, z, w = 0.16, h = 0.1) {
  for (const sd of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), evilEyeMat);
    e.position.set(sd * x, y, z); e.rotation.z = sd * -0.25; parent.add(e); // つり目
  }
}
function makeSanta(evil = true) {
  const C = evil
    ? { skin: 0xb9aea6, shirt: 0x17171c, pants: 0x101014, belt: 0x050505, buckle: 0xb71c1c, trim: 0x7a0f0f, beard: 0x3a3a42, mus: 0x2a2a30, hat: 0x111116 }
    : { skin: 0xffd2a6, shirt: 0xd62828, pants: 0xb71c1c, belt: 0x1b1b1b, buckle: 0xffd54a, trim: 0xffffff, beard: 0xffffff, mus: 0xf0f0f0, hat: 0xd62828 };
  const s = makeBlocky({ skin: C.skin, shirt: C.shirt, pants: C.pants });
  box(1.16, 0.2, 0.64, C.belt, 0, 1.2, 0, s.body);
  box(0.3, 0.24, 0.05, C.buckle, 0, 1.2, 0.33, s.body);
  box(1.16, 0.15, 0.64, C.trim, 0, 1.03, 0, s.body);
  box(0.12, 0.7, 0.05, C.trim, 0, 1.6, 0.31, s.body);
  box(0.86, 0.5, 0.25, C.beard, 0, -0.3, 0.36, s.head);
  box(0.6, 0.12, 0.08, C.mus, 0, -0.08, 0.47, s.head);
  box(0.92, 0.2, 0.92, C.trim, 0, 0.47, 0, s.head);
  if (evil) {
    box(0.62, 0.08, 0.04, 0x111111, 0, 0.27, 0.43, s.head); // しかめたまゆ
    evilEyes(s.head, 0.18, 0.1, 0.44);
  } else {
    box(0.16, 0.08, 0.03, 0xff9e9e, -0.3, -0.02, 0.42, s.head); box(0.16, 0.08, 0.03, 0xff9e9e, 0.3, -0.02, 0.42, s.head); // ほっぺ
  }
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.0, 12), mat(C.hat));
  hat.position.set(0, 1.0, -0.05); hat.rotation.x = -0.25; hat.castShadow = true; s.head.add(hat);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), evil ? new THREE.MeshStandardMaterial({ color: 0xb71c1c, emissive: 0x550000 }) : mat(0xffffff));
  pom.position.set(0, 1.45, -0.2); s.head.add(pom);
  s.g.scale.setScalar(1.3);
  const tag = textSprite(evil ? 'ブラック・サンタ' : 'サンタ', evil ? { px: 60, height: 0.75, color: '#ff3b3b', bg: 'rgba(0,0,0,0.75)' } : { px: 60, height: 0.75, color: '#ffffff', bg: 'rgba(198,40,40,0.85)' });
  tag.position.y = 3.95; s.g.add(tag);
  s.tag = tag;
  return s;
}

// --- トナカイ（見張り役） ---
function makeReindeer(scale = 1, withTag = true, sleigh = false, evil = false) {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const brown = evil ? 0x1b1b21 : 0x8d5a34, dark = evil ? 0x0c0c0f : 0x5d3a1e;
  const antler = evil ? 0x4a4a55 : 0xd7b98a;
  box(1.0, 0.9, 1.9, brown, 0, 1.35, 0, body);
  box(0.9, 0.3, 1.0, evil ? 0x2c2c34 : 0xe8d2b0, 0, 1.0, 0.2, body);
  const legs = [];
  [[-0.32, 0.7], [0.32, 0.7], [-0.32, -0.7], [0.32, -0.7]].forEach(([x, z]) => {
    const l = new THREE.Group(); l.position.set(x, 0.95, z);
    box(0.28, 0.95, 0.28, dark, 0, -0.47, 0, l); body.add(l); legs.push(l);
  });
  box(0.45, 0.7, 0.45, brown, 0, 2.0, 0.85, body);
  const head = new THREE.Group(); head.position.set(0, 2.4, 1.1); body.add(head);
  box(0.6, 0.55, 0.85, brown, 0, 0, 0.1, head);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshLambertMaterial({ color: evil ? 0xb000ff : 0xff1744, emissive: evil ? 0x7000aa : 0x880000 }));
  nose.position.set(0, -0.02, 0.58); head.add(nose);
  if (evil) evilEyes(head, 0.2, 0.14, 0.45, 0.14, 0.09);
  box(0.1, 0.12, 0.03, 0x111111, -0.2, 0.12, 0.42, head); box(0.1, 0.12, 0.03, 0x111111, 0.2, 0.12, 0.42, head);
  [-1, 1].forEach(sd => {
    box(0.1, 0.6, 0.1, antler, sd * 0.25, 0.5, -0.1, head);
    box(0.45, 0.1, 0.1, antler, sd * 0.4, 0.75, -0.1, head);
    box(0.1, 0.35, 0.1, antler, sd * 0.55, 0.95, -0.1, head);
  });
  box(0.25, 0.25, 0.3, 0xffffff, 0, 1.6, -1.0, body);
  g.scale.setScalar(scale);
  if (sleigh) {
    const sl = new THREE.Group(); sl.position.set(0, 0, -3.4); g.add(sl);
    const slc = evil ? 0x141418 : 0xc62828, trim = evil ? 0x7a0f0f : 0xffd54a;
    box(1.9, 0.9, 2.4, slc, 0, 0.95, 0, sl);
    box(1.9, 1.3, 0.3, slc, 0, 1.6, -1.1, sl);
    box(2.0, 0.15, 2.5, trim, 0, 1.45, 0, sl);
    box(0.15, 0.15, 3.0, trim, -0.8, 0.12, 0.1, sl); box(0.15, 0.15, 3.0, trim, 0.8, 0.12, 0.1, sl);
    box(0.15, 0.7, 0.15, trim, -0.8, 0.45, 1.55, sl); box(0.15, 0.7, 0.15, trim, 0.8, 0.45, 1.55, sl);
    box(0.7, 0.6, 0.7, 0x2e7d32, -0.4, 1.75, 0.2, sl); box(0.6, 0.8, 0.6, 0x1565c0, 0.4, 1.85, -0.2, sl); box(0.5, 0.5, 0.5, 0xffd54a, 0, 2.3, 0.1, sl);
    box(0.06, 0.06, 1.4, 0x5d3a1e, -0.4, 1.3, -1.6, g); box(0.06, 0.06, 1.4, 0x5d3a1e, 0.4, 1.3, -1.6, g);
  }
  if (withTag) { const tag = textSprite(evil ? 'ブラック・トナカイ' : 'トナカイ', evil ? { px: 60, height: 0.7, color: '#c77dff', bg: 'rgba(0,0,0,0.75)' } : { px: 60, height: 0.7, color: '#ffb36b' }); tag.position.y = 3.8; g.add(tag); }
  scene.add(g);
  return { g, body, legs, head, phase: 0 };
}
function animateQuad(q, moving, rate, dt) {
  if (moving) q.phase += dt * rate;
  const a = moving ? Math.sin(q.phase) * 0.7 : 0;
  q.legs[0].rotation.x = a; q.legs[3].rotation.x = a;
  q.legs[1].rotation.x = -a; q.legs[2].rotation.x = -a;
  q.body.position.y = moving ? Math.abs(Math.sin(q.phase)) * 0.08 : 0;
}

// =====================================================================
// ペット
// =====================================================================
function makePet(type) {
  const g = new THREE.Group();
  const eyes = (y, z, sp = 0.18) => { box(0.1, 0.12, 0.03, 0x111111, -sp, y, z, g); box(0.1, 0.12, 0.03, 0x111111, sp, y, z, g); };
  const sph = (r, c, x, y, z) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat(c)); m.position.set(x, y, z); g.add(m); return m; };
  const cone = (r, h, c, x, y, z) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 12), mat(c)); m.position.set(x, y, z); g.add(m); return m; };
  const glow = c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.8 });
  switch (type) {
    case 'snowman': {
      sph(0.5, 0xffffff, 0, 0.48, 0); sph(0.37, 0xffffff, 0, 1.12, 0); sph(0.28, 0xffffff, 0, 1.62, 0);
      box(0.08, 0.08, 0.04, 0x111111, -0.1, 1.7, 0.25, g); box(0.08, 0.08, 0.04, 0x111111, 0.1, 1.7, 0.25, g);
      cone(0.06, 0.3, 0xff8a00, 0, 1.62, 0.38).rotation.x = Math.PI / 2;
      cyl(0.32, 0.32, 0.04, 0x222222, 0, 1.86, 0, g); cyl(0.2, 0.2, 0.32, 0x222222, 0, 2.04, 0, g); cyl(0.205, 0.205, 0.07, 0xd62828, 0, 1.93, 0, g);
      cyl(0.3, 0.32, 0.12, 0xd62828, 0, 1.38, 0, g); box(0.12, 0.35, 0.06, 0xd62828, 0.16, 1.22, 0.29, g);
      [1.2, 1.05, 0.9].forEach(y => box(0.07, 0.07, 0.04, 0x111111, 0, y, 0.36, g));
      box(0.5, 0.05, 0.05, 0x6d4c41, -0.5, 1.15, 0, g).rotation.z = 0.5; box(0.5, 0.05, 0.05, 0x6d4c41, 0.5, 1.15, 0, g).rotation.z = -0.5;
      break;
    }
    case 'cake': {
      cyl(0.74, 0.74, 0.05, 0xdddddd, 0, 0.03, 0, g, 32);
      cyl(0.6, 0.6, 0.5, 0xfff3e0, 0, 0.3, 0, g, 32); cyl(0.62, 0.62, 0.08, 0xffffff, 0, 0.55, 0, g, 32);
      cyl(0.42, 0.42, 0.38, 0xfff3e0, 0, 0.75, 0, g, 32); cyl(0.44, 0.44, 0.07, 0xffffff, 0, 0.94, 0, g, 32);
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; sph(0.08, 0xe53935, Math.cos(a) * 0.52, 0.63, Math.sin(a) * 0.52); }
      for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4; sph(0.08, 0xe53935, Math.cos(a) * 0.28, 1.02, Math.sin(a) * 0.28); }
      box(0.32, 0.04, 0.18, 0x5d4037, 0, 0.99, 0.12, g);
      cyl(0.045, 0.045, 0.3, 0xff5252, 0, 1.12, -0.1, g); box(0.02, 0.3, 0.05, 0xffffff, 0, 1.12, -0.06, g).rotation.y = 0.6;
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), glow(0xffc107)); fl.scale.y = 1.6; fl.position.set(0, 1.33, -0.1); g.add(fl);
      break;
    }
    case 'ginger': {
      const gb = 0xb5651d, ic = 0xffffff;
      box(0.7, 0.75, 0.22, gb, 0, 0.85, 0, g); box(0.62, 0.56, 0.22, gb, 0, 1.5, 0, g);
      box(0.34, 0.24, 0.22, gb, -0.5, 1.05, 0, g).rotation.z = 0.4; box(0.34, 0.24, 0.22, gb, 0.5, 1.05, 0, g).rotation.z = -0.4;
      box(0.26, 0.55, 0.22, gb, -0.2, 0.28, 0, g); box(0.26, 0.55, 0.22, gb, 0.2, 0.28, 0, g);
      box(0.08, 0.08, 0.03, ic, -0.13, 1.57, 0.12, g); box(0.08, 0.08, 0.03, ic, 0.13, 1.57, 0.12, g);
      box(0.24, 0.05, 0.03, ic, 0, 1.38, 0.12, g);
      [[1.05, 0xe53935], [0.85, 0x43a047], [0.65, 0xe53935]].forEach(([y, c]) => box(0.11, 0.11, 0.04, c, 0, y, 0.12, g));
      box(0.27, 0.04, 0.23, ic, -0.2, 0.12, 0.005, g); box(0.27, 0.04, 0.23, ic, 0.2, 0.12, 0.005, g);
      box(0.6, 0.06, 0.03, ic, 0, 1.9, 0.0, g).position.set(0, 1.62 + 0.18, 0.12);
      break;
    }
    case 'tree': {
      cyl(0.13, 0.16, 0.3, 0x6d4c41, 0, 0.15, 0, g);
      cone(0.72, 0.75, 0x2e7d32, 0, 0.62, 0); cone(0.56, 0.65, 0x388e3c, 0, 1.02, 0); cone(0.38, 0.55, 0x43a047, 0, 1.38, 0);
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.17), glow(0xffd54a)); st.position.y = 1.74; g.add(st); g.userData.spin = st;
      [[0.45, 0.5, 0.35, 0xe53935], [-0.4, 0.55, 0.4, 0x1e88e5], [0.1, 0.45, 0.62, 0xffd54a], [-0.3, 0.95, 0.32, 0xe53935], [0.32, 0.92, 0.3, 0xffd54a], [0.05, 1.3, 0.28, 0x1e88e5], [-0.55, 0.42, -0.3, 0xffd54a]]
        .forEach(([x, y, z, c]) => { const o = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), glow(c)); o.position.set(x, y, z); g.add(o); });
      [[-0.75, 0xd62828], [0.75, 0x1e88e5]].forEach(([x, c]) => { box(0.32, 0.28, 0.32, c, x, 0.14, 0.35, g); box(0.34, 0.06, 0.06, 0xffd54a, x, 0.29, 0.35, g); });
      break;
    }
    case 'santa': {
      const sn = makeSanta(false);
      scene.remove(sn.g); sn.tag.visible = false;
      sn.g.scale.setScalar(0.55); g.add(sn.g);
      sn.armR.rotation.z = 2.6; // 手をふる
      g.userData.wave = sn.armR;
      const light = new THREE.PointLight(0xffe08a, 2, 8); light.position.y = 2; g.add(light);
      break;
    }
    case 'chick':
      box(0.9, 0.85, 0.85, 0xffe14d, 0, 0.5, 0, g); box(0.25, 0.15, 0.25, 0xff9800, 0, 0.55, 0.5, g); eyes(0.72, 0.43);
      box(0.12, 0.4, 0.5, 0xffd21f, -0.5, 0.5, 0, g); box(0.12, 0.4, 0.5, 0xffd21f, 0.5, 0.5, 0, g); box(0.1, 0.25, 0.1, 0xffd21f, 0, 1.05, 0, g);
      break;
    case 'penguin':
      box(0.85, 1.2, 0.75, 0x263238, 0, 0.7, 0, g); box(0.65, 0.85, 0.05, 0xffffff, 0, 0.6, 0.38, g);
      box(0.22, 0.12, 0.25, 0xff9800, 0, 1.0, 0.45, g); eyes(1.15, 0.38); box(0.3, 0.1, 0.4, 0xff9800, -0.2, 0.05, 0.15, g); box(0.3, 0.1, 0.4, 0xff9800, 0.2, 0.05, 0.15, g);
      break;
    case 'fox':
      box(0.7, 0.6, 1.1, 0xff8a3d, 0, 0.6, 0, g); box(0.75, 0.65, 0.65, 0xff8a3d, 0, 1.05, 0.55, g); box(0.4, 0.3, 0.3, 0xffffff, 0, 0.9, 0.95, g);
      box(0.12, 0.1, 0.05, 0x111111, 0, 0.98, 1.1, g); eyes(1.15, 0.88);
      box(0.2, 0.3, 0.12, 0xff8a3d, -0.22, 1.5, 0.5, g); box(0.2, 0.3, 0.12, 0xff8a3d, 0.22, 1.5, 0.5, g);
      box(0.3, 0.3, 0.8, 0xff8a3d, 0, 0.85, -0.8, g).rotation.x = 0.5; box(0.3, 0.3, 0.25, 0xffffff, 0, 1.12, -1.15, g);
      [[-0.22, 0.35], [0.22, 0.35], [-0.22, -0.35], [0.22, -0.35]].forEach(([x, z]) => box(0.18, 0.35, 0.18, 0x5d2e0f, x, 0.17, z, g));
      break;
    case 'bear':
      box(1.1, 0.9, 1.4, 0xfafafa, 0, 0.75, 0, g); box(0.85, 0.75, 0.7, 0xfafafa, 0, 1.15, 0.85, g); box(0.18, 0.13, 0.05, 0x111111, 0, 1.05, 1.22, g);
      eyes(1.3, 1.21); box(0.22, 0.22, 0.12, 0xfafafa, -0.32, 1.6, 0.8, g); box(0.22, 0.22, 0.12, 0xfafafa, 0.32, 1.6, 0.8, g);
      [[-0.35, 0.45], [0.35, 0.45], [-0.35, -0.45], [0.35, -0.45]].forEach(([x, z]) => box(0.3, 0.35, 0.3, 0xeeeeee, x, 0.17, z, g));
      break;
    case 'reindeer': {
      const r = makeReindeer(0.5, false);
      scene.remove(r.g); g.add(r.g);
      break;
    }
    case 'dragon': {
      const m = new THREE.MeshStandardMaterial({ color: 0xffd54a, emissive: 0x6a4a00, metalness: 0.4, roughness: 0.4 });
      const add = (w, h, d, x, y, z, mm = m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mm); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; };
      add(0.9, 0.8, 1.4, 0, 0.8, 0); add(0.7, 0.65, 0.8, 0, 1.5, 0.8); add(0.5, 0.3, 0.4, 0, 1.4, 1.3);
      eyes(1.65, 1.21, 0.2);
      const pink = new THREE.MeshStandardMaterial({ color: 0xff6ec7, emissive: 0x551133 });
      const wl = add(1.4, 0.08, 0.8, -0.95, 1.3, -0.1, pink); wl.rotation.z = 0.5;
      const wr = add(1.4, 0.08, 0.8, 0.95, 1.3, -0.1, pink); wr.rotation.z = -0.5;
      g.userData.wings = [wl, wr];
      add(0.12, 0.4, 0.12, -0.2, 2.0, 0.7, pink); add(0.12, 0.4, 0.12, 0.2, 2.0, 0.7, pink);
      add(0.3, 0.3, 1.0, 0, 0.7, -1.1);
      [[-0.3, 0.4], [0.3, 0.4], [-0.3, -0.4], [0.3, -0.4]].forEach(([x, z]) => add(0.25, 0.45, 0.25, x, 0.22, z));
      const light = new THREE.PointLight(0xffe08a, 2, 8); light.position.y = 2; g.add(light);
      break;
    }
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// =====================================================================
// プレゼント（中身はペット）
// =====================================================================
function makeEggMesh(def) {
  // プレゼント箱（中心が原点、底は y=-0.65）
  const g = new THREE.Group();
  const m = def.divine
    ? new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.2, metalness: 0.6, emissive: 0xb36b00, emissiveIntensity: 0.35 })
    : new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.45, metalness: 0.05, emissive: def.glow ?? 0x000000 });
  const rm = def.divine
    ? new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3c4, emissiveIntensity: 0.5, metalness: 0.2, roughness: 0.2 })
    : new THREE.MeshStandardMaterial({ color: def.spot, roughness: 0.3 });
  const add = (geo, material, x, y, z, parent = g) => { const o = new THREE.Mesh(geo, material); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  add(new THREE.BoxGeometry(1.5, 1.3, 1.5), m, 0, 0, 0);
  add(new THREE.BoxGeometry(1.53, 1.31, 0.3), rm, 0, 0, 0);
  add(new THREE.BoxGeometry(0.3, 1.31, 1.53), rm, 0, 0, 0);
  const lid = new THREE.Group(); lid.position.y = 0.65; g.add(lid);
  add(new THREE.BoxGeometry(1.66, 0.32, 1.66), m, 0, 0.16, 0, lid);
  add(new THREE.BoxGeometry(1.69, 0.33, 0.32), rm, 0, 0.16, 0, lid);
  add(new THREE.BoxGeometry(0.32, 0.33, 1.69), rm, 0, 0.16, 0, lid);
  const bowGeo = new THREE.TorusGeometry(0.26, 0.09, 8, 16);
  const b1 = add(bowGeo, rm, -0.24, 0.55, 0, lid); b1.rotation.set(0, 0, 0.5);
  const b2 = add(bowGeo, rm, 0.24, 0.55, 0, lid); b2.rotation.set(0, 0, -0.5);
  add(new THREE.SphereGeometry(0.13, 10, 8), rm, 0, 0.4, 0, lid);
  g.scale.setScalar(def.size);
  g.userData.mat = m;
  g.userData.lid = lid;
  return g;
}

const eggs = EGG_DEFS.map((def, idx) => {
  const root = new THREE.Group();
  const mesh = makeEggMesh(def);
  root.add(mesh);
  const label = textSprite(def.divine ? '✨ Divine ✨' : def.name, def.divine ? { px: 60, height: 0.9, rainbow: true } : { px: 56, height: 0.75, color: def.labelColor ?? def.css, ...(def.labelBg ? { bg: def.labelBg } : {}) });
  label.position.y = def.size * 1.1 + 0.75;
  root.add(label);
  scene.add(root);
  const home = pedestalPos(idx);
  home.y = PED_H[idx] + def.size * 0.65;
  return { def, idx, root, mesh, label, home, state: 'pedestal', extras: null };
});
function placeEggHome(e) {
  e.root.position.copy(e.home);
  e.root.rotation.set(0, 0, 0);
  e.mesh.rotation.set(0, 0, 0);
  e.root.scale.setScalar(1);
  e.label.visible = true;
  e.state = 'pedestal';
}

// ディバインの演出（光の柱・光の輪・ライト）
function buildDivineExtras(e) {
  const p = e.home;
  const g = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.2, 40, 24, 1, true), beamMat);
  beam.position.set(p.x, 20, p.z); g.add(beam);
  const rings = [1.7, 2.2].map((r, i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.06, 8, 48), new THREE.MeshBasicMaterial({ color: i ? 0xfff3b0 : 0xffd54a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }));
    ring.position.copy(p); g.add(ring); return ring;
  });
  const light = new THREE.PointLight(0xffe08a, 1.5, 12);
  light.position.set(p.x, p.y + 1.5, p.z); g.add(light);
  scene.add(g);
  e.extras = { g, beamMat, rings, light };
}

// キラキラの粒（ディバイン・プレゼントのまわり）
const SPARK_N = 160;
const sparkTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,240,180,0.8)'); gr.addColorStop(1, 'rgba(255,220,120,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  x.fillStyle = 'rgba(255,255,255,0.9)'; x.fillRect(30, 2, 4, 60); x.fillRect(2, 30, 60, 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const sparkGeo = new THREE.BufferGeometry();
const sparkPos = new Float32Array(SPARK_N * 3), sparkCol = new Float32Array(SPARK_N * 3);
const SPARK_COLORS = [[1, 1, 1], [1, 0.85, 0.3], [1, 0.95, 0.6], [0.8, 0.95, 1]];
const sparkSeed = Array.from({ length: SPARK_N }, () => ({
  a: Math.random() * Math.PI * 2, r: 0.5 + Math.random() * 2.0, y: Math.random() * 4, v: 0.4 + Math.random() * 1.2,
  w: (Math.random() - 0.5) * 2, ph: Math.random() * Math.PI * 2, c: SPARK_COLORS[Math.floor(Math.random() * 4)],
}));
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3));
const sparkles = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ size: 0.85, map: sparkTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
sparkles.visible = false; sparkles.frustumCulled = false;
scene.add(sparkles);
const starTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  x.translate(32, 32); x.beginPath();
  for (let i = 0; i < 8; i++) { const r = i % 2 ? 9 : 28, a = (i / 8) * Math.PI * 2 - Math.PI / 2; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  x.closePath(); x.fillStyle = '#ffd54a'; x.fill(); x.lineWidth = 3; x.strokeStyle = '#ffffff'; x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const stars = Array.from({ length: 8 }, (_, i) => {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, transparent: true, depthWrite: false }));
  sp.userData = { a: (i / 8) * Math.PI * 2, r: 1.6 + (i % 3) * 0.35, h: (i % 4) * 0.6 - 0.6, ph: i * 1.3 };
  scene.add(sp); sp.visible = false; return sp;
});
function updateSparkles() {
  const e0 = eggs[5];
  for (const sp of stars) {
    sp.visible = e0.root.visible;
    if (!sp.visible) continue;
    const u = sp.userData, a = u.a + clockT * 1.2;
    sp.position.set(e0.root.position.x + Math.cos(a) * u.r, e0.root.position.y + u.h + Math.sin(clockT * 2 + u.ph) * 0.3, e0.root.position.z + Math.sin(a) * u.r);
    const sc = 0.25 + 0.4 * Math.max(0, Math.sin(clockT * 4 + u.ph));
    sp.scale.set(sc, sc, 1);
    sp.material.rotation = clockT * 2 + u.ph;
  }
  const e = eggs[5];
  sparkles.visible = e.root.visible;
  if (!sparkles.visible) return;
  sparkles.position.set(e.root.position.x, e.root.position.y - 1.2, e.root.position.z);
  for (let i = 0; i < SPARK_N; i++) {
    const sd = sparkSeed[i];
    const ang = sd.a + clockT * sd.w;
    sparkPos[i * 3] = Math.cos(ang) * sd.r;
    sparkPos[i * 3 + 1] = (sd.y + clockT * sd.v) % 4;
    sparkPos[i * 3 + 2] = Math.sin(ang) * sd.r;
    const tw = 0.15 + 0.85 * Math.max(0, Math.sin(clockT * 5 + sd.ph));
    sparkCol[i * 3] = sd.c[0] * tw; sparkCol[i * 3 + 1] = sd.c[1] * tw; sparkCol[i * 3 + 2] = sd.c[2] * tw;
  }
  sparkGeo.attributes.position.needsUpdate = true;
  sparkGeo.attributes.color.needsUpdate = true;
}

// =====================================================================
// 見張り（サンタ・トナカイ）
// =====================================================================
const guards = [];
// 敵の速さ：盗んだプレゼントのレアリティで決まる。
// 「その時点で最大まできたえたときの運ぶスピード」× 倍率。
// 倍率は、最大まできたえていれば約8マスの余裕で逃げきれ（Cosmic は少し多め）、
// 3〜4つ足りないと追いつかれるように計算した値（レアリティごとに台座と寝床の距離がちがうため）。
const CHASE_RATIO = [0.965, 0.975, 0.93, 0.94, 0.92, 1.08];
function maxCarrySpeed(k) {
  const cap = TM_LEVELS[Math.min(k, TM_LEVELS.length - 1)].cap;
  return (16 + 2 * k + cap) * EGG_DEFS[k].carry;
}
const chaseSpeedFor = def => { const k = EGG_DEFS.indexOf(def); return maxCarrySpeed(k) * CHASE_RATIO[k]; };
let lastStolen = EGG_DEFS[0];
const RETURN_SPEED = 45; // 帰るときは高速
// 寝ている見張り：プレゼントを盗むと起きて追いかけ、見失うと寝床にもどって寝る
class Guard {
  constructor(o) {
    Object.assign(this, o);
    this.state = 'sleep';
    this.t = 0;
    this.pos = this.model.g.position;
    this.alert = textSprite('!', { px: 110, height: 1.6, color: '#ff3b30', bg: null });
    this.alert.position.y = this.tagY + 1.2; this.alert.visible = false; this.model.g.add(this.alert);
    this.lost = textSprite('?', { px: 110, height: 1.4, color: '#ffe066', bg: null });
    this.lost.position.y = this.tagY + 1.2; this.lost.visible = false; this.model.g.add(this.lost);
    this.zzz = textSprite('Z z z', { px: 64, height: 1.0, color: '#bfe3ff', bg: null });
    this.zzz.position.copy(this.zzzPos); scene.add(this.zzz);
    this.pos.copy(this.bed);
    this.model.g.rotation.y = this.bedRotY;
    this.setPose(1);
    guards.push(this);
  }
  clampZone(p) { p.z = Math.min(p.z, this.leashZ(), 23.5); }
  moveTo(t, speed, dt, ghost = false) {
    const dx = t.x - this.pos.x, dz = t.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.05) return 0;
    const step = Math.min(d, speed * SPEED_SCALE * dt);
    const ox = this.pos.x, oz = this.pos.z;
    let ux = dx / d, uz = dz / d;
    // まっすぐ進めない（木や台座に引っかかる）ときは、横に回りこむ
    if (ghost) { // 寝床に帰るときは当たり判定なし
      this.pos.x = ox + ux * step; this.pos.z = oz + uz * step;
    } else for (const turn of [0, 1.1, -1.1, 1.8, -1.8]) {
      const c = Math.cos(turn), sn = Math.sin(turn);
      const tx = ux * c - uz * sn, tz = ux * sn + uz * c;
      this.pos.x = ox + tx * step; this.pos.z = oz + tz * step;
      collide(this.pos, 0.9);
      this.clampZone(this.pos);
      if (Math.hypot(this.pos.x - ox, this.pos.z - oz) > step * 0.5 || step < 0.01) { ux = tx; uz = tz; break; }
    }
    let diff = Math.atan2(ux, uz) - this.model.g.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    this.model.g.rotation.y += diff * Math.min(1, dt * 12);
    return d;
  }
  wake() { this.state = 'waking'; this.t = 0; sfx.alert(); toast(this.wakeMsg, 1800); }
  goHome() { if (['chase', 'search', 'waking'].includes(this.state)) { this.state = 'return'; this.setPose(0); } }
  update(dt) {
    const m = this.model, pp = player.g.position;
    const want = this.wantsChase();
    let moving = false;
    switch (this.state) {
      case 'sleep':
        this.setPose(1);
        if (want) this.wake();
        break;
      case 'waking': {
        this.t += dt;
        const k = Math.min(1, this.t / this.wakeTime());
        this.setPose(1 - k);
        if (k >= 1) this.state = 'chase';
        break;
      }
      case 'chase':
        if (!want) { this.state = 'search'; this.t = 0.6; }
        else { this.moveTo(pp, this.chaseSpeed(), dt); moving = true; }
        break;
      case 'search':
        this.t -= dt;
        if (want) this.state = 'chase';
        else if (this.t <= 0) this.state = 'return';
        break;
      case 'return':
        if (want) { this.state = 'chase'; break; }
        moving = true;
        if (this.moveTo(this.bed, RETURN_SPEED, dt, true) < 0.3) { this.state = 'lying'; this.t = 0; }
        break;
      case 'lying': {
        this.t += dt;
        const k = Math.min(1, this.t / 0.6);
        let diff = this.bedRotY - m.g.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        m.g.rotation.y += diff * Math.min(1, dt * 10);
        this.pos.x += (this.bed.x - this.pos.x) * k; this.pos.z += (this.bed.z - this.pos.z) * k;
        this.setPose(k);
        if (want) this.wake();
        else if (k >= 1) { m.g.rotation.y = this.bedRotY; this.state = 'sleep'; }
        break;
      }
    }
    const asleep = this.state === 'sleep';
    this.zzz.visible = asleep;
    if (asleep) { this.zzz.position.y = this.zzzPos.y + Math.sin(clockT * 1.5) * 0.25; this.zzz.material.opacity = 0.6 + Math.sin(clockT * 2) * 0.4; }
    this.alert.visible = this.state === 'waking' || this.state === 'chase';
    if (this.alert.visible) this.alert.position.y = this.tagY + 1.2 + Math.abs(Math.sin(clockT * 10)) * 0.3;
    this.lost.visible = this.state === 'search';
    if (['chase', 'search', 'return'].includes(this.state)) this.animate(moving, moving ? 14 : 0, dt);
    if (this.state === 'chase' && player.invuln <= 0 && distXZ(this.pos, pp) < this.catchR) caught(this);
  }
}
function chaseOK(pp, maxZ) { return !hatching && player.invuln <= 0 && !inBase(pp) && pp.z < maxZ; }

// エリア1：ソリのついたトナカイ
const reindeer = new Guard({
  model: makeReindeer(1.05, true, true, true), tagY: 2.9, catchR: 1.7, name: 'ブラック・トナカイ',
  bed: new THREE.Vector3(NEST.x, 0, NEST.z + 2), bedRotY: 0, zzzPos: new THREE.Vector3(NEST.x + 1.4, 3.0, NEST.z + 2.6),
  wakeMsg: '😈 ブラック・トナカイが目を覚ました！ 逃げろ〜！',
  wakeTime: () => 0.3,
  chaseSpeed: () => chaseSpeedFor(player.carrying ? player.carrying.def : lastStolen),
  leashZ: () => 23.5, // 陣地の手前まで
  wantsChase() {
    const c = player.carrying, pp = player.g.position;
    if (!c || !chaseOK(pp, 99)) return false;
    if (!c.def.divine) return true;
    // ディバインを持って近くを通ると起きる
    return (this.state !== 'sleep' && this.state !== 'lying') || distXZ(this.pos, pp) < 9;
  },
  setPose(k) {
    const md = this.model;
    md.body.position.y = -0.8 * k;
    md.legs[0].rotation.x = md.legs[1].rotation.x = -1.4 * k;
    md.legs[2].rotation.x = md.legs[3].rotation.x = 1.4 * k;
    md.head.rotation.x = 0.45 * k;
  },
  animate(moving, rate, dt) { animateQuad(this.model, moving, rate, dt); },
});

// 奥のエリア：サンタ
const santa = new Guard({
  model: makeSanta(), tagY: 3.0, catchR: 1.55, name: 'ブラック・サンタ',
  bed: SANTA_BED, bedRotY: 0, zzzPos: new THREE.Vector3(SANTA_BED.x + 1.3, 2.6, SANTA_BED.z - 4.5),
  wakeMsg: '😈 ブラック・サンタが目を覚ました！ 逃げろ〜！',
  wakeTime: () => 0.3,
  chaseSpeed: () => chaseSpeedFor(EGG_DEFS[5]),
  leashZ: () => 23.5, // 陣地の手前まで
  wantsChase() { const c = player.carrying; return !!c && c.def.divine && chaseOK(player.g.position, 99); },
  setPose(k) { this.model.g.rotation.x = -Math.PI / 2 * k; this.pos.y = 0.95 * k; },
  animate(moving, rate, dt) { animateBlocky(this.model, moving, rate, dt, false); },
});

// ディバインを手に入れたら、ブラック・トナカイはふつうのトナカイに入れかわる
const kindReindeer = makeReindeer(1.05, true, true, false);
kindReindeer.g.visible = false;
function swapReindeer(fx = false) {
  if (reindeer.state === 'gone') return;
  reindeer.state = 'gone';
  reindeer.model.g.visible = false; reindeer.zzz.visible = false;
  kindReindeer.g.position.set(reindeer.bed.x, 0, reindeer.bed.z);
  kindReindeer.g.rotation.y = 0;
  kindReindeer.g.visible = true;
  nestSign.visible = false; kindSign.visible = true;
  if (fx) { burst(V3(reindeer.bed.x, 1.5, reindeer.bed.z), 0xfff3b0, 40, 8, 1.1, 1, 1); burst(V3(reindeer.bed.x, 1.5, reindeer.bed.z), 0x9c27ff, 20, 6, 1, 0.8, 1); }
}

// =====================================================================
// 当たり判定
// =====================================================================
function collide(p, r) {
  for (const o of obstacles) {
    const dx = p.x - o.x, dz = p.z - o.z;
    const d = Math.hypot(dx, dz), min = r + o.r;
    if (d < min && d > 0.0001) { p.x = o.x + (dx / d) * min; p.z = o.z + (dz / d) * min; }
  }
  p.x = Math.max(BOUNDS.minX, Math.min(BOUNDS.maxX, p.x));
  p.z = Math.max(BOUNDS.minZ, Math.min(BOUNDS.maxZ, p.z));
}

// =====================================================================
// サウンド（効果音）
// =====================================================================
let actx = null;
function initAudio() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* noop */ } // iPadのマナーモードでも鳴らす
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) { actx = null; }
}
const music = createMusic(() => actx);
// いまの状況でかける曲：ディバインを手に入れた後は勝利のファンファーレ
const fieldMusic = () => (save.got[5] || player.carrying?.def.divine) ? 'victory' : save.boss === 2 ? 'hero' : save.boss === 1 ? 'broken' : 'xmas';
document.addEventListener('visibilitychange', () => {
  if (!actx) return;
  if (document.hidden) actx.suspend(); else actx.resume();
});
function tone(freq, dur, type = 'sine', vol = 0.15, when = 0, endFreq = null) {
  if (!actx) return;
  const t = actx.currentTime + when;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur + 0.05);
}
const sfx = {
  tap: () => tone(900, 0.06, 'sine', 0.05),
  steal: () => { tone(660, 0.12, 'square', 0.08); tone(990, 0.2, 'square', 0.08, 0.1); },
  alert: () => { tone(880, 0.1, 'square', 0.1); tone(880, 0.1, 'square', 0.1, 0.15); },
  caught: () => tone(500, 0.6, 'sawtooth', 0.12, 0, 120),
  wobble: () => tone(300, 0.08, 'triangle', 0.08),
  hatch: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.13, i * 0.11)),
  divine: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.5, 'sine', 0.12, i * 0.13)),
  jump: () => tone(420, 0.15, 'square', 0.05, 0, 840),
  up: () => { tone(700, 0.1, 'sine', 0.1); tone(1050, 0.15, 'sine', 0.1, 0.08); },
  swing: () => tone(1300, 0.13, 'triangle', 0.07, 0, 300),
  hit: () => { tone(180, 0.18, 'square', 0.16, 0, 60); tone(1500, 0.1, 'sine', 0.1); },
  slam: () => tone(130, 0.45, 'sawtooth', 0.18, 0, 40),
  boom: () => { tone(90, 0.9, 'sawtooth', 0.2, 0, 30); tone(60, 1.2, 'square', 0.12, 0.05, 25); },
  charge: (d = 1) => tone(80, d, 'sawtooth', 0.1, 0, 700),
  grow: () => { for (let i = 0; i < 6; i++) tone(70 + i * 18, 0.5, 'sawtooth', 0.1, i * 0.35, 40); },
  holy: () => [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 1.6, 'sine', 0.08, i * 0.07)),
  zap: () => tone(2200, 0.3, 'sine', 0.06, 0, 300),
  // 告知：キラッと上がるチャイム ＋ ドンッ
  announce: () => { tone(110, 0.5, 'sine', 0.22, 0, 55); [784, 1047, 1319, 1568, 2093].forEach((f, i) => { tone(f, 0.35, 'square', 0.05, 0.05 + i * 0.06); tone(f * 2, 0.5, 'sine', 0.06, 0.05 + i * 0.06); }); tone(1568, 0.9, 'triangle', 0.1, 0.4); tone(2093, 1.1, 'sine', 0.08, 0.45); },
  pop: () => { tone(300, 0.15, 'sine', 0.15, 0, 900); tone(1800, 0.2, 'sine', 0.06, 0.08, 2600); },
  notify: () => { tone(988, 0.12, 'sine', 0.1); tone(1319, 0.3, 'sine', 0.1, 0.12); },
  // パワーアップの掛け声：低いうなりがどんどん上がっていく
  powerup: () => { tone(70, 2.6, 'sawtooth', 0.16, 0, 420); tone(105, 2.6, 'square', 0.07, 0.1, 630); tone(52, 2.8, 'sawtooth', 0.12, 0, 160); for (let i = 0; i < 8; i++) tone(200 + i * 90, 0.25, 'sawtooth', 0.05, 0.6 + i * 0.25, 260 + i * 110); },
  scream: () => { for (let i = 0; i < 9; i++) tone(300 + Math.random() * 700, 0.13, 'sawtooth', 0.07, i * 0.1, 100 + Math.random() * 900); },
  blip: v => tone(v === 'evil' ? 110 : v === 'crow' ? 260 : 620, 0.045, v === 'evil' ? 'sawtooth' : 'square', 0.03),
};

// =====================================================================
// UI
// =====================================================================
const $ = id => document.getElementById(id);
let toastTimer = null;
function toast(html, ms = 2600) {
  const t = $('toast');
  t.innerHTML = html; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}
function playerSpeed() { return 16 + 2 * countAll() + (save.train | 0); }
function updateHUD() {
  const n = countFive();
  $('eggs').innerHTML = save.got[5] ? '🌈 全部クリア！' : divineMode() ? (save.boss === 2 ? '✨ ディバイン・プレゼントを手に入れよう！' : save.sword ? '⚔️ ブラック・サンタを倒せ！' : save.boss ? '📢 陣地の左の剣士に会いに行こう' : '✨ 奥のエリアへ行こう…！') : `🎁 ${n}`;
  const slow = player.carrying ? '<span class="slow">🐢 プレゼントが重い！</span>' : '';
  const sp = player.carrying ? Math.round(playerSpeed() * player.carrying.def.carry) : playerSpeed();
  $('speed').innerHTML = `⚡ Speed <span class="num">${sp}</span>${slow}`;
  // トレーニングのゲージ（MAXがひと目でわかるように）
  const cap = trainCap(), tr = Math.min(save.train | 0, cap), pill = $('trainPill');
  const capped = tr >= cap, finalRank = save.tmRank >= TM_LEVELS.length - 1;
  $('trFill').style.width = `${Math.round(tr / cap * 100)}%`;
  pill.classList.toggle('rankup', canRankUp());
  pill.classList.toggle('max', capped && !canRankUp());
  pill.classList.toggle('rainbowMax', capped && finalRank);
  $('trTxt').textContent = canRankUp() ? '⬆️ ランクアップ！' : capped ? (finalRank ? '🌈 MAX！' : '✅ MAX！') : `${tr} / ${cap}`;
}
function rarBadge(el, def) {
  el.textContent = def.name;
  el.className = 'rar' + (def.divine ? ' rainbow' : '');
  el.style.background = def.divine ? '' : def.css;
}
let modalOpen = false;
function showHint(idx, onClose, again = false) {
  const def = EGG_DEFS[idx];
  modalOpen = true;
  rarBadge($('hmRar'), def);
  $('hmPet').textContent = def.emoji;
  $('hintCard').classList.toggle('divine', !!def.divine);
  if (def.divine) {
    $('hmTitle').innerHTML = `<span class="rainbow-text">${def.petName}</span>`;
    $('hmLbl').textContent = '🎄 本物のメインプレゼントのありか';
  } else {
    $('hmTitle').textContent = def.petName;
    $('hmLbl').textContent = `🗺️ 本物のプレゼントのありか（${idx + 1}個目）`;
  }
  $('hmTitle').classList.add('name');
  $('hmText').textContent = decodeHint(HINTS[idx]);
  $('hintModal').classList.remove('hidden');
  $('hmClose').onclick = () => {
    $('hintModal').classList.add('hidden');
    modalOpen = false;
    if (onClose) onClose();
  };
}
const bgmBtn = $('bgmBtn');
const bgmIcon = () => { bgmBtn.textContent = music.muted ? '🔇' : '🎵'; };
bgmIcon();
bgmBtn.addEventListener('click', e => { e.stopPropagation(); initAudio(); music.setMuted(!music.muted); bgmIcon(); });
$('hmX').addEventListener('click', () => $('hmClose').onclick && $('hmClose').onclick());

function confetti(n = 120) {
  const colors = ['#ff4d4d', '#ffd54a', '#4dff88', '#4dc3ff', '#c04dff', '#ffffff'];
  for (let i = 0; i < n; i++) {
    const d = document.createElement('div');
    d.className = 'confetti';
    d.style.left = Math.random() * 100 + 'vw';
    d.style.background = colors[i % colors.length];
    d.style.animationDuration = 2.5 + Math.random() * 2.5 + 's';
    d.style.animationDelay = Math.random() * 1.5 + 's';
    document.body.append(d);
    setTimeout(() => d.remove(), 7000);
  }
}

// =====================================================================
// 入力（Roblox風：左スティックで移動・右ドラッグでカメラ・ジャンプ・長押しで盗む）
// =====================================================================
const canvas = renderer.domElement;
let pointerDown = false;
const keys = new Set();
let camYaw = 0, camPitch = 0.9, camDist = 26;
let jumpQueued = false, stealHeld = false;
const joyEl = $('joy'), knobEl = $('joyKnob'), promptEl = $('prompt');
const JOY_R = 60;
let joy = null;                 // { id, cx, cy, dx, dy }
const camPtrs = new Map();      // カメラ操作中の指
let pinchPrev = 0;
const span = () => { const [a, b] = [...camPtrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
const clampDist = d => Math.max(10, Math.min(45, d));

const tapRay = new THREE.Raycaster();
canvas.addEventListener('pointerdown', e => {
  initAudio();
  if (started && !modalOpen && treadmill.upSign.visible) {
    const r = canvas.getBoundingClientRect();
    tapRay.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    if (tapRay.intersectObject(treadmill.upSign).length) { rankUp(); return; }
  }
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
  // 画面の左下側をさわる → スティック
  if (e.pointerType !== 'mouse' && !joy && e.clientX < window.innerWidth * 0.45 && e.clientY > window.innerHeight * 0.25) {
    joy = { id: e.pointerId, cx: e.clientX, cy: e.clientY, dx: 0, dy: 0 };
    joyEl.style.left = e.clientX + 'px'; joyEl.style.top = e.clientY + 'px';
    joyEl.classList.add('on');
    knobEl.style.transform = 'translate(-50%, -50%)';
    return;
  }
  // それ以外 → カメラ（1本指で回転、2本指でズーム）
  camPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() });
  pinchPrev = camPtrs.size === 2 ? span() : 0;
});
canvas.addEventListener('pointermove', e => {
  if (joy && e.pointerId === joy.id) {
    let dx = e.clientX - joy.cx, dy = e.clientY - joy.cy;
    const d = Math.hypot(dx, dy);
    if (d > JOY_R) { dx *= JOY_R / d; dy *= JOY_R / d; }
    joy.dx = dx; joy.dy = dy;
    knobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    return;
  }
  const p = camPtrs.get(e.pointerId);
  if (!p) return;
  if (camPtrs.size === 1) {
    camYaw -= (e.clientX - p.x) * 0.007;
    camPitch = Math.max(0.25, Math.min(1.35, camPitch + (e.clientY - p.y) * 0.005));
  }
  p.x = e.clientX; p.y = e.clientY;
  if (camPtrs.size === 2) { const sp = span(); if (pinchPrev > 0 && sp > 0) camDist = clampDist(camDist * pinchPrev / sp); pinchPrev = sp; }
});
const ptrUp = e => {
  if (joy && e.pointerId === joy.id) {
    joy = null; joyEl.classList.remove('on');
    joyEl.style.left = ''; joyEl.style.top = '';
    knobEl.style.transform = 'translate(-50%, -50%)';
    return;
  }
  const cp = camPtrs.get(e.pointerId);
  if (cp && camPtrs.size === 1 && performance.now() - cp.t < 450 && Math.hypot(cp.x - cp.sx, cp.y - cp.sy) < 24) attack(); // タップで攻撃（ゆっくり・少しずれたタップでもOK） // タップで攻撃
  camPtrs.delete(e.pointerId);
  pinchPrev = camPtrs.size === 2 ? span() : 0;
};
canvas.addEventListener('pointerup', ptrUp);
canvas.addEventListener('pointercancel', ptrUp);
canvas.addEventListener('wheel', e => { e.preventDefault(); camDist = clampDist(camDist * (1 + e.deltaY * 0.001)); }, { passive: false });
window.addEventListener('keydown', e => {
  keys.add(e.code);
  if (e.code === 'Space') { jumpQueued = true; e.preventDefault(); }
  if (e.code === 'KeyE') stealHeld = true;
  if (e.code === 'KeyF' && !e.repeat) attack();
  if (cine && !e.repeat && ['Space', 'Enter', 'KeyE'].includes(e.code)) advance();
});
window.addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'KeyE') stealHeld = false; });
window.addEventListener('blur', () => { keys.clear(); stealHeld = false; });
$('jumpBtn').addEventListener('pointerdown', e => { e.preventDefault(); initAudio(); jumpQueued = true; });
promptEl.addEventListener('pointerdown', e => { e.preventDefault(); initAudio(); stealHeld = true; try { promptEl.setPointerCapture(e.pointerId); } catch (err) { /* noop */ } });
for (const ev of ['pointerup', 'pointercancel']) promptEl.addEventListener(ev, () => { stealHeld = false; });
function readInput() {
  let x = 0, y = 0;
  if (joy) { x = joy.dx / JOY_R; y = -joy.dy / JOY_R; }
  if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  const m = Math.hypot(x, y);
  if (m > 1) { x /= m; y /= m; }
  // スティックを半分ちょっと倒せば全速力（端まで倒さなくても最高速が出るように）
  return { x, y, m: m < 0.12 ? m : Math.min(1, m / 0.6) };
}
document.addEventListener('gesturestart', e => e.preventDefault());

// =====================================================================
// ゲーム進行
// =====================================================================
let started = false;
let clockT = 0;
let stealing = null;      // { egg, t }
let hatching = null;      // { egg, t, pet, popped }
let catchStreak = 0;
let trainT = 0, tmNotice = null;
player.target = null;
player.jumpY = 0;
player.vy = 0;
player.carrying = null;
player.invuln = 0;
const pets = [];

function caught(by) {
  sfx.caught();
  catchStreak++;
  if (player.carrying) placeEggHome(player.carrying);
  player.carrying = null;
  stealing = null;
  $('steal').style.display = 'none';
  player.g.position.copy(SPAWN);
  player.g.rotation.y = Math.PI;
  player.target = null; marker.visible = false;
  player.invuln = 2.0;
  guards.forEach(g => g.goHome());
  const who = by === santa ? '😈 ブラック・サンタ「ホッホッホー！つかまえたぞ〜！」' : '😈 ブラック・トナカイにつかまった！';
  const train = save.train < trainCap() || canRankUp() ? '<br><span style="font-size:22px">🏃 マシーンできたえよう！</span>' : '';
  toast(who + train, 3200);
  updateHUD();
}

function pickUp(egg) {
  stealing = null;
  $('steal').style.display = 'none';
  egg.state = 'carried';
  player.carrying = egg;
  if (egg.def.divine) {
    music.play('victory', 0.2);
    swapReindeer(true);
    confetti(120); burst(egg.root.position.clone(), 0xffe066, 40, 10, 1.2, 1, 2);
    toast('🌈 ディバイン・プレゼントを手に入れた！！<br><span style="font-size:22px">陣地に持ち帰って、開けよう！</span>', 4500);
    updateHUD();
    return;
  }
  sfx.steal();
  lastStolen = egg.def;
  const enemy = egg.def.divine ? '😈 ブラック・サンタ' : '😈 ブラック・トナカイ';
  const need = Math.ceil((maxCarrySpeed(egg.idx) - playerSpeed() * egg.def.carry) / egg.def.carry - 0.01);
  const judge = need <= 0 ? '✅ 鍛え方はバッチリ！ 全力で逃げろ！' : `⚠️ 鍛え方が足りないかも…（あと Speed +${need}）`;
  toast(`${egg.def.name}のプレゼントを盗んだ！ ${enemy}が来るぞ！<br><span style="font-size:22px">${judge}</span>`, 2600);
  updateHUD();
}

function deliver() {
  const egg = player.carrying;
  player.carrying = null;
  egg.state = 'delivered';
  const sp = slotPos(egg.idx);
  egg.root.position.set(sp.x, 0.8 + egg.def.size * 0.65, sp.z);
  egg.label.visible = false;
  player.target = null; marker.visible = false; pointerDown = false;
  hatching = { egg, t: 0, wob: 0 };
  toast('プレゼントを開けるよ…！', 1600);
  updateHUD();
}

function placePet(idx, pop = false) {
  const def = EGG_DEFS[idx];
  const pet = makePet(def.pet);
  const sp = slotPos(idx);
  pet.position.set(sp.x, 0.8, sp.z);
  pet.rotation.y = 0;
  const tag = textSprite(def.petName, def.divine ? { px: 52, height: 0.6, rainbow: true } : { px: 52, height: 0.6, color: def.labelColor ?? def.css, ...(def.labelBg ? { bg: def.labelBg } : {}) });
  tag.position.y = idx === 5 ? 2.9 : 2.2; pet.add(tag);
  scene.add(pet);
  pets.push({ g: pet, idx, base: 0.8, popT: pop ? 0 : 1 });
}

function finishHatch() {
  const { egg } = hatching;
  const idx = egg.idx;
  egg.root.visible = false;
  const lid = egg.mesh.userData.lid; lid.position.set(0, 0.65, 0); lid.rotation.set(0, 0, 0);
  if (egg.extras) { scene.remove(egg.extras.g); egg.extras = null; }
  save.got[idx] = true;
  writeSave();
  catchStreak = 0;
  placePet(idx, true);
  refreshTreadmill();
  if (EGG_DEFS[idx].divine) { sfx.divine(); confetti(160); } else sfx.hatch();
  const before = playerSpeed() - 2;
  hatching = null;
  updateHUD();
  setTimeout(() => {
    showHint(idx, () => {
      sfx.up();
      if (idx === 5) {
        confetti(200);
        toast(`🎄 メリークリスマス、${PLAYER_NAME}！ 🎄<br><span style="font-size:22px">メインのプレゼントを探しに行こう！</span>`, 6000);
      } else if (countFive() === 5) {
        spawnDivine();
      } else if (WAVE2.includes(idx) === false && wave2Open() && eggs[3].state === 'hidden') {
        spawnWave2();
      } else {
        toast(`⚡ Speed UP！ ${before} → ${playerSpeed()}`, 2200);
      }
    });
  }, 900);
}

// 新しいプレゼントの出現（大きな告知テキスト＋効果音）
function announce(lines) {
  const el = $('announce');
  el.innerHTML = lines.map((h, i) => `<div class="anLine" style="animation-delay:${i * 0.35}s">${h}</div>`).join('');
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(announce.t);
  announce.t = setTimeout(() => el.classList.remove('show'), 6500);
}
function spawnWave2() {
  sfx.announce();
  WAVE2.forEach((idx, i) => {
    const e = eggs[idx];
    setTimeout(() => {
      placeEggHome(e);
      e.root.visible = true;
      e.root.scale.setScalar(0.01);
      tween(0.6, k => e.root.scale.setScalar(0.01 + (1 - Math.pow(1 - k, 3)) * 1.0 + Math.sin(k * Math.PI) * 0.25));
      burst(e.home.clone(), e.def.color === 0x1a1a1a ? 0xffffff : e.def.color, 40, 9, 1.2, 0.9, 3);
      burst(e.home.clone(), 0xffffff, 20, 6, 0.9, 0.7, 2);
      sfx.pop();
    }, 350 + i * 350);
  });
  updateHUD();
  const nm = d => `<span class="anR" style="color:${d.css};${d.labelBg ? '-webkit-text-stroke-color:#fff;' : ''}">${d.name}</span>`;
  announce(WAVE2.map(idx => `ブラック・トナカイのソリ置き場に ${nm(EGG_DEFS[idx])} プレゼント が出現しました！`));
}

function spawnDivine() {
  const e = eggs[5];
  placeEggHome(e);
  e.root.visible = true;
  buildDivineExtras(e);
  openGate(false);
  sfx.divine();
  confetti(80);
  updateHUD();
  toast('🔓 <b>奥のエリア</b>が開いた！<br><span style="font-size:22px">✨ ディバイン・プレゼントの前で、😈 ブラック・サンタが眠っている……</span>', 5500);
}

// =====================================================================
// ボス戦：ブラック・サンタ ／ さすらいの剣士クロウ ／ 聖剣
// =====================================================================
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const BS = 'ブラック・サンタ', SANTA_N = 'サンタ', CROW_N = 'さすらいの剣士 クロウ';
const EVIL = { theme: 'evil', voice: 'evil' }, HOLY = { theme: 'holy', voice: 'holy' }, CROW = { theme: 'crow', voice: 'crow' };

// --- 時間で動かす小さなアニメ（ゲームのループで進む） ---
const tweens = [];
function tween(sec, fn = () => {}) { return new Promise(res => tweens.push({ t: 0, sec, fn, res })); }
const wait = sec => tween(sec);
function runTweens(dt) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const w = tweens[i];
    w.t += dt;
    const k = Math.min(1, w.t / w.sec);
    w.fn(k, dt);
    if (k >= 1) { tweens.splice(i, 1); w.res(); }
  }
}
const smooth = k => k * k * (3 - 2 * k);

// --- 演出モード（操作を止めて、カメラを動かす） ---
let cine = false, cineCam = null, shake = 0;
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
function setCine(on) {
  cine = on;
  document.body.classList.toggle('cine', on);
  playerTag.visible = !on;
  $('cineCatch').classList.toggle('hidden', !on);
  if (!on) cineCam = null;
  joy = null; joyEl.classList.remove('on'); keys.clear(); stealHeld = false; camPtrs.clear();
}
function camShot(pos, look, snap = false) { cineCam = { pos: pos.clone(), look: look.clone(), snap }; }

// --- セリフ ---
let dlg = null;
function say(name, text, opt = {}) {
  return new Promise(res => {
    const box = $('dialog');
    box.className = 'outline ' + (opt.theme || '') + (opt.shake ? ' shake' : '');
    $('dlgName').textContent = name;
    const tx = $('dlgText'); tx.textContent = '';
    const chars = [...text];
    let i = 0;
    const d = { done: false, res, timer: null, auto: null };
    d.finish = () => {
      clearInterval(d.timer);
      tx.textContent = text; d.done = true;
      d.auto = setTimeout(advance, opt.auto ?? (3800 + chars.length * 90));
    };
    d.timer = setInterval(() => {
      tx.textContent += chars[i++];
      if (i % 2 === 0) sfx.blip(opt.voice);
      if (i >= chars.length) d.finish();
    }, opt.speed ?? 42);
    dlg = d;
  });
}
function advance() {
  const d = dlg;
  if (!d) return;
  if (!d.done) { d.finish(); return; }
  clearTimeout(d.auto);
  dlg = null;
  $('dialog').className = 'hidden';
  d.res();
}
$('cineCatch').addEventListener('pointerdown', e => { e.preventDefault(); initAudio(); advance(); });

// --- カットイン ---
let portraitR = null;
function portrait(model, lookY = 2.7, dist = 5.2) {
  try {
    if (!portraitR) {
      portraitR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      portraitR.setSize(512, 512);
      portraitR.setClearColor(0x000000, 0);
    }
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xffffff, 0x555566, 2.2));
    const dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(2, 3, 5); sc.add(dl);
    const c = model.g.clone(true);
    c.position.set(0, 0, 0); c.rotation.set(0, 0.35, 0); c.scale.setScalar(1);
    c.traverse(o => { if (o.isSprite || o.isLight) o.visible = false; });
    sc.add(c);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    cam.position.set(0.9, lookY + 0.2, dist); cam.lookAt(0, lookY, 0);
    portraitR.render(sc, cam);
    return portraitR.domElement.toDataURL();
  } catch (e) { return ''; }
}
function cutin(img, html, theme, ms = 2800) {
  return new Promise(res => {
    const c = $('cutin');
    c.className = theme;
    $('ciImg').src = img || '';
    $('ciImg').style.display = img ? '' : 'none';
    $('ciText').innerHTML = html;
    void c.offsetWidth;
    c.classList.add('show');
    setTimeout(() => c.classList.add('out'), ms - 350);
    setTimeout(() => { c.className = 'hidden'; res(); }, ms);
  });
}
// --- 画面のフラッシュ・フェード ---
function fade(color, to, sec) {
  const f = $('flash');
  f.style.background = color;
  f.style.transition = `opacity ${sec}s`;
  void f.offsetWidth;
  f.style.opacity = to;
  return new Promise(r => setTimeout(r, sec * 1000 + 30));
}
async function blink(color, sec = 0.25) { await fade(color, 0.85, 0.05); await fade(color, 0, sec); }
// --- 通知（うわさ） ---
function notify(title, html, ms = 9000) {
  const n = $('notify');
  $('nfTitle').textContent = title; $('nfText').innerHTML = html;
  n.classList.remove('show'); void n.offsetWidth; n.classList.add('show');
  sfx.notify();
  clearTimeout(n._t); n._t = setTimeout(() => n.classList.remove('show'), ms);
}

// --- 空の色 ---
const SKY_DAY = new THREE.Color(0x9fd3ff), SKY_DARK = new THREE.Color(0x3d0a2a), SKY_RUIN = new THREE.Color(0x2e2228);
let ruinK = 0; // 0：ふつう 〜 1：ブラック・サンタに荒らされたフィールド
let skyK = 0;
function setSky(k) {
  skyK = k;
  scene.background.copy(SKY_DAY).lerp(SKY_RUIN, ruinK).lerp(SKY_DARK, k);
  scene.fog.color.copy(scene.background);
  hemi.intensity = (1.3 - 0.55 * ruinK) - (0.85 - 0.3 * ruinK) * k;
  sun.intensity = (1.7 - 0.8 * ruinK) - (1.25 - 0.5 * ruinK) * k;
}

// --- ブラック・サンタにやられたあとの、荒れはてたフィールド ---
const RUIN_SWAP = [ // [もとの色, 荒れたあとの色]
  [0x1f7a3a, 0x3a3430], [0x23894a, 0x433a34], [0x2a9a55, 0x4b4038], // 木の葉 → 枯れ木（ほかの物と共有していない色だけ）
];
const ruinOrig = new Map();
let ruinFx = null;
function buildRuinFx() {
  const g = new THREE.Group();
  const scorchMat = new THREE.MeshBasicMaterial({ color: 0x140c0c, transparent: true, opacity: 0.55, depthWrite: false });
  const fires = [], smokes = [];
  const spots = [[-18, 12], [20, 4], [-8, -6], [12, -16], [-22, -22], [6, 8], [-14, 30 + 12], [24, 30], [-26, 2], [16, -30], [-6, -34], [26, -10]];
  spots.forEach(([x, z], i) => {
    const sc = new THREE.Mesh(new THREE.CircleGeometry(2.2 + (i % 3) * 0.9, 20), scorchMat);
    sc.rotation.x = -Math.PI / 2; sc.position.set(x, 0.04 + i * 0.002, z); g.add(sc);
    if (i % 2 === 0) { // 火（地面の赤い光も）
      const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff5a1a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      f.position.set(x, 1.3, z); f.scale.set(2.8, 3.6, 1); f.userData.ph = i; g.add(f); fires.push(f);
    }
    for (let k = 0; k < 4; k++) { // けむり
      const sm = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x2a2424, transparent: true, opacity: 0.5, depthWrite: false }));
      sm.userData = { x, z, t: k / 4 }; g.add(sm); smokes.push(sm);
    }
  });
  // 舞い上がる火の粉
  const N = 220, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 80; pos[i * 3 + 1] = Math.random() * 20; pos[i * 3 + 2] = (Math.random() - 0.5) * 90; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const embers = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xff7a2a, size: 0.25, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.add(embers);
  scene.add(g);
  return { g, fires, smokes, embers, pos, scorchMat };
}
function applyRuin(k) {
  ruinK = k;
  for (const [from, to] of RUIN_SWAP) {
    const m = matCache.get(from); if (!m) continue;
    if (!ruinOrig.has(from)) ruinOrig.set(from, m.color.clone());
    m.color.copy(ruinOrig.get(from)).lerp(new THREE.Color(to), k);
  }
  ground.material.color.set(0xf3f7fc).lerp(new THREE.Color(0x77706c), k);
  snow.material.color.set(0xffffff).lerp(new THREE.Color(0x8a807c), k);
  hemi.color.set(0xffffff).lerp(new THREE.Color(0xd0a8a0), k);
  sun.color.set(0xffffff).lerp(new THREE.Color(0xff9070), k);
  scene.fog.near = 50 - 30 * k; scene.fog.far = 100 - 28 * k;
  if (k > 0 && !ruinFx) ruinFx = buildRuinFx();
  if (k > 0) addOutline(santa.model); // 暗いフィールドでも黒いサンタが見えるように赤いふちどり
  if (ruinFx) {
    ruinFx.g.visible = k > 0;
    ruinFx.scorchMat.opacity = 0.55 * k;
    ruinFx.embers.material.opacity = 0.9 * k;
    ruinFx.fires.forEach(f => { f.material.opacity = k; });
    ruinFx.smokes.forEach(sm => { sm.userData.k = k; });
  }
  setSky(skyK);
}
async function setRuin(on, dur = 0) {
  const from = ruinK, to = on ? 1 : 0;
  if (dur <= 0) { applyRuin(to); return; }
  await tween(dur, k => applyRuin(from + (to - from) * smooth(k)));
}
function updateRuin(dt) {
  if (!ruinFx || !ruinFx.g.visible) return;
  const k = ruinK;
  ruinFx.fires.forEach(f => {
    const fl = 1 + Math.sin(clockT * 13 + f.userData.ph) * 0.15 + Math.sin(clockT * 7.3 + f.userData.ph * 2) * 0.1;
    f.scale.set(2.8 * fl, 3.6 * fl, 1);
  });
  ruinFx.smokes.forEach(sm => {
    const u = sm.userData; u.t = (u.t + dt * 0.12) % 1;
    sm.position.set(u.x + Math.sin(u.t * 4 + u.x) * 0.8 + u.t * 2.5, 1 + u.t * 9, u.z);
    const sz = 2 + u.t * 5; sm.scale.set(sz, sz, 1);
    sm.material.opacity = Math.sin(u.t * Math.PI) * 0.55 * (u.k ?? k);
  });
  const p = ruinFx.pos;
  for (let i = 0; i < p.length; i += 3) {
    p[i + 1] += dt * (1.2 + (i % 7) * 0.25);
    p[i] += Math.sin(clockT * 1.5 + i) * dt * 0.6;
    if (p[i + 1] > 20) p[i + 1] = 0;
  }
  ruinFx.embers.geometry.attributes.position.needsUpdate = true;
  ruinFx.embers.position.set(camTarget.x * 0.6, 0, camTarget.z * 0.6);
}

// --- 粒（火花・光） ---
const parts = [];
function burst(pos, color, n = 18, speed = 8, size = 0.8, life = 0.7, grav = 6) {
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.position.copy(pos); s.scale.setScalar(size); scene.add(s);
    const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u);
    const sp = speed * (0.4 + Math.random() * 0.6);
    parts.push({ s, v: V3(Math.cos(a) * r * sp, Math.abs(u) * sp, Math.sin(a) * r * sp), t: 0, life: life * (0.6 + Math.random() * 0.6), size, grav });
  }
}
function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.t += dt;
    p.v.y -= p.grav * dt;
    p.s.position.addScaledVector(p.v, dt);
    const k = 1 - p.t / p.life;
    p.s.material.opacity = Math.max(0, k);
    p.s.scale.setScalar(p.size * (0.5 + k * 0.5));
    if (p.t >= p.life) { scene.remove(p.s); p.s.material.dispose(); parts.splice(i, 1); }
  }
}
function popText(text, color, pos, height = 1.1) {
  const s = textSprite(text, { px: 72, height, color, bg: null });
  s.position.copy(pos); scene.add(s);
  floaters.push({ s, t: 0 });
}

// --- 聖剣ホーリー・ノエル ---
function makeHolySword() {
  const g = new THREE.Group();
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xeaf8ff, emissive: 0x7fd8ff, emissiveIntensity: 0.9, metalness: 0.5, roughness: 0.2 });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.8, 0.07), bladeMat); blade.position.y = 1.2; g.add(blade);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.155, 0.4, 4), bladeMat); tip.position.y = 2.3; tip.rotation.y = Math.PI / 4; tip.scale.z = 0.45; g.add(tip);
  box(0.8, 0.13, 0.18, 0xffd54a, 0, 0.28, 0, g);
  box(0.16, 0.26, 0.2, 0xffd54a, -0.42, 0.36, 0, g); box(0.16, 0.26, 0.2, 0xffd54a, 0.42, 0.36, 0, g);
  box(0.13, 0.48, 0.13, 0x5d4037, 0, 0, 0, g);
  const gem = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xc2002f })); gem.position.set(0, 0.28, 0.1); g.add(gem);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), mat(0xffd54a)); pom.position.y = -0.27; g.add(pom);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, color: 0x9fe8ff, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.set(1.1, 2.8, 1); glow.position.y = 1.25; g.add(glow);
  g.userData.glow = glow;
  return g;
}
const playerSword = makeHolySword();
playerSword.scale.setScalar(0.85);
playerSword.position.set(0, -0.28, 0.12);
player.armR.add(playerSword);
const swingArc = new THREE.Mesh(new THREE.RingGeometry(1.0, 3.4, 28, 1, Math.PI / 2, Math.PI * 0.75),
  new THREE.MeshBasicMaterial({ color: 0xbff4ff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
swingArc.rotation.y = Math.PI / 2; swingArc.position.set(0.5, 1.6, 0.3);
player.g.add(swingArc);
player.swing = 0; player.atkCd = 0;

// --- いいサンタ（羽・光の輪つき） ---
function makeWings() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1c4, emissiveIntensity: 0.8, side: THREE.DoubleSide });
  const wings = [];
  for (const sd of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(sd * 0.3, 1.95, -0.36); g.add(w);
    for (let i = 0; i < 6; i++) {
      const len = 1.3 + i * 0.42, a = 1.0 - i * 0.3;
      const f = new THREE.Mesh(new THREE.BoxGeometry(len, 0.34, 0.06), m);
      f.position.set(sd * Math.cos(a) * len / 2, Math.sin(a) * len / 2, 0); f.rotation.z = sd * a;
      w.add(f);
    }
    w.userData.sd = sd; wings.push(w);
  }
  g.userData.wings = wings;
  return g;
}
const goodSanta = makeSanta(false);
const wings = makeWings(); goodSanta.body.add(wings); wings.scale.setScalar(0.001);
const halo = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.07, 8, 32), new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffc400, emissiveIntensity: 1.2 }));
halo.rotation.x = Math.PI / 2; halo.position.y = 1.85; goodSanta.head.add(halo); halo.visible = false;
const santaLight = new THREE.PointLight(0xffe7a0, 0, 16); santaLight.position.y = 3; goodSanta.g.add(santaLight);
goodSanta.g.visible = false;
// 暗い場面でもサンタがはっきり見えるように、少し自分で光らせる
goodSanta.g.traverse(o => {
  if (!o.isMesh || !o.material || !o.material.color || o.material.transparent || o === halo) return;
  o.material = o.material.clone();
  o.material.emissive = o.material.color.clone().multiplyScalar(0.45);
});

// --- さすらいの剣士 クロウ ---
function makeSwordsman() {
  const s = makeBlocky({ skin: 0xffd2a6, shirt: 0x263238, pants: 0x1b1b1b });
  box(1.16, 1.15, 0.12, 0x1c262b, 0, 0.8, -0.32, s.body);                 // コートのすそ
  box(1.0, 0.26, 0.72, 0xd50000, 0, 2.12, 0, s.body);                      // 赤いマフラー
  const tail = box(0.26, 1.0, 0.08, 0xd50000, 0.3, 1.65, -0.38, s.body); tail.rotation.z = -0.25;
  box(0.74, 0.17, 0.05, 0x101010, 0, 0.1, 0.43, s.head);                   // サングラス
  box(0.14, 0.05, 0.02, 0x8fd8ff, -0.2, 0.14, 0.46, s.head);
  box(0.14, 0.05, 0.02, 0x8fd8ff, 0.2, 0.14, 0.46, s.head);
  const hairMat = mat(0xeceff1);
  [[0, 0.55, 0, 0, 0], [-0.28, 0.5, 0.05, 0, 0.5], [0.28, 0.5, 0.05, 0, -0.5], [-0.15, 0.48, -0.3, -0.6, 0.3], [0.15, 0.48, -0.3, -0.6, -0.3],
   [0, 0.42, 0.33, 0.7, 0], [-0.38, 0.35, -0.2, -0.3, 0.9], [0.38, 0.35, -0.2, -0.3, -0.9]].forEach(([x, y, z, rx, rz]) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.6, 5), hairMat);
    c.position.set(x, y, z); c.rotation.set(rx, 0, rz); c.castShadow = true; s.head.add(c);
  });
  const sh = new THREE.Group(); sh.position.set(0, 1.6, -0.45); sh.rotation.z = 0.7; s.body.add(sh);
  box(0.2, 2.0, 0.12, 0x3e2723, 0, 0, 0, sh); box(0.6, 0.12, 0.16, 0xffd54a, 0, 1.0, 0, sh); box(0.13, 0.5, 0.13, 0x5d4037, 0, 1.3, 0, sh);
  const tag = textSprite(CROW_N, { px: 56, height: 0.75, color: '#8fe3ff', bg: 'rgba(0,0,0,0.75)' });
  tag.position.y = 3.6; s.g.add(tag);
  const ex = textSprite('！', { px: 110, height: 1.4, color: '#ffe066', bg: null });
  ex.position.y = 4.7; s.g.add(ex);
  s.ex = ex;
  return s;
}
const crow = makeSwordsman();
crow.g.position.set(-16, 0, 29);
crow.g.rotation.y = Math.PI / 2;
crow.g.visible = false;
obstacles.push({ x: -16, z: 29, r: 0.9 });

// --- ボス戦の道具 ---
const BOSS_HP = 4, P_HP = 5;
const boss = { active: false, phase: 1, hp: BOSS_HP, st: 'chase', t: 0, inv: 0 };
let php = P_HP;
const slamRing = new THREE.Mesh(new THREE.CircleGeometry(3.7, 40), new THREE.MeshBasicMaterial({ color: 0xff1744, transparent: true, opacity: 0.4, depthWrite: false }));
slamRing.rotation.x = -Math.PI / 2; slamRing.visible = false; scene.add(slamRing);
const slamEdge = new THREE.Mesh(new THREE.RingGeometry(3.45, 3.7, 40), new THREE.MeshBasicMaterial({ color: 0xff1744, side: THREE.DoubleSide }));
slamEdge.position.z = 0.01; slamRing.add(slamEdge);
const gateBarrier = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), new THREE.MeshBasicMaterial({ color: 0x8e24aa, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }));
gateBarrier.position.set(0, 3.5, WALL_Z - 0.7); gateBarrier.visible = false; scene.add(gateBarrier);

function updateBossHUD() {
  const on = boss.active;
  $('bossHud').classList.toggle('hidden', !on);
  if (!on) return;
  const inf = boss.phase === 1, max = boss.phase === 3 ? F2_HP : BOSS_HP;
  $('bossHud').classList.toggle('inf', inf);
  $('bossName').firstChild.textContent = boss.phase === 3 ? '😈 ブラック・サンタ（第二形態）' : '😈 ブラック・サンタ';
  $('bossFill').style.width = inf ? '100%' : (boss.hp / max * 100) + '%';
  $('bossHpTxt').textContent = inf ? 'HP ？？？' : `HP ${boss.hp} / ${max}`;
  $('hearts').textContent = '❤️'.repeat(php) + '🖤'.repeat(P_HP - php);
}
function faceTo(obj, target) { obj.rotation.y = Math.atan2(target.x - obj.position.x, target.z - obj.position.z); }
function santaToBed() {
  santa.pos.copy(santa.bed);
  santa.model.g.rotation.set(0, santa.bedRotY, 0);
  santa.model.g.scale.setScalar(1.3);
  santa.setPose(1);
  santa.state = 'sleep';
}

async function startBoss() {
  if (cine || boss.active) return;
  setCine(true);
  promptEl.classList.add('hidden');
  const pp = player.g.position;
  santa.state = 'boss';
  camShot(V3(pp.x * 0.5 + 7, 5, pp.z + 6), V3(santa.pos.x, 1.8, santa.pos.z - 1));
  sfx.alert();
  music.play('boss', 0.4);
  shake = 0.3;
  await tween(0.9, k => santa.setPose(1 - smooth(k)));
  faceTo(santa.model.g, pp);
  camShot(V3(santa.pos.x + 3.5, 3.6, santa.pos.z + 6.5), V3(santa.pos.x, 3, santa.pos.z));
  if (!save.sword) {
    await say(BS, '……誰だ。オレの眠りを邪魔するのは。', EVIL);
    await say(BS, 'オレのプレゼントは、誰にも渡さない！！', { ...EVIL, shake: true });
  } else {
    await say(BS, 'またお前か……ん！？ その剣は……まさか、聖剣ホーリー・ノエル！？', EVIL);
    if (save.f2) { // 第二形態から再開
      await say(BS, 'また来たか……！ 今度こそ終わりだ。来い、ブラック・トナカイ！！', { ...EVIL, shake: true });
      gateBarrier.visible = true;
      f2SetupWorld();
      f2rd.g.position.set(4, 0, -41);
      camShot(V3(2, 6, -42), V3(-8, 1.5, -54));
      sfx.alert();
      const from = f2rd.g.position.clone();
      await tween(1.2, k => { f2rd.g.position.lerpVectors(from, RD_SPOT, smooth(k)); animateQuad(f2rd, true, 16, 1 / 60); });
      beginForm2();
      return;
    }
    await say(BS, 'フン、関係ない！ オレのプレゼントは、誰にも渡さない！！', { ...EVIL, shake: true });
  }
  boss.active = true; boss.phase = save.sword ? 2 : 1; boss.hp = BOSS_HP; boss.st = 'chase'; boss.t = 0; boss.inv = 0;
  php = P_HP;
  gateBarrier.visible = true;
  updateBossHUD();
  setCine(false);
  toast(boss.phase === 1 ? '😈 ブラック・サンタが攻撃してきた！' : '⚔️ ボス戦！ 画面をタップで攻撃！<br><span style="font-size:22px">赤い輪から逃げて、スキを狙え！</span>', 2800);
}

function updateBoss(dt) {
  const pp = player.g.position, b = santa.pos, m = santa.model;
  pp.z = Math.min(pp.z, -40.3);
  boss.inv = Math.max(0, boss.inv - dt);
  boss.t += dt;
  const P1 = boss.phase === 1;
  const d = distXZ(b, pp);
  let moving = false, armsUp = false;
  switch (boss.st) {
    case 'chase':
      if (d > 2.4) { santa.moveTo(pp, P1 ? 62 : boss.phase === 3 ? (f2.carry ? 24 : 34) : 30, dt); moving = true; }
      if (d < 3.0) { boss.st = 'windup'; boss.t = 0; slamRing.visible = true; sfx.charge(0.5); }
      break;
    case 'windup': {
      armsUp = true;
      faceTo(m.g, pp);
      const need = P1 ? 0.35 : boss.phase === 3 ? 0.75 : 0.85, k = Math.min(1, boss.t / need);
      slamRing.position.set(b.x, 0.08, b.z);
      slamRing.material.opacity = 0.15 + k * 0.45;
      if (boss.t >= need) { slam(); boss.st = 'recover'; boss.t = 0; }
      break;
    }
    case 'recover':
      if (boss.t > (P1 ? 0.3 : 1.1)) boss.st = 'chase';
      break;
    case 'dizzy':
      m.g.rotation.z = Math.sin(boss.t * 5) * 0.15;
      m.g.rotation.y += dt * 1.5;
      break;
    case 'stun':
      m.g.rotation.z = Math.sin(boss.t * 40) * 0.12 * (1 - boss.t / 0.6);
      if (boss.t > 0.6) { boss.st = 'chase'; m.g.rotation.z = 0; }
      break;
  }
  b.z = Math.min(b.z, -40.5);
  collide(b, 0.9);
  animateBlocky(m, moving, 14, dt, armsUp);
  if (boss.phase === 3) updateForm2(dt);
}
function slam() {
  slamRing.visible = false;
  shake = 0.6; sfx.slam();
  burst(V3(santa.pos.x, 0.5, santa.pos.z), 0xb388ff, 22, 9, 1.0, 0.6, 4);
  if (distXZ(santa.pos, player.g.position) < 3.7 && player.invuln <= 0) hurt(boss.phase === 1 ? 2 : 1);
}
function hurt(n, src = santa.pos) {
  php = Math.max(0, php - n);
  player.invuln = 1.1;
  sfx.caught(); blink('#ff1744', 0.35);
  const pp = player.g.position, b = src;
  const dx = pp.x - b.x, dz = pp.z - b.z, dl = Math.hypot(dx, dz) || 1;
  pp.x += dx / dl * 3.5; pp.z += dz / dl * 3.5; collide(pp, 0.6);
  popText(`-${n} ❤️`, '#ff5252', V3(pp.x, 4.4, pp.z));
  updateBossHUD();
  if (php <= 0) defeat();
}
function attack() {
  if (!started || cine || modalOpen || hatching || !save.sword || player.carrying) return;
  if (player.atkCd > 0) { player.atkQ = player.atkCd < 0.2; return; } // 連打の取りこぼしを防ぐ先行入力
  player.atkQ = false;
  player.swing = 0.28; player.atkCd = 0.36;
  sfx.swing();
  if (boss.active && boss.phase === 3 && f2rd.g.parent && f2.rdSt !== 'stun') {
    // トナカイは体が長いので判定を広めに。バリア中はサンタより優先（闇のプレゼントを運んでいる間も吹っ飛ばせる）
    const dr = distXZ(f2rd.g.position, player.g.position);
    if (dr < 5.4 && (f2.shield || f2.carry || dr <= distXZ(santa.pos, player.g.position))) { faceTo(player.g, f2rd.g.position); knockReindeer(); return; }
  }
  if (f2.carry) return;
  if (boss.active && boss.phase >= 2) {
    const d = distXZ(santa.pos, player.g.position);
    if (d < 4.8) {
      faceTo(player.g, santa.pos);
      if (boss.phase === 3 && f2.shield) { // バリアではじかれる
        if (boss.inv <= 0) { boss.inv = 0.4; sfx.zap(); popText('バリア！', '#e1bfff', V3(santa.pos.x, 5.2, santa.pos.z), 1.0); burst(V3(santa.pos.x, 2.5, santa.pos.z), 0xa040ff, 8, 6, 0.8, 0.4, 1); }
      } else if (boss.inv <= 0) hitBoss();
    }
  }
}
function hitBoss() {
  boss.hp--; boss.inv = 0.45; if (boss.phase !== 3) { boss.st = 'stun'; boss.t = 0; }
  slamRing.visible = false;
  const b = santa.pos, pp = player.g.position;
  const dx = b.x - pp.x, dz = b.z - pp.z, dl = Math.hypot(dx, dz) || 1;
  b.x += dx / dl * 2.5; b.z += dz / dl * 2.5;
  sfx.hit(); shake = 0.4;
  burst(V3(b.x, 2.5, b.z), 0xffffff, 16, 10, 0.9, 0.5, 2);
  burst(V3(b.x, 2.5, b.z), 0x9fe8ff, 12, 7, 1.2, 0.6, 2);
  popText(boss.hp > 0 ? 'HIT!' : 'FINISH!!', '#ffe066', V3(b.x, 5.5, b.z), 1.4);
  updateBossHUD();
  if (boss.hp <= 0) { if (boss.phase === 2) startForm2(); else finale(); }
}

// =====================================================================
// 第二形態：ブラック・トナカイ参戦 ＆ 闇のプレゼント（盗んで光の輪まで運ぶとバリアが壊れる）
// =====================================================================
const F2_HP = 6;
const DP_POS = V3(-17, 0, -63);   // 闇のプレゼントの台
const PURE_POS = V3(17, 0, -45);  // 光の輪
const RD_SPOT = V3(-13.2, 0, -59.5); // トナカイの見張り場所
const RD_N = 'ブラック・トナカイ';
const f2 = { shield: true, carry: false, steal: 0, dizzy: 0, rdSt: 'guard', rdT: 0, ang: 0, kv: null, built: false };
let f2rd, f2rdTag, f2zzz, f2alert, f2dpBase, f2dp, f2pure, f2shield, f2stars, f2stars2;
function ensureF2() {
  if (f2.built) return;
  f2.built = true;
  f2rd = makeReindeer(1.05, false, false, true); scene.add(f2rd.g); addOutline(f2rd);
  f2rdTag = textSprite(RD_N, { px: 52, height: 0.6, color: '#d9b3ff' }); f2rdTag.position.y = 3.3; f2rd.g.add(f2rdTag);
  f2zzz = textSprite('Z z z', { px: 64, height: 1.0, color: '#bfe3ff', bg: null }); f2zzz.position.set(1.2, 3.4, 0); f2rd.g.add(f2zzz);
  f2alert = textSprite('!', { px: 110, height: 1.6, color: '#ff3b30', bg: null }); f2alert.position.y = 4.2; f2rd.g.add(f2alert);
  // 闇のプレゼントと台
  f2dpBase = new THREE.Group(); f2dpBase.position.copy(DP_POS); scene.add(f2dpBase);
  cyl(1.2, 1.4, 0.9, 0x1a0f24, 0, 0.45, 0, f2dpBase, 24);
  const ringM = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.6, 40), new THREE.MeshBasicMaterial({ color: 0xb000ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
  ringM.rotation.x = -Math.PI / 2; ringM.position.y = 0.05; f2dpBase.add(ringM);
  f2dp = new THREE.Group();
  box(1.3, 1.3, 1.3, 0x14001f, 0, 0, 0, f2dp);
  box(1.38, 1.38, 0.3, 0xb000ff, 0, 0, 0, f2dp);
  box(0.3, 1.38, 1.38, 0xb000ff, 0, 0, 0, f2dp);
  box(0.9, 0.3, 0.3, 0xb000ff, 0, 0.8, 0, f2dp).rotation.y = 0.6;
  const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, color: 0xb000ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.scale.setScalar(4); f2dp.add(g);
  const lbl = textSprite('😈 闇のプレゼント', { px: 52, height: 0.7, color: '#e1bfff', bg: 'rgba(40,0,60,0.8)' }); lbl.position.y = 1.9; f2dp.add(lbl);
  f2dp.position.y = 1.65; f2dpBase.add(f2dp);
  // 光の輪
  f2pure = new THREE.Group(); f2pure.position.copy(PURE_POS); scene.add(f2pure);
  const pr = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.9, 48), new THREE.MeshBasicMaterial({ color: 0xffd54a, side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false }));
  pr.rotation.x = -Math.PI / 2; pr.position.y = 0.06; f2pure.add(pr);
  const pc = new THREE.Mesh(new THREE.CircleGeometry(2.4, 48), new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.35, depthWrite: false }));
  pc.rotation.x = -Math.PI / 2; pc.position.y = 0.05; f2pure.add(pc);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 3.2, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
  beam.position.y = 1.6; f2pure.add(beam);
  const pl = textSprite('✨ 光の輪', { px: 56, height: 0.9, color: '#3a2a00', bg: 'rgba(255,214,80,0.95)' }); pl.position.y = 4.2; f2pure.add(pl);
  // サンタのバリア
  f2shield = new THREE.Mesh(new THREE.SphereGeometry(3.0, 32, 20), new THREE.MeshBasicMaterial({ color: 0xa040ff, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }));
  const sw = new THREE.Mesh(new THREE.IcosahedronGeometry(3.02, 2), new THREE.MeshBasicMaterial({ color: 0xd080ff, wireframe: true, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  f2shield.add(sw); scene.add(f2shield);
  f2stars = textSprite('💫 ふらふら', { px: 56, height: 0.9, color: '#ffe066', bg: null }); scene.add(f2stars);
  f2stars2 = textSprite('💫 ピヨピヨ', { px: 56, height: 0.8, color: '#ffe066', bg: null }); f2stars2.visible = false; scene.add(f2stars2);
  cleanupF2();
}
function cleanupF2() {
  if (!f2.built) return;
  f2.carry = false; f2.steal = 0; f2.dizzy = 0;
  if (f2dp.parent !== f2dpBase) { f2dpBase.add(f2dp); f2dp.position.set(0, 1.65, 0); f2dp.scale.setScalar(1); }
  for (const o of [f2rd.g, f2dpBase, f2pure, f2shield, f2stars, f2stars2]) o.visible = false;
  f2rd.g.rotation.z = 0;
  $('steal').style.display = 'none';
}
function f2ResetRound() {
  f2.shield = true; f2.carry = false; f2.steal = 0; f2.dizzy = 0;
  f2.rdSt = 'guard'; f2.rdT = 0; f2rd.g.visible = true;
  if (f2dp.parent !== f2dpBase) { f2dpBase.add(f2dp); f2dp.position.set(0, 1.65, 0); f2dp.scale.setScalar(1); }
  f2dp.visible = true; f2shield.visible = true; f2stars.visible = false;
}
function f2SetupWorld() {
  ensureF2();
  f2rd.g.visible = true; f2dpBase.visible = true; f2pure.visible = true;
  f2rd.g.position.copy(RD_SPOT); f2rd.g.rotation.set(0, 0.5, 0);
  f2ResetRound();
}
async function startForm2() {
  boss.active = false; slamRing.visible = false; updateBossHUD();
  setCine(true);
  save.f2 = true; writeSave();
  const b = santa.pos, pp = player.g.position, sm = santa.model;
  faceTo(sm.g, pp);
  camShot(V3(b.x + 4, 3.4, b.z + 6.5), V3(b.x, 2.6, b.z));
  await tween(0.8, k => { sm.g.rotation.z = Math.sin(k * 24) * 0.15 * (1 - k); });
  sm.g.rotation.z = 0;
  await say(BS, 'グッ……！ 聖剣の力、あなどれん……。', EVIL);
  await say(BS, 'だが、遊びはここまでだ！ 来い、ブラック・トナカイ！！', { ...EVIL, shake: true });
  await form2Intro();
}
async function form2Intro() {
  f2SetupWorld();
  const pp = player.g.position, b = santa.pos;
  f2dp.visible = false; f2shield.visible = false;
  // トナカイがかけつける
  const from = V3(4, 0, -41);
  f2rd.g.position.copy(from); faceTo(f2rd.g, RD_SPOT);
  camShot(V3(2, 6, -42), V3(-8, 1.5, -54));
  sfx.alert(); shake = 0.3;
  await tween(1.5, k => { f2rd.g.position.lerpVectors(from, RD_SPOT, smooth(k)); animateQuad(f2rd, true, 16, 1 / 60); });
  animateQuad(f2rd, false, 16, 0);
  faceTo(f2rd.g, pp);
  burst(V3(RD_SPOT.x, 1.5, RD_SPOT.z), 0x9c27ff, 20, 7, 1.0, 0.6, 2);
  await say(RD_N, 'ブルルルルルッ！！', EVIL);
  // 闇のプレゼント
  camShot(V3(DP_POS.x - 3, 5, DP_POS.z + 8.5), V3(DP_POS.x, 1.6, DP_POS.z));
  await wait(0.4);
  sfx.charge(0.8);
  f2dp.visible = true; burst(V3(DP_POS.x, 1.7, DP_POS.z), 0xb000ff, 30, 8, 1.2, 0.8, 1); shake = 0.3;
  await say(BS, 'これは「闇のプレゼント」。こいつがある限り、オレのバリアは破れない！', EVIL);
  // バリア
  camShot(V3(b.x + 5, 4, b.z + 7), V3(b.x, 2.4, b.z));
  f2shield.position.set(b.x, 1.8, b.z); f2shield.visible = true; sfx.zap();
  burst(V3(b.x, 2.5, b.z), 0xa040ff, 26, 9, 1.0, 0.6, 1);
  await say(BS, 'フハハハハ！ これでもう、手も足も出まい！', { ...EVIL, shake: true });
  // 光の輪
  camShot(V3(PURE_POS.x - 5, 5, PURE_POS.z + 6), V3(PURE_POS.x, 1.5, PURE_POS.z));
  await wait(0.4);
  await say(CROW_N, `${PLAYER_NAME}、聞こえるか！ まずは剣でトナカイを吹っ飛ばせ！ そのスキに、闇のプレゼントを盗むんだ！`, CROW);
  await say(CROW_N, 'そいつを「光の輪」まで運べば、バリアは壊れる！ 赤い矢印を追いかけろ！', CROW);
  beginForm2();
}
function beginForm2() {
  f2SetupWorld();
  boss.active = true; boss.phase = 3; boss.hp = F2_HP; boss.st = 'chase'; boss.t = 0; boss.inv = 0;
  php = P_HP;
  updateBossHUD();
  setCine(false);
  music.play('boss', 0.3);
  toast('⚔️ トナカイを剣で吹っ飛ばして、<b>闇のプレゼント</b>を盗め！<br><span style="font-size:22px">✨ 光の輪まで運ぶと、バリアが壊れる！</span>', 4200);
}
function knockReindeer() {
  const r = f2rd.g.position, pp = player.g.position;
  const dx = r.x - pp.x, dz = r.z - pp.z, dl = Math.hypot(dx, dz) || 1;
  f2.kv = { x: dx / dl * 22, z: dz / dl * 22 };
  f2.rdSt = 'stun'; f2.rdT = 4.5;
  sfx.hit(); shake = 0.35;
  burst(V3(r.x, 1.8, r.z), 0xffffff, 16, 9, 0.9, 0.5, 2);
  popText('吹っ飛ばした！', '#ffe066', V3(r.x, 4.4, r.z), 1.1);
}
function f2Drop(msg) {
  f2.carry = false;
  f2dpBase.add(f2dp); f2dp.position.set(0, 1.65, 0); f2dp.scale.setScalar(1);
  burst(V3(DP_POS.x, 1.7, DP_POS.z), 0xb000ff, 16, 6, 1.0, 0.6, 1);
  toast(msg, 2400);
}
function updateForm2(dt) {
  const pp = player.g.position, r = f2rd.g.position;
  const d = distXZ(r, pp);
  // --- 盗む ---
  const nearDP = f2.shield && !f2.carry && f2dp.visible && distXZ(pp, DP_POS) < 2.9;
  if (nearDP) {
    f2.steal += dt;
    $('steal').style.display = 'block';
    $('steal').querySelector('.fill').style.width = Math.min(100, f2.steal / 1.0 * 100) + '%';
    if (f2.steal >= 1.0) {
      f2.steal = 0; f2.carry = true; $('steal').style.display = 'none';
      player.g.add(f2dp); f2dp.position.set(0, 3.4, 0); f2dp.scale.setScalar(0.6);
      sfx.steal();
      toast('🎁 盗んだ！ <b>✨光の輪</b>まで運べ！', 2600);
      if (f2.rdSt === 'guard' || f2.rdSt === 'return') { f2.rdSt = 'wake'; f2.rdT = 0.8; sfx.alert(); }
    }
  } else if (f2.steal > 0) { f2.steal = 0; $('steal').style.display = 'none'; }
  // --- 光の輪に運んだ ---
  if (f2.carry && distXZ(pp, PURE_POS) < 2.8) {
    f2.carry = false; f2dp.visible = false;
    f2dpBase.add(f2dp); f2dp.position.set(0, 1.65, 0); f2dp.scale.setScalar(1);
    sfx.holy(); blink('#fff3b0', 0.35);
    burst(V3(PURE_POS.x, 2, PURE_POS.z), 0xffe066, 40, 10, 1.4, 0.9, 1);
    // バリアが壊れる
    const b = santa.pos;
    f2.shield = false; f2shield.visible = false;
    burst(V3(b.x, 2.5, b.z), 0xd080ff, 40, 12, 1.2, 0.8, 3); sfx.boom(); shake = 0.6;
    f2.dizzy = 6.5; boss.st = 'dizzy'; boss.t = 0; slamRing.visible = false;
    popText('BARRIER BREAK!', '#e1bfff', V3(b.x, 5.8, b.z), 1.3);
    toast('💥 バリアが壊れた！<br>今だ、<b>タップで攻撃</b>！', 2600);
    f2.rdSt = 'return';
  }
  // --- トナカイ ---
  let moving = false;
  f2alert.visible = f2.rdSt === 'charge' || f2.rdSt === 'wake';
  f2zzz.visible = false;
  const orbitP = () => V3(DP_POS.x + Math.cos(f2.ang) * 3.4, 0, DP_POS.z + Math.sin(f2.ang) * 3.4);
  const moveR = (t, sp) => {
    const dx = t.x - r.x, dz = t.z - r.z, dl = Math.hypot(dx, dz);
    if (dl < 0.1) return dl;
    const st = Math.min(dl, sp * dt);
    r.x += dx / dl * st; r.z += dz / dl * st; collide(r, 0.9); r.z = Math.min(r.z, -40.5);
    let diff = Math.atan2(dx, dz) - f2rd.g.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    f2rd.g.rotation.y += diff * Math.min(1, dt * 10);
    moving = true; return dl;
  };
  f2.rdT -= dt;
  switch (f2.rdSt) {
    case 'guard': // 闇のプレゼントのまわりを見回りする
      f2.ang += dt * 0.7;
      moveR(orbitP(), 6);
      if (f2.carry || f2.steal > 0 || d < 7.5 || distXZ(pp, DP_POS) < 4.5) { f2.rdSt = 'wake'; f2.rdT = f2.carry ? 0.8 : 0.5; sfx.alert(); }
      break;
    case 'stun': { // 剣でふっとばされて、ピカピカ点滅中
      if (f2.kv) { r.x += f2.kv.x * dt; r.z += f2.kv.z * dt; f2.kv.x *= Math.pow(0.02, dt); f2.kv.z *= Math.pow(0.02, dt); collide(r, 0.9); r.z = Math.min(r.z, -40.5); }
      f2rd.g.rotation.z = Math.sin(boss.t * 18) * 0.2;
      f2rd.g.visible = Math.floor(boss.t * 10) % 2 === 0;
      f2stars2.visible = true; f2stars2.position.set(r.x, 3.6 + Math.sin(boss.t * 6) * 0.15, r.z);
      if (f2.rdT <= 0) {
        f2rd.g.visible = true; f2rd.g.rotation.z = 0; f2stars2.visible = false; f2.kv = null;
        if (f2.carry) { f2.rdSt = 'wake'; f2.rdT = 0.6; sfx.alert(); } else f2.rdSt = 'return';
      }
      break;
    }
    case 'wake': { // 「！」と気づいてから、走り出すまでのすこしの間
      let df = Math.atan2(pp.x - r.x, pp.z - r.z) - f2rd.g.rotation.y; df = Math.atan2(Math.sin(df), Math.cos(df));
      f2rd.g.rotation.y += df * Math.min(1, dt * 10);
      if (f2.rdT <= 0) { f2.rdSt = 'charge'; f2.rdT = f2.carry ? 99 : 3.5; }
      break;
    }
    case 'charge': {
      const ps = playerSpeed() * SPEED_SCALE;
      moveR(pp, f2.carry ? ps * 0.75 * 0.88 : ps * 0.8);
      if (d < 1.7 && player.invuln <= 0) {
        hurt(1, r);
        if (f2.carry) f2Drop('😱 闇のプレゼントを取りかえされた！');
        f2.rdSt = 'return';
      } else if (f2.carry) f2.rdT = 99;
      else if (f2.rdT <= 0) f2.rdSt = 'return';
      break;
    }
    case 'return':
      if (f2.carry) { f2.rdSt = 'wake'; f2.rdT = 0.6; break; }
      if (moveR(orbitP(), 10) < 0.6) f2.rdSt = 'guard';
      break;
  }
  animateQuad(f2rd, moving, 16, dt);
  // --- バリア・ふらふら ---
  const b = santa.pos;
  f2shield.position.set(b.x, 1.9, b.z);
  f2shield.rotation.y += dt * 0.8;
  f2shield.material.opacity = 0.22 + Math.sin(boss.t * 5) * 0.06;
  f2stars.visible = f2.dizzy > 0;
  if (f2.dizzy > 0) {
    f2stars.position.set(b.x, 5.4 + Math.sin(boss.t * 6) * 0.15, b.z);
    f2.dizzy -= dt;
    if (f2.dizzy <= 0 && boss.hp > 0) {
      boss.st = 'chase'; santa.model.g.rotation.z = 0;
      f2ResetRound();
      burst(V3(b.x, 2.5, b.z), 0xa040ff, 26, 9, 1.0, 0.6, 1);
      burst(V3(DP_POS.x, 1.7, DP_POS.z), 0xb000ff, 20, 7, 1.0, 0.6, 1);
      sfx.zap();
      popText('バリア復活！', '#e1bfff', V3(b.x, 5.6, b.z), 1.1);
      toast('😈 「まだまだァ！」 闇のプレゼントがまた出てきた！', 2400);
    }
  }
}

async function defeat() {
  const P1 = boss.phase === 1, F2 = boss.phase === 3;
  boss.active = false; slamRing.visible = false;
  if (f2.carry) f2Drop('');
  setCine(true);
  const pp = player.g.position;
  camShot(V3(pp.x + 4, 4, pp.z + 6), V3(pp.x, 1, pp.z));
  music.stop(0.4);
  await tween(0.6, k => { player.g.rotation.z = smooth(k) * Math.PI / 2; });
  await say(BS, P1 ? 'フハハハハ！ 攻撃の手段もないくせに、オレに勝てると思ったか！' : 'フン、まだまだだな！ 出直してこい！', EVIL);
  await fade('#000', 1, 0.8);
  player.g.rotation.set(0, Math.PI, 0);
  pp.copy(SPAWN); player.invuln = 0; player.g.visible = true;
  php = P_HP;
  santaToBed();
  cleanupF2();
  gateBarrier.visible = false;
  updateBossHUD();
  setCine(false);
  const firstLoss = P1 && !save.boss;
  if (firstLoss) { save.boss = 1; writeSave(); setRuin(true); }
  music.play(fieldMusic(), 0.1);
  await fade('#000', 0, 0.8);
  if (firstLoss) {
    updateHUD();
    toast(`${PLAYER_NAME}はやられてしまった……<br><span style="font-size:22px">クリスマスタウンが、荒らされてしまった……</span>`, 2600);
    await wait(2.4);
    notify('📢 噂', `街の噂だ。<b>${CROW_N}</b> が<br>クリスマスタウンに戻ってきたぞ……！`);
    crowAppear();
  } else if (!save.sword) toast('📢 陣地の左にいる剣士クロウに話しかけよう！', 3000);
  else if (F2 || save.f2) toast('💪 もう一度挑もう！<br><span style="font-size:22px">次は<b>第二形態</b>から始まるよ！</span>', 3200);
  else toast('💪 もう一度挑もう！<br><span style="font-size:22px">赤い輪から逃げて、攻撃の後のスキを狙え！</span>', 3200);
}
function crowAppear() {
  crow.g.visible = true;
  burst(V3(crow.g.position.x, 1.5, crow.g.position.z), 0xffffff, 26, 6, 1.2, 0.8, 2);
}

function talkCam(npc) {
  setCine(true);
  const pp = player.g.position, cp = npc.position;
  faceTo(npc, pp); faceTo(player.g, cp);
  const mid = pp.clone().add(cp).multiplyScalar(0.5);
  const dx = cp.x - pp.x, dz = cp.z - pp.z, dl = Math.hypot(dx, dz) || 1;
  camShot(V3(mid.x - dz / dl * 7, 3.2, mid.z + dx / dl * 7), V3(mid.x, 2.2, mid.z));
  return { pp, cp };
}
// クリア後のサンタのお祝い
async function talkSanta() {
  talkCam(goodSanta.g);
  await say(SANTA_N, `メリークリスマス、${PLAYER_NAME}！ 君のおかげで、クリスマスタウンに笑顔が戻ったよ。`, HOLY);
  await say(SANTA_N, 'ブラック・サンタも、今は静かに眠っている。目が覚めたら、少しは優しくなっているといいねぇ。', HOLY);
  await say(SANTA_N, '本物のプレゼントは、もう見つけたかな？ 最高のクリスマスを！ ホッホッホー！', HOLY);
  confetti(60); sfx.hatch();
  setCine(false);
}
async function talkCrow() {
  const { pp, cp } = talkCam(crow.g);
  if (save.got[5]) { // クリア後のお祝い
    await say(CROW_N, '……フッ。やったじゃないか、けい。まさか本当に、あのブラック・サンタを倒すとはな。', CROW);
    await say(CROW_N, '聖剣ホーリー・ノエルも、お前に使われて喜んでいるだろうよ。', CROW);
    await say(CROW_N, 'オレはまた、さすらいの旅に出る。……メリークリスマス、小さな勇者。', CROW);
    confetti(40);
    setCine(false);
    return;
  }
  if (!save.sword) {
    await say(CROW_N, '……ほう。ブラック・サンタにやられたようだな、小さな勇者よ。', CROW);
    await say(CROW_N, 'あいつはプレゼントを独り占めしたくて、闇に心を食われちまったのさ。', CROW);
    await say(CROW_N, '素手じゃあ、あいつには勝てない。……こいつを持っていけ。', CROW);
    const sw = makeHolySword(); scene.add(sw);
    const from = V3(cp.x, 2.2, cp.z), to = V3(pp.x, 3.2, pp.z);
    sfx.holy();
    await tween(1.6, k => {
      const e = smooth(k);
      sw.position.lerpVectors(from, to, e); sw.position.y += Math.sin(k * Math.PI) * 2.5;
      sw.rotation.y = k * Math.PI * 6;
      if (Math.random() < 0.5) burst(sw.position.clone().add(V3(0, 1.2, 0)), 0x9fe8ff, 1, 2, 0.7, 0.5, 0);
    });
    scene.remove(sw);
    save.sword = true; writeSave();
    playerSword.visible = true;
    burst(V3(pp.x, 2.5, pp.z), 0xfff3b0, 30, 8, 1.1, 0.8, 2);
    sfx.divine(); confetti(60);
    toast('⚔️ 聖剣 <b>ホーリー・ノエル</b> を手に入れた！', 3000);
    await wait(1.4);
    await say(CROW_N, '聖剣ホーリー・ノエル。画面をタップすれば、それで斬れる。', CROW);
    await say(CROW_N, 'あいつの攻撃の後はスキだらけだ。4発叩きこめ。……行け、けい！', CROW);
    setCine(false); updateHUD();
    toast('⚔️ 画面をタップで攻撃！<br><span style="font-size:22px">（パソコンはクリックか Fキー）</span>', 3600);
  } else {
    await say(CROW_N, '赤い輪が出たら、すぐに離れろ。攻撃の後のスキを狙え。……行け、けい！', CROW);
    setCine(false);
  }
}

// --- 最終決戦の演出 ---
function addHorns() {
  const hm = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, emissive: 0x5a0010, emissiveIntensity: 0.8 });
  for (const sd of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.8, 8), hm);
    h.position.set(sd * 0.42, 0.55, 0.05); h.rotation.z = -sd * 0.55; santa.model.head.add(h);
  }
  evilEyeMat.emissiveIntensity = 3;
}
let aura = null;
// ぼんやりした丸い光（十字のない版）
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 62);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
// 赤く光るふちどり（裏返した少し大きいコピーを重ねる）
const outlineMat = new THREE.MeshBasicMaterial({ color: 0xff1744, side: THREE.BackSide });
function addOutline(model) {
  if (model.outlined) return;
  model.outlined = true;
  const list = [];
  model.g.traverse(o => { if (o.isMesh && !o.userData.outline && !(o.material && o.material.transparent)) list.push(o); });
  for (const o of list) {
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const c = o.geometry.boundingBox.getCenter(new THREE.Vector3());
    const h = new THREE.Mesh(o.geometry, outlineMat);
    h.userData.outline = true;
    h.scale.setScalar(1.14); h.position.copy(c).multiplyScalar(-0.14);
    o.add(h);
  }
}
function makeAura() {
  const g = new THREE.Group();
  // 背中から立ちのぼる大きな闇の光
  const back = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xb0129c, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  back.userData.back = true; g.add(back);
  const back2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff1744, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  back2.userData.back = 2; g.add(back2);
  // 足もとの魔法陣
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff1744, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const circle = new THREE.Group(); circle.userData.circle = true;
  const r1 = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 48), ringMat);
  const r2 = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.68, 6), ringMat);
  const r3 = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.68, 3), ringMat);
  for (const r of [r1, r2, r3]) { r.rotation.x = -Math.PI / 2; circle.add(r); }
  r3.rotation.z = Math.PI;
  circle.position.y = 0.05; g.add(circle);
  // ほのおの粒
  for (let i = 0; i < 55; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: i % 4 ? glowTex : sparkTex, color: [0x9c27ff, 0xff1744, 0xff5722][i % 3], transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.userData = { a: Math.random() * Math.PI * 2, r: 0.7 + Math.random() * 1.1, h: Math.random() * 4.4, sp: 0.6 + Math.random() * 1.2 };
    s.scale.setScalar(0.9); g.add(s);
  }
  const l = new THREE.PointLight(0xff1744, 3, 40); l.position.y = 3; l.userData.light = true; g.add(l);
  scene.add(g);
  return g;
}
function updateAura(dt) {
  if (!aura) return;
  aura.position.copy(santa.pos);
  const sc = santa.model.g.scale.x, big = sc > 2;
  const pulse = 0.5 + 0.5 * Math.sin(clockT * 5);
  outlineMat.color.setHSL(0.97, 1, 0.45 + pulse * 0.15);
  aura.children.forEach(s => {
    const u = s.userData;
    if (u.back) {
      // カメラから見て体のうしろに置く
      const toCam = camera.position.clone().sub(santa.pos).setY(0).normalize();
      const k = u.back === 2 ? 1.25 : 1;
      s.position.set(-toCam.x * 1.5 * sc, 2.4 * sc, -toCam.z * 1.5 * sc);
      s.scale.setScalar((big ? 6.5 : 4) * sc * k * (0.92 + pulse * 0.12));
      s.material.opacity = (u.back === 2 ? 0.45 : 0.8) * (0.8 + pulse * 0.2);
      return;
    }
    if (u.circle) { s.scale.setScalar(2.2 * sc); s.rotation.y += dt * 0.8; return; }
    if (u.light) { s.position.y = 3 * sc; s.intensity = big ? 40 : 3; s.distance = big ? 90 : 40; return; }
    if (!s.isSprite) return;
    u.a += dt * u.sp; u.h = (u.h + dt * 1.5) % 4.4;
    s.position.set(Math.cos(u.a) * u.r * sc, u.h * sc, Math.sin(u.a) * u.r * sc);
    s.scale.setScalar((big ? 0.7 : 0.5) * sc);
  });
}
// --- セレスティアルスター用：空の魔法陣・羽・回るカメラ ---
const magicTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const x = c.getContext('2d'); x.translate(512, 512);
  x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.shadowColor = '#ffd54a'; x.shadowBlur = 16;
  const ring = (r, w) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.stroke(); };
  ring(500, 10); ring(472, 4); ring(382, 6); ring(362, 3); ring(205, 5); ring(80, 4);
  x.font = 'bold 50px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const chars = [...'✦ ETERNAL DIVINE ✦ CELESTIAL STAR ✦ HOLY NOEL ✦ MERRY CHRISTMAS '];
  chars.forEach((ch, i) => { x.save(); x.rotate(i / chars.length * Math.PI * 2); x.fillText(ch, 0, -427); x.restore(); });
  x.lineWidth = 5;
  for (const off of [0, Math.PI]) {
    x.beginPath();
    for (let i = 0; i <= 3; i++) { const a = off + i * 2 * Math.PI / 3 - Math.PI / 2; const px = Math.cos(a) * 362, py = Math.sin(a) * 362; if (i) x.lineTo(px, py); else x.moveTo(px, py); }
    x.stroke();
  }
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; x.beginPath(); x.arc(Math.cos(a) * 290, Math.sin(a) * 290, 20, 0, Math.PI * 2); x.stroke(); }
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; x.beginPath(); x.moveTo(Math.cos(a) * 205, Math.sin(a) * 205); x.lineTo(Math.cos(a) * 80, Math.sin(a) * 80); x.stroke(); }
  x.beginPath();
  for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 28 : 70; if (i) x.lineTo(Math.cos(a) * r, Math.sin(a) * r); else x.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
let magic = null;
function makeMagicCircle() {
  const g = new THREE.Group();
  const mk = (size, color) => {
    const m = new THREE.MeshBasicMaterial({ map: magicTex, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m); p.rotation.x = -Math.PI / 2; return p;
  };
  const outer = mk(32, 0xfff0b0), inner = mk(18, 0xffd54a);
  inner.position.y = -2;
  const glowS = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff3b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  glowS.scale.setScalar(26); glowS.position.y = -1;
  g.add(outer, inner, glowS);
  g.userData = { outer, inner, glowS, mats: [outer.material, inner.material, glowS.material], power: 0 };
  scene.add(g);
  return g;
}
const featherTex = (() => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = 'rgba(255,255,255,0.95)';
  x.beginPath(); x.moveTo(32, 6); x.quadraticCurveTo(64, 52, 34, 122); x.quadraticCurveTo(2, 60, 32, 6); x.fill();
  x.strokeStyle = 'rgba(214,190,130,0.95)'; x.lineWidth = 3;
  x.beginPath(); x.moveTo(32, 12); x.quadraticCurveTo(36, 70, 33, 127); x.stroke();
  x.strokeStyle = 'rgba(230,230,240,0.8)'; x.lineWidth = 1.5;
  for (let i = 0; i < 9; i++) { const y = 30 + i * 9; x.beginPath(); x.moveTo(33, y); x.lineTo(12 + i, y - 10); x.moveTo(34, y); x.lineTo(52 - i, y - 10); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const feathers = [];
let featherSrc = null; // { wings: 毎秒の数, sky: 毎秒の数, acc }
function spawnFeather(pos, vel, size) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: featherTex, transparent: true, depthWrite: false, color: Math.random() < 0.25 ? 0xfff3c4 : 0xffffff }));
  s.position.copy(pos); s.scale.set(size * 0.5, size, 1); s.material.rotation = Math.random() * 6.28;
  scene.add(s);
  feathers.push({ s, v: vel, t: 0, life: 4 + Math.random() * 3, spin: (Math.random() - 0.5) * 4, ph: Math.random() * 6.28, size });
}
function updateFeathers(dt) {
  if (featherSrc) {
    featherSrc.acc = (featherSrc.acc || 0) + dt;
    const gp = goodSanta.g.position;
    for (let n = Math.floor(featherSrc.acc * (featherSrc.wings || 0)); n > 0; n--) {
      const a = Math.random() * 6.28;
      spawnFeather(V3(gp.x + (Math.random() - 0.5) * 2, gp.y + 2.6, gp.z), V3(Math.cos(a) * (3 + Math.random() * 5), 2 + Math.random() * 4, Math.sin(a) * (3 + Math.random() * 5)), 0.7);
    }
    for (let n = Math.floor(featherSrc.acc * (featherSrc.sky || 0)); n > 0; n--) {
      spawnFeather(V3((Math.random() - 0.5) * 34, 18 + Math.random() * 12, -66 + (Math.random() - 0.5) * 26), V3((Math.random() - 0.5) * 2, -3 - Math.random() * 3, (Math.random() - 0.5) * 2), 1.4 + Math.random() * 0.8);
    }
    if (featherSrc.acc * Math.max(featherSrc.wings || 0, featherSrc.sky || 0) >= 1) featherSrc.acc = 0;
  }
  for (let i = feathers.length - 1; i >= 0; i--) {
    const f = feathers[i];
    f.t += dt;
    f.v.x *= 1 - dt * 0.8; f.v.z *= 1 - dt * 0.8; f.v.y += (-1.6 - f.v.y) * dt * 1.2;
    f.s.position.addScaledVector(f.v, dt);
    f.s.position.x += Math.sin(f.t * 2.4 + f.ph) * dt * 1.2;
    f.s.material.rotation = Math.sin(f.t * 2 + f.ph) * 0.9 + f.spin * f.t * 0.3;
    f.s.material.opacity = Math.min(1, f.t * 4, (f.life - f.t) * 1.5);
    if (f.t >= f.life || f.s.position.y < 0.1) { scene.remove(f.s); f.s.material.dispose(); feathers.splice(i, 1); }
  }
  if (magic) {
    const u = magic.userData;
    u.outer.rotation.z += dt * (0.3 + u.power * 1.2);
    u.inner.rotation.z -= dt * (0.5 + u.power * 2);
    u.glowS.material.opacity = Math.min(1, u.mats[0].opacity) * (0.35 + u.power * 0.5) * (0.85 + Math.sin(clockT * 8) * 0.15);
  }
}
// カメラをぐるぐる回す
let orbit = null;
function updateOrbit(dt) {
  if (!orbit) return;
  orbit.a += dt * orbit.sp;
  cineCam = { pos: V3(orbit.cx + Math.cos(orbit.a) * orbit.r, orbit.y + Math.sin(orbit.a * 0.7) * orbit.yAmp, orbit.cz + Math.sin(orbit.a) * orbit.r), look: V3(orbit.cx, orbit.lookY, orbit.cz), snap: true };
}
const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true);
function lightBeam(x, z, r) {
  const m = new THREE.MeshBasicMaterial({ color: Math.random() < 0.5 ? 0xfff3b0 : 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(beamGeo, m); beam.scale.set(r, 100, r); beam.position.set(x, 50, z); scene.add(beam);
  const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  star.scale.setScalar(3.2); star.position.set(x, 70, z); scene.add(star);
  let hit = false;
  return tween(0.6, k => {
    star.position.y = Math.max(1, 70 - 69 * Math.min(1, k * 1.8));
    star.material.rotation += 0.3;
    m.opacity = Math.sin(k * Math.PI) * 0.9;
    const w = r * (0.3 + Math.sin(k * Math.PI));
    beam.scale.x = beam.scale.z = w;
    if (k > 0.55 && !hit) {
      hit = true;
      burst(V3(x, 1.5, z), 0xfff3b0, 10, 12, 1.4, 0.6, 3);
      sfx.zap(); shake = Math.max(shake, 0.5);
    }
  }).then(() => { scene.remove(beam); scene.remove(star); m.dispose(); star.material.dispose(); });
}

async function finale() {
  boss.active = false; slamRing.visible = false; updateBossHUD();
  cleanupF2(); santa.model.g.rotation.z = 0;
  setCine(true);
  const b = santa.pos, pp = player.g.position, sm = santa.model;
  // 1. よろめいて、奇声
  faceTo(sm.g, pp);
  camShot(V3(b.x + 4, 3.4, b.z + 6.5), V3(b.x, 2.6, b.z));
  await tween(1.0, k => { sm.g.rotation.z = Math.sin(k * 30) * 0.18 * (1 - k); });
  await say(BS, 'グ……グググ……この、オレが……', EVIL);
  shake = 0.6; sfx.powerup();
  await say(BS, 'ぬぅぅぅぅ……ぬおおおおおおおおおおおおおおッ！！！ はああああああああああああッ！！！', { ...EVIL, shake: true, speed: 30 });
  // 2. 闇の力
  sfx.grow();
  addHorns();
  aura = makeAura();
  await tween(1.4, k => { setSky(smooth(k)); shake = 0.25; });
  await fade('#000', 1, 0.3);
  pp.set(2.5, 0, -46.5); player.g.rotation.set(0, Math.PI, 0);
  b.set(0, 0, -67.5); sm.g.rotation.set(0, 0, 0);
  eggs[5].root.visible = false; if (eggs[5].extras) eggs[5].extras.g.visible = false; // 巨大化が見えるように隠す
  addOutline(sm); holySign.visible = false;
  sm.tag.visible = false;
  animateBlocky(sm, false, 0, 1, false);
  camShot(V3(-2.8, 3.0, -42.3), V3(0, 6, -66), true);
  await fade('#000', 0, 0.3);
  const evilImg = portrait(sm, 2.9, 5.6);
  shake = 0.5;
  await cutin(evilImg, '<span class="small">ブラック・サンタ</span>プレゼントは<br>俺のものだあああ！！', 'evil', 2800);
  // 3. 巨大化
  camShot(V3(-2.8, 1.4, -42.3), V3(0, 9.5, -66));
  sfx.grow();
  await tween(2.4, k => { sm.g.scale.setScalar(1.3 + smooth(k) * 3.9); shake = 0.5 + k * 0.5; if (Math.random() < 0.3) burst(V3((Math.random() - 0.5) * 8, 0.5, -67 + (Math.random() - 0.5) * 6), 0x9c27ff, 3, 6, 1.4, 0.8, 1); });
  shake = 1.4; sfx.boom();
  await say(BS, 'グハハハハハ！！ 見よ、この力ァ！！', { ...EVIL, shake: true });
  await say(BS, '消えろォ！！ ブラック・サンタ・キャノン！！！', { ...EVIL, shake: true });
  // 4. ブラック・サンタ・キャノン（チャージ → 発射 → 危機一髪でサンタのバリア）
  const fx = new THREE.Group(); scene.add(fx);
  const addSpr = (tex, color, sc) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); sp.scale.setScalar(sc); fx.add(sp); return sp; };
  const from = V3(0, 8.2, -64.6);
  // 闇の弾：まっ黒な芯 ＋ うずまくリング ＋ 光
  const ball = new THREE.Group(); ball.position.copy(from); ball.scale.setScalar(0.01); fx.add(ball);
  ball.add(new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), new THREE.MeshBasicMaterial({ color: 0x05000a })));
  const swirl = [0xb000ff, 0xff1744].map((c, i) => { const r = new THREE.Mesh(new THREE.TorusGeometry(1.35 + i * 0.25, 0.08, 8, 40), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); ball.add(r); return r; });
  const bGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, color: 0xb000ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); bGlow.scale.setScalar(4.2); ball.add(bGlow);
  const bGlow2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff1744, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })); bGlow2.scale.setScalar(6); ball.add(bGlow2);
  // まわりから吸いこまれる闇の粒
  const motes = Array.from({ length: 70 }, () => { const m = addSpr(sparkTex, Math.random() < 0.5 ? 0xb000ff : 0xff3060, 0.7); m.userData.t = Math.random(); m.userData.d = V3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); return m; });
  // いなずま（光の粒をギザギザにならべる）
  const bolts = Array.from({ length: 7 }, () => Array.from({ length: 12 }, () => addSpr(sparkTex, 0xe0a0ff, 0.55)));
  const zap = (bolt, a, c, jag) => bolt.forEach((sp, i) => { const t = i / (bolt.length - 1); sp.position.lerpVectors(a, c, t).add(V3((Math.random() - 0.5) * jag, (Math.random() - 0.5) * jag, (Math.random() - 0.5) * jag).multiplyScalar(Math.sin(t * Math.PI))); sp.visible = true; });
  // 地面に広がる衝撃の輪
  const rings = [];
  const shock = (x, z, color, max = 14, life = 0.9) => { const r = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.set(x, 0.15, z); fx.add(r); rings.push({ r, t: 0, max, life }); };
  const stepFx = dt => {
    for (let i = rings.length - 1; i >= 0; i--) { const o = rings[i]; o.t += dt; const k = o.t / o.life; o.r.scale.setScalar(1 + k * o.max); o.r.material.opacity = 0.9 * (1 - k); if (k >= 1) { fx.remove(o.r); rings.splice(i, 1); } }
    swirl[0].rotation.x += dt * 4; swirl[0].rotation.y += dt * 3; swirl[1].rotation.y -= dt * 5; swirl[1].rotation.z += dt * 2;
    bGlow.material.rotation += dt * 2;
  };
  let lastT = 0; const dtOf = k => { const d = Math.max(0, k - lastT); lastT = k; return d; };
  // --- チャージ ---
  camShot(V3(-3.5, 1.2, -47), V3(0, 9, -64));
  sfx.charge(3.4); sfx.grow();
  lastT = 0;
  await tween(3.4, k => {
    const dt = dtOf(k) * 3.4;
    stepFx(dt);
    const sc = 0.01 + smooth(k) * 2.6 * (1 + Math.sin(k * 60) * 0.04);
    ball.scale.setScalar(sc);
    bGlow2.material.opacity = 0.5 + Math.random() * 0.4;
    motes.forEach(m => { const u = m.userData; u.t -= dt * 0.9; if (u.t <= 0) u.t = 1; m.position.copy(from).addScaledVector(u.d, 2 + u.t * 14); m.material.opacity = 1 - u.t * 0.6; });
    bolts.forEach((bl, j) => { if (Math.random() < 0.35) zap(bl, from, from.clone().add(V3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 6)), 1.6); else if (Math.random() < 0.3) bl.forEach(sp => { sp.visible = false; }); });
    if (Math.random() < dt * 1.6) shock(0, -66, 0xb000ff, 16, 1.0);
    if (Math.random() < dt * 2.2) { fade('#ff0033', 0.22, 0.04).then(() => fade('#ff0033', 0, 0.18)); }
    shake = 0.3 + k * 1.0;
    if (k > 0.45 && k < 0.47) camShot(V3(pp.x + 2.2, 1.4, pp.z + 4.2), V3(0, 7.5, -64)); // ちっぽけなけいと、巨大な闇の弾
  });
  await say(PLAYER_NAME, 'はわわ……はわわ……', { auto: 1500, shake: true });
  // --- 発射 ---
  const dir = V3(b.x - pp.x, 0, b.z - pp.z).normalize();
  const domeC = pp.clone().addScaledVector(dir, 1.1);
  const DOME_R = 5.6;
  const contact = domeC.clone().addScaledVector(dir, DOME_R + 2.4); contact.y = 3.0;
  const nearP = from.clone().lerp(contact, 0.86);
  bolts.forEach(bl => bl.forEach(sp => { sp.visible = false; })); motes.forEach(m => { m.visible = false; });
  sfx.boom(); sfx.slam(); shake = 1.6; shock(0, -66, 0xff1744, 20, 0.8);
  camShot(V3(pp.x + 6, 3.5, pp.z + 3), V3((pp.x + from.x) / 2, 4, (pp.z + from.z) / 2));
  lastT = 0;
  await tween(0.75, k => {
    const dt = dtOf(k) * 0.75; stepFx(dt);
    ball.position.lerpVectors(from, nearP, k * k);
    if (Math.random() < 0.9) burst(ball.position.clone(), Math.random() < 0.5 ? 0xb000ff : 0xff1744, 2, 3, 1.6, 0.5, 0); // 尾をひく
    shake = 1.2;
  });
  // --- 時が止まったように、スローモーション ---
  camShot(V3(pp.x - dir.x * 3.2 + 1.6, 2.0, pp.z - dir.z * 3.2), contact.clone(), true);
  fade('#ffffff', 0.35, 0.05).then(() => fade('#ffffff', 0, 0.4));
  lastT = 0;
  await tween(1.1, k => { const dt = dtOf(k) * 1.1; stepFx(dt * 0.2); ball.position.lerpVectors(nearP, contact, k * 0.25); shake = 0.15; });
  // --- サンタ登場（危機一髪！） ---
  const flashBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 40, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
  goodSanta.g.visible = true;
  goodSanta.g.position.copy(pp).addScaledVector(dir, 1.8);
  goodSanta.g.rotation.set(0, Math.atan2(dir.x, dir.z), 0);
  goodSanta.tag.visible = false;
  flashBeam.position.set(goodSanta.g.position.x, 20, goodSanta.g.position.z); fx.add(flashBeam);
  blink('#ffffff', 0.5);
  sfx.holy();
  music.play('hero', 0.2);
  burst(V3(goodSanta.g.position.x, 2, goodSanta.g.position.z), 0xfff3b0, 40, 10, 1.3, 0.9, 2);
  shock(goodSanta.g.position.x, goodSanta.g.position.z, 0xffe066, 10, 0.7);
  const domeMat = new THREE.MeshBasicMaterial({ color: 0xfff2a8, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(DOME_R, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
  const wireMat = new THREE.MeshBasicMaterial({ color: 0xffd54a, wireframe: true, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
  const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(DOME_R + 0.02, 3), wireMat);
  dome.add(wire); dome.position.copy(domeC); dome.position.y = 0; dome.scale.setScalar(0.01); fx.add(dome);
  const hitP = contact.clone();
  lastT = 0;
  await tween(0.45, k => {
    const dt = dtOf(k) * 0.45; stepFx(dt);
    dome.scale.setScalar(Math.min(1, k * 2.2));
    flashBeam.material.opacity = 0.85 * (1 - k);
    ball.position.lerpVectors(nearP.clone().lerp(contact, 0.25), hitP, smooth(k));
    goodSanta.armL.rotation.x = goodSanta.armR.rotation.x = -Math.PI * 0.55 * Math.min(1, k * 3);
  });
  fx.remove(flashBeam);
  // --- 激突：バリアがきしむ ---
  sfx.boom(); sfx.slam(); shake = 1.4;
  shock(hitP.x, hitP.z, 0xb000ff, 18, 0.8);
  { // サンタ・バリア・闇の弾がならんで見える位置
    const mid = goodSanta.g.position.clone().lerp(hitP, 0.5), perp = V3(-dir.z, 0, dir.x);
    camShot(V3(mid.x + perp.x * 3.5 - dir.x * 9, 6.5, mid.z + perp.z * 3.5 - dir.z * 9), V3(mid.x, 2.4, mid.z)); // 柱にかくれない、けいの斜めうしろ上
  }
  const sp0 = goodSanta.g.position.clone();
  const holdSay = say(SANTA_N, 'ぐっ……！！ ぬうううううんっ……！！', { ...HOLY, shake: true, auto: 2300 });
  lastT = 0;
  await tween(2.4, k => {
    const dt = dtOf(k) * 2.4; stepFx(dt);
    ball.position.copy(hitP).addScaledVector(dir, -Math.sin(k * Math.PI) * 0.6).add(V3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, 0));
    goodSanta.g.position.copy(sp0).addScaledVector(dir, -Math.min(1, k * 2) * 0.7); // 押されて、じりじり下がる
    domeMat.opacity = 0.25 + Math.random() * 0.45;
    wireMat.color.setHex(Math.random() < 0.3 ? 0xff1744 : 0xffd54a); // ひび割れそうに赤く点滅
    dome.scale.setScalar(1 + (Math.random() - 0.5) * 0.04);
    bolts.forEach(bl => { if (Math.random() < 0.5) { const a2 = Math.random() * Math.PI; zap(bl, ball.position, V3(domeC.x + Math.cos(a2) * DOME_R * 0.9, Math.random() * 4, domeC.z + Math.sin(a2) * DOME_R * 0.9 * -dir.z), 1.2); } });
    if (Math.random() < 0.7) burst(hitP.clone().addScaledVector(dir, -1.8), Math.random() < 0.5 ? 0xb000ff : 0xfff3b0, 3, 10, 1.0, 0.5, 2);
    if (Math.random() < dt * 3) fade('#ff0033', 0.18, 0.04).then(() => fade('#ff0033', 0, 0.15));
    shake = 0.8 + Math.random() * 0.5;
  });
  await holdSay;
  // --- はね返して、空中で大爆発 ---
  bolts.forEach(bl => bl.forEach(sp => { sp.visible = false; }));
  wireMat.color.setHex(0xffffff); domeMat.opacity = 0.9;
  sfx.holy();
  const up = ball.position.clone(), upTo = up.clone().addScaledVector(dir, 10); upTo.y = 26;
  lastT = 0;
  await tween(0.6, k => { const dt = dtOf(k) * 0.6; stepFx(dt); ball.position.lerpVectors(up, upTo, smooth(k)); domeMat.opacity = 0.9 - k * 0.5; shake = 0.6; });
  fx.remove(ball);
  for (let i = 0; i < 4; i++) {
    const ex = upTo.clone().add(V3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 6));
    burst(ex, i % 2 ? 0xb000ff : 0xff1744, 30, 16, 2.0, 1.0, 1);
    burst(ex, 0xffffff, 16, 12, 1.4, 0.7, 1);
  }
  sfx.boom(); setTimeout(() => sfx.boom(), 180); blink('#ffffff', 0.7); shake = 1.6;
  shock(domeC.x, domeC.z, 0xffe066, 24, 1.1);
  lastT = 0;
  await tween(0.9, k => { stepFx(dtOf(k) * 0.9); dome.scale.setScalar(1 - k * 0.999); });
  scene.remove(fx);
  // 5. 台詞のかけあい
  const sp = goodSanta.g.position;
  camShot(V3(sp.x + dir.x * 6 + 1.5, 3.3, sp.z + dir.z * 6), V3(sp.x, 2.8, sp.z));
  goodSanta.armL.rotation.x = goodSanta.armR.rotation.x = 0;
  await say(SANTA_N, '哀れ……ブラック・サンタよ。プレゼントの闇に堕ちたか……', HOLY);
  camShot(V3(-2.8, 2.2, -42.3), V3(0, 14, -67));
  sfx.scream(); shake = 0.9;
  await say(BS, 'サンタ、サンタ、サンタンサンタサンタサンタああああああ！！ また邪魔をするのかァァァ！！', { ...EVIL, shake: true, speed: 26 });
  camShot(V3(sp.x - dir.x * 5 + 2.5, 3.0, sp.z - dir.z * 5), V3(sp.x, 2.6, sp.z));
  await say(SANTA_N, `${PLAYER_NAME}、よくここまでがんばったね。……あとは、わたしに任せなさい。`, HOLY);
  // 6. 羽が生える
  camShot(V3(sp.x - dir.x * 7 + 3, 4.5, sp.z - dir.z * 7), V3(sp.x, 4.2, sp.z));
  sfx.holy();
  halo.visible = true;
  blink('#fffbe0', 0.6);
  await tween(1.6, k => {
    const e = smooth(k);
    wings.scale.setScalar(0.001 + e);
    goodSanta.g.position.y = e * 3.2;
    santaLight.intensity = e * 4;
    if (Math.random() < 0.5) burst(V3(sp.x, sp.y + 2.5, sp.z), 0xfff3b0, 2, 4, 0.9, 0.6, -1);
  });
  goodSanta.armR.rotation.x = -Math.PI * 0.95;
  // 7. 詠唱：天空に魔法陣、カメラがまわる、羽が舞う
  magic = makeMagicCircle(); magic.position.set(0, 24, -66);
  orbit = { cx: 0, cz: -62, r: 28, y: 11, yAmp: 3, lookY: 13, a: Math.PI * 0.4, sp: 0.35 };
  featherSrc = { wings: 14 };
  sfx.holy(); blink('#fffbe0', 0.4);
  const appear = tween(1.8, k => { const e = smooth(k); magic.scale.setScalar(0.05 + e * 0.95); magic.userData.mats[0].opacity = e; magic.userData.mats[1].opacity = e; magic.userData.mats[2].opacity = e; });
  await say(SANTA_N, '汝、その諷意なる封印の中で安息を得るだろう……', HOLY);
  await appear;
  orbit.sp = 0.7; magic.userData.power = 0.5; featherSrc = { wings: 22, sky: 10 };
  sfx.charge(1.2);
  const holyImg = portrait(goodSanta, 3.0, 6.4);
  await cutin(holyImg, '<span class="small">サンタ</span>永遠に儚く――<br>セレスティアルスター！！', 'holy', 3400);
  // 8. 天空から光が何本も降りそそぐ（カメラは高速で回る）
  orbit = { cx: 0, cz: -65, r: 31, y: 14, yAmp: 5, lookY: 12, a: orbit.a, sp: 1.0 };
  magic.userData.power = 1;
  featherSrc = { wings: 20, sky: 45 };
  sfx.holy();
  await tween(0.6, k => setSky(1 - k * 0.3));
  const rain = (async () => {
    for (let i = 0; i < 44; i++) {
      for (let n = 0; n < 2; n++) lightBeam((Math.random() - 0.5) * 24, -66 + (Math.random() - 0.5) * 16, 0.5 + Math.random() * 0.8);
      if (i % 6 === 0) sfx.holy();
      await wait(0.11);
    }
  })();
  await tween(5.2, k => { sm.g.rotation.z = Math.sin(k * 70) * 0.06; sm.g.rotation.x = -Math.sin(k * 47) * 0.05; });
  await rain;
  orbit = null;
  camShot(V3(-2.8, 1.8, -42.3), V3(0, 13, -66), true);
  const pillarMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const pillar = new THREE.Mesh(beamGeo, pillarMat); pillar.scale.set(1, 120, 1); pillar.position.set(0, 60, -67.5); scene.add(pillar);
  const scream = say(BS, 'ギャアアアアアアア……！！ プ……プレゼントォォォォ……！！', { ...EVIL, shake: true, speed: 30, auto: 900 });
  sfx.scream(); sfx.boom();
  await tween(1.8, k => {
    pillar.scale.x = pillar.scale.z = 1 + smooth(k) * 10;
    pillarMat.opacity = smooth(k) * 0.9;
    shake = 1.0;
    sm.g.rotation.z = Math.sin(k * 60) * 0.1;
  });
  await scream;
  await fade('#ffffff', 1, 0.9);
  // 片付け
  scene.remove(pillar); pillarMat.dispose();
  if (magic) { scene.remove(magic); magic = null; }
  featherSrc = null; orbit = null;
  if (aura) { scene.remove(aura); aura = null; }
  holySign.visible = true;
  sm.g.visible = false; santa.state = 'gone';
  evilEyeMat.emissiveIntensity = 1.2;
  applyRuin(0);
  setSky(0);
  wings.scale.setScalar(0.75); santaLight.intensity = 1.5;
  goodSanta.armR.rotation.x = 0;
  goodSanta.g.position.set(pp.x - 1.2, 0, pp.z - 3.2);
  goodSanta.g.rotation.set(0, 0.35, 0);
  faceTo(player.g, goodSanta.g.position);
  camShot(V3(pp.x + 5.5, 3.2, pp.z + 1.5), V3(pp.x - 0.8, 2.4, pp.z - 1.6), true);
  await wait(0.3);
  await fade('#ffffff', 0, 1.4);
  await say(SANTA_N, 'ふぅ……。これでブラック・サンタも、しばらくは静かに眠るだろう。', HOLY);
  await say(SANTA_N, '見てごらん。荒らされたクリスマスタウンも、すっかり元どおりだ。', HOLY);
  await say(SANTA_N, `${PLAYER_NAME}、怖かったね。最後まで、よくがんばった！`, HOLY);
  await say(SANTA_N, 'ディバイン・プレゼントは、すぐそこだ。さあ、君自身の手でつかみ取りなさい！', HOLY);
  // 8. ディバイン・プレゼントを取りに行けるようにする
  save.boss = 2; writeSave();
  const e = eggs[5];
  e.root.visible = true; if (e.extras) e.extras.g.visible = true;
  camShot(V3(pp.x + 4, 4, pp.z + 4), V3(0, 2.5, -64));
  await tween(0.9, k => { goodSanta.g.position.x = pp.x - 1.2 - smooth(k) * 3.5; });
  goodSanta.g.rotation.set(0, 0.6, 0); goodSanta.tag.visible = true;
  burst(V3(0, 3, -64), 0xffe066, 30, 8, 1, 0.9, 1);
  sfx.divine();
  await wait(1.2);
  gateBarrier.visible = false;
  setCine(false);
  updateHUD();
  toast('✨ ディバイン・プレゼントの前で、長押し！', 3500);
}

// セーブデータからの復元（ボス関係）
playerSword.visible = !!save.sword;
if (save.boss) crow.g.visible = true;
if (save.boss === 1) applyRuin(1);
if (save.boss === 2 && !save.got[5]) {
  santa.model.g.visible = false; santa.state = 'gone';
  goodSanta.g.visible = true; goodSanta.g.position.set(-4, 0, -58); goodSanta.g.rotation.set(0, 0.6, 0);
  wings.scale.setScalar(0.75); halo.visible = true; santaLight.intensity = 1.5;
}
if (save.got[5]) {
  swapReindeer();
  santa.model.g.visible = false; santa.state = 'gone';
  goodSanta.g.visible = true; goodSanta.g.position.set(0, 0, -58);
  wings.scale.setScalar(0.75); halo.visible = true; santaLight.intensity = 1.5;
}

function updateBossWorld(dt) {
  updateParts(dt);
  updateFeathers(dt);
  updateOrbit(dt);
  updateAura(dt);
  // 剣をふる
  if (player.atkCd > 0) { player.atkCd -= dt; if (player.atkCd <= 0 && player.atkQ) { player.atkQ = false; player.atkCd = 0; attack(); } }
  if (save.sword && !player.carrying) {
    if (player.swing > 0) {
      player.swing = Math.max(0, player.swing - dt);
      const k = 1 - player.swing / 0.28;
      player.armR.rotation.x = -1.0 + smooth(k) * 2.9;
      swingArc.material.opacity = Math.sin(k * Math.PI) * 0.75;
    } else { player.armR.rotation.x = 0.35; swingArc.material.opacity = 0; }
    playerSword.userData.glow.material.opacity = 0.5 + Math.sin(clockT * 5) * 0.2;
  }
  // いいサンタの羽
  if (goodSanta.g.visible) {
    const f = Math.sin(clockT * 6) * 0.35;
    wings.userData.wings.forEach(w => { w.rotation.y = w.userData.sd * (0.35 + f); });
    halo.rotation.z += dt;
  }
  // クロウ
  if (crow.g.visible) {
    crow.ex.visible = !save.sword;
    crow.ex.position.y = 4.7 + Math.abs(Math.sin(clockT * 4)) * 0.3;
    crow.body.position.y = Math.sin(clockT * 2) * 0.04;
  }
  gateBarrier.material.opacity = 0.35 + Math.sin(clockT * 6) * 0.12;
}

// --- セーブデータから復元 ---
eggs.forEach(e => {
  if (save.got[e.idx]) { e.state = 'delivered'; e.root.visible = false; placePet(e.idx); }
  else if (e.def.divine || (WAVE2.includes(e.idx) && !wave2Open())) { e.root.visible = false; e.state = 'hidden'; }
  else placeEggHome(e);
});
if (countFive() === 5) openGate(true);
if (divineMode()) { placeEggHome(eggs[5]); eggs[5].root.visible = true; buildDivineExtras(eggs[5]); }
updateHUD();
if (countAll() > 0 || save.train > 0) {
  $('startBtn').textContent = 'つづきから！';
  $('resetBtn1').classList.remove('hidden');
}
// 最初から遊ぶ（確認つき）
document.querySelectorAll('.resetBtn').forEach(b => b.addEventListener('click', () => $('resetModal').classList.remove('hidden')));
$('resetNo').addEventListener('click', () => $('resetModal').classList.add('hidden'));
$('resetX').addEventListener('click', () => $('resetModal').classList.add('hidden'));
$('resetYes').addEventListener('click', () => {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* noop */ }
  location.replace(location.pathname);
});

$('startBtn').addEventListener('click', () => {
  initAudio();
  music.play(fieldMusic());
  $('startScreen').classList.add('hidden');
  started = true;
  sfx.hatch();
  if (save.got[5]) toast(`全部クリア！ メリークリスマス、${PLAYER_NAME}！<br><span style="font-size:22px">キャラクターに近づくと、ありかをもう一度見られるよ</span>`, 4000);
  else if (divineMode() && save.boss === 2) toast('✨ 奥のエリアで、ディバイン・プレゼントを手に入れよう！', 3500);
  else if (divineMode()) toast(save.sword ? '⚔️ 聖剣でブラック・サンタを倒そう！' : save.boss ? '📢 陣地の左にいる剣士クロウに話しかけよう！' : '✨ 奥のエリアへ行こう……！', 3000);
  else if (countAll() === 0 && (save.train | 0) < trainCap()) toast('🏃 まずは<b>赤い矢印</b>のマシーンできたえよう！', 3500);
  else toast('⬆️ 上の方で<b>ブラック・トナカイ</b>が寝ているよ！<br>こっそりプレゼントを盗もう！', 3500);
});

// =====================================================================
// メインループ
// =====================================================================
const camTarget = SPAWN.clone();
let last = performance.now();

function update(dt) {
  clockT += dt;
  const pp = player.g.position;
  runTweens(dt);

  // --- けいの移動（スティック / WASD、カメラの向きが「前」） ---
  let moving = false;
  if (started && !modalOpen && !hatching && !cine) {
    const inp = readInput();
    if (inp.m > 0.12) {
      const sy = Math.sin(camYaw), cy = Math.cos(camYaw);
      const dx = -sy * inp.y + cy * inp.x, dz = -cy * inp.y - sy * inp.x;
      const dl = Math.hypot(dx, dz);
      const sp = playerSpeed() * (player.carrying ? player.carrying.def.carry : f2.carry ? 0.75 : 1) * SPEED_SCALE * inp.m;
      const bx = pp.x, bz = pp.z;
      pp.x += (dx / dl) * sp * dt; pp.z += (dz / dl) * sp * dt;
      collide(pp, 0.6);
      moving = Math.hypot(pp.x - bx, pp.z - bz) > sp * dt * 0.2;
      let diff = Math.atan2(dx, dz) - player.g.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      player.g.rotation.y += diff * Math.min(1, dt * 14);
    }
  }
  // --- ジャンプ ---
  if (jumpQueued) {
    if (player.jumpY <= 0 && started && !modalOpen && !hatching && !cine) { player.vy = 13; sfx.jump(); }
    jumpQueued = false;
  }
  if (player.jumpY > 0 || player.vy > 0) {
    player.vy -= 38 * dt;
    player.jumpY = Math.max(0, player.jumpY + player.vy * dt);
    if (player.jumpY === 0) player.vy = 0;
  }
  if (cine) player.g.visible = true; // 演出中は点滅を止めて、かならず見えるように
  else if (player.invuln > 0) {
    player.invuln -= dt;
    player.g.visible = player.invuln > 0 ? Math.floor(clockT * 12) % 2 === 0 : true;
  }
  // --- ランニングマシーン ---
  const onTM = Math.abs(pp.x - TM.x) < 1.2 && Math.abs(pp.z - TM.z) < 2.1;
  pp.y = (onTM ? 0.48 : 0) + player.jumpY;
  let training = false;
  if (onTM && started && !moving && player.jumpY === 0 && !player.carrying && !modalOpen && !hatching && !cine) {
    training = true;
    let diff = Math.PI - player.g.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    player.g.rotation.y += diff * Math.min(1, dt * 10);
    trainT += dt;
    if (trainT >= 1) {
      trainT = 0;
      const cap = trainCap();
      if (save.train < cap) {
        const g = Math.min(TM_LEVELS[save.tmRank].gain, cap - save.train);
        save.train += g; writeSave(); updateHUD();
        floatText(`+${g} Speed`, '#7dffb0');
        sfx.up();
        if (save.train >= cap) {
          const ft = textSprite('MAX!', { px: 80, height: 1.4, color: '#ffd000', bg: null });
          ft.position.set(TM.x, 5.2, TM.z - 1); scene.add(ft); floaters.push({ s: ft, t: 0 });
          confetti(40); sfx.hatch();
        }
      } else if (tmNotice !== 'cap') {
        tmNotice = 'cap';
        if (canRankUp()) toast('✅ MAX！ ⬆️ ランクアップしよう！', 2200);
        else toast(save.tmRank < TM_LEVELS.length - 1 ? '✅ トレーニング MAX！' : '🌈 トレーニング MAX！', 2000);
      }
    }
  } else { trainT = 0; if (!onTM) tmNotice = null; }
  if (tmNotice === 'cap' && save.train < trainCap()) tmNotice = null;
  beltTex.offset.y += dt * (training ? 3 : 0.4);
  if (TM_LEVELS[save.tmRank].rainbow) tmFrameMat.color.setHSL((clockT * 0.2) % 1, 0.8, 0.6);
  updateGuide(dt, pp);
  updateRuin(dt);
  if (treadmill.upSign.visible) { const k = 1 + Math.abs(Math.sin(clockT * 4)) * 0.08; treadmill.upSign.scale.set(treadmill.upSign.userData.w * k, treadmill.upSign.userData.h * k, 1); }
  if (!cine || moving) animateBlocky(player, moving || training, training ? 16 : 12, dt, !!player.carrying);
  updateBossWorld(dt);

  // --- 近くに出るプロンプト：「盗む」「ランクアップ」を長押し ---
  let near = null;
  const canAct = started && !player.carrying && !hatching && !modalOpen && !cine && !boss.active;
  if (canAct) {
    for (const e of eggs) {
      if ((!e.def.divine || santa.state === 'gone') && e.state === 'pedestal' && e.root.visible && distXZ(pp, e.root.position) < 2.6) { near = e; break; }
    }
  }
  const rankNear = !near && canAct && canRankUp() && distXZ(pp, TM) < 4.5;
  const crowNear = !near && !rankNear && canAct && crow.g.visible && distXZ(pp, crow.g.position) < 4.2;
  const santaNear = !near && !rankNear && !crowNear && canAct && save.got[5] && goodSanta.g.visible && distXZ(pp, goodSanta.g.position) < 4.2;
  // 出てきたキャラクターに重なると、プレゼントのありかをもう一度見られる
  let petNear = null;
  if (!near && !rankNear && !crowNear && !santaNear && canAct) {
    let best = 2.0;
    for (const p of pets) { const d = distXZ(pp, p.g.position); if (d < best) { best = d; petNear = p; } }
  }
  if (near || rankNear || crowNear || santaNear || petNear) {
    const key = near || petNear || (rankNear ? 'rank' : santaNear ? 'santa' : 'crow');
    if (!stealing || stealing.egg !== key) {
      stealing = { egg: key, t: 0 };
      const dv = near && near.def.divine;
      $('promptIcon').textContent = dv ? '✨' : near ? '✋' : rankNear ? '⬆️' : petNear ? '🗺️' : '💬';
      $('promptLabel').innerHTML = (dv ? '手に入れる' : near ? '盗む' : rankNear ? 'ランクアップ' : petNear ? 'ありかを見る' : '話しかける') + '<small>長押し（E）</small>';
    }
    const need = near ? 0.8 : rankNear ? 0.4 : petNear ? 0.2 : 0.25;
    if (stealHeld) stealing.t += dt; else stealing.t = Math.max(0, stealing.t - dt * 2);
    const v = near ? near.root.position.clone() : rankNear ? new THREE.Vector3(TM.x, 2, TM.z) : petNear ? petNear.g.position.clone().setY(1.5) : santaNear ? goodSanta.g.position.clone().setY(3) : crow.g.position.clone().setY(2.5);
    v.y += 0.5; v.project(camera);
    const sx = Math.min(window.innerWidth - 230, Math.max(10, (v.x + 1) / 2 * window.innerWidth + 50));
    const sy2 = Math.min(window.innerHeight - 60, Math.max(60, (1 - v.y) / 2 * window.innerHeight));
    promptEl.style.left = sx + 'px'; promptEl.style.top = sy2 + 'px';
    promptEl.classList.remove('hidden');
    promptEl.style.setProperty('--p', Math.min(1, stealing.t / need));
    if (stealing.t >= need) {
      stealHeld = false; promptEl.classList.add('hidden'); stealing = null;
      if (near) pickUp(near); else if (rankNear) rankUp(); else if (petNear) showHint(petNear.idx, null, true); else if (santaNear) talkSanta(); else talkCrow();
    }
  } else {
    stealing = null;
    promptEl.classList.add('hidden');
  }

  // --- 運んでいるプレゼント ---
  if (player.carrying) {
    const e = player.carrying;
    e.root.position.set(pp.x, 4.1 + e.def.size * 0.65 + player.body.position.y, pp.z);
    e.root.rotation.y = player.g.rotation.y;
    if (inBase(pp)) deliver();
  }

  // --- ふ化の演出 ---
  if (hatching) {
    hatching.t += dt;
    const h = hatching, k = Math.min(1, h.t / 1.8);
    const lid = h.egg.mesh.userData.lid;
    if (h.t < 1.8) {
      h.egg.mesh.rotation.z = Math.sin(h.t * (14 + k * 20)) * 0.3 * k;
      h.egg.root.scale.setScalar(1 + k * 0.25);
      h.wob -= dt;
      if (h.wob < 0) { sfx.wobble(); h.wob = 0.35 - k * 0.22; }
    } else {
      if (!h.popped) { h.popped = true; sfx.steal(); h.egg.mesh.rotation.z = 0; }
      lid.position.y += dt * 9; lid.rotation.x += dt * 7; lid.rotation.z += dt * 4;
    }
    camTarget.lerp(new THREE.Vector3(h.egg.root.position.x, 0, h.egg.root.position.z - 2), Math.min(1, dt * 3));
    if (h.t > 2.4) finishHatch();
  }

  // --- 見張り ---
  if (started) guards.forEach(g => g.update(modalOpen || cine ? 0 : dt));
  // --- ボス戦 ---
  if (started && !cine && !boss.active && !modalOpen && !hatching && divineMode() && santa.state === 'sleep' && pp.z < -43) startBoss();
  if (boss.active && !cine && !modalOpen) updateBoss(dt);
  document.body.classList.toggle('danger', boss.active || guards.some(g => g.state === 'chase' || g.state === 'waking'));
  // 追いかけられている間はドキドキの曲。にげきったら元の曲にもどす
  if (started && !boss.active && !cine) {
    const chased = guards.some(g => g.state === 'chase' || g.state === 'waking' || g.state === 'search');
    if (chased) music.play('chase', 0.3);
    else if (music.name === 'chase') music.play(fieldMusic(), 1.2);
  }

  // --- 門・キラキラ ---
  if (gateOpen) {
    if (gateAnim < 1) gateAnim = Math.min(1, gateAnim + dt / 1.8);
    const ease = 1 - Math.pow(1 - gateAnim, 3);
    doorL.rotation.y = Math.PI * 0.55 * ease;
    doorR.rotation.y = -Math.PI * 0.55 * ease;
  }
  updateSparkles();

  // --- プレゼント・ペットのアニメ ---
  for (const e of eggs) {
    if (e.state === 'pedestal' && e.root.visible) {
      e.root.position.y = e.home.y + Math.sin(clockT * 2 + e.idx) * 0.12;
      e.mesh.rotation.y += dt * 0.8;
    }
    if (e.def.divine && e.root.visible) {
      const pulse = 0.5 + 0.5 * Math.sin(clockT * 3);
      e.mesh.userData.mat.emissiveIntensity = 0.2 + pulse * 0.35;
      if (e.extras) {
        e.extras.g.visible = e.state === 'pedestal';
        e.extras.beamMat.opacity = 0.16 + pulse * 0.14;
        e.extras.rings.forEach((r, i) => {
          r.position.y = e.root.position.y;
          r.rotation.x = Math.PI / 2 + Math.sin(clockT * (0.9 + i * 0.6)) * 0.6;
          r.rotation.y = clockT * (1.2 + i * 0.7) * (i ? -1 : 1);
        });
        e.extras.light.intensity = 1.2 + pulse * 0.8;
      }
    }
  }
  if (kindReindeer.g.visible) { kindReindeer.head.rotation.x = Math.sin(clockT * 1.6) * 0.12; kindReindeer.body.position.y = Math.abs(Math.sin(clockT * 1.6)) * 0.05; }
  for (const p of pets) {
    if (p.popT < 1) { p.popT = Math.min(1, p.popT + dt * 2.5); const s = p.popT < 1 ? Math.sin(p.popT * Math.PI) * 0.4 + p.popT : 1; p.g.scale.setScalar(s); }
    p.g.position.y = p.base + Math.abs(Math.sin(clockT * 3 + p.idx)) * 0.25;
    p.g.rotation.y = Math.sin(clockT * 0.8 + p.idx) * 0.6;
    if (p.g.userData.spin) p.g.userData.spin.rotation.y += 0.05;
    if (p.g.userData.wave) p.g.userData.wave.rotation.z = 2.6 + Math.sin(clockT * 6) * 0.35;
    if (p.g.userData.wings) { const w = Math.sin(clockT * 10) * 0.4; p.g.userData.wings[0].rotation.z = 0.5 + w; p.g.userData.wings[1].rotation.z = -0.5 - w; }
  }

  // --- 浮かぶ文字 ---
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.t += dt; f.s.position.y += dt * 1.5; f.s.material.opacity = Math.max(0, 1 - f.t / 1.2);
    if (f.t > 1.2) { scene.remove(f.s); floaters.splice(i, 1); }
  }

  // --- マーカー・雪 ---
  const sa = snowGeo.attributes.position.array;
  for (let i = 0; i < SNOW_N; i++) {
    sa[i * 3 + 1] -= dt * (1.2 + (i % 5) * 0.25);
    sa[i * 3] += Math.sin(clockT + i) * dt * 0.3;
    if (sa[i * 3 + 1] < 0) sa[i * 3 + 1] = 25;
  }
  snowGeo.attributes.position.needsUpdate = true;
  snow.position.set(camTarget.x * 0.6, 0, camTarget.z * 0.6);

  // --- カメラ ---
  if (!hatching) camTarget.lerp(new THREE.Vector3(pp.x, 0, Math.min(pp.z, 27)), Math.min(1, dt * 5));
  if (cineCam) {
    const k = cineCam.snap ? 1 : Math.min(1, dt * 2.5);
    cineCam.snap = false;
    camPos.lerp(cineCam.pos, k); camLook.lerp(cineCam.look, k);
  } else {
    const dist = camDist * (camera.aspect < 1 ? 1.15 : 1);
    const hp = Math.cos(camPitch) * dist, vp = Math.sin(camPitch) * dist;
    camPos.set(camTarget.x + Math.sin(camYaw) * hp, 1.5 + vp, camTarget.z + Math.cos(camYaw) * hp);
    camLook.set(camTarget.x, 1.5, camTarget.z);
  }
  camera.position.copy(camPos);
  if (shake > 0) {
    camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake;
    shake = Math.max(0, shake - dt * 2.5);
  }
  camera.lookAt(camLook);

  if (started && Math.floor(clockT * 4) !== Math.floor((clockT - dt) * 4)) updateHUD();
}

function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// テスト用（ブラウザのコンソールから操作できるように）
window.__game = { guide: () => tmArrow, talkSanta, f2, f2obj: () => ({ rd: f2rd, dp: f2dp }), startForm2, pets, music, save, eggs, player, santa, guards, deliver, pickUp, spawnDivine, spawnWave2, boss, crow, goodSanta, startBoss, talkCrow, finale, attack, advance, hitBoss, isCine: () => cine, php: () => php, setSave: s => { Object.assign(save, s); writeSave(); location.reload(); } };
