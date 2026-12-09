// Hide and Chase（旧名：にげろ！）― 古いビルの廊下で、おじさんから逃げる一人称ゲーム
// index.html から読み込まれ、window.Nigero.open() / close() で起動・停止する。
(() => {
'use strict';
const $ = id => document.getElementById(id);
const T = (k, v) => (window.t ? window.t(k, v) : k); // 今の言語の文（i18n.js）

// ===== 設定 =====
const CELLS = 26;              // 迷路の区画数（片側）。大きいほど広い（12/8 に 16→20→26：さらに1.3倍）
const G = CELLS * 2 + 1;       // グリッドの大きさ
const S = 2.6;                 // 1マス（廊下の幅）m
const WALL_H = 2.7;            // 天井の高さ
const EYE = 1.45;              // 女の子の目の高さ
const PLAYER_R = 0.28, OJI_R = 0.32;
const WALK = 4.08, DASH = 7.2;    // 女の子（2026/12/8 に 1.2倍）
const OJI_BASE = 3.5;          // おじさんの初期の速さ（2026/12/8 に 1.4倍）
const OJI_SEEN = OJI_BASE * 1.5;   // 女の子を見つけて追いかけるとき
const OJI_SEARCH = OJI_BASE * 1.2; // 見失った直後・物音を聞いたとき（その場所へ向かう）
const OJI_WANDER = OJI_BASE * 0.9; // ふだん見回っているとき
const SIGHT = 20;              // おじさんが見通せる距離（m）。壁があると見えない
const HEAR_DASH = 9, HEAR_WALK = 2.5; // 女の子の足音が聞こえる距離（m）
const DOOR_COUNT = 118;       // 隠れられるドアの数（約半分に小窓）。広さに合わせて 70→118
const DOOR_REACH = 1.3;        // ドアに隠れられる距離
const SPAWN_EVERY = 30;        // この秒数ごとに、おじさんが1人増える（12/8 に 60→45→30）
const OJI_DELAY = 3;           // 開始から動き出すまで（秒）
const CATCH_DIST = 0.8, WARN_DIST = 9;
const AD_SECONDS = 5;          // コンティニュー広告の長さ（見本）
const LIGHTS = 6;              // 近くの蛍光灯に置く本物の光の数
// 強化ギア（広い場所に落ちている）
const ITEM_TYPES = {
  speed: { label: '速', name: '移動速度UP', color: '#4fd1c5', w: 25, sfx: 'speed' },
  smoke: { label: '煙', name: '煙幕', color: '#c4c4d4', w: 20, sfx: 'smokeGet' },
  trap:  { label: '罠', name: 'トラップ', color: '#f6a54a', w: 20, sfx: 'trapGet' },
  stun:  { label: '雷', name: 'スタンガン', color: '#fde047', w: 15, sfx: 'stunGet' },
  key:   { label: '鍵', name: 'ドアの鍵', color: '#c792ea', w: 20, sfx: 'keyGet' },
  // 通信機：ほかのギアとは別あつかい。ランダムには出ない（w: 0）。開始時と、おじさんが3人増えるたびに1つだけ落ちる
  radio: { label: '信', name: '通信機', color: '#a3e635', w: 0, sfx: 'radioGet' },
};
const ITEM_MAX = 9, ITEM_EVERY = 15;   // 同時に落ちている最大数、何秒ごとに増えるか
const SPEED_STEP = 0.05, SPEED_STACK = 5; // 1個で+5%、最大5個（+25%）まで重ねられる。5個そろうと、もう落ちてこない
// ハイスペおじさん（通信機で呼ぶ）：ふつうの1.25倍速い。2分しのぐとギアを4つもらえる
const HS_TIME = 120, HS_SPEED = 1.25, HS_REWARD = 4, RADIO_EVERY = 3;
const HS_EVERY = 5, HS_ALL_AT = 21; // 5の倍数人目の追加はハイスペ。21人目の追加で全員ハイスペ、以降もずっとハイスペ
// 速さ以外は何個でも持てる（12/8 変更）。ただし鍵は2個持っていると落ちてこない
const KEY_MAX = 2;
// ===== マップの解禁と足音（12/9 追加） =====
const MAP_UNLOCK_AT = 10;   // おじさん（通信機のハイスペも数える＝ojis.length）がこの人数になるまでマップを隠す。一度見えたら出しっぱなし
const STEP_HEAR = 16;       // おじさんの足音が届く距離（m）
const STEP_VOICES = 6;      // 足音を鳴らすのは近い順にこの人数まで（多いとうるさいので）
const STEP_QUIET = 0.5;     // マップが見えたあとの足音の音量（倍）
const MARK_QUIET = 0.7;     // マップが見えたあとの足音マークの大きさ・濃さ（倍）
const STEP_SHOW = 0.7;      // 足音マークが消えるまでの秒数
const SMOKE_TIME = 8, TRAP_STUN = 10, GUN_STUN = 5;
const TRAP_R = S * 1.1 / 2;      // トラップの効果範囲（半径）。直径が通路の幅の1.1倍

// ===== 状態 =====
let renderer, scene, camera, inited = false, running = false;
let grid, wallMeshes = [], lamps = [], lampLights = [];
let ojis = [], repathTimer = 0, nextSpawn = SPAWN_EVERY, noticeTimer = 0; // おじさんは何人もいる
let doors = [], doorGroup = null, locker = null, nearDoor = null;
let items = [], traps = [], itemSpots = [], itemMats = {}, nextItem = ITEM_EVERY;
const inv = { smoke: 0, trap: 0, stun: 0, key: 0, radio: 0 };
let hs = null, hsUntil = 0, spawnCount = 0; // ハイスペおじさん・増えたおじさんの数
let mapUnlocked = false, stepMarkOn = true; // stepMarkOn は store ができたあと（open）で読み込む
const marks = new Map(); // おじさん → 最後の足音（足音マーク用）
let speedStacks = 0, smokeUntil = 0, safeUntil = 0, toastTimer = 0, fxTimer = 0;
const player = { x: 0, z: 0, yaw: 0, pitch: 0, stamina: 1, hidden: null, hideYaw: 0, moving: false, dashing: false };
// elapsed＝点数になる生存時間（隠れている間は止まる）、gameT＝ゲーム内の時計（止まらない）
let state = 'title', elapsed = 0, gameT = 0, walkPhase = 0, contUsed = false, lampTimer = 0, beatTimer = 0;
const keys = {};
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
};

// ===== テクスチャ（すべてその場で描く） =====
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
function noise(g, w, h, n, a) {
  for (let i = 0; i < n; i++) { const v = Math.random() * 255 | 0; g.fillStyle = `rgba(${v},${v},${v},${a})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
}
function grime(g, w, h, k) {
  for (let i = 0; i < k; i++) { // しみ
    const x = Math.random() * w, y = Math.random() * h, r = 15 + Math.random() * 50;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(55,45,30,.22)'); gr.addColorStop(1, 'rgba(55,45,30,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
// 棟（フロアの4つの区画）ごとに腰壁の色を変える。並びは 北西・北東・南西・南東
const WINGS = [
  { name: '緑の棟', paint: '#4f5d55', map: '#46524b' },
  { name: '青の棟', paint: '#43566f', map: '#454f60' },
  { name: '赤の棟', paint: '#6b4640', map: '#5f4744' },
  { name: '黄の棟', paint: '#6e6340', map: '#615a45' },
];
function drawWall(g, w, h, paint = '#4f5d55') {
  const split = h * 0.6;
  g.fillStyle = '#b3b0a6'; g.fillRect(0, 0, w, split);       // 上：くすんだ白
  g.fillStyle = paint; g.fillRect(0, split, w, h - split);     // 下：棟ごとの色の腰壁
  g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, split - 3, w, 5);
  g.fillStyle = '#1e1e1e'; g.fillRect(0, h - 12, w, 12);      // 幅木
  noise(g, w, h, 3500, .07); grime(g, w, h, 7);
  for (let i = 0; i < 5; i++) { // 雨だれ
    const x = Math.random() * w, y = Math.random() * h * .3, l = 40 + Math.random() * 110;
    const gr = g.createLinearGradient(0, y, 0, y + l);
    gr.addColorStop(0, 'rgba(45,35,20,.35)'); gr.addColorStop(1, 'rgba(45,35,20,0)');
    g.fillStyle = gr; g.fillRect(x, y, 2 + Math.random() * 4, l);
  }
  g.strokeStyle = 'rgba(30,30,30,.55)'; g.lineWidth = 1; // ひび
  for (let i = 0; i < 2; i++) {
    let x = Math.random() * w, y = Math.random() * split; g.beginPath(); g.moveTo(x, y);
    for (let j = 0; j < 8; j++) { x += (Math.random() - .5) * 20; y += Math.random() * 12; g.lineTo(x, y); }
    g.stroke();
  }
}
function drawPillar(g, w, h) { // 中央ホールの柱：古い大理石と案内板
  g.fillStyle = '#c8c3b4'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(110,100,90,.35)'; g.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) { let x = Math.random() * w, y = 0; g.beginPath(); g.moveTo(x, y); while (y < h) { x += (Math.random() - .5) * 30; y += 20; g.lineTo(x, y); } g.stroke(); }
  g.fillStyle = '#2b2a28'; g.fillRect(0, h - 16, w, 16);
  g.fillStyle = '#23272b'; g.fillRect(w * .12, h * .34, w * .76, h * .12);
  g.fillStyle = '#e8e4d6'; g.font = 'bold 18px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('中央ホール', w / 2, h * .375);
  g.font = 'bold 11px sans-serif'; g.fillText('CENTRAL HALL', w / 2, h * .425); // 案内板は日本語と英語の併記
  noise(g, w, h, 2000, .06); grime(g, w, h, 6);
}
function drawShaft(g, w, h) { // エレベーター（周りをぐるぐる回って逃げられる）
  g.fillStyle = '#8a8880'; g.fillRect(0, 0, w, h);
  noise(g, w, h, 3000, .08); grime(g, w, h, 6);
  const x0 = w * .22, x1 = w * .78, y0 = h * .2, y1 = h - 18;
  g.fillStyle = '#6f7478'; g.fillRect(x0, y0, x1 - x0, y1 - y0);          // 扉
  g.fillStyle = '#3b3f42'; g.fillRect(w / 2 - 1, y0, 2, y1 - y0);          // 扉のすき間
  g.strokeStyle = '#3b3f42'; g.lineWidth = 4; g.strokeRect(x0, y0, x1 - x0, y1 - y0);
  g.fillStyle = '#1e2022'; g.fillRect(w / 2 - 26, y0 - 30, 52, 20);       // 階数表示（消えている）
  g.fillStyle = '#7a2a20'; g.font = 'bold 14px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('- -', w / 2, y0 - 20);
  for (let i = 0; i < w / 16; i++) { g.fillStyle = i % 2 ? '#1c1c1c' : '#b8962a'; g.fillRect(i * 16, h - 18, 16, 18); } // 黄黒の帯
  g.fillStyle = '#1c1c1c'; g.font = 'bold 16px sans-serif'; g.fillText('EV', x1 + 18, h * .5);
}
function drawCarpet(g, w, h) { // 中央ホールの色あせた赤いじゅうたん
  g.fillStyle = '#4e2626'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#6e4a2c'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
  g.strokeStyle = 'rgba(110,74,44,.5)'; g.lineWidth = 2;
  for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(i * w / 8, 20); g.lineTo(i * w / 8, h - 20); g.stroke(); }
  noise(g, w, h, 6000, .08); grime(g, w, h, 18);
}
function drawDoorPanel(g, w, h) { // 古い金属のドア
  g.fillStyle = '#596064'; g.fillRect(0, 0, w, h);
  noise(g, w, h, 2500, .08); grime(g, w, h, 4);
  g.fillStyle = 'rgba(80,50,30,.35)'; // さび
  for (let i = 0; i < 30; i++) g.fillRect(Math.random() * w, h * .7 + Math.random() * h * .3, 3 + Math.random() * 6, 2 + Math.random() * 8);
}
function drawFloor(g, w, h) {
  const n = 2, s = w / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    g.fillStyle = (x + y) % 2 ? '#6f6c63' : '#7c786d'; g.fillRect(x * s, y * s, s, s);
  }
  g.strokeStyle = 'rgba(20,20,20,.6)'; g.lineWidth = 2;
  for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); }
  noise(g, w, h, 3000, .08); grime(g, w, h, 5);
}
function drawCeil(g, w, h) {
  g.fillStyle = '#8c8a83'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(40,40,40,.25)';
  for (let i = 0; i < 400; i++) g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
  g.strokeStyle = '#5a5852'; g.lineWidth = 3;
  for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * w / 2, 0); g.lineTo(i * w / 2, h); g.moveTo(0, i * h / 2); g.lineTo(w, i * h / 2); g.stroke(); }
  grime(g, w, h, 4);
}

// ===== フロアの目印になる場所 =====
const MID = CELLS;                 // フロアの中心のマス
const PLAZA_R = 6;                 // 中央ホールの半径（マス）→ 13×13 マス
const RING_A = 2 * Math.floor(CELLS / 4) + 1, RING_B = G - 1 - RING_A;
const RINGS = [[RING_A, RING_A], [RING_B, RING_A], [RING_A, RING_B], [RING_B, RING_B]]; // エレベーターホール（各棟に1つ）
// 棟と棟のあいだ（北・南・西・東）にも、回って逃げられる「渡りエレベーター」を置く（12/8 追加）
const SIDE_RINGS = [[MID, RING_A, 'dirN'], [MID, RING_B, 'dirS'], [RING_A, MID, 'dirW'], [RING_B, MID, 'dirE']];
const wingOf = (x, z) => (x < MID ? 0 : 1) + (z < MID ? 0 : 2);
let zone, wallKind;                // zone: 0=ふつう 1=中央ホール 2=エレベーターホール 3=小ホール 4=渡りエレベーター ／ wallKind: 'pillar' 'shaft'
function areaName(x, z) {
  const cx = cellOf(x), cz = cellOf(z), zn = zone?.[cz]?.[cx];
  const wing = T('wing' + wingOf(cx, cz));
  if (zn === 1) return T('hall');
  if (zn === 2) return T('elevFront', { wing });
  if (zn === 4) { const r = SIDE_RINGS.find(([rx, rz]) => Math.abs(rx - cx) <= 3 && Math.abs(rz - cz) <= 3); if (r) return T('sideElev', { dir: T(r[2]) }); }
  return wing;
}

// ===== 初期化 =====
function init() {
  const canvas = $('view');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch });
  renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
  scene = new THREE.Scene();
  const DARK = 0x050506;
  scene.background = new THREE.Color(DARK);
  scene.fog = new THREE.Fog(DARK, 4, 25); // 12/8 明るく：1.5〜17m → 3〜22m → 4〜25m
  camera = new THREE.PerspectiveCamera(72, 1, 0.05, 100);
  camera.rotation.order = 'YXZ';
  scene.add(camera);
  scene.add(new THREE.HemisphereLight(0x5a6272, 0x1a1a1a, 1.2) /* 12/8 明るく：0.45→0.95→1.2 */);
  // 懐中電灯はなし（12/8 本人の希望で削除）。明かりは天井の蛍光灯だけ
  // 近くの蛍光灯の光（数を固定して、近い灯りに付け替える）
  for (let i = 0; i < LIGHTS; i++) { const l = new THREE.PointLight(0xdfe8ff, 0, 11, 2); scene.add(l); lampLights.push(l); }

  const floorTex = canvasTex(256, 256, drawFloor); floorTex.repeat.set(G, G);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(G * S, G * S), new THREE.MeshLambertMaterial({ map: floorTex }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(G * S / 2, 0, G * S / 2); scene.add(floor);
  const ceilTex = canvasTex(256, 256, drawCeil); ceilTex.repeat.set(G, G);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(G * S, G * S), new THREE.MeshLambertMaterial({ map: ceilTex }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(G * S / 2, WALL_H, G * S / 2); scene.add(ceil);
  // 中央ホールのじゅうたんと、天井の大きな照明
  const PW = (PLAZA_R * 2 + 1) * S;
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(PW - 0.4, PW - 0.4), new THREE.MeshLambertMaterial({ map: canvasTex(512, 512, drawCarpet) }));
  carpet.rotation.x = -Math.PI / 2; carpet.position.set((MID + .5) * S, 0.004, (MID + .5) * S); scene.add(carpet);
  bigLamp = new THREE.Mesh(new THREE.CircleGeometry(1.4, 24), new THREE.MeshBasicMaterial({ color: 0xf3f0e4, fog: false }));
  bigLamp.rotation.x = Math.PI / 2; bigLamp.position.set((MID + .5) * S, WALL_H - 0.01, (MID + .5) * S); scene.add(bigLamp);

  wallMats = WINGS.map(wg => new THREE.MeshLambertMaterial({ map: canvasTex(256, 256, (g, w, h) => drawWall(g, w, h, wg.paint)) }));
  pillarMat = new THREE.MeshLambertMaterial({ map: canvasTex(256, 256, drawPillar) });
  shaftMat = new THREE.MeshLambertMaterial({ map: canvasTex(256, 256, drawShaft) });
  doorMat = new THREE.MeshLambertMaterial({ map: canvasTex(128, 256, drawDoorPanel) });
  frameMat = new THREE.MeshLambertMaterial({ color: 0x2c2f31 });
  knobMat = new THREE.MeshLambertMaterial({ color: 0x9a9a92 });
  plateMat = new THREE.MeshLambertMaterial({ color: 0xcfcab8 });
  glassMat = new THREE.MeshBasicMaterial({ color: 0x9fb4c0, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
  lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  // ドアの中（ロッカーのような狭い空間）。手前の面だけ無いので、ドア越しに外が見える
  const inner = new THREE.MeshLambertMaterial({ color: 0x3a3d40, side: THREE.BackSide });
  const none = new THREE.MeshBasicMaterial({ visible: false });
  locker = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.2, 0.6), [inner, inner, inner, inner, none, inner]);
  locker.visible = false; scene.add(locker);
  // 強化ギアの見た目（色つきの丸に一文字）
  for (const [k, t] of Object.entries(ITEM_TYPES)) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    itemMats[k] = { canvas: c, sprite: new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), fog: false }),
                    ring: new THREE.MeshBasicMaterial({ color: t.color, transparent: true, opacity: 0.55, fog: false, side: THREE.DoubleSide }) };
  }
  drawItemLabels();
  ringGeo = new THREE.RingGeometry(0.32, 0.48, 28);
  trapGeo = new THREE.TorusGeometry(0.28, 0.05, 6, 16);
  trapMat = new THREE.MeshLambertMaterial({ color: 0x5a5e62 });
  trapGlow = new THREE.MeshBasicMaterial({ color: 0xf6a54a, fog: false });
  trapAreaMat = new THREE.MeshBasicMaterial({ color: 0xf6a54a, transparent: true, opacity: 0.13, fog: false, depthWrite: false });
  trapEdgeMat = new THREE.MeshBasicMaterial({ color: 0xf6a54a, transparent: true, opacity: 0.8, fog: false, depthWrite: false });
  trapAreaGeo = new THREE.CircleGeometry(TRAP_R, 40);
  trapEdgeGeo = new THREE.RingGeometry(TRAP_R - 0.07, TRAP_R, 48);

  addEventListener('resize', resize); resize();
  bindInput();
  inited = true;
}
let ringGeo, trapGeo, trapMat, trapGlow, trapAreaMat, trapEdgeMat, trapAreaGeo, trapEdgeGeo;
let wallMats, pillarMat, shaftMat, doorMat, frameMat, knobMat, plateMat, glassMat, lampMat, lampMesh = null, bigLamp;
const LAMP_ON = new THREE.Color(0xeef4ff), LAMP_OFF = new THREE.Color(0x2a2c2e);
function resize() {
  if (!renderer) return;
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}

// ===== フロアを作る =====
function genMaze() {
  grid = Array.from({ length: G }, () => Array(G).fill(1));
  zone = Array.from({ length: G }, () => Array(G).fill(0));
  wallKind = Array.from({ length: G }, () => Array(G).fill(null));
  // 1) 迷路を掘る
  const stack = [[1, 1]]; grid[1][1] = 0;
  while (stack.length) {
    const [x, z] = stack[stack.length - 1];
    const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]].sort(() => Math.random() - 0.5);
    let moved = false;
    for (const [dx, dz] of dirs) {
      const nx = x + dx, nz = z + dz;
      if (nx > 0 && nz > 0 && nx < G - 1 && nz < G - 1 && grid[nz][nx] === 1) {
        grid[z + dz / 2][x + dx / 2] = 0; grid[nz][nx] = 0; stack.push([nx, nz]); moved = true; break;
      }
    }
    if (!moved) stack.pop();
  }
  // 2) 小さなホール
  for (let i = 0; i < 8; i++) { // 小さなホールは8個のまま（12/8 本人の希望）
    const w = 3 + 2 * (Math.random() * 2 | 0), h = 3 + 2 * (Math.random() * 2 | 0); // 3か5マス
    const x0 = 1 + 2 * Math.floor(Math.random() * ((G - 1 - w) / 2));
    const z0 = 1 + 2 * Math.floor(Math.random() * ((G - 1 - h) / 2));
    for (let z = z0; z < z0 + h; z++) for (let x = x0; x < x0 + w; x++) { grid[z][x] = 0; zone[z][x] = 3; }
  }
  // 3) 行き止まりをなくす：通路が1方向にしかないマスは、もう1方向に壁を抜く
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let z = 1; z < G - 1; z += 2) for (let x = 1; x < G - 1; x += 2) {
    const open = DIRS.filter(([dx, dz]) => grid[z + dz][x + dx] === 0);
    if (open.length !== 1) continue;
    const closed = DIRS.filter(([dx, dz]) => grid[z + dz][x + dx] === 1 && x + 2 * dx > 0 && x + 2 * dx < G - 1 && z + 2 * dz > 0 && z + 2 * dz < G - 1);
    if (closed.length) { const [dx, dz] = closed[Math.random() * closed.length | 0]; grid[z + dz][x + dx] = 0; }
  }
  // 4) 少しだけ回り道を足す
  for (let i = 0; i < CELLS * CELLS * 0.08; i++) {
    const x = 1 + Math.floor(Math.random() * (G - 2)), z = 1 + Math.floor(Math.random() * (G - 2));
    if (grid[z][x] === 1 && (x + z) % 2 === 1) grid[z][x] = 0;
  }
  // 5) 中央ホール：大きな広場。4本の柱のまわりも回って逃げられる
  for (let z = MID - PLAZA_R; z <= MID + PLAZA_R; z++) for (let x = MID - PLAZA_R; x <= MID + PLAZA_R; x++) { grid[z][x] = 0; zone[z][x] = 1; }
  for (const [x, z] of [[MID - 3, MID - 3], [MID + 3, MID - 3], [MID - 3, MID + 3], [MID + 3, MID + 3]]) { grid[z][x] = 1; wallKind[z][x] = 'pillar'; }
  // 6) エレベーターホール（強いポジション）：3×3 のエレベーターのまわりを1周できる回廊
  for (const [cx, cz] of RINGS) {
    for (let z = cz - 3; z <= cz + 3; z++) for (let x = cx - 3; x <= cx + 3; x++) { grid[z][x] = 0; zone[z][x] = 2; }
    for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) { grid[z][x] = 1; wallKind[z][x] = 'shaft'; }
  }
  for (const [cx, cz] of SIDE_RINGS) {
    for (let z = cz - 3; z <= cz + 3; z++) for (let x = cx - 3; x <= cx + 3; x++) { grid[z][x] = 0; zone[z][x] = 4; }
    for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) { grid[z][x] = 1; wallKind[z][x] = 'shaft'; }
  }
  // 壁（棟ごとの色・柱・エレベーター）
  wallMeshes.forEach(m => { scene.remove(m); m.dispose(); }); wallMeshes = [];
  const groups = new Map();
  for (let z = 0; z < G; z++) for (let x = 0; x < G; x++) {
    if (!grid[z][x]) continue;
    const mat = wallKind[z][x] === 'pillar' ? pillarMat : wallKind[z][x] === 'shaft' ? shaftMat : wallMats[wingOf(x, z)];
    if (!groups.has(mat)) groups.set(mat, []);
    groups.get(mat).push([x, z]);
  }
  const box = new THREE.BoxGeometry(S, WALL_H, S), m4 = new THREE.Matrix4();
  for (const [mat, list] of groups) {
    const wm = new THREE.InstancedMesh(box, mat, list.length);
    list.forEach(([x, z], i) => { m4.makeTranslation((x + .5) * S, WALL_H / 2, (z + .5) * S); wm.setMatrixAt(i, m4); });
    scene.add(wm); wallMeshes.push(wm);
  }
  buildDoors();
  // 強化ギアが落ちる場所：中央ホール・エレベーターホール・小さなホール（zone 1〜3 の通路）
  itemSpots = [];
  for (let z = 0; z < G; z++) for (let x = 0; x < G; x++) if (!grid[z][x] && zone[z][x]) itemSpots.push([x, z]);
  // 天井の蛍光灯（切れている・ちらつくものも）。中央ホールはほとんど点いている
  if (lampMesh) { scene.remove(lampMesh); lampMesh.dispose(); }
  lamps = [];
  for (let z = 1; z < G; z += 2) for (let x = 1; x < G; x += 2) {
    if (grid[z][x]) continue;
    const inPlaza = zone[z][x] === 1;
    if (!inPlaza && Math.random() > 0.35) continue;
    const r = Math.random(), type = inPlaza ? (r < 0.15 ? 'flicker' : 'on') : r < 0.25 ? 'dead' : r < 0.45 ? 'flicker' : 'on';
    const rz = (grid[z][x + 1] === 0 || grid[z][x - 1] === 0) ? Math.PI / 2 : 0; // 廊下の向きにそろえる
    lamps.push({ x: (x + .5) * S, z: (z + .5) * S, rz, type, lit: type !== 'dead' });
  }
  lamps.push({ x: (MID + .5) * S, z: (MID + .5) * S, type: 'big', lit: true, big: true }); // 中央ホールの大きな照明
  const small = lamps.filter(l => !l.big);
  lampMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.35, 1.3), lampMat, small.length);
  const q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  small.forEach((l, i) => {
    e.set(Math.PI / 2, 0, l.rz); q.setFromEuler(e);
    m4.compose(new THREE.Vector3(l.x, WALL_H - 0.01, l.z), q, one);
    lampMesh.setMatrixAt(i, m4); lampMesh.setColorAt(i, l.lit ? LAMP_ON : LAMP_OFF); l.i = i;
  });
  lampMesh.instanceColor.needsUpdate = true;
  scene.add(lampMesh);
  drawMapBase();
}
const cellOf = v => Math.floor(v / S);
function isWall(wx, wz) {
  const x = cellOf(wx), z = cellOf(wz);
  if (x < 0 || z < 0 || x >= G || z >= G) return true;
  return grid[z][x] === 1;
}
function canStand(x, z, r) { return !isWall(x - r, z - r) && !isWall(x + r, z - r) && !isWall(x - r, z + r) && !isWall(x + r, z + r); }
function moveWithCollision(o, dx, dz, r) {
  if (canStand(o.x + dx, o.z, r)) o.x += dx;
  if (canStand(o.x, o.z + dz, r)) o.z += dz;
}

// ===== 隠れられるドア =====
// 1枚のドアの部品（手前が +z）。win=true なら目の高さに小窓（ガラス越しに外が見える）
const DW = 0.95, DH = 2.05, DT = 0.06;
function doorParts(win) {
  const P = [], y0 = 0.03; // 下のすき間（中から見ると、細く光がもれる）
  const box = (w, h, x, y, mat = doorMat, d = DT, z = 0) => P.push({ key: `${mat.uuid}|${w}|${h}|${d}`, geo: () => new THREE.BoxGeometry(w, h, d), mat, x, y, z });
  if (!win) box(DW, DH - y0, 0, y0 + (DH - y0) / 2);
  else {
    const hx = 0.17, wy0 = 1.32, wy1 = 1.62, sw = DW / 2 - hx;
    box(DW, wy0 - y0, 0, (y0 + wy0) / 2);
    box(DW, DH - wy1, 0, (wy1 + DH) / 2);
    box(sw, wy1 - wy0, -(hx + sw / 2), (wy0 + wy1) / 2);
    box(sw, wy1 - wy0, hx + sw / 2, (wy0 + wy1) / 2);
    P.push({ key: 'glass', geo: () => new THREE.PlaneGeometry(hx * 2, wy1 - wy0), mat: glassMat, x: 0, y: (wy0 + wy1) / 2, z: 0 });
  }
  box(0.06, DH + 0.06, -(DW / 2 + 0.03), (DH + 0.06) / 2, frameMat, DT + 0.02); // 枠
  box(0.06, DH + 0.06, DW / 2 + 0.03, (DH + 0.06) / 2, frameMat, DT + 0.02);
  box(DW + 0.12, 0.06, 0, DH + 0.03, frameMat, DT + 0.02);
  box(0.1, 0.03, DW / 2 - 0.12, 1.0, knobMat, 0.05, DT / 2 + 0.025);              // ノブ
  box(0.24, 0.08, 0, DH + 0.16, plateMat, 0.01);                                 // 部屋番号の札
  return P;
}
function buildDoors() {
  if (doorGroup) { scene.remove(doorGroup); doorGroup.children.forEach(m => m.dispose()); }
  doorGroup = new THREE.Group(); scene.add(doorGroup); doors = [];
  const cands = [];
  for (let z = 0; z < G; z++) for (let x = 0; x < G; x++) {
    if (!grid[z][x] || wallKind[z][x]) continue; // 柱とエレベーターにはドアを付けない
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (grid[z + dz]?.[x + dx] === 0) cands.push([x, z, dx, dz]);
  }
  cands.sort(() => Math.random() - 0.5);
  const usedWall = new Set(), usedFloor = new Set();
  const acc = new Map(), world = new THREE.Matrix4(), local = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  for (const [x, z, dx, dz] of cands) {
    if (doors.length >= DOOR_COUNT) break;
    const wk = x + ',' + z, fk = (x + dx) + ',' + (z + dz);
    if (usedWall.has(wk) || usedFloor.has(fk)) continue;
    usedWall.add(wk); usedFloor.add(fk);
    const win = Math.random() < 0.5;
    const fx = (x + .5) * S + dx * S / 2, fz = (z + .5) * S + dz * S / 2; // 壁の表面の中心
    q.setFromAxisAngle(up, Math.atan2(dx, dz));
    world.compose(new THREE.Vector3(fx + dx * (DT / 2 + 0.005), 0, fz + dz * (DT / 2 + 0.005)), q, one);
    for (const p of doorParts(win)) {
      if (!acc.has(p.key)) acc.set(p.key, { geo: p.geo(), mat: p.mat, list: [] });
      local.makeTranslation(p.x, p.y, p.z);
      acc.get(p.key).list.push(new THREE.Matrix4().multiplyMatrices(world, local));
    }
    doors.push({ fx, fz, dx, dz, win, x: fx + dx * 0.65, z: fz + dz * 0.65, cx: x + dx, cz: z + dz });
  }
  // 同じ形の部品はまとめて描く（スマホでも重くならないように）
  for (const { geo, mat, list } of acc.values()) {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    doorGroup.add(im);
  }
}
// ドアの前にいて、ドアの方を向いているか
function findNearDoor() {
  const fwx = -Math.sin(player.yaw), fwz = -Math.cos(player.yaw);
  let best = null, bd = DOOR_REACH;
  for (const d of doors) {
    const dist = Math.hypot(player.x - d.x, player.z - d.z);
    if (dist < bd && fwx * -d.dx + fwz * -d.dz > 0.3) { best = d; bd = dist; }
  }
  return best;
}
const wrapAngle = a => ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
function toggleHide() {
  if (state !== 'playing') return;
  if (player.hidden) { // 外に出る
    const d = player.hidden;
    player.hidden = null; player.x = d.x; player.z = d.z;
    locker.visible = false;
    thud(0.35, 160);
    return;
  }
  const d = nearDoor;
  if (!d) return;
  player.hidden = d;
  player.hideYaw = Math.atan2(-d.dx, -d.dz); // 中から外を向く
  player.yaw = player.hideYaw; player.pitch = 0;
  player.x = d.x; player.z = d.z;
  locker.position.set(d.fx - d.dx * 0.3, 1.1, d.fz - d.dz * 0.3);
  locker.rotation.y = Math.atan2(d.dx, d.dz);
  locker.visible = true;
  thud(0.35, 160);
  // 隠れるところを見ていたおじさんは、そのドアを開けに来る
  for (const o of ojis) if (o.seen) { o.mode = 'open'; o.door = d; o.target = [d.cx, d.cz]; o.path = null; o.repath = 0; }
}
function bfs(fx, fz) {
  const dist = Array.from({ length: G }, () => Array(G).fill(-1));
  const prev = Array.from({ length: G }, () => Array(G).fill(null));
  const q = [[fx, fz]]; dist[fz][fx] = 0;
  for (let h = 0; h < q.length; h++) {
    const [x, z] = q[h];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz;
      if (grid[nz]?.[nx] === 0 && dist[nz][nx] < 0) { dist[nz][nx] = dist[z][x] + 1; prev[nz][nx] = [x, z]; q.push([nx, nz]); }
    }
  }
  return { dist, prev };
}
// プレイヤーから遠いマスにおじさんを置く（ratio=1 で一番遠いマス）
function placeFar(o, ratio) {
  const { dist } = bfs(cellOf(player.x), cellOf(player.z));
  let max = 0; const cells = [];
  for (let z = 0; z < G; z++) for (let x = 0; x < G; x++) if (dist[z][x] > 0) { cells.push([x, z, dist[z][x]]); max = Math.max(max, dist[z][x]); }
  const cand = cells.filter(c => c[2] >= max * ratio);
  const [x, z] = cand[Math.floor(Math.random() * cand.length)];
  o.x = (x + .5) * S; o.z = (z + .5) * S; o.next = null;
}
// おじさんを1人増やす（見た目はみんな同じ）
function addOji(ratio, wakeIn) {
  const o = { model: makeOji(), x: 0, z: 0, next: null, talk: Math.random() * 3, wakeAt: gameT + wakeIn, phase: Math.random() * 6, lastStep: 0,
              mode: 'wander', target: null, path: null, repath: 0, heading: Math.random() * 6.28, seen: false };
  placeFar(o, ratio);
  ojis.push(o);
  return o;
}
function clearOjis() { ojis.forEach(o => scene.remove(o.model.root)); ojis = []; }

// ===== 強化ギア =====
function pickType() {
  // 鍵は「持っている数＋落ちている数」が KEY_MAX 以上なら出さない（使ったらまた出る）
  const keyFull = inv.key + items.filter(it => it.type === 'key').length >= KEY_MAX;
  // 速さは「重ねた数＋落ちている数」が5以上なら出さない
  const speedFull = speedStacks + items.filter(it => it.type === 'speed').length >= SPEED_STACK;
  const list = Object.entries(ITEM_TYPES).filter(([k, t]) => t.w > 0 && !(k === 'key' && keyFull) && !(k === 'speed' && speedFull)), sum = list.reduce((a, [, t]) => a + t.w, 0);
  let r = Math.random() * sum;
  for (const [k, t] of list) { r -= t.w; if (r < 0) return k; }
  return 'speed';
}
function spawnItem(inPlaza, forceType) {
  const pool = itemSpots.filter(([x, z]) => (!inPlaza || zone[z][x] === 1)
    && !items.some(it => it.cx === x && it.cz === z)
    && Math.hypot((x + .5) * S - player.x, (z + .5) * S - player.z) > 4);
  if (!pool.length) return;
  const [cx, cz] = pool[Math.random() * pool.length | 0];
  placeItem(forceType || pickType(), cx, cz);
}
function placeItem(type, cx, cz) { // マス (cx, cz) の真ん中にギアを置く
  const x = (cx + .5) * S, z = (cz + .5) * S;
  const sprite = new THREE.Sprite(itemMats[type].sprite); sprite.scale.set(0.6, 0.6, 1); sprite.position.set(x, 1.0, z);
  const ring = new THREE.Mesh(ringGeo, itemMats[type].ring); ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.012, z);
  scene.add(sprite, ring);
  items.push({ type, cx, cz, x, z, sprite, ring, t: Math.random() * 6 });
}
function clearItems() {
  items.forEach(it => scene.remove(it.sprite, it.ring)); items = [];
  traps.forEach(tr => scene.remove(tr.mesh)); traps = [];
}
// ギアの玉に書く文字（言語ごと）
function drawItemLabels() {
  for (const [k, t] of Object.entries(ITEM_TYPES)) {
    const m = itemMats[k]; if (!m) continue;
    const g = m.canvas.getContext('2d'), label = T('lbl_' + k);
    g.clearRect(0, 0, 128, 128);
    const gr = g.createRadialGradient(64, 64, 20, 64, 64, 64); gr.addColorStop(0, t.color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.fillStyle = t.color; g.beginPath(); g.arc(64, 64, 34, 0, Math.PI * 2); g.fill();
    g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke();
    g.fillStyle = '#111'; g.font = `bold ${label.length > 1 ? 22 : 40}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 64, 66);
    m.sprite.map.needsUpdate = true;
  }
}
// おじさんの頭の上の吹き出し（「まってぇ…」「しびれ中…」）。言語が変わったら描き直す
function drawBubble(mat, text, color) {
  const c = mat.map.image, g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(0,0,0,.7)'; g.beginPath(); g.roundRect(4, 4, 248, 64, 16); g.fill();
  g.fillStyle = color; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.fillText(text, 128, 48, 236);
  mat.map.needsUpdate = true;
}
function bubbleCanvasMat() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 80;
  return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), fog: false, depthTest: false });
}
function drawBubbles() {
  if (waitMat) drawBubble(waitMat, T('wait'), '#ff6a6a');
  if (stunMat) drawBubble(stunMat, T('stunned'), '#fde047');
}
function toast(text) { $('toast').textContent = text; toastTimer = 2.2; }
function zap() { // スタンガン・トラップの「バチッ」
  thud(0.6, 220); setTimeout(() => thud(0.4, 330), 60);
}
function updateItems(dt) {
  for (const it of items) { it.t += dt; it.sprite.position.y = 1.0 + Math.sin(it.t * 2.4) * 0.12; }
  trapEdgeMat.opacity = 0.55 + Math.sin(gameT * 4) * 0.3; // 範囲の縁をゆっくり点滅
  // 拾う
  if (!player.hidden) for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (Math.hypot(it.x - player.x, it.z - player.z) > 1.0) continue;
    if (it.type === 'speed') {
      if (speedStacks >= SPEED_STACK) continue;
      speedStacks++; toast(T('speedUp', { p: speedStacks * 5 }));
    } else {
      inv[it.type]++; toast(T('picked', { name: T('item_' + it.type) }));
    }
    sfx(ITEM_TYPES[it.type].sfx, pickBus); // 拾ったときの音は 0.85 倍
    scene.remove(it.sprite, it.ring); items.splice(i, 1);
  }
  // 時間がたつと新しく落ちてくる
  if (gameT >= nextItem) { nextItem += ITEM_EVERY; if (items.filter(it => it.type !== 'radio').length < ITEM_MAX) spawnItem(false); }
  // トラップにおじさんがかかる
  for (let i = traps.length - 1; i >= 0; i--) {
    const tr = traps[i];
    const o = ojis.find(o => gameT > o.wakeAt && !(o.stunUntil > gameT) && Math.hypot(o.x - tr.x, o.z - tr.z) < TRAP_R);
    if (!o) continue;
    stunOji(o, TRAP_STUN); zap();
    scene.remove(tr.mesh); traps.splice(i, 1);
    if (Math.hypot(o.x - player.x, o.z - player.z) < 20) toast(T('trapHit'));
  }
}
function stunOji(o, sec) {
  o.stunUntil = gameT + sec; o.seen = false;
  o.mode = 'look'; o.lookTimer = 1.5; o.target = null; o.door = null;
}
function useSmoke() {
  if (state !== 'playing' || inv.smoke <= 0 || gameT < smokeUntil) return;
  inv.smoke--; smokeUntil = gameT + SMOKE_TIME;
  for (const o of ojis) if (o.mode === 'chase') { o.seen = false; o.mode = 'search'; o.target = o.last; o.path = null; o.repath = 0; }
  thud(0.4, 140); toast(T('smokeOn', { s: SMOKE_TIME }));
}
// 通信機：ドアの中でだけ使える。ハイスペおじさんが2分間あらわれる。
// 電波をたどって、使ったドアへまっすぐ来る（ずっと隠れていると開けられるので、来る前に出て逃げる）
function useRadio() {
  if (state !== 'playing' || !player.hidden || inv.radio <= 0 || hs) return;
  inv.radio--;
  const d = player.hidden;
  hs = addOji(0.6, 2); makeHS(hs); hsUntil = gameT + HS_TIME;
  hs.mode = 'open'; hs.door = d; hs.target = [d.cx, d.cz]; hs.path = null; hs.repath = 0;
  sfx('radioGet'); thud(0.7, 40);
  toast(T('radioUsed'));
  setTimeout(() => { if (hs) toast(T('hsNotice')); }, 2400);
}
// ハイスペおじさんにする：1.25倍速。見た目は黒っぽいスーツで、ひとまわり大きい
function makeHS(o) {
  if (o.hs) return;
  o.hs = true;
  o.model.root.traverse(m => {
    if (!m.isMesh || !m.material?.color) return;
    m.material = m.material.clone(); m.material.color.multiplyScalar(0.42);
    if (m.material.emissive) m.material.emissive.setHex(0x1a0000);
  });
  o.model.root.scale.setScalar(1.07);
}
function endHighSpec() {
  scene.remove(hs.model.root); ojis = ojis.filter(o => o !== hs); hs = null;
  const got = [];
  for (let i = 0; i < HS_REWARD; i++) {
    const k = pickType();
    if (k === 'speed') speedStacks = Math.min(SPEED_STACK, speedStacks + 1); else inv[k]++;
    got.push(T('item_' + k));
  }
  sfx('stunGet'); toast(T('hsSurvived', { items: got.join('・') })); toastTimer = 4;
}
function useTrap() {
  if (state !== 'playing' || inv.trap <= 0 || player.hidden) return;
  inv.trap--;
  const mesh = new THREE.Group();
  const jaw = new THREE.Mesh(trapGeo, trapMat); jaw.rotation.x = Math.PI / 2; mesh.add(jaw);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.08, 12), trapGlow); dot.rotation.x = -Math.PI / 2; dot.position.y = 0.01; mesh.add(dot);
  // 効果範囲：うすいオレンジの円と、光る縁
  const area = new THREE.Mesh(trapAreaGeo, trapAreaMat); area.rotation.x = -Math.PI / 2; area.position.y = -0.015; mesh.add(area);
  const edge = new THREE.Mesh(trapEdgeGeo, trapEdgeMat); edge.rotation.x = -Math.PI / 2; edge.position.y = -0.012; mesh.add(edge);
  mesh.position.set(player.x, 0.03, player.z); scene.add(mesh);
  traps.push({ x: player.x, z: player.z, mesh, edge });
  sfx('trapSet'); toast(T('trapSet'));
}
function invText() {
  const parts = [];
  if (speedStacks) parts.push(T('invSpeed', { p: speedStacks * 5 }));
  parts.push(`${isTouch ? '' : '[Q]'}${T('smoke')}×${inv.smoke}`, `${isTouch ? '' : '[F]'}${T('invTrap')}×${inv.trap}`, `${T('invStun')}×${inv.stun}`, `${T('invKey')}×${inv.key}`, `${T('invRadio')}×${inv.radio}`);
  return parts.join('　');
}

// ===== おじさん（人の体つきに近い形） =====
let stunMat = null, waitMat = null;
function makeOji() {
  const M = c => new THREE.MeshLambertMaterial({ color: c });
  const skin = M(0xcfa88f), skinDark = M(0xb88c74), shirt = M(0xcfccc0), pants = M(0x2f3136), shoeM = M(0x161616),
        hairM = M(0x3d3a36), tieM = M(0x4e1c20), beltM = M(0x1c1c1c), eyeW = M(0xe8e2d4), dark = M(0x0c0c0c);
  const cap = (r, l, mat) => new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 10), mat);
  const ball = (r, mat) => new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat);
  const boxM = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  const root = new THREE.Group();

  // 腰
  const hips = new THREE.Group(); hips.position.y = 0.9; root.add(hips);
  const pelvis = cap(0.15, 0.14, pants); pelvis.rotation.z = Math.PI / 2; pelvis.scale.set(1, 1, 0.8); hips.add(pelvis);
  // 上半身（少し猫背で、おなかが出ている）
  const torso = new THREE.Group(); torso.position.y = 0.04; hips.add(torso);
  const chest = cap(0.17, 0.3, shirt); chest.position.y = 0.34; chest.scale.set(1.25, 1, 0.82); torso.add(chest);
  const belly = ball(0.19, shirt); belly.position.set(0, 0.15, 0.07); belly.scale.set(1.12, 0.95, 1); torso.add(belly);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 18), beltM); belt.scale.z = 0.85; belt.position.y = 0.02; torso.add(belt);
  const tie = boxM(0.06, 0.3, 0.015, tieM); tie.position.set(0, 0.4, 0.165); tie.rotation.x = -0.22; torso.add(tie);
  const knot = boxM(0.05, 0.04, 0.03, tieM); knot.position.set(0, 0.57, 0.13); torso.add(knot);
  for (const s of [-1, 1]) { const col = boxM(0.08, 0.035, 0.05, shirt); col.position.set(s * 0.05, 0.6, 0.1); col.rotation.z = s * 0.5; torso.add(col); }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.12, 10), skin); neck.position.y = 0.64; torso.add(neck);

  // 頭（顔は +z 向き）
  const head = new THREE.Group(); head.position.y = 0.8; torso.add(head);
  const skull = ball(0.115, skin); skull.scale.set(0.92, 1.08, 1); head.add(skull);
  const jaw = ball(0.095, skin); jaw.position.set(0, -0.06, 0.015); jaw.scale.set(1.02, 0.78, 0.95); head.add(jaw); // たるんだあご
  // 後ろと横だけ残った髪（頭頂部ははげている）
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.121, 18, 12, Math.PI * 5 / 6, Math.PI * 4 / 3, 1.0, 1.0), hairM);
  hair.material.side = THREE.DoubleSide; hair.scale.set(0.93, 1.08, 1.01); head.add(hair);
  for (const s of [-1, 1]) {
    const ear = ball(0.028, skinDark); ear.position.set(s * 0.108, -0.005, -0.005); ear.scale.set(0.45, 1, 0.75); head.add(ear);
    const eye = ball(0.016, eyeW); eye.position.set(s * 0.04, 0.02, 0.1); head.add(eye);
    const pupil = ball(0.008, dark); pupil.position.set(s * 0.04, 0.02, 0.114); head.add(pupil);
    const brow = boxM(0.045, 0.01, 0.012, hairM); brow.position.set(s * 0.042, 0.048, 0.105); brow.rotation.z = s * -0.18; head.add(brow);
    const bag = ball(0.016, skinDark); bag.position.set(s * 0.04, 0.0, 0.098); bag.scale.set(1.2, 0.5, 0.6); head.add(bag); // 目の下のくま
    const lens = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.004, 6, 16), dark); lens.position.set(s * 0.042, 0.02, 0.118); head.add(lens);
    const temple = boxM(0.004, 0.004, 0.11, dark); temple.position.set(s * 0.07, 0.025, 0.065); head.add(temple);
  }
  const bridge = boxM(0.03, 0.004, 0.004, dark); bridge.position.set(0, 0.024, 0.12); head.add(bridge);
  const nose = ball(0.02, skinDark); nose.position.set(0, -0.012, 0.118); nose.scale.set(0.85, 1.25, 1.1); head.add(nose);
  const mouth = boxM(0.045, 0.007, 0.01, M(0x5a3030)); mouth.position.set(0, -0.06, 0.105); head.add(mouth);

  // 腕（肩→ひじ→手）
  const arms = [];
  for (const s of [-1, 1]) {
    const shoulder = new THREE.Group(); shoulder.position.set(s * 0.25, 0.52, 0); torso.add(shoulder);
    const upper = cap(0.055, 0.2, shirt); upper.position.y = -0.14; shoulder.add(upper);
    const elbow = new THREE.Group(); elbow.position.y = -0.29; shoulder.add(elbow);
    const fore = cap(0.046, 0.18, shirt); fore.position.y = -0.11; elbow.add(fore);
    const wrist = cap(0.04, 0.06, skin); wrist.position.y = -0.22; elbow.add(wrist);
    const hand = ball(0.048, skin); hand.position.y = -0.29; hand.scale.set(0.75, 1.25, 0.5); elbow.add(hand);
    shoulder.rotation.z = s * 0.08;
    arms.push({ shoulder, elbow });
  }
  // 脚（もも→ひざ→足）
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.1, 0, 0); hips.add(hip);
    const thigh = cap(0.075, 0.28, pants); thigh.position.y = -0.21; hip.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -0.43; hip.add(knee);
    const shin = cap(0.06, 0.29, pants); shin.position.y = -0.2; knee.add(shin);
    const shoe = boxM(0.1, 0.07, 0.25, shoeM); shoe.position.set(0, -0.43, 0.045); knee.add(shoe);
    legs.push({ hip, knee });
  }
  // ささやき（吹き出し）
  if (!waitMat) { waitMat = bubbleCanvasMat(); stunMat = bubbleCanvasMat(); drawBubbles(); }
  const bubble = new THREE.Sprite(waitMat);
  bubble.scale.set(1.1, 0.34, 1); bubble.position.y = 2.15; bubble.visible = false; root.add(bubble);
  // 行動不能のときの表示
  const stun = new THREE.Sprite(stunMat); stun.scale.set(1.1, 0.34, 1); stun.position.y = 2.15; stun.visible = false; root.add(stun);

  scene.add(root);
  return { root, hips, torso, head, arms, legs, bubble, stun };
}
function poseOji(st, t, moving, reaching) {
  const p = st.phase, sw = Math.sin(p);
  const o = st.model;
  t += st.phase; // 1人ずつ首の動きをずらす
  o.root.position.set(st.x, moving ? Math.abs(Math.sin(p)) * 0.04 : 0, st.z);
  o.root.rotation.y = st.heading;                                  // 進む方向（追いかけ中は女の子の方）を向く
  o.root.rotation.z = st.stunUntil > gameT ? Math.sin(gameT * 45) * 0.05 : 0; // しびれてブルブル
  o.torso.rotation.x = reaching ? 0.18 : 0.08;                   // 前かがみ
  o.head.rotation.z = Math.sin(t * 0.9) * 0.18;                  // 首をかしげる
  o.head.rotation.x = moving ? -0.15 : 0;
  o.legs.forEach((L, i) => {
    const s = i ? -sw : sw;
    L.hip.rotation.x = moving ? -s * 0.6 : 0;
    L.knee.rotation.x = moving ? 0.15 + Math.max(0, Math.sin(p + (i ? Math.PI : 0) - 1.2)) * 1.0 : 0;
  });
  o.arms.forEach((A, i) => {
    if (moving && reaching) { // 両手を前に伸ばして、つかもうとする
      A.shoulder.rotation.x = -1.15 + (i ? sw : -sw) * 0.2;
      A.elbow.rotation.x = -0.25;
    } else if (moving) {      // ふつうに腕をふって歩く
      A.shoulder.rotation.x = (i ? -sw : sw) * 0.45;
      A.elbow.rotation.x = -0.3;
    } else { A.shoulder.rotation.x = Math.sin(t * 1.3 + i) * 0.05; A.elbow.rotation.x = -0.1; }
  });
}

// ===== 音（その場で合成） =====
let ac = null, master = null, pickBus = null, sfxOut = null;
const PICK_VOL = 0.85; // ギアを拾ったときの音の大きさ（12/9：本人の希望で 0.85 倍）
const HUM_VOL = 0.0125; // 蛍光灯のジー音（12/9：本人の希望で 0.025 → 半分）
function initAudio() {
  if (ac) { ac.resume?.(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.7; master.connect(ac.destination);
    pickBus = ac.createGain(); pickBus.gain.value = PICK_VOL; pickBus.connect(master); sfxOut = master;
    // 蛍光灯のジーという音
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 50;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160;
    const gn = ac.createGain(); gn.gain.value = HUM_VOL;
    o.connect(f); f.connect(gn); gn.connect(master); o.start();
  } catch (e) { ac = null; }
}
// ===== ギアの効果音（WebAudio で合成） =====
let noiseBuf = null;
function nz(t, dur, vol, type, freq, q = 1, f1, dest = sfxOut) { // ノイズ（シャッ・ガシャ）
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.6 | 0, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ac.createBufferSource(); s.buffer = noiseBuf;
  const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + dur + 0.02);
}
function tn(t, dur, vol, type, f0, f1, dest = sfxOut) { // 音程のある音（キーン・チャリン）
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
}
function buzz(t, dur, vol) { // ビリッ（ふるえる電気の音）
  const o = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain();
  o.type = 'sawtooth'; o.frequency.value = 95; lfo.type = 'square'; lfo.frequency.value = 37;
  g.gain.value = vol * 0.5; lg.gain.value = vol * 0.5;
  lfo.connect(lg); lg.connect(g.gain); o.connect(g); g.connect(sfxOut);
  o.start(t); lfo.start(t); o.stop(t + dur); lfo.stop(t + dur);
  nz(t, dur, vol * 0.6, 'highpass', 3000);
}
const SFX = {
  click(t, v = 0.35) { nz(t, 0.035, v, 'highpass', 2500); tn(t, 0.03, v * 0.4, 'square', 1800); },             // カチャ
  speed(t) { nz(t, 0.3, 0.35, 'bandpass', 700, 2, 7000); tn(t, 0.28, 0.12, 'sine', 500, 2600); },              // シュインッ
  trapGet(t) { SFX.click(t, 0.35); SFX.click(t + 0.07, 0.25); },                                            // カチャ…
  trapSet(t) { nz(t, 0.35, 0.55, 'lowpass', 1800, 1, 300); tn(t, 0.25, 0.3, 'square', 160, 70);             // ガシャン
               tn(t + 0.01, 0.4, 0.12, 'triangle', 1250); tn(t + 0.01, 0.35, 0.1, 'triangle', 1870); SFX.click(t + 0.12, 0.3); },
  stunGet(t) { SFX.click(t, 0.3); SFX.click(t + 0.08, 0.25); SFX.click(t + 0.3, 0.3); SFX.click(t + 0.38, 0.25); buzz(t + 0.6, 0.22, 0.25); }, // カチャカチャ…ビリッ
  radioGet(t) { nz(t, 0.22, 0.2, 'bandpass', 1800, 0.7); nz(t + 0.26, 0.12, 0.15, 'bandpass', 2400, 0.7); tn(t + 0.42, 0.09, 0.08, 'square', 1250); }, // ザザッ…ピッ
  smokeGet(t) { nz(t, 0.05, 0.13, 'bandpass', 4500, 1.5); nz(t + 0.045, 0.06, 0.09, 'bandpass', 3200, 1.5); },  // カシャ（小さめ）
  keyGet(t) { tn(t, 0.45, 0.07, 'triangle', 2637); tn(t, 0.35, 0.04, 'sine', 3951);                          // チャリンッ（小さめ）
              tn(t + 0.09, 0.5, 0.06, 'triangle', 3136); tn(t + 0.09, 0.4, 0.035, 'sine', 4699); },
};
function sfx(name, out = master) { // out：出力先（拾ったときは pickBus）
  if (!ac || !SFX[name]) return;
  sfxOut = out; try { SFX[name](ac.currentTime + 0.01); } finally { sfxOut = master; }
}
function thud(vol, freq = 85) {
  if (!ac || vol <= 0.005) return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.45, t + 0.13);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.18);
}

// ===== 入力 =====
const joy = { id: null, x: 0, y: 0 }, look = { id: null, lx: 0, ly: 0 };
let touchDash = false;
// スマホのダッシュは切り替え式（12/8）：1回押すとON、もう1回押すとOFF。スタミナが切れたら自動でOFF
function setTouchDash(v) {
  touchDash = v;
  const el = $('dashBtn'); if (!el) return;
  el.classList.toggle('on', v); el.textContent = T(v ? 'dashOn' : 'dash');
}
function bindInput() {
  const canvas = $('view');
  addEventListener('keydown', e => {
    keys[e.code] = true;
    if (running && state === 'playing' && e.code === 'KeyP') showPanel('pause');
    if (running && state === 'playing' && e.code === 'KeyE' && !e.repeat) toggleHide();
    if (running && state === 'playing' && (e.code === 'KeyQ' || e.code === 'Digit1') && !e.repeat) useSmoke(); // Q（または1）＝煙幕
    if (running && state === 'playing' && (e.code === 'KeyF' || e.code === 'Digit2') && !e.repeat) useTrap(); // F（または2）＝トラップ
    if (running && state === 'playing' && (e.code === 'KeyR' || e.code === 'Digit3') && !e.repeat) useRadio(); // R（または3）＝通信機（ドアの中）
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  addEventListener('mousemove', e => {
    // マウスをロックできない環境では、左ドラッグで向きを変える
    if (!running || state !== 'playing' || (document.pointerLockElement !== canvas && !(e.buttons & 1))) return;
    player.yaw -= e.movementX * 0.0022 * sensMul();
    player.pitch = Math.max(-1.3, Math.min(1.3, player.pitch - e.movementY * 0.0022 * sensMul()));
  });
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement !== canvas && running && state === 'playing') showPanel('pause');
  });
  // スマホ：左スティック、右ダッシュ、画面をなぞって視点
  const joyEl = $('joy'), knobEl = $('knob'), dashEl = $('dashBtn'), JOY_R = 50;
  function setJoy(cx, cy) {
    const r = joyEl.getBoundingClientRect();
    let dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > JOY_R) { dx *= JOY_R / d; dy *= JOY_R / d; }
    joy.x = dx / JOY_R; joy.y = dy / JOY_R;
    knobEl.style.transform = `translate(${dx}px,${dy}px)`;
  }
  joyEl.addEventListener('pointerdown', e => { e.preventDefault(); joy.id = e.pointerId; joyEl.setPointerCapture(e.pointerId); setJoy(e.clientX, e.clientY); });
  joyEl.addEventListener('pointermove', e => { if (e.pointerId === joy.id) setJoy(e.clientX, e.clientY); });
  const joyEnd = e => { if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; knobEl.style.transform = ''; } };
  joyEl.addEventListener('pointerup', joyEnd); joyEl.addEventListener('pointercancel', joyEnd);
  dashEl.addEventListener('pointerdown', e => { e.preventDefault(); setTouchDash(!touchDash); });
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || look.id !== null) return;
    look.id = e.pointerId; look.lx = e.clientX; look.ly = e.clientY; canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId !== look.id) return;
    if (state === 'playing') {
      player.yaw -= (e.clientX - look.lx) * 0.006 * sensMul();
      player.pitch = Math.max(-1.2, Math.min(1.2, player.pitch - (e.clientY - look.ly) * 0.006 * sensMul()));
    }
    look.lx = e.clientX; look.ly = e.clientY;
  });
  const lookEnd = e => { if (e.pointerId === look.id) look.id = null; };
  canvas.addEventListener('pointerup', lookEnd); canvas.addEventListener('pointercancel', lookEnd);
  $('game').addEventListener('contextmenu', e => e.preventDefault());
  // マップは長押しで拡大（離すと戻る）。PC は M を押している間
  const mapEl = $('map'); let mapTimer = 0;
  const mapBig = v => { clearTimeout(mapTimer); mapEl.classList.toggle('big', v && mapUnlocked); }; // 解禁前は拡大もできない
  mapEl.addEventListener('pointerdown', e => { e.preventDefault(); mapEl.setPointerCapture(e.pointerId); mapTimer = setTimeout(() => mapBig(true), 250); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => mapEl.addEventListener(n, () => mapBig(false)));
  addEventListener('keydown', e => { if (e.code === 'KeyM' && running && state === 'playing') mapBig(true); });
  addEventListener('keyup', e => { if (e.code === 'KeyM') mapBig(false); });
  addEventListener('blur', () => mapBig(false));

  // ボタン
  $('startBtn').addEventListener('click', () => { saveName(); newGame(); play(); });
  $('retryBtn').addEventListener('click', () => { newGame(); play(); });
  $('resumeBtn').addEventListener('click', play);
  $('quitBtn').addEventListener('click', () => showPanel('title'));
  $('helpBtn').addEventListener('click', () => { showPanel('help'); ac?.suspend?.(); $('overlay').scrollTop = 0; });
  $('helpBack').addEventListener('click', () => { showPanel('pause'); $('overlay').scrollTop = 0; });
  $('pauseBtn').addEventListener('click', () => { if (state === 'playing') showPanel('pause'); });
  $('hideBtn').addEventListener('pointerdown', e => { e.preventDefault(); toggleHide(); });
  $('smokeBtn').addEventListener('pointerdown', e => { e.preventDefault(); useSmoke(); });
  $('radioBtn').addEventListener('pointerdown', e => { e.preventDefault(); useRadio(); });
  $('trapBtn').addEventListener('pointerdown', e => { e.preventDefault(); useTrap(); });
  $('contBtn').addEventListener('click', () => { if (!contUsed) watchAd(); });
  $('adClose').addEventListener('click', () => { continueGame(); play(); });
}
function lockPointer() {
  if (isTouch) return;
  try { const p = $('view').requestPointerLock?.(); p?.catch?.(() => {}); } catch (e) {}
}

// ===== 画面の切り替え =====
// ===== おじさんの足音（12/9：立体音響。歩くとコツコツ、走るとドン） =====
// 女の子から見たおじさんの方向。r＝右が＋、f＝前が＋（隠れているときはドアの中の目の位置から）
function relDir(o) {
  const dx = o.x - camera.position.x, dz = o.z - camera.position.z, s = Math.sin(player.yaw), c = Math.cos(player.yaw);
  return { r: dx * c - dz * s, f: -dx * s - dz * c };
}
function wallBetween(o) { // 女の子とおじさんの間に壁があるか（壁ごしの足音はこもらせる）
  const x0 = camera.position.x, z0 = camera.position.z, dx = o.x - x0, dz = o.z - z0, n = Math.ceil(Math.hypot(dx, dz) / 0.4);
  for (let i = 1; i < n; i++) if (isWall(x0 + dx * i / n, z0 + dz * i / n)) return true;
  return false;
}
function ojiStep(o, dist) { // おじさんが1歩ふみ出すたびに呼ぶ
  if (dist > STEP_HEAR) return;
  const run = o.mode === 'chase' || o.mode === 'open'; // 走っている（両手を前に出して追ってくる）
  const near = 1 - dist / STEP_HEAR;
  let closer = 0;
  for (const p of ojis) if (p !== o && Math.hypot(camera.position.x - p.x, camera.position.z - p.z) < dist) closer++;
  if (closer < STEP_VOICES) footSound(o, run, near * near * (mapUnlocked ? STEP_QUIET : 1));
  marks.set(o, { t: total, near, run, hs: !!o.hs });
}
// 12/9 改：前の版（ノイズを急に鳴らす＋音程が下がるサイン波）は「破裂音」っぽかったので、
// 床を踏んだときの響き（いくつかの周波数の減衰振動）を、ふわっと立ち上げて作り直した。かかと→つま先の2打＋廊下の残響
let stepBufs = null, stepVerb = null;
function makeStepBuf(run) {
  const sr = ac.sampleRate, len = sr * (run ? 0.4 : 0.28) | 0, buf = ac.createBuffer(1, len, sr), d = buf.getChannelData(0);
  // [周波数, 減衰の速さ(秒), 強さ]。歩き＝革靴のかかと（コツ）、走り＝体重がのった低い音（ドン）
  const modes = run ? [[80, 0.09, 1], [135, 0.07, 0.75], [250, 0.045, 0.4], [560, 0.022, 0.16], [1300, 0.01, 0.06]]
                    : [[230, 0.03, 0.3], [540, 0.024, 0.5], [1180, 0.018, 0.55], [2300, 0.011, 0.35], [3700, 0.006, 0.15]];
  const rise = run ? 0.004 : 0.0018, nTau = run ? 0.012 : 0.005, nAmp = run ? 0.12 : 0.18, nK = run ? 0.12 : 0.45;
  const hit = (t0, amp) => {
    const i0 = t0 * sr | 0;
    for (const [f0, tau, a] of modes) {
      const f = f0 * (0.94 + Math.random() * 0.12), ph = Math.random() * 6.28;
      for (let i = i0; i < len; i++) { const t = (i - i0) / sr, e = (1 - Math.exp(-t / rise)) * Math.exp(-t / tau); if (e < 1e-4 && t > 0.05) break; d[i] += amp * a * e * Math.sin(6.2832 * f * t + ph); }
    }
    let y = 0; // こすれる音（なめらかにしたノイズ）
    for (let i = i0; i < len; i++) { const t = (i - i0) / sr, e = (1 - Math.exp(-t / 0.002)) * Math.exp(-t / nTau); if (t > 0.08) break; y += nK * ((Math.random() * 2 - 1) - y); d[i] += amp * nAmp * e * y; }
  };
  hit(0, 1); hit(run ? 0.045 : 0.07 + Math.random() * 0.02, run ? 0.5 : 0.4); // かかと → つま先
  let pk = 0; for (let i = 0; i < len; i++) pk = Math.max(pk, Math.abs(d[i]));
  for (let i = 0; i < len; i++) d[i] *= 0.9 / pk;
  return buf;
}
function initSteps() {
  stepBufs = { walk: [0, 1, 2, 3].map(() => makeStepBuf(false)), run: [0, 1, 2, 3].map(() => makeStepBuf(true)) };
  // 廊下の残響（減衰するノイズのインパルス応答）
  const sr = ac.sampleRate, len = sr * 0.7 | 0, ir = ac.createBuffer(2, len, sr);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < len; i++) { y += 0.3 * ((Math.random() * 2 - 1) - y); d[i] = y * Math.exp(-i / sr / 0.16); } }
  const cv = ac.createConvolver(); cv.buffer = ir;
  const wet = ac.createGain(); wet.gain.value = 0.35; cv.connect(wet); wet.connect(master);
  stepVerb = cv;
}
function footSound(o, run, vol) {
  if (!ac || vol <= 0.005) return;
  if (!stepBufs) initSteps();
  const t = ac.currentTime + 0.005, { r, f } = relDir(o), d = Math.hypot(r, f) || 1;
  // 方向だけを HRTF で付ける（距離での大きさは vol で決める）。聞く人は原点で -Z を向いている
  const p = ac.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'linear'; p.rolloffFactor = 0;
  const x = r / d, z = -f / d;
  if (p.positionX) { p.positionX.value = x; p.positionY.value = 0; p.positionZ.value = z; } else p.setPosition(x, 0, z);
  p.connect(master);
  const src = ac.createBufferSource(), list = run ? stepBufs.run : stepBufs.walk;
  src.buffer = list[Math.random() * list.length | 0];
  src.playbackRate.value = (o.hs ? 0.82 : 1) * (0.94 + Math.random() * 0.12); // ハイスペは低く重い
  const g = ac.createGain(); g.gain.value = vol * (run ? 0.9 : 0.6);
  src.connect(g);
  let out = g;
  if (wallBetween(o)) { const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; g.connect(lp); out = lp; } // 壁ごしはこもる
  out.connect(p);
  const send = ac.createGain(); send.gain.value = 0.5; out.connect(send); send.connect(stepVerb); // 残響は方向なし
  src.start(t);
}
// ===== 足音マーク（12/9：荒野行動のように、画面の真ん中をかこむ円に足音の方向を出す） =====
function footPrint(g, x, y, s) { // 上（外側）を向いた靴あと
  g.beginPath(); g.ellipse(x, y - s * 0.25, s * 0.3, s * 0.5, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(x, y + s * 0.58, s * 0.23, s * 0.25, 0, 0, Math.PI * 2); g.fill();
}
function drawMarks() {
  const cv = $('steps'), g = cv.getContext('2d');
  const dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth * dpr | 0, H = cv.clientHeight * dpr | 0;
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  g.clearRect(0, 0, W, H);
  if (!stepMarkOn || state !== 'playing') return;
  const m0 = Math.min(W, H), R = m0 * 0.3, cx = W / 2, cy = H / 2, k = mapUnlocked ? MARK_QUIET : 1;
  g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 5 * dpr;
  for (const [o, m] of marks) {
    const age = total - m.t;
    if (age > STEP_SHOW || !ojis.includes(o)) { marks.delete(o); continue; }
    const { r, f } = relDir(o), a = Math.atan2(r, f); // 0＝前（円の上）、右回りに＋
    const s = m0 * 0.028 * (0.6 + 0.6 * m.near) * k;
    g.save(); g.translate(cx + Math.sin(a) * R, cy - Math.cos(a) * R); g.rotate(a);
    g.globalAlpha = (1 - age / STEP_SHOW) * (0.35 + 0.65 * m.near) * k;
    g.fillStyle = m.hs ? '#c77dff' : m.run ? '#ff5a5a' : '#f2f2f2';
    footPrint(g, -s * 0.5, s * 0.35, s); footPrint(g, s * 0.5, -s * 0.45, s);
    g.restore();
  }
}
function setStepMark(v) {
  stepMarkOn = v; store.set('nigero.stepMark', v ? '1' : '0');
  document.querySelectorAll('.stepMarkBtn').forEach(el => { el.textContent = v ? 'ON' : 'OFF'; el.classList.toggle('on', v); el.setAttribute('aria-pressed', v); });
}
// ===== マップの解禁（12/9） =====
function updateMapLock() {
  $('map').hidden = !mapUnlocked;
  const el = $('mapLock'); el.hidden = mapUnlocked;
  const txt = `🔒 ${T('mapLockLbl')} ${Math.min(ojis.length, MAP_UNLOCK_AT)}/${MAP_UNLOCK_AT}`;
  if (el.textContent !== txt) el.textContent = txt;
}
const panels = { title: 'pTitle', pause: 'pPause', over: 'pOver', ad: 'pAd', help: 'pHelp' };
function showPanel(name) { $('map')?.classList.remove('big');
  state = name;
  for (const k in panels) $(panels[k]).hidden = k !== name;
  $('overlay').hidden = false;
  $('warn').style.opacity = 0;
  $('prompt').style.opacity = 0; $('hideBtn').hidden = true;
  $('toast').style.opacity = 0; $('zapfx').style.opacity = 0; $('smoke').style.opacity = 0; toastTimer = 0; fxTimer = 0;
  if (name !== 'ad' && document.pointerLockElement) document.exitPointerLock?.();
  if (name === 'pause') ac?.suspend?.();
  for (const k in keys) keys[k] = false;
  setTouchDash(false);
}
// ===== 視点の感度（1〜10、12/8 追加） =====
// 前の感度は 3.5 くらいにあたる（本人の感覚）。倍率 = 段階 ÷ 3.5（10 で約2.9倍）。最初は 5
const SENS_BASE = 3.5;
let sens = Math.min(10, Math.max(1, Math.round(+store.get('nigero.sens', 5) || 5)));
const sensMul = () => sens / SENS_BASE;
function setSens(v) {
  sens = Math.min(10, Math.max(1, Math.round(v)));
  store.set('nigero.sens', sens);
  document.querySelectorAll('.sensIn').forEach(el => { el.value = sens; });
  document.querySelectorAll('.sensVal').forEach(el => { el.textContent = sens; });
}
function bindSens() {
  document.querySelectorAll('.sensIn').forEach(el => el.addEventListener('input', () => setSens(+el.value)));
  document.querySelectorAll('.sensBtn').forEach(el => el.addEventListener('click', () => setSens(sens + +el.dataset.d)));
  setSens(sens);
}
function play() {
  state = 'playing';
  $('overlay').hidden = true;
  initAudio();
  lockPointer();
  goFullscreen();
}
// スマホ：アドレスバーを隠すため全画面にする（Android・iPad は対応。iPhone の Safari は非対応なので、ホーム画面に追加してもらう）
const isStandalone = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
function goFullscreen() {
  if (!isTouch || isStandalone() || document.fullscreenElement || document.webkitFullscreenElement) return;
  const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req) return;
  try { const p = req.call(el, { navigationUI: 'hide' }); p?.then?.(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } catch (e) {}
}
function newGame() {
  genMaze();
  // 女の子はフロアの真ん中あたりから始める（隅は追いつめられやすいので）
  const c = MID; // 中央ホールの真ん中からスタート
  player.x = (c + .5) * S; player.z = (c + .5) * S; player.stamina = 1; player.pitch = 0;
  const face = [[1, 0, -Math.PI / 2], [-1, 0, Math.PI / 2], [0, 1, Math.PI], [0, -1, 0]].find(([dx, dz]) => grid[c + dz][c + dx] === 0);
  player.yaw = face ? face[2] : 0;
  player.hidden = null; locker.visible = false;
  elapsed = 0; gameT = 0; contUsed = false;
  clearOjis();
  addOji(1, OJI_DELAY);
  nextSpawn = SPAWN_EVERY; repathTimer = 0; noticeTimer = 0;
  // 強化ギア：持ち物をリセットし、最初は中央ホールに1つ＋ほかの広い場所に3つ
  clearItems();
  $('notice').textContent = T('notice'); inv.smoke = inv.trap = inv.stun = inv.key = inv.radio = 0; hs = null; hsUntil = 0; spawnCount = 0; speedStacks = 0; smokeUntil = 0; safeUntil = 0; toastTimer = 0;
  nextItem = ITEM_EVERY;
  spawnItem(true); for (let i = 0; i < 5; i++) spawnItem(false);
  // 通信機は開始時に1つ、女の子の目の前（向いている方の隣のマス、約2.6m 先）に落とす（12/9）
  if (face) placeItem('radio', c + face[0], c + face[1]); else spawnItem(false, 'radio');
  mapUnlocked = false; marks.clear(); updateMapLock();
}
function gameOver(reason) {
  showPanel('over');
  $('overTitle').textContent = reason || T('caught');
  thud(0.9, 60);
  const name = currentName();
  const myBest = +store.get('nigero.best', 0) || 0;
  const rec = elapsed > myBest;
  if (rec) store.set('nigero.best', elapsed.toFixed(1));
  $('overText').innerHTML = T('overTime', { t: elapsed.toFixed(1) }) + (rec ? T('newBest') : '') + '<br>' + T('myBest', { t: Math.max(myBest, elapsed).toFixed(1) }) + (contUsed ? `<br><small>${T('withCont')}</small>` : '');
  $('contBtn').disabled = contUsed;
  $('contBtn').textContent = T(contUsed ? 'contUsed' : 'cont');
  Rank.submit(name, elapsed);
}

// ===== 広告を見てコンティニュー（今は見本の広告） =====
let adTimer = null;
function watchAd() {
  showPanel('ad');
  let n = AD_SECONDS;
  const btn = $('adClose'), cnt = $('adCount');
  btn.disabled = true; cnt.textContent = T('adLeft', { n });
  clearInterval(adTimer);
  adTimer = setInterval(() => {
    n--;
    if (n > 0) cnt.textContent = T('adLeft', { n });
    else { clearInterval(adTimer); cnt.textContent = T('adThanks'); btn.disabled = false; }
  }, 1000);
}
function continueGame() {
  contUsed = true;
  if (player.hidden) { const d = player.hidden; player.hidden = null; player.x = d.x; player.z = d.z; locker.visible = false; }
  for (const o of ojis) { // 全員を遠くへ、見回りに戻して2秒止める
    placeFar(o, 0.6); o.wakeAt = gameT + 2;
    o.mode = 'wander'; o.target = null; o.path = null; o.seen = false; o.door = null;
  }
  player.stamina = 1; safeUntil = gameT + 2; // 持ち物はそのまま
}

// ===== 名前とランキング =====
function currentName() {
  const v = ($('nameIn').value || '').trim().slice(0, 12);
  return v || T('noname');
}
function saveName() { store.set('nigero.name', currentName()); }
// アカウントの id から、本人にも他人にも変えられない4ケタの番号を作る（例：3F9A）
function tagOf(uid) {
  let h = 0x811c9dc5;
  for (const ch of String(uid)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return (h >>> 16).toString(16).toUpperCase().padStart(4, '0');
}
function localTag() { // claude.ai 以外で開いたときは、端末ごとの番号
  let t = store.get('nigero.tag', '');
  if (!/^[0-9A-F]{4}$/.test(t)) { t = (Math.random() * 65536 | 0).toString(16).toUpperCase().padStart(4, '0'); store.set('nigero.tag', t); }
  return t;
}
function showMyTag(t) { const el = $('myTag'); if (el) el.textContent = '#' + t; }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const Rank = {
  rows: [], db: null, me: null, tag: '',
  render() {
    const rows = this.rows.slice(0, 10);
    const html = rows.length
      ? rows.map((r, i) => {
          const tg = r.uid ? tagOf(r.uid) : (r.tag || '');
          const mine = this.db ? r.uid === this.me : tg === this.tag;
          return `<li class="${mine ? 'me' : ''}"><span class="n">${i + 1}</span><span class="nm">${esc(r.name)}<small class="tg">#${esc(tg)}</small></span><span class="t">${(+r.best || 0).toFixed(1)} ${T('sec')}</span></li>`;
        }).join('')
      : `<li class="empty">${T('rankEmpty')}</li>`;
    document.querySelectorAll('.rankList').forEach(el => { el.innerHTML = html; });
    document.querySelectorAll('.rankNote').forEach(el => { el.textContent = T(this.db ? 'rankAll' : 'rankLocal'); });
  },
  loadLocal() {
    try { this.rows = JSON.parse(store.get('nigero.localRank', '[]')) || []; } catch (e) { this.rows = []; }
  },
  async init() {
    this.tag = localTag(); showMyTag(this.tag);
    this.loadLocal(); this.render();
    // claude.ai で開いたときだけ、みんなで共有するランキングを使う
    for (let i = 0; i < 20 && !window.claude?.use; i++) await new Promise(r => setTimeout(r, 150));
    if (!window.claude?.use) return;
    try {
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) return;
      this.me = await user.id();
      if (!this.me) return;
      this.db = db;
      this.tag = tagOf(this.me); showMyTag(this.tag);
      this.render();
      db.collection('ranking').orderBy('best', 'desc').limit(20).onSnapshot(
        snap => { this.rows = snap.docs.map(d => d.data()); this.render(); },
        () => {}
      );
    } catch (e) { this.db = null; }
  },
  async submit(name, t) {
    t = Math.round(t * 10) / 10;
    if (!this.db) { // この端末だけのランキング（番号ごとに最高記録）
      const i = this.rows.findIndex(r => r.tag === this.tag);
      if (i < 0) this.rows.push({ name, tag: this.tag, best: t });
      else { this.rows[i].name = name; if (t > this.rows[i].best) this.rows[i].best = t; }
      this.rows.sort((a, b) => b.best - a.best); this.rows = this.rows.slice(0, 20);
      store.set('nigero.localRank', JSON.stringify(this.rows)); this.render();
      return;
    }
    try {
      const ref = this.db.doc('ranking/' + this.me);
      const snap = await ref.get();
      const prev = snap.exists ? snap.data() : null;
      const best = Math.max(t, +(prev && prev.best) || 0);
      if (!prev || best !== prev.best || prev.name !== name || prev.tag !== this.tag) await ref.set({ uid: this.me, name, tag: this.tag, best, at: Date.now() });
    } catch (e) {
      const p = $('overText'); if (p) p.insertAdjacentHTML('beforeend', `<br><small>${T('rankFail')}</small>`);
    }
  }
};

// ===== ミニマップ =====
let mapBase = null;
function drawMapBase() {
  const W = $('map').width;
  mapBase = mapBase || document.createElement('canvas');
  mapBase.width = mapBase.height = W;
  const g = mapBase.getContext('2d'), c = W / G;
  g.fillStyle = '#1a1b1d'; g.fillRect(0, 0, W, W);
  for (let z = 0; z < G; z++) for (let x = 0; x < G; x++) {
    const k = wallKind[z][x];
    if (grid[z][x]) g.fillStyle = k === 'pillar' ? '#e2dccb' : k === 'shaft' ? '#e0b83a' : WINGS[wingOf(x, z)].map; // 壁は棟の色
    else if (zone[z][x] === 1) g.fillStyle = '#4a2a2a';  // 中央ホールの床（赤いじゅうたん）
    else continue;
    g.fillRect(x * c, z * c, c + .5, c + .5);
  }
  // ドア（水色＝小窓あり、灰色＝小窓なし）
  const k = W / (G * S);
  for (const d of doors) {
    g.fillStyle = d.win ? '#7fc4ff' : '#3a3c40';
    const w = d.dx ? 3 : 9, h = d.dx ? 9 : 3;
    g.fillRect(d.fx * k - w / 2, d.fz * k - h / 2, w, h);
  }
}
function drawMap() {
  const mc = $('map'), g = mc.getContext('2d'), W = mc.width, k = W / (G * S);
  g.clearRect(0, 0, W, W); g.drawImage(mapBase, 0, 0);
  const px = player.x * k, pz = player.z * k;
  const ang = Math.atan2(-Math.cos(player.yaw), -Math.sin(player.yaw));
  g.fillStyle = 'rgba(255,143,184,.3)';
  g.beginPath(); g.moveTo(px, pz); g.arc(px, pz, 50, ang - 0.55, ang + 0.55); g.closePath(); g.fill();
  g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 1.5; g.strokeStyle = 'rgba(0,0,0,.7)';
  for (const it of items) { // 落ちている強化ギア（星）
    g.fillStyle = ITEM_TYPES[it.type].color; star(g, it.x * k, it.z * k, 13, 6); g.fill(); g.stroke();
  }
  for (const t of traps) { // 置いたトラップ
    g.strokeStyle = '#f6a54a'; g.lineWidth = 2; g.fillStyle = 'rgba(246,165,74,.25)'; g.beginPath(); g.arc(t.x * k, t.z * k, Math.max(6, TRAP_R * k), 0, Math.PI * 2); g.fill(); g.stroke();
  }
  g.lineWidth = 3; g.strokeStyle = '#fff';
  for (const o of ojis) {
    const ox = o.x * k, oz = o.z * k;
    g.fillStyle = o.hs ? '#b44dff' : '#ff4a4a'; g.beginPath(); g.arc(ox, oz, o.hs ? 11 : 9, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.fillText(T('mapOji'), ox, oz + 1);
  }
  // 女の子（矢印）：向いている方へとがる。いちばん上に描く
  g.save(); g.translate(px, pz); g.rotate(ang);
  g.beginPath(); g.moveTo(15, 0); g.lineTo(-9, -10); g.lineTo(-4, 0); g.lineTo(-9, 10); g.closePath();
  g.fillStyle = '#ff8fb8'; g.lineWidth = 3; g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.stroke(); g.fill();
  g.restore();
}
function star(g, x, y, R, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r : R; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
  g.closePath();
}

// ===== 毎フレームの更新 =====
function updatePlayer(dt) {
  if (player.hidden) { // ドアの中：動けない。見回せるのは少しだけ
    const d = player.hidden;
    player.yaw = player.hideYaw + Math.max(-0.5, Math.min(0.5, wrapAngle(player.yaw - player.hideYaw)));
    player.pitch = Math.max(-0.35, Math.min(0.35, player.pitch));
    player.moving = player.dashing = false;
    player.stamina = Math.min(1, player.stamina + 0.13 * dt);
    camera.position.set(d.fx - d.dx * 0.28, EYE, d.fz - d.dz * 0.28);
    camera.rotation.set(player.pitch, player.yaw, 0);
    return;
  }
  let f = 0, s = 0;
  if (keys.KeyW || keys.ArrowUp) f += 1;
  if (keys.KeyS || keys.ArrowDown) f -= 1;
  if (keys.KeyD || keys.ArrowRight) s += 1;
  if (keys.KeyA || keys.ArrowLeft) s -= 1;
  if (joy.id !== null) { f -= joy.y; s += joy.x; }
  let len = Math.hypot(f, s);
  if (len > 1) { f /= len; s /= len; len = 1; }
  const moving = len > 0.12;
  const dashing = (keys.ShiftLeft || keys.ShiftRight || touchDash) && moving && player.stamina > 0.02;
  player.stamina = Math.max(0, Math.min(1, player.stamina + (dashing ? -0.28 : 0.13) * dt));
  if (touchDash && player.stamina <= 0.02) setTouchDash(false); // スタミナ切れでOFF
  if (moving) {
    const sp = (dashing ? DASH : WALK) * (1 + SPEED_STEP * speedStacks) * dt, sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
    moveWithCollision(player, (-sin * f + cos * s) * sp, (-cos * f - sin * s) * sp, PLAYER_R);
    walkPhase += dt * (dashing ? 13 : 8.5);
  }
  player.moving = moving; player.dashing = dashing;
  camera.position.set(player.x, EYE + (moving ? Math.sin(walkPhase) * 0.045 : 0), player.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
}
function updateOjis(dt) {
  const pcx = cellOf(player.x), pcz = cellOf(player.z);
  // 追いかけ中のおじさん用：女の子の位置から1回だけ探せば、全員の「次のマス」がわかる
  let prev = null;
  repathTimer -= dt;
  if (repathTimer <= 0) { repathTimer = 0.25; if (!player.hidden) prev = bfs(pcx, pcz).prev; }
  // 女の子の足音が届く距離（隠れていると0）
  const noise = (player.hidden || gameT < smokeUntil) ? 0 : player.dashing ? HEAR_DASH : player.moving ? HEAR_WALK : 0;
  for (const o of ojis) updateOji(o, dt, prev, pcx, pcz, noise);
  // 1分ごとに1人増える（隠れていても時間は進む）
  if (gameT >= nextSpawn) {
    nextSpawn += SPAWN_EVERY;
    const o = addOji(0.6, 2);
    noticeTimer = 3;
    thud(0.6, 45);
    spawnCount++;
    if (spawnCount === HS_ALL_AT) { ojis.forEach(makeHS); $('notice').textContent = T('allHs'); noticeTimer = 4.5; thud(0.9, 30); }
    else if (spawnCount > HS_ALL_AT || spawnCount % HS_EVERY === 0) { makeHS(o); $('notice').textContent = T('hsSpawn'); }
    else $('notice').textContent = T('notice');
    if (spawnCount % RADIO_EVERY === 0) { spawnItem(false, 'radio'); setTimeout(() => toast(T('radioDrop')), 1500); } // 3人増えるたびに通信機
  }
  // ハイスペおじさん：2分たったら帰っていき、ごほうびにギアを4つ
  if (hs && gameT >= hsUntil) endHighSpec();
  noticeTimer -= dt;
  $('notice').style.opacity = noticeTimer > 0 ? 1 : 0;
  $('ojiCount').textContent = ojis.length;
  // おじさんが10人（通信機のおじさんも数える）になったらマップが見える
  if (!mapUnlocked && ojis.length >= MAP_UNLOCK_AT) { mapUnlocked = true; $('notice').textContent = T('mapOpen'); noticeTimer = 4; sfx('radioGet', pickBus); } // マップ解禁の音も 0.85 倍（12/9 本人）
  updateMapLock();
}
// おじさんから女の子まで、壁にさえぎられずに見通せるか
function canSee(o) {
  const dx = player.x - o.x, dz = player.z - o.z, d = Math.hypot(dx, dz);
  if (d > SIGHT) return false;
  const n = Math.ceil(d / 0.25);
  for (let i = 1; i < n; i++) { const t = i / n; if (isWall(o.x + dx * t, o.z + dz * t)) return false; }
  return true;
}
function randomCell() { // 通路のマスをランダムに選ぶ
  for (;;) { const x = 1 + (Math.random() * (G - 2) | 0), z = 1 + (Math.random() * (G - 2) | 0); if (grid[z][x] === 0) return [x, z]; }
}
// おじさんの動き
//   wander（見回り）… 女の子の場所は知らない。ランダムな場所へ歩いていく
//   chase（追跡）   … 女の子が見えている間だけ、まっすぐ追いかける
//   search（捜索）  … 見失った場所・足音が聞こえた場所へ向かい、着いたら look
//   look（見回す）  … その場でキョロキョロしてから見回りに戻る
//   open（開ける）  … 隠れるところを見たドアへ向かう
function updateOji(o, dt, prev, pcx, pcz, noise) {
  if (o.stunUntil > gameT) { // 行動不能：動けない・見えない・つかまえられない
    o.seen = false; o.model.bubble.visible = false;
    o.model.stun.visible = true;
    poseOji(o, gameT, false, false);
    return;
  }
  o.model.stun.visible = false;
  const awake = gameT > o.wakeAt;
  o.seeTimer = (o.seeTimer || 0) - dt;
  if (o.seeTimer <= 0) { o.seeTimer = 0.1; o.seen = awake && !player.hidden && gameT >= smokeUntil && canSee(o); }
  const dist = Math.hypot(player.x - o.x, player.z - o.z);
  if (awake) {
    if (o.seen) { o.mode = 'chase'; o.last = [pcx, pcz]; o.door = null; }
    else if (o.mode === 'chase') { o.mode = 'search'; o.target = o.last; o.path = null; o.repath = 0; }
    else if (noise && dist < noise && o.mode !== 'open') { o.mode = 'search'; o.target = [pcx, pcz]; o.path = null; o.repath = 0; }
    if (!o.target && o.mode !== 'look' && o.mode !== 'chase') { o.mode = 'wander'; o.target = randomCell(); o.path = null; o.repath = 0; }
  }
  const speed = (o.mode === 'chase' ? OJI_SEEN : (o.mode === 'search' || o.mode === 'open') ? OJI_SEARCH : OJI_WANDER) * (o.hs ? HS_SPEED : 1);
  let moving = false;
  if (awake && o.mode !== 'look') {
    const ocx = cellOf(o.x), ocz = cellOf(o.z);
    let tx, tz;
    if (o.mode === 'chase') {
      if (prev) { const p = prev[ocz]?.[ocx]; o.next = p ? [(p[0] + .5) * S, (p[1] + .5) * S] : null; }
      if ((ocx === pcx && ocz === pcz) || !o.next) { tx = player.x; tz = player.z; } else { [tx, tz] = o.next; }
    } else {
      o.repath -= dt;
      if (o.repath <= 0 || !o.path) { o.repath = 0.5; o.path = bfs(o.target[0], o.target[1]).prev; }
      if (ocx === o.target[0] && ocz === o.target[1]) {
        if (o.mode === 'open' && o.door) { tx = o.door.x; tz = o.door.z; }
        else { tx = (o.target[0] + .5) * S; tz = (o.target[1] + .5) * S; }
        if (Math.hypot(tx - o.x, tz - o.z) < 0.25) arrive(o);
      } else {
        const p = o.path[ocz]?.[ocx];
        if (p) { tx = (p[0] + .5) * S; tz = (p[1] + .5) * S; } else { o.target = null; }
      }
    }
    if (tx !== undefined) {
      const dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz);
      if (d > 0.01) {
        const st = Math.min(d, speed * dt);
        moveWithCollision(o, dx / d * st, dz / d * st, OJI_R);
        o.heading = Math.atan2(dx, dz); moving = true;
      }
    }
  }
  if (o.mode === 'look') { // キョロキョロ
    o.lookTimer -= dt;
    o.heading += Math.sin(gameT * 2.2 + o.phase) * dt * 1.6;
    if (o.lookTimer <= 0) { o.mode = 'wander'; o.target = null; }
  }
  if (o.mode === 'chase') o.heading = Math.atan2(player.x - o.x, player.z - o.z);
  if (moving) {
    o.phase += dt * speed * 2.6;
    const step = Math.floor(o.phase / Math.PI); // 足音（近いほど大きい）
    if (step !== o.lastStep) { o.lastStep = step; ojiStep(o, dist); }
  }
  // 追いかけている間だけ、ときどき「まってぇ…」
  o.talk -= dt;
  const bubble = o.model.bubble;
  if (o.mode !== 'chase') bubble.visible = false;
  else if (o.talk <= 0) { bubble.visible = !bubble.visible; o.talk = bubble.visible ? 1.5 : 2 + Math.random() * 3; }
  poseOji(o, gameT, moving, o.mode === 'chase' || o.mode === 'open');
}
function arrive(o) {
  if (o.mode === 'wander') { o.target = randomCell(); o.path = null; o.repath = 0; return; }
  // 捜索先・ドアの前に着いた（ドアに女の子がいればその前につかまっている）
  o.mode = 'look'; o.lookTimer = 2 + Math.random() * 1.5; o.target = null; o.door = null;
}
function updateLamps(dt, t) {
  lampTimer -= dt;
  if (lampTimer <= 0) { // 近くの灯りに光を付け替える
    lampTimer = 0.3;
    const near = lamps.filter(l => l.type !== 'dead')
      .map(l => [l, (l.x - player.x) ** 2 + (l.z - player.z) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, LIGHTS);
    lampLights.forEach((L, i) => { const n = near[i]; L.userData.lamp = n ? n[0] : null; if (n) L.position.set(n[0].x, WALL_H - 0.25, n[0].z); });
  }
  let dirty = false;
  for (const l of lamps) if (l.type === 'flicker') {
    const on = Math.sin(t * 23 + l.x) + Math.sin(t * 7.3 + l.z * 3) > -0.3 || Math.random() < 0.02;
    if (on !== l.lit) { l.lit = on; lampMesh.setColorAt(l.i, on ? LAMP_ON : LAMP_OFF); dirty = true; }
  }
  if (dirty) lampMesh.instanceColor.needsUpdate = true;
  lampLights.forEach(L => { const l = L.userData.lamp; L.intensity = l && l.lit ? (l.big ? 7 : 3.2) : 0; });
}

const clock = new THREE.Clock();
let total = 0;
function loop() {
  if (!running) return;
  const dt = Math.min(clock.getDelta(), 0.05);
  total += dt;
  if (state === 'playing') {
    gameT += dt;
    if (!player.hidden) elapsed += dt; // 隠れている間は生存時間が増えない
    updatePlayer(dt);
    updateOjis(dt);
    updateItems(dt);
    const dist = Math.min(...ojis.map(o => Math.hypot(player.x - o.x, player.z - o.z)));
    const near = Math.max(0, 1 - dist / WARN_DIST);
    const seen = ojis.some(o => o.seen);
    $('warn').textContent = player.hidden ? (near > 0 ? T('warnHidden') : '') : T(seen ? 'warnSeen' : 'warnNear');
    $('warn').style.opacity = seen || near > 0 ? 1 : 0;
    // ドアの案内
    nearDoor = player.hidden ? null : findNearDoor();
    const pr = $('prompt'), hb = $('hideBtn');
    if (player.hidden) { pr.textContent = (isTouch ? '' : 'E: ') + T('promptOut') + (!isTouch && inv.radio > 0 && !hs ? '　R: ' + T('invRadio') : ''); hb.textContent = T('out'); }
    else if (nearDoor) { pr.textContent = (isTouch ? '' : 'E: ') + T('promptIn') + T(nearDoor.win ? 'winYes' : 'winNo'); hb.textContent = T('hide'); }
    else pr.textContent = '';
    pr.style.opacity = pr.textContent ? 1 : 0;
    hb.hidden = !(player.hidden || nearDoor);
    $('vignette').style.boxShadow = `inset 0 0 ${140 + near * 160}px rgba(120,0,0,${0.35 + near * 0.5})`;
    $('time').textContent = elapsed.toFixed(1);
    const an = areaName(player.x, player.z);
    if ($('area').textContent !== an) $('area').textContent = an;
    const st = $('stamina').firstElementChild;
    st.style.width = (player.stamina * 100) + '%';
    st.style.background = player.stamina < 0.2 ? '#d23b3b' : '#3fbf7f';
    // 近いと心臓の音
    beatTimer -= dt;
    if (near > 0 && beatTimer <= 0) { beatTimer = 0.95 - near * 0.55; thud(0.35 * near, 55); setTimeout(() => thud(0.25 * near, 50), 140); }
    // つかまったか（しびれているおじさんはつかまえられない）
    let catcher = null, reason;
    if (player.hidden) { // 隠れるところを見ていたおじさんがドアの前に来たら、開けられてしまう
      const d = player.hidden;
      catcher = ojis.find(o => !(o.stunUntil > gameT) && o.mode === 'open' && o.door === d && Math.hypot(o.x - d.x, o.z - d.z) < 0.7);
      reason = T('seenHide');
    } else if (gameT >= safeUntil) {
      catcher = ojis.find(o => gameT > o.wakeAt && !(o.stunUntil > gameT) && Math.hypot(player.x - o.x, player.z - o.z) < CATCH_DIST);
    }
    if (catcher && player.hidden && inv.key > 0) { // ドアの鍵：開けられない
      inv.key--; sfx('click'); toast(T('keyUsed'));
      for (const o of ojis) if (o.mode === 'open' && o.door === player.hidden) { o.mode = 'look'; o.lookTimer = 2; o.door = null; o.target = null; o.path = null; o.seen = false; }
      catcher = null;
    }
    if (catcher) {
      if (inv.stun > 0) { // スタンガンで反撃して逃れる
        inv.stun--; stunOji(catcher, GUN_STUN); safeUntil = gameT + 1.5;
        zap(); fxTimer = 0.35; toast(T('stunUsed'));
      } else gameOver(reason);
    }
    // 強化ギアまわりの表示
    const hsLeft = hs ? Math.max(0, Math.ceil(hsUntil - gameT)) : 0;
    $('inv').textContent = invText() + (gameT < smokeUntil ? '　' + T('smokeLeft', { s: (smokeUntil - gameT).toFixed(0) }) : '')
      + (hs ? '　' + T('hsLeft', { t: `${Math.floor(hsLeft / 60)}:${String(hsLeft % 60).padStart(2, '0')}` }) : '');
    $('smoke').style.opacity = gameT < smokeUntil ? Math.min(1, (smokeUntil - gameT) / 1.5) * 0.85 : 0;
    toastTimer -= dt; $('toast').style.opacity = toastTimer > 0 ? 1 : 0;
    fxTimer -= dt; $('zapfx').style.opacity = fxTimer > 0 ? fxTimer / 0.35 : 0;
    $('smokeBtn').textContent = `${T('smoke')}\n×${inv.smoke}`; $('smokeBtn').classList.toggle('empty', inv.smoke === 0);
    $('trapBtn').textContent = `${T('trap')}\n×${inv.trap}`; $('trapBtn').classList.toggle('empty', inv.trap === 0);
    $('radioBtn').hidden = !(player.hidden && inv.radio > 0 && !hs); $('radioBtn').textContent = `${T('invRadio')}\n×${inv.radio}`;
  } else if (state === 'title') {
    camera.rotation.y += dt * 0.12; // タイトル中はゆっくり見回す
    for (const o of ojis) poseOji(o, total, false, false);
  }
  updateLamps(dt, total);
  drawMap();
  drawMarks();
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

// ===== 外から呼ぶ入口 =====
window.Nigero = {
  open() {
    if (!inited) {
      init();
      if (isTouch) {
        document.body.classList.add('touch');
        // iPhone の Safari で開いているときだけ、「ホーム画面に追加」の案内を出す
        const iOS = /iPhone|iPod/.test(navigator.userAgent);
        $('iosTip').hidden = !(iOS && !isStandalone() && !document.documentElement.requestFullscreen);
      }
      // 一時停止 →「操作方法・ギアの説明」で開く画面に、タイトルと同じ説明を入れる
      $('helpGuide').appendChild($('guide').cloneNode(true)).removeAttribute('id');
      bindSens();
      document.querySelectorAll('.stepMarkBtn').forEach(el => el.addEventListener('click', () => setStepMark(!stepMarkOn)));
      setStepMark(store.get('nigero.stepMark', '1') !== '0');
      $('nameIn').value = store.get('nigero.name', '');
      newGame();
      camera.position.set(player.x, EYE, player.z);
      camera.rotation.set(0, player.yaw, 0);
    }
    showPanel('title');
    if (!running) { running = true; clock.getDelta(); requestAnimationFrame(loop); }
  },
  close() {
    if (!inited) return;
    running = false;
    clearInterval(adTimer);
    if (document.pointerLockElement) document.exitPointerLock?.();
    ac?.suspend?.();
    state = 'title';
  }
};
Rank.init();
// 言語が変わったら、絵の中の文字・ランキング・場所の名前を描き直す
addEventListener('langchange', () => {
  if (inited) { drawItemLabels(); drawBubbles(); }
  Rank.render();
  if ($('area')) $('area').textContent = '';
  if (inited) updateMapLock();
  setTouchDash(touchDash);
});
})();
