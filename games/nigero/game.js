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
const DASH_DRAIN = 0.14;       // ダッシュ中に1秒で減るスタミナ（満タン＝1）。12/14 に 0.28→0.14：ダッシュできる時間が2倍（約3.6秒→約7.1秒）。回復は 0.13/秒のまま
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
const OJI_START = 5;         // 開始時のおじさんの人数（12/14 に 1→5）
const FRAG_EVERY = 60;      // マップのかけらは、最初から1分ごとに1つずつ、ステージのどこか（全エリアのランダムな通路）に落ちる（12/14）
const FRAG_COUNT = 8, FRAG_COLS = 4, FRAG_ROWS = 2; // マップのかけら（12/14）：8個。マップを 横4×縦2 に分けた決まった形で、1個拾うとその1枚ぶんが見える
// おじさんの見回り（12/14）：完全ランダムに歩く。曲がり角・分かれ道・切り返し（Uターン）の「向きを決める」たびに数えて、
// TOWARD_EVERY 回に1回は女の子に近づく向きを選ぶ。女の子が同じ場所から動かないと TOWARD_EVERY_STILL 回に1回になる
const TOWARD_EVERY = 5, TOWARD_EVERY_STILL = 3;
const UTURN_CHANCE = 0.05;  // まっすぐの廊下で、1マスごとに気まぐれに切り返す確率
const STILL_SEC = 10, STILL_R = S; // この秒数、この距離（1マス）より動かなければ「動いていない」とみなす（ドアの中に隠れている間は除く）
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
let mapUnlocked = false, stepMarkOn = true;
let frags = [], fragsOut = 0, nextFrag = FRAG_EVERY, mapRevealed = Array(FRAG_COUNT).fill(false), fragMat = null, fragGeo = null; // マップのかけら（12/14）
let girlPrev = null, girlCell = '', girlStillAt = { x: 0, z: 0, t: 0 }; // 女の子に近づく向き（女の子のマスからの bfs）と、動いていない時間 // stepMarkOn は store ができたあと（open）で読み込む
const marks = new Map(); // おじさん → 最後の足音（足音マーク用）
// ルームマッチ（12/9 追加）の状態。くわしくは下の「ルームマッチ」
const match = { on: false, started: false, ended: false, host: false, peer: null, conn: null, conns: new Map(), gen: 0, myId: '', code: '',
                lobby: [], states: new Map(), actors: new Map(), caught: new Set(), t: 0, t0: 0, timer: 0, role: 'girl', spd: 3, dead: false };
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
  initFragLook();

  addEventListener('resize', resize); resize();
  bindInput();
  inited = true;
}
// マップのかけらの見た目（12/14）：決まった形の、破れた古い地図の紙。ゆっくり回りながら浮いている
function initFragLook() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#e8d9a8'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#7a5a2e'; g.lineWidth = 7;
  g.beginPath(); g.moveTo(10, 40); g.lineTo(70, 40); g.lineTo(70, 95); g.moveTo(40, 40); g.lineTo(40, 118); g.moveTo(70, 70); g.lineTo(118, 70); g.moveTo(95, 10); g.lineTo(95, 70); g.stroke();
  g.fillStyle = '#c0392b'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('×', 100, 104);
  const sh = new THREE.Shape(); // 0〜1 の範囲で、ふちがギザギザの形（UV もこの座標になる）
  [[0, .08], [.18, 0], [.33, .07], [.52, .02], [.7, .09], [.86, 0], [1, .1], [.93, .3], [1, .5], [.94, .7], [1, .9], [.82, 1], [.64, .93], [.46, 1], [.28, .94], [.1, 1], [0, .85], [.06, .62], [0, .42], [.07, .24]]
    .forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
  fragGeo = new THREE.ShapeGeometry(sh); fragGeo.translate(-.5, -.5, 0);
  fragMat = { paper: new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), side: THREE.DoubleSide, fog: false }),
              ring: new THREE.MeshBasicMaterial({ color: 0xf2c14e, transparent: true, opacity: 0.6, fog: false, side: THREE.DoubleSide }) };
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
// 配列をまぜる（sort(() => Math.random() - 0.5) はブラウザごとに並べ方が変わり、同じ種でも迷路がずれるのでやめた。12/9）
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
function genMaze() {
  grid = Array.from({ length: G }, () => Array(G).fill(1));
  zone = Array.from({ length: G }, () => Array(G).fill(0));
  wallKind = Array.from({ length: G }, () => Array(G).fill(null));
  // 1) 迷路を掘る
  const stack = [[1, 1]]; grid[1][1] = 0;
  while (stack.length) {
    const [x, z] = stack[stack.length - 1];
    const dirs = shuffle([[2, 0], [-2, 0], [0, 2], [0, -2]]);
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
  shuffle(cands);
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
function actE() { if (match.started && match.role === 'oji') openDoor(); else toggleHide(); } // E：隠れる／（おじさん役）ドアを開ける
function toggleHide() {
  if (state !== 'playing' || (match.started && match.dead)) return;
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
const DIR4 = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // 右・左・下・上（番号を 1 ずつ xor すると逆向き）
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
    && !frags.some(f => f.cx === x && f.cz === z)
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
// ===== マップのかけら（12/14） =====
function dropFrag() { // まだ落ちていないかけらを1つ選び、ステージ全体のランダムな通路のマスに落とす（女の子のすぐ近く・ギアと同じマスはさける）
  const left = [...Array(FRAG_COUNT).keys()].filter(k => !mapRevealed[k] && !frags.some(f => f.k === k));
  if (!left.length) return;
  fragsOut++;
  { const k = left[Math.random() * left.length | 0];
    let cx, cz;
    for (let tries = 0; tries < 200; tries++) {
      [cx, cz] = randomCell();
      if (Math.hypot((cx + .5) * S - player.x, (cz + .5) * S - player.z) > 8 && !items.some(it => it.cx === cx && it.cz === cz) && !frags.some(f => f.cx === cx && f.cz === cz)) break;
    }
    const x = (cx + .5) * S, z = (cz + .5) * S;
    const mesh = new THREE.Mesh(fragGeo, fragMat.paper); mesh.scale.set(0.6, 0.6, 1); mesh.position.set(x, 1.0, z);
    const ring = new THREE.Mesh(ringGeo, fragMat.ring); ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.012, z);
    scene.add(mesh, ring);
    frags.push({ k, cx, cz, x, z, mesh, ring, t: Math.random() * 6 });
  }
}
function updateFrags(dt) {
  for (const f of frags) { f.t += dt; f.mesh.position.y = 1.0 + Math.sin(f.t * 2.4) * 0.12; f.mesh.rotation.y = f.t * 1.2; }
  if (player.hidden) return;
  for (let i = frags.length - 1; i >= 0; i--) {
    const f = frags[i];
    if (Math.hypot(f.x - player.x, f.z - player.z) > 1.0) continue;
    scene.remove(f.mesh, f.ring); frags.splice(i, 1);
    mapRevealed[f.k] = true; mapUnlocked = true;
    const n = mapRevealed.filter(Boolean).length;
    toast(T('fragGot', { n, m: FRAG_COUNT })); sfx('radioGet', pickBus);
  }
}
function clearFrags() {
  frags.forEach(f => scene.remove(f.mesh, f.ring)); frags = [];
  fragsOut = 0; nextFrag = FRAG_EVERY; mapRevealed.fill(false);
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
    if (running && state === 'playing' && e.code === 'KeyE' && !e.repeat) actE();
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
  $('quitBtn').addEventListener('click', () => (match.on ? leaveRoom() : showPanel('title')));
  $('helpBtn').addEventListener('click', () => { showPanel('help'); ac?.suspend?.(); $('overlay').scrollTop = 0; });
  $('helpBack').addEventListener('click', () => { showPanel('pause'); $('overlay').scrollTop = 0; });
  $('pauseBtn').addEventListener('click', () => { if (state === 'playing') showPanel('pause'); });
  $('hideBtn').addEventListener('pointerdown', e => { e.preventDefault(); actE(); });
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
const stepPool = () => (match.started ? [...match.actors.values()] : ojis); // 足音を出す相手
function ojiStep(o, dist, range = STEP_HEAR) { // おじさん（対戦では相手プレイヤー）が1歩ふみ出すたびに呼ぶ
  if (dist > range) return;
  const run = o.mode === 'chase' || o.mode === 'open'; // 走っている（両手を前に出して追ってくる）
  const near = 1 - dist / range;
  let closer = 0;
  for (const p of stepPool()) if (p !== o && Math.hypot(camera.position.x - p.x, camera.position.z - p.z) < dist) closer++;
  if (closer < STEP_VOICES) footSound(o, run, near * near * (mapUnlocked && !match.started ? STEP_QUIET : 1));
  marks.set(o, { t: total, near, run, hs: !!o.hs, girl: !!o.girl });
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
  src.playbackRate.value = (o.hs ? 0.82 : o.girl ? 1.25 : 1) * (0.94 + Math.random() * 0.12); // ハイスペは低く重い、女の子は軽い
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
  const m0 = Math.min(W, H), R = m0 * 0.3, cx = W / 2, cy = H / 2, k = mapUnlocked && !match.started ? MARK_QUIET : 1;
  g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 5 * dpr;
  for (const [o, m] of marks) {
    const age = total - m.t;
    if (age > STEP_SHOW || !stepPool().includes(o)) { marks.delete(o); continue; }
    const { r, f } = relDir(o), a = Math.atan2(r, f); // 0＝前（円の上）、右回りに＋
    const s = m0 * 0.028 * (0.6 + 0.6 * m.near) * k;
    g.save(); g.translate(cx + Math.sin(a) * R, cy - Math.cos(a) * R); g.rotate(a);
    g.globalAlpha = (1 - age / STEP_SHOW) * (0.35 + 0.65 * m.near) * k;
    g.fillStyle = m.girl ? '#ff8fb8' : m.hs ? '#c77dff' : m.run ? '#ff5a5a' : '#f2f2f2';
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
  // 25人まで：🔒 マップ n/25 ／ 25人から（かけらを1つも拾っていない間）：🧩 かけら 0/8
  const txt = `🧩 ${T('fragLbl')} 0/${FRAG_COUNT}`; // かけらを1つ拾うとマップが出る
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
  addOji(1, OJI_DELAY); for (let i = 1; i < OJI_START; i++) addOji(0.6, OJI_DELAY); // 5人から始める（1人目はいちばん遠く、ほかは遠めのどこか）
  nextSpawn = SPAWN_EVERY; repathTimer = 0; noticeTimer = 0;
  // 強化ギア：持ち物をリセットし、最初は中央ホールに1つ＋ほかの広い場所に3つ
  clearItems();
  $('notice').textContent = T('notice'); inv.smoke = inv.trap = inv.stun = inv.key = inv.radio = 0; hs = null; hsUntil = 0; spawnCount = 0; speedStacks = 0; smokeUntil = 0; safeUntil = 0; toastTimer = 0;
  nextItem = ITEM_EVERY;
  spawnItem(true); for (let i = 0; i < 5; i++) spawnItem(false);
  // 通信機は開始時に1つ、女の子の目の前（向いている方の隣のマス、約2.6m 先）に落とす（12/9）
  if (face) placeItem('radio', c + face[0], c + face[1]); else spawnItem(false, 'radio');
  mapUnlocked = false; marks.clear(); clearFrags(); updateMapLock();
  girlPrev = null; girlCell = ''; girlStillAt = { x: player.x, z: player.z, t: 0 };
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
    o.mode = 'wander'; o.target = null; o.path = null; o.seen = false; o.door = null; o.wnext = null; o.wdir = null;
  }
  player.stamina = 1; safeUntil = gameT + 2; // 持ち物はそのまま
}

// ===== 名前とランキング =====
function currentName() {
  const v = ($('nameIn').value || '').trim().slice(0, 12);
  return v || T('noname');
}
function saveName() { store.set('nigero.name', currentName()); }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// ランキングは games/nigero/rank.js（一覧ページで先に読み込む。ゲーム本体は開いたときだけ読み込むため。12/9）
const Rank = window.NigeroRank;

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
  g.clearRect(0, 0, W, W);
  const px = player.x * k, pz = player.z * k;
  const ang = Math.atan2(-Math.cos(player.yaw), -Math.sin(player.yaw));
  // 拾ったかけらの部分（横4×縦2 の決まった区切り）だけを見せる。女の子の矢印はいつも見える
  const fw = W / FRAG_COLS, fh = W / FRAG_ROWS, all = mapRevealed.every(Boolean);
  g.save();
  if (!all) {
    g.fillStyle = 'rgba(40,36,30,.9)'; g.fillRect(0, 0, W, W);
    g.strokeStyle = 'rgba(232,217,168,.25)'; g.lineWidth = 1; g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < FRAG_COUNT; i++) if (!mapRevealed[i]) {
      const rx = (i % FRAG_COLS) * fw, ry = Math.floor(i / FRAG_COLS) * fh;
      g.strokeRect(rx + .5, ry + .5, fw - 1, fh - 1); g.fillStyle = 'rgba(232,217,168,.3)'; g.fillText('?', rx + fw / 2, ry + fh / 2);
    }
    g.beginPath();
    for (let i = 0; i < FRAG_COUNT; i++) if (mapRevealed[i]) g.rect((i % FRAG_COLS) * fw, Math.floor(i / FRAG_COLS) * fh, fw, fh);
    g.clip();
  }
  g.drawImage(mapBase, 0, 0);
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
  g.restore();
  if (match.started) drawMatchDots(g, k);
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
const eyeH = () => (match.started && match.role === 'oji' ? OJI_EYE : EYE); // おじさん役は目が高い
function spdMul() { // 1人用＝速さギア、対戦＝5段階の速さ（おじさん役は女の子の1.3倍が基準）
  return match.started ? SPD_LV[match.spd - 1] * (match.role === 'oji' ? MATCH_OJI_MUL : 1) : 1 + SPEED_STEP * speedStacks;
}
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
  if (match.started && (match.t < 0 || (match.role === 'oji' && match.t < MATCH_OJI_WAIT))) { // 対戦：カウントダウン中・おじさんの待ち時間は動けない
    player.moving = player.dashing = false;
    camera.position.set(player.x, eyeH(), player.z); camera.rotation.set(player.pitch, player.yaw, 0);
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
  player.stamina = Math.max(0, Math.min(1, player.stamina + (dashing ? -DASH_DRAIN : 0.13) * dt));
  if (touchDash && player.stamina <= 0.02) setTouchDash(false); // スタミナ切れでOFF
  if (moving) {
    const sp = (dashing ? DASH : WALK) * spdMul() * dt, sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
    moveWithCollision(player, (-sin * f + cos * s) * sp, (-cos * f - sin * s) * sp, PLAYER_R);
    walkPhase += dt * (dashing ? 13 : 8.5);
  }
  player.moving = moving; player.dashing = dashing;
  camera.position.set(player.x, eyeH() + (moving ? Math.sin(walkPhase) * 0.045 : 0), player.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
}
function updateOjis(dt) {
  const pcx = cellOf(player.x), pcz = cellOf(player.z);
  // 見回りのおじさん用：女の子のマスから1回探しておけば、どのマスからでも「女の子に近づく向き」がわかる（隠れていても使う）
  if (!girlPrev || girlCell !== pcx + ',' + pcz) { girlCell = pcx + ',' + pcz; girlPrev = bfs(pcx, pcz).prev; }
  // 女の子が同じ場所（1マス以内）にずっといるか
  // ドアの中に隠れている間は例外：数えない（5回に1回のまま）。出てきたところから数え直す（12/14 本人）
  if (player.hidden || Math.hypot(player.x - girlStillAt.x, player.z - girlStillAt.z) > STILL_R) girlStillAt = { x: player.x, z: player.z, t: gameT };
  const still = gameT - girlStillAt.t >= STILL_SEC;
  // 追いかけ中のおじさん用：女の子の位置から1回だけ探せば、全員の「次のマス」がわかる
  let prev = null;
  repathTimer -= dt;
  if (repathTimer <= 0) { repathTimer = 0.25; if (!player.hidden) prev = bfs(pcx, pcz).prev; }
  // 女の子の足音が届く距離（隠れていると0）
  const noise = (player.hidden || gameT < smokeUntil) ? 0 : player.dashing ? HEAR_DASH : player.moving ? HEAR_WALK : 0;
  for (const o of ojis) updateOji(o, dt, prev, pcx, pcz, noise, still);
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
  // マップのかけら：最初から1分ごとに1つ落ちてくる（12/14）
  if (gameT >= nextFrag) { nextFrag += FRAG_EVERY; if (fragsOut < FRAG_COUNT) { dropFrag(); sfx('radioGet', pickBus); setTimeout(() => toast(T('fragDrop')), 3000); } } // 1分ごとに1つ。音は 0.85 倍（12/9 本人）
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
//   wander（見回り）… 完全ランダムに歩く（12/14）。曲がり角・分かれ道・切り返しで向きを決めるとき、
//                      5回に1回（女の子がずっと動かないと3回に1回）は女の子に近づく向きを選ぶ（wanderPick）。ドアの中に隠れている間は選ばない
//   chase（追跡）   … 女の子が見えている間だけ、まっすぐ追いかける
//   search（捜索）  … 見失った場所・足音が聞こえた場所へ向かい、着いたら look
//   look（見回す）  … その場でキョロキョロしてから見回りに戻る
//   open（開ける）  … 隠れるところを見たドアへ向かう
function updateOji(o, dt, prev, pcx, pcz, noise, still) {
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
    if (!o.target && (o.mode === 'search' || o.mode === 'open')) { o.mode = 'wander'; o.path = null; }
  }
  if (o.mode !== 'wander') { o.wnext = null; o.wdir = null; } // 見回りに戻ったら、今いるマスの真ん中から歩き直す
  const speed = (o.mode === 'chase' ? OJI_SEEN : (o.mode === 'search' || o.mode === 'open') ? OJI_SEARCH : OJI_WANDER) * (o.hs ? HS_SPEED : 1);
  let moving = false;
  if (awake && o.mode !== 'look') {
    const ocx = cellOf(o.x), ocz = cellOf(o.z);
    let tx, tz;
    if (o.mode === 'chase') {
      if (prev) { const p = prev[ocz]?.[ocx]; o.next = p ? [(p[0] + .5) * S, (p[1] + .5) * S] : null; }
      if ((ocx === pcx && ocz === pcz) || !o.next) { tx = player.x; tz = player.z; } else { [tx, tz] = o.next; }
    } else if (o.mode === 'wander') {
      if (!o.wnext) o.wnext = [ocx, ocz];
      tx = (o.wnext[0] + .5) * S; tz = (o.wnext[1] + .5) * S;
      if (Math.hypot(tx - o.x, tz - o.z) < 0.12) { // マスの真ん中に着いた → 次に進む向きを決める
        const [cx, cz] = o.wnext, i = wanderPick(o, cx, cz, still);
        if (i >= 0) { o.wdir = i; o.wnext = [cx + DIR4[i][0], cz + DIR4[i][1]]; tx = (o.wnext[0] + .5) * S; tz = (o.wnext[1] + .5) * S; }
      }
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
// 見回りで次に進む向き（DIR4 の番号）を決める
function wanderPick(o, cx, cz, still) {
  const open = [0, 1, 2, 3].filter(i => grid[cz + DIR4[i][1]]?.[cx + DIR4[i][0]] === 0);
  if (!open.length) return -1;
  const back = o.wdir == null ? -1 : o.wdir ^ 1; // 来た方向（0⇔1、2⇔3）
  const fwd = open.filter(i => i !== back);
  const uturn = Math.random() < UTURN_CHANCE;    // 気まぐれな切り返し
  if (o.wdir != null && fwd.length === 1 && fwd[0] === o.wdir && !uturn) return o.wdir; // 一本道はそのまま進む（向きを決める場面ではない）
  // ここからは「曲がる・切り返す」の場面。回数を数えて、5回（動かないと3回）に1回は女の子に近づく向き
  // ただし女の子がドアの中に隠れている間は、近づく向きは選ばない（数えもしない）。完全ランダムだけ（12/14 本人）
  if (!player.hidden) o.turns = (o.turns || 0) + 1;
  if (!player.hidden && o.turns >= (still ? TOWARD_EVERY_STILL : TOWARD_EVERY)) {
    o.turns = 0;
    const p = girlPrev?.[cz]?.[cx];
    const i = p ? DIR4.findIndex(([dx, dz]) => cx + dx === p[0] && cz + dz === p[1]) : -1;
    if (i >= 0) return i; // 後ろ向きなら切り返して近づく
  }
  if (uturn && open.includes(back)) return back;
  const pool = fwd.length ? fwd : open; // 行き止まりなら切り返す
  return pool[Math.random() * pool.length | 0];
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
  if (match.started) updateMatch(dt); // 対戦中は一時停止の画面でも動き続ける
  if (state === 'playing' && !match.started) {
    gameT += dt;
    if (!player.hidden) elapsed += dt; // 隠れている間は生存時間が増えない
    updatePlayer(dt);
    updateOjis(dt);
    updateItems(dt);
    updateFrags(dt);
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

// ===== ルームマッチ（12/9 追加：⑤ 友達と対戦。とりあえず版） =====
// しくみ：PeerJS（WebRTC の P2P。ゴルフと同じ）。部屋を作った人がホストになり、ルームコード（4文字）で友達が参加する。
// ホストが全員の位置を集めて配り、「つかまえた」「ドアを開けた」「勝ち負け」を決める。迷路はホストが配る種（seed）から全員が同じものを作る。
// 女の子（逃げる）6人まで・おじさん（追う）2人まで。速さは1〜5（3＝今の速さ）。おじさん役は女の子の1.3倍が基準
// 1人用のおじさん（AI）・ギア・マップの解禁は対戦では使わない。claude.ai のページでは WebRTC が使えないので、公開サイトだけで遊べる
const PEER_URL = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'; // ゴルフと同じ版
const ROOM_PREFIX = 'webgame-hidechase1-';
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // まぎらわしい I・O・0・1 は使わない
const MATCH_MAX = { girl: 6, oji: 2 };
const SPD_LV = [0.8, 0.9, 1, 1.1, 1.2];   // 速さ 1〜5 の倍率（3＝今の速さ）
const MATCH_OJI_MUL = 1.3;                // 対戦のおじさんは女の子の1.3倍
const MATCH_TIME = 300, MATCH_COUNT = 3, MATCH_OJI_WAIT = 10; // 制限時間（秒）・カウントダウン・おじさんが動き出すまで
const OJI_EYE = 1.62, NET_HZ = 15;
const GIRL_COLORS = [0xe0507a, 0x5a8de0, 0xe0a030, 0x4fb38a, 0xa070e0, 0xe07040];

// 対戦の文（日本語・English・한국어・中文）。共通の i18n.js はゴルフ側も編集中なので、ここに置く
const MD = {
  roomBtn: ['ルームマッチ（友達と対戦）', 'Room match (play with friends)', '룸 매치 (친구와 대전)', '房间对战（和朋友对战）'],
  roomH: ['ルームマッチ', 'Room match', '룸 매치', '房间对战'],
  roomCreate: ['部屋を作る', 'Create a room', '방 만들기', '创建房间'],
  roomJoin: ['参加する', 'Join', '참가', '加入'],
  codePh: ['コード', 'Code', '코드', '代码'],
  roomNote: ['部屋を作ると4文字のルームコードが出ます。友達はそのコードを入れて参加します。逃げる女の子は6人まで、追うおじさんは2人まで。',
    'Create a room to get a 4-letter code. Friends enter that code to join. Up to 6 girls (run) and 2 old men (chase).',
    '방을 만들면 4글자 룸 코드가 나옵니다. 친구는 그 코드를 입력해 참가합니다. 도망치는 소녀는 6명, 쫓는 아저씨는 2명까지.',
    '创建房间后会出现4位房间代码，朋友输入该代码即可加入。逃跑的女孩最多6人，追赶的大叔最多2人。'],
  roomCodeLbl: ['ルームコード', 'Room code', '룸 코드', '房间代码'],
  roleGirl: ['女の子（逃げる）{n}/{m}', 'Girl (run) {n}/{m}', '소녀 (도망) {n}/{m}', '女孩（逃跑）{n}/{m}'],
  roleOji: ['おじさん（追う）{n}/{m}', 'Old man (chase) {n}/{m}', '아저씨 (추격) {n}/{m}', '大叔（追赶）{n}/{m}'],
  roleGirlS: ['女の子', 'Girl', '소녀', '女孩'],
  roleOjiS: ['おじさん', 'Old man', '아저씨', '大叔'],
  spdLabel: ['自分の速さ', 'Your speed', '내 속도', '自己的速度'],
  spdNote: ['3＝ふだんの速さ。ハンデ戦に。おじさん役は女の子の1.3倍が基準です',
    '3 = normal speed. Use it for handicaps. Old men are 1.3× a girl at the same level',
    '3 = 보통 속도. 핸디캡용. 아저씨는 같은 단계 소녀의 1.3배입니다',
    '3＝普通速度，可用于让分。大叔以女孩的1.3倍为基准'],
  spdS: ['速さ{v}', 'Speed {v}', '속도{v}', '速度{v}'],
  roomStart: ['スタート', 'Start', '시작', '开始'],
  waitHost: ['ホストがスタートするのを待っています…', 'Waiting for the host to start…', '호스트가 시작하기를 기다리는 중…', '等待房主开始…'],
  needBoth: ['女の子とおじさんが1人ずつ以上いるとスタートできます', 'You need at least one girl and one old man to start', '소녀와 아저씨가 1명 이상씩 있어야 시작할 수 있습니다', '至少需要女孩和大叔各1人才能开始'],
  roomLeave: ['もどる', 'Back', '돌아가기', '返回'],
  connecting: ['つないでいます…', 'Connecting…', '연결 중…', '连接中…'],
  loadFail: ['通信の部品を読み込めませんでした。ネットにつながっているか確かめてください', 'Could not load the network library. Check your connection', '통신 모듈을 불러오지 못했습니다. 인터넷 연결을 확인하세요', '无法加载通信组件，请检查网络'],
  netFail: ['つながりませんでした（{e}）。少し待ってもう一度試してください', 'Could not connect ({e}). Wait a moment and try again', '연결하지 못했습니다 ({e}). 잠시 후 다시 시도하세요', '连接失败（{e}），请稍后再试'],
  notFound: ['部屋が見つかりません。コードを確かめてください', 'Room not found. Check the code', '방을 찾을 수 없습니다. 코드를 확인하세요', '找不到房间，请检查代码'],
  full: ['この部屋には入れません（満員か、もう始まっています）', "Can't join this room (full or already started)", '이 방에 들어갈 수 없습니다 (만원이거나 이미 시작됨)', '无法加入该房间（已满或已开始）'],
  roleFull: ['その役は満員です', 'That role is full', '그 역할은 만원입니다', '该角色已满'],
  hostLeft: ['ホストが部屋を閉じたか、通信が切れました', 'The host closed the room or the connection was lost', '호스트가 방을 닫았거나 연결이 끊겼습니다', '房主关闭了房间或连接已断开'],
  needCode: ['4文字のコードを入れてください', 'Enter the 4-letter code', '4글자 코드를 입력하세요', '请输入4位代码'],
  noNet: ['ルームマッチはこのページでは使えません。https://watteeeth.github.io/hide-and-chase/ で遊んでください',
    "Room match doesn't work on this page. Play at https://watteeeth.github.io/hide-and-chase/",
    '룸 매치는 이 페이지에서 사용할 수 없습니다. https://watteeeth.github.io/hide-and-chase/ 에서 즐기세요',
    '此页面无法使用房间对战，请在 https://watteeeth.github.io/hide-and-chase/ 游玩'],
  host: ['（ホスト）', '(host)', '(호스트)', '（房主）'],
  you: ['（あなた）', '(you)', '(나)', '（你）'],
  hudGirl: ['女の子', 'Girl', '소녀', '女孩'],
  hudOji: ['おじさん', 'Old man', '아저씨', '大叔'],
  hudDead: ['観戦中', 'Spectating', '관전 중', '观战中'],
  hudLeft: ['残り', 'Left', '남은 시간', '剩余'],
  hudAlive: ['逃げている {a}/{n}', 'Running {a}/{n}', '도망 중 {a}/{n}', '逃跑中 {a}/{n}'],
  go: ['スタート！', 'Go!', '시작!', '开始！'],
  ojiWait: ['おじさんは {s} 秒後に動き出す', 'Old men move in {s}s', '아저씨는 {s}초 후 움직인다', '大叔{s}秒后开始行动'],
  caughtMe: ['つかまった…（観戦中。歩いて見て回れます）', 'Caught… (spectating — you can still walk around)', '잡혔다… (관전 중. 걸어다닐 수 있습니다)', '被抓住了…（观战中，可以四处走动）'],
  caughtP: ['{name} がつかまった！', '{name} was caught!', '{name} 잡혔다!', '{name} 被抓住了！'],
  leftP: ['{name} が抜けた', '{name} left', '{name} 나갔다', '{name} 离开了'],
  winGirl: ['女の子の勝ち！ 逃げきった', 'Girls win! They escaped', '소녀 승리! 도망쳤다', '女孩获胜！成功逃脱'],
  winOji: ['おじさんの勝ち！ 全員つかまえた', 'Old men win! Everyone was caught', '아저씨 승리! 전원 잡았다', '大叔获胜！全部抓住了'],
  promptOpen: ['ドアを開ける', 'Open the door', '문 열기', '打开门'],
  openBtn: ['開ける', 'Open', '열기', '打开'],
  empty: ['だれもいない…', 'Nobody inside…', '아무도 없다…', '没有人…'],
};
const mt = (k, v) => {
  const i = Math.max(0, ['ja', 'en', 'ko', 'zh'].indexOf((document.documentElement.lang || 'ja').slice(0, 2)));
  const row = MD[k]; let s = row ? (row[i] ?? row[0]) : k;
  if (v) s = s.replace(/\{(\w+)\}/g, (m, x) => (x in v ? v[x] : m));
  return s;
};

// ----- 画面（index.html はゴルフ側も編集中なので、ここで作って差し込む） -----
function setupRoomUI() {
  const st = document.createElement('style');
  st.textContent = `
#pRoom [hidden]{display:none!important}
#pRoom .roomBox{width:100%;max-width:360px;display:flex;flex-direction:column;gap:10px;align-items:stretch}
.roomJoinRow{display:flex;gap:8px}
.roomJoinRow input{flex:1;min-width:0;font-size:22px;letter-spacing:.3em;text-transform:uppercase;text-align:center;padding:8px;border-radius:10px;border:1px solid #555;background:#111;color:#fff}
.roomMsg{min-height:1.4em;color:#cfd3d8;font-size:14px;margin:4px 0;text-align:center}.roomMsg.err{color:#ff7a7a}
.roomCodeBox{text-align:center;color:#8d8f91;font-size:13px}
.roomCodeBox b{display:block;font:400 44px "Dela Gothic One",sans-serif;letter-spacing:.18em;color:#fff;user-select:all}
.roleRow{display:flex;gap:8px}.roleRow .btn{flex:1;font-size:15px;padding:10px 6px;margin:0}
.roleRow .btn.sel{background:#d23b3b;border-color:#d23b3b;color:#fff}
.roomList{list-style:none;margin:0;padding:0;font-size:14px;color:#e9e8e3}
.roomList li{display:flex;justify-content:space-between;gap:8px;padding:6px 10px;border-bottom:1px solid rgba(255,255,255,.08)}
.roomList .r-oji span:last-child{color:#ff7a7a}.roomList .r-girl span:last-child{color:#ff9cc0}
.roomNote{font-size:12px;color:#8d8f91;line-height:1.5;margin:0}
.roomResult{font:400 22px "Dela Gothic One",sans-serif;text-align:center;color:#fde047}
.spdBtn{width:40px;height:40px;border-radius:50%;border:1px solid #666;background:#1a1b1d;color:#fff;font-size:22px;line-height:1;cursor:pointer;flex:none}
#matchHud{position:absolute;top:calc(12px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);font-size:15px;text-shadow:0 1px 4px #000;pointer-events:none;text-align:center;white-space:nowrap;color:#e9e8e3}
#matchHud b{font-size:20px}
body.match #hud [data-i18n],body.match #time,body.match #ojiCount,body.match #inv,body.match #smokeBtn,body.match #trapBtn,body.match #radioBtn,body.match #mapLock{display:none!important}`;
  document.head.appendChild(st);
  const rb = document.createElement('button'); rb.className = 'btn'; rb.id = 'roomBtn'; $('startBtn').after(rb);
  const p = document.createElement('div'); p.className = 'panel'; p.id = 'pRoom'; p.hidden = true;
  p.innerHTML = `<h1 data-mt="roomH"></h1>
<p class="roomMsg" id="roomMsg"></p>
<div class="roomBox" id="roomEntry">
  <button class="btn red" id="roomCreate" data-mt="roomCreate"></button>
  <div class="roomJoinRow"><input id="roomCodeIn" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn" id="roomJoin" data-mt="roomJoin"></button></div>
  <p class="roomNote" data-mt="roomNote"></p>
</div>
<div class="roomBox" id="roomLobby" hidden>
  <div class="roomCodeBox"><span data-mt="roomCodeLbl"></span><b id="roomCode">----</b></div>
  <div class="roomResult" id="roomResult" hidden></div>
  <div class="roleRow"><button class="btn" id="roleGirl"></button><button class="btn" id="roleOji"></button></div>
  <div class="sensBox"><label><span data-mt="spdLabel"></span> <b id="spdVal">3</b><small>/5</small></label>
    <div class="sensRow"><button class="spdBtn" id="spdDown" aria-label="-">−</button><input type="range" id="spdIn" min="1" max="5" step="1" value="3"><button class="spdBtn" id="spdUp" aria-label="+">＋</button></div>
    <p class="roomNote" data-mt="spdNote"></p></div>
  <ul class="roomList" id="roomList"></ul>
  <button class="btn red" id="roomStart" data-mt="roomStart"></button>
  <p class="roomNote" id="roomWait"></p>
</div>
<button class="btn ghost" id="roomLeave" data-mt="roomLeave"></button>`;
  $('pTitle').after(p);
  const hud = document.createElement('div'); hud.id = 'matchHud'; hud.hidden = true; $('map').before(hud);
  panels.room = 'pRoom';
  roomLang();
  rb.addEventListener('click', () => {
    initAudio(); showPanel('room'); showEntry(); roomMsg('');
    if (window.claude) { $('roomEntry').hidden = true; roomMsg(mt('noNet'), true); } // claude.ai のページでは WebRTC が使えない
  });
  $('roomCreate').addEventListener('click', createRoom);
  $('roomJoin').addEventListener('click', () => joinRoom($('roomCodeIn').value));
  $('roomCodeIn').addEventListener('keydown', e => { if (e.key === 'Enter') joinRoom($('roomCodeIn').value); });
  $('roomCodeIn').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); });
  $('roleGirl').addEventListener('click', () => sendHost({ t: 'role', r: 'girl' }));
  $('roleOji').addEventListener('click', () => sendHost({ t: 'role', r: 'oji' }));
  const setSpd = v => sendHost({ t: 'spd', v: Math.max(1, Math.min(5, v)) });
  $('spdDown').addEventListener('click', () => setSpd(match.spd - 1));
  $('spdUp').addEventListener('click', () => setSpd(match.spd + 1));
  $('spdIn').addEventListener('change', e => setSpd(+e.target.value));
  $('roomStart').addEventListener('click', hostStart);
  $('roomLeave').addEventListener('click', leaveRoom);
  // 対戦はクリックなしで始まるので、マウスのロックは画面をクリックしたときにかける
  $('view').addEventListener('click', () => { if (match.started && state === 'playing' && !document.pointerLockElement) lockPointer(); });
}
function roomLang() {
  const p = $('pRoom'); if (!p) return;
  p.querySelectorAll('[data-mt]').forEach(el => { el.textContent = mt(el.dataset.mt); });
  $('roomCodeIn').placeholder = mt('codePh');
  $('roomBtn').textContent = mt('roomBtn');
  renderLobby();
}
function roomMsg(text, err) { const el = $('roomMsg'); if (!el) return; el.textContent = text; el.classList.toggle('err', !!err); }
function showEntry() { $('roomEntry').hidden = false; $('roomLobby').hidden = true; }
function showLobby() { $('roomEntry').hidden = true; $('roomLobby').hidden = false; }
function renderLobby() {
  if (!$('roomList')) return;
  const L = match.lobby, cnt = r => L.filter(p => p.role === r).length, me = L.find(p => p.id === match.myId);
  $('roomCode').textContent = match.code || '----';
  $('roleGirl').textContent = mt('roleGirl', { n: cnt('girl'), m: MATCH_MAX.girl });
  $('roleOji').textContent = mt('roleOji', { n: cnt('oji'), m: MATCH_MAX.oji });
  $('roleGirl').classList.toggle('sel', me?.role === 'girl');
  $('roleOji').classList.toggle('sel', me?.role === 'oji');
  const v = me ? me.spd : 3; $('spdVal').textContent = v; $('spdIn').value = v;
  $('roomList').innerHTML = L.map((p, i) => `<li class="r-${p.role === 'oji' ? 'oji' : 'girl'}"><span>${esc(p.name)}${i === 0 ? ' ' + esc(mt('host')) : ''}${p.id === match.myId ? ' ' + esc(mt('you')) : ''}</span><span>${esc(mt(p.role === 'oji' ? 'roleOjiS' : 'roleGirlS'))}・${esc(mt('spdS', { v: p.spd }))}</span></li>`).join('');
  const ok = cnt('girl') >= 1 && cnt('oji') >= 1;
  $('roomStart').hidden = !match.host; $('roomStart').disabled = !ok;
  $('roomWait').textContent = match.host ? (ok ? '' : mt('needBoth')) : mt('waitHost');
}

// ----- 通信 -----
function loadPeer() {
  return new Promise((res, rej) => {
    if (window.Peer) return res();
    const s = document.createElement('script');
    s.src = PEER_URL; s.onload = () => res(); s.onerror = () => rej(new Error('load'));
    document.head.appendChild(s);
  });
}
const cleanName = n => String(n || '').trim().slice(0, 12) || T('noname');
async function createRoom() {
  saveName(); initAudio(); leaveNet();
  const gen = ++match.gen; match.on = true;
  roomMsg(mt('connecting'));
  try { await loadPeer(); } catch (e) { roomMsg(mt('loadFail'), true); return; }
  if (gen !== match.gen) return;
  const tryOpen = n => {
    const code = Array.from({ length: 4 }, () => ROOM_CHARS[Math.random() * ROOM_CHARS.length | 0]).join('');
    const p = new Peer(ROOM_PREFIX + code); match.peer = p;
    p.on('open', id => {
      if (gen !== match.gen) return;
      match.host = true; match.myId = id; match.code = code;
      match.lobby = [{ id, name: currentName(), role: 'girl', spd: 3 }]; match.role = 'girl'; match.spd = 3;
      roomMsg(''); showLobby(); $('roomResult').hidden = true; renderLobby();
    });
    p.on('connection', c => { if (gen === match.gen) hostAccept(c, gen); });
    p.on('error', e => {
      if (gen !== match.gen) return;
      if (e.type === 'unavailable-id' && n < 4) { p.destroy(); tryOpen(n + 1); } // コードがかぶったら作り直す
      else if (!match.started) roomMsg(mt('netFail', { e: e.type }), true);
    });
    p.on('disconnected', () => { try { if (gen === match.gen) p.reconnect(); } catch (e) {} }); // 呼び出し用のサーバーと切れても、つながっている相手とはそのまま
  };
  tryOpen(0);
}
async function joinRoom(raw) {
  const code = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 4) { roomMsg(mt('needCode'), true); $('roomCodeIn').focus(); return; }
  saveName(); initAudio(); leaveNet();
  const gen = ++match.gen; match.on = true;
  roomMsg(mt('connecting'));
  try { await loadPeer(); } catch (e) { roomMsg(mt('loadFail'), true); return; }
  if (gen !== match.gen) return;
  const p = new Peer(); match.peer = p;
  p.on('open', id => {
    if (gen !== match.gen) return;
    match.myId = id; match.code = code;
    const c = p.connect(ROOM_PREFIX + code, { reliable: true }); match.conn = c;
    const timer = setTimeout(() => { if (gen === match.gen && !match.lobby.length) roomMsg(mt('netFail', { e: 'timeout' }), true); }, 12000);
    c.on('open', () => { clearTimeout(timer); c.send({ t: 'hello', name: currentName() }); });
    c.on('data', d => { if (gen === match.gen) onMsg(d); });
    const lost = () => {
      if (gen !== match.gen) return;
      endLocalMatch(); leaveNet(); match.on = true;
      showPanel('room'); showEntry(); roomMsg(mt('hostLeft'), true);
    };
    c.on('close', lost); c.on('error', lost);
  });
  p.on('error', e => { if (gen === match.gen) roomMsg(e.type === 'peer-unavailable' ? mt('notFound') : mt('netFail', { e: e.type }), true); });
}
function leaveNet() {
  match.gen++;
  if (match.conn) { try { match.conn.close(); } catch (e) {} }
  for (const c of match.conns.values()) { try { c.close(); } catch (e) {} }
  if (match.peer) { try { match.peer.destroy(); } catch (e) {} }
  match.peer = match.conn = null; match.conns = new Map(); match.host = false;
  match.lobby = []; match.myId = ''; match.code = ''; match.states = new Map();
}
function leaveRoom() {
  leaveNet(); endLocalMatch(); match.on = false;
  newGame(); camera.position.set(player.x, EYE, player.z); camera.rotation.set(0, player.yaw, 0);
  showPanel('title');
}
// 自分 → ホスト（自分がホストならその場で処理）
function sendHost(m) {
  if (match.host) hostMsg(match.myId, m, null);
  else if (match.conn && match.conn.open) { try { match.conn.send(m); } catch (e) {} }
}
// ホスト → 全員（bcast は自分にも届ける。bcastNet は相手だけ）
function bcastNet(m) { for (const c of match.conns.values()) { try { if (c.open) c.send(m); } catch (e) {} } }
function bcast(m) { bcastNet(m); onMsg(m); }
function sendTo(id, m) { if (id === match.myId) onMsg(m); else { const c = match.conns.get(id); try { if (c?.open) c.send(m); } catch (e) {} } }
const bcastLobby = () => bcast({ t: 'lobby', code: match.code, players: match.lobby });

// ----- ホストの仕事 -----
function hostAccept(c, gen) {
  c.on('data', d => { if (gen === match.gen) hostMsg(c.peer, d, c); });
  const lost = () => { if (gen !== match.gen || match.conns.get(c.peer) !== c) return; match.conns.delete(c.peer); dropPlayer(c.peer); };
  c.on('close', lost); c.on('error', lost);
}
function hostMsg(id, m, c) {
  if (!m || typeof m !== 'object') return;
  const me = match.lobby.find(p => p.id === id), cnt = r => match.lobby.filter(p => p.role === r).length;
  if (m.t === 'hello') {
    if (me || !c) return;
    const role = cnt('girl') < MATCH_MAX.girl ? 'girl' : cnt('oji') < MATCH_MAX.oji ? 'oji' : null;
    if (match.started || !role) { c.send({ t: 'full' }); setTimeout(() => { try { c.close(); } catch (e) {} }, 800); return; }
    match.conns.set(id, c);
    match.lobby.push({ id, name: cleanName(m.name), role, spd: 3 });
    bcastLobby();
  } else if (m.t === 'role') {
    if (!me || match.started || (m.r !== 'girl' && m.r !== 'oji') || me.role === m.r) return;
    if (cnt(m.r) >= MATCH_MAX[m.r]) { sendTo(id, { t: 'roleFull' }); return; }
    me.role = m.r; bcastLobby();
  } else if (m.t === 'spd') {
    if (!me || match.started) return;
    me.spd = Math.max(1, Math.min(5, Math.round(+m.v) || 3)); bcastLobby();
  } else if (m.t === 'st') {
    if (!me || !match.started || ![m.x, m.z, m.y].every(Number.isFinite)) return;
    match.states.set(id, { x: m.x, z: m.z, yaw: m.y, f: m.f | 0, h: Number.isInteger(m.h) ? m.h : -1 });
  } else if (m.t === 'catch') { // おじさん役が女の子にさわった（ホストの知っている位置でも近いか確かめる）
    const g = match.lobby.find(p => p.id === m.g), sg = match.states.get(m.g), so = match.states.get(id);
    if (!me || me.role !== 'oji' || !g || g.role !== 'girl' || match.caught.has(g.id) || !match.started || match.ended || mNow() < MATCH_OJI_WAIT) return;
    if (sg && so && sg.h < 0 && Math.hypot(sg.x - so.x, sg.z - so.z) < 3) markCaught(g.id, id);
  } else if (m.t === 'open') { // おじさん役がドアを開けた：中に隠れている女の子はつかまる
    if (!me || me.role !== 'oji' || !match.started || match.ended || mNow() < MATCH_OJI_WAIT) return;
    const found = match.lobby.filter(p => p.role === 'girl' && !match.caught.has(p.id) && match.states.get(p.id)?.h === m.d);
    if (found.length) found.forEach(p => markCaught(p.id, id)); else sendTo(id, { t: 'empty' });
  }
}
function dropPlayer(id) {
  const i = match.lobby.findIndex(p => p.id === id); if (i < 0) return;
  match.lobby.splice(i, 1); match.states.delete(id);
  if (match.started) bcast({ t: 'left', id });
  bcastLobby();
}
function hostStart() {
  if (!match.host || match.started) return;
  const cnt = r => match.lobby.filter(p => p.role === r).length;
  if (!cnt('girl') || !cnt('oji')) return;
  match.caught = new Set(); match.ended = false;
  bcast({ t: 'start', seed: Math.random() * 2 ** 31 | 0, players: match.lobby });
}
function markCaught(g, by) { match.caught.add(g); bcast({ t: 'caught', g, by }); }
// 通信は画面の描画（requestAnimationFrame）と別のタイマーで動かす。ホストの画面が裏に回っても、判定と終わりの合図が止まらないように
const mNow = () => performance.now() / 1000 - match.t0;
function netTick() {
  if (!match.started) return;
  match.t = mNow();
  sendHost({ t: 'st', x: Math.round(player.x * 100) / 100, z: Math.round(player.z * 100) / 100, y: Math.round(player.yaw * 100) / 100,
             f: (player.moving ? 1 : 0) | (player.dashing ? 2 : 0), h: player.hidden ? doors.indexOf(player.hidden) : -1 });
  if (match.host) hostTick();
}
function hostTick() {
  { // みんなの位置をまとめて配る
    const a = [];
    for (const [id, s] of match.states) a.push([id, s.x, s.z, s.yaw, (s.f & 3) | (match.caught.has(id) ? 0 : 4), s.h]);
    bcastNet({ t: 's', a }); applyStates(a);
  }
  if (match.ended || mNow() < 0) return;
  const girls = match.lobby.filter(p => p.role === 'girl'), nOji = match.lobby.filter(p => p.role === 'oji').length;
  const alive = girls.filter(p => !match.caught.has(p.id)).length;
  const win = !girls.length || !alive ? 'oji' : (mNow() >= MATCH_TIME || !nOji) ? 'girl' : null;
  if (win) { match.ended = true; bcast({ t: 'end', win }); }
}

// ----- みんなの受け取り -----
function onMsg(m) {
  if (!m || typeof m !== 'object') return;
  if (m.t === 'lobby') {
    match.lobby = Array.isArray(m.players) ? m.players : []; match.code = m.code || match.code;
    const me = match.lobby.find(p => p.id === match.myId);
    if (me) { match.role = me.role; match.spd = me.spd; }
    if (!match.started) { roomMsg(''); showLobby(); }
    renderLobby();
  } else if (m.t === 'full') { leaveNet(); match.on = true; showEntry(); roomMsg(mt('full'), true); }
  else if (m.t === 'roleFull') roomMsg(mt('roleFull'), true);
  else if (m.t === 'start') startMatch(m);
  else if (m.t === 's') { if (match.started) applyStates(m.a); }
  else if (m.t === 'caught') onCaught(m.g);
  else if (m.t === 'left') { const a = match.actors.get(m.id); if (a) { toast(mt('leftP', { name: a.name })); removeActor(m.id); } }
  else if (m.t === 'empty') toast(mt('empty'));
  else if (m.t === 'end') endMatch(m);
}
function applyStates(arr) {
  if (!Array.isArray(arr)) return;
  for (const r of arr) {
    if (!Array.isArray(r) || r[0] === match.myId) continue;
    const a = match.actors.get(r[0]); if (!a || ![r[1], r[2], r[3]].every(Number.isFinite)) continue;
    a.tx = r[1]; a.tz = r[2]; a.tyaw = r[3]; a.moving = !!(r[4] & 1); a.dash = !!(r[4] & 2); a.hid = r[5];
    if (!(r[4] & 4)) a.alive = false;
  }
}
function onCaught(g) {
  match.caught.add(g);
  if (g === match.myId) {
    match.dead = true;
    if (player.hidden) { const d = player.hidden; player.hidden = null; player.x = d.x; player.z = d.z; locker.visible = false; }
    toast(mt('caughtMe')); toastTimer = 3.5; thud(0.9, 60);
  } else {
    const a = match.actors.get(g);
    if (a) { a.alive = false; toast(mt('caughtP', { name: a.name })); thud(0.5, 70); }
  }
}

// ----- 対戦の始まりと終わり -----
function withSeed(seed, fn) { // 決まった種で Math.random を置きかえて fn を実行（全員が同じ迷路・ドアになる）
  let a = seed >>> 0; const r = Math.random;
  Math.random = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  try { fn(); } finally { Math.random = r; }
}
function nearestOpen(cx, cz) {
  for (let r = 0; r < 8; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
    const x = cx + dx, z = cz + dz;
    if (x > 0 && z > 0 && x < G - 1 && z < G - 1 && grid[z][x] === 0) return [x, z];
  }
  return [MID, MID];
}
function matchSpawns(players) { // 女の子は中央ホール、おじさんは向かい合う2つの棟のエレベーターホール
  const hall = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]];
  let gi = 0, oi = 0;
  return players.map(p => {
    let cx, cz, yaw;
    if (p.role === 'oji') { const [rx, rz] = RINGS[[0, 3][oi++ % 2]]; [cx, cz] = nearestOpen(rx + 2, rz); yaw = Math.atan2(cx - MID, cz - MID); }
    else { const [dx, dz] = hall[gi++ % hall.length]; [cx, cz] = nearestOpen(MID + dx, MID + dz); yaw = dx || dz ? Math.atan2(MID - cx, MID - cz) : 0; }
    return { x: (cx + .5) * S, z: (cz + .5) * S, yaw };
  });
}
function startMatch(m) {
  const players = Array.isArray(m.players) ? m.players : [], me = players.find(p => p.id === match.myId);
  if (!me) return;
  match.lobby = players; match.role = me.role; match.spd = me.spd;
  withSeed(m.seed >>> 0, genMaze);
  clearOjis(); clearItems(); removeActors(); marks.clear();
  hs = null; inv.smoke = inv.trap = inv.stun = inv.key = inv.radio = 0; speedStacks = 0; smokeUntil = 0; safeUntil = 0;
  player.hidden = null; locker.visible = false; player.stamina = 1; player.pitch = 0;
  match.dead = false; match.caught = new Set(); match.ended = false;
  const sp = matchSpawns(players);
  let gi = 0;
  players.forEach((p, i) => {
    const col = GIRL_COLORS[(p.role === 'oji' ? 0 : gi++) % GIRL_COLORS.length];
    if (p.id === match.myId) { player.x = sp[i].x; player.z = sp[i].z; player.yaw = sp[i].yaw; }
    else addActor(p, sp[i], col);
  });
  match.states = new Map(players.map((p, i) => [p.id, { x: sp[i].x, z: sp[i].z, yaw: sp[i].yaw, f: 0, h: -1 }]));
  clearFrags(); mapRevealed.fill(true); mapUnlocked = true; updateMapLock(); // 対戦はマップ全部が見える
  gameT = 0; elapsed = 0; match.t0 = performance.now() / 1000 + MATCH_COUNT; match.t = -MATCH_COUNT; match.started = true;
  clearInterval(match.timer); match.timer = setInterval(netTick, 1000 / NET_HZ);
  document.body.classList.add('match'); $('matchHud').hidden = false; $('roomResult').hidden = true;
  camera.position.set(player.x, eyeH(), player.z); camera.rotation.set(0, player.yaw, 0);
  play();
}
function endLocalMatch() {
  clearInterval(match.timer); match.started = false; removeActors(); marks.clear();
  document.body.classList.remove('match');
  if ($('matchHud')) $('matchHud').hidden = true;
  player.hidden = null; if (locker) locker.visible = false; match.dead = false;
  $('notice').style.opacity = 0; $('warn').style.opacity = 0;
}
function endMatch(m) {
  endLocalMatch();
  showPanel('room'); showLobby(); roomMsg('');
  const r = $('roomResult'); r.hidden = false; r.textContent = m.win === 'oji' ? mt('winOji') : mt('winGirl');
  renderLobby();
  thud(0.8, 50);
}

// ----- ほかのプレイヤーの体 -----
function makeGirl(color) {
  const M = c => new THREE.MeshLambertMaterial({ color: c });
  const skin = M(0xf1d2bd), hairM = M(0x2b1d17), dress = M(color), white = M(0xf2f2f2), shoeM = M(0x40302a), eyeM = M(0x111111);
  const cap = (r, l, mat) => new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 10), mat);
  const ball = (r, mat) => new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat);
  const root = new THREE.Group(), body = new THREE.Group(); body.position.y = 0.74; root.add(body);
  const legs = [], arms = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.07, 0, 0); body.add(hip);
    const leg = cap(0.05, 0.5, skin); leg.position.y = -0.33; hip.add(leg);
    const sock = cap(0.053, 0.12, white); sock.position.y = -0.6; hip.add(sock);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.18), shoeM); shoe.position.set(0, -0.71, 0.03); hip.add(shoe);
    legs.push(hip);
  }
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.27, 0.32, 16), dress); skirt.position.y = 0.04; body.add(skirt);
  const torso = cap(0.13, 0.22, dress); torso.position.y = 0.33; body.add(torso);
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.17, 0.43, 0); body.add(sh);
    const arm = cap(0.035, 0.36, skin); arm.position.y = -0.2; sh.add(arm);
    arms.push(sh);
  }
  const head = ball(0.13, skin); head.position.y = 0.66; body.add(head);
  const hair = ball(0.14, hairM); hair.position.set(0, 0.69, -0.03); body.add(hair);
  const bang = ball(0.12, hairM); bang.scale.set(1.05, 0.45, 0.6); bang.position.set(0, 0.76, 0.06); body.add(bang);
  const tail = ball(0.07, hairM); tail.scale.set(0.8, 1.5, 0.8); tail.position.set(0, 0.6, -0.17); body.add(tail);
  for (const s of [-1, 1]) { const e = ball(0.018, eyeM); e.position.set(s * 0.045, 0.67, 0.12); body.add(e); }
  scene.add(root);
  return { root, legs, arms };
}
function poseGirl(a) {
  const m = a.model, sw = Math.sin(a.phase), mv = a.moving;
  m.root.position.set(a.x, mv ? Math.abs(sw) * 0.03 : 0, a.z);
  m.root.rotation.y = a.heading;
  m.legs.forEach((L, i) => { L.rotation.x = mv ? (i ? -sw : sw) * (a.dash ? 0.8 : 0.5) : 0; });
  m.arms.forEach((A, i) => { A.rotation.x = mv ? (i ? sw : -sw) * (a.dash ? 0.9 : 0.5) : 0; });
}
function nameTag(text, color) { // 頭の上の名前（同じチームだけ）
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d'); g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(text, 128, 32); g.fillStyle = color; g.fillText(text, 128, 32);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
  sp.scale.set(1.0, 0.25, 1); return sp;
}
function addActor(p, sp, col) {
  const girl = p.role !== 'oji';
  const model = girl ? makeGirl(col) : makeOji();
  if ((girl ? 'girl' : 'oji') === match.role) { const tag = nameTag(p.name, girl ? '#ffb3cf' : '#ff9a9a'); tag.position.y = girl ? 1.78 : 2.05; model.root.add(tag); }
  match.actors.set(p.id, { id: p.id, name: p.name, girl, model, x: sp.x, z: sp.z, tx: sp.x, tz: sp.z, tyaw: sp.yaw, heading: sp.yaw + Math.PI,
    phase: Math.random() * 6, lastStep: 0, moving: false, dash: false, alive: true, hid: -1, mode: 'wander', stunUntil: 0, catchAt: -9 });
}
function removeActor(id) { const a = match.actors.get(id); if (a) { scene.remove(a.model.root); match.actors.delete(id); marks.delete(a); } }
function removeActors() { for (const id of [...match.actors.keys()]) removeActor(id); }
function drawMatchDots(g, k) { // マップには同じチームの仲間だけ出す
  for (const a of match.actors.values()) {
    if (!a.alive || (a.girl ? 'girl' : 'oji') !== match.role) continue;
    g.fillStyle = a.girl ? '#ff8fb8' : '#ff4a4a'; g.lineWidth = 2; g.strokeStyle = '#fff';
    g.beginPath(); g.arc(a.x * k, a.z * k, 8, 0, Math.PI * 2); g.fill(); g.stroke();
  }
}
function openDoor() { // おじさん役：目の前のドアを開ける
  if (!nearDoor || match.t < MATCH_OJI_WAIT) return;
  SFX.click(ac ? ac.currentTime + 0.01 : 0, 0.4); thud(0.4, 140);
  sendHost({ t: 'open', d: doors.indexOf(nearDoor) });
}

// ----- 対戦中の毎フレーム -----
function updateMatch(dt) {
  const playing = state === 'playing';
  match.t = mNow(); gameT += dt; // 残り時間は本当の時間で数える（重い端末でずれないように）
  if (playing) updatePlayer(dt);
  const k = Math.min(1, dt * 12);
  let nearOji = Infinity;
  for (const a of match.actors.values()) {
    a.x += (a.tx - a.x) * k; a.z += (a.tz - a.z) * k;
    a.heading += wrapAngle(a.tyaw + Math.PI - a.heading) * k;
    const visible = a.alive && a.hid < 0;
    a.model.root.visible = visible;
    a.mode = a.dash ? 'chase' : 'wander';
    const dist = Math.hypot(camera.position.x - a.x, camera.position.z - a.z);
    if (a.moving && visible) {
      a.phase += dt * (a.dash ? 18 : 10.5);
      const step = Math.floor(a.phase / Math.PI);
      if (step !== a.lastStep) {
        a.lastStep = step;
        if (match.role === 'girl' && !a.girl) ojiStep(a, dist);                                   // 女の子にはおじさんの足音
        else if (match.role === 'oji' && a.girl) ojiStep(a, dist, a.dash ? HEAR_DASH : HEAR_WALK); // おじさんには女の子の足音（走ると9m、歩くと2.5m）
      }
    }
    if (a.girl) poseGirl(a); else poseOji(a, gameT, a.moving, a.dash);
    if (!a.girl && a.alive) nearOji = Math.min(nearOji, dist);
    // おじさん役：女の子にさわったら「つかまえた」をホストへ
    if (match.role === 'oji' && a.girl && visible && match.t >= MATCH_OJI_WAIT && dist < CATCH_DIST + 0.2 && a.catchAt < match.t - 1) {
      a.catchAt = match.t; sendHost({ t: 'catch', g: a.id });
    }
  }
  if (!playing) return;
  // 上の表示（役・残り時間・逃げている人数）
  const left = Math.max(0, MATCH_TIME - Math.max(0, match.t));
  const girls = match.lobby.filter(p => p.role !== 'oji'), alive = girls.filter(p => !match.caught.has(p.id)).length;
  const role = match.role === 'oji' ? mt('hudOji') : match.dead ? mt('hudDead') : mt('hudGirl');
  const html = `${esc(role)}　${esc(mt('hudLeft'))} <b>${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}</b>　${esc(mt('hudAlive', { a: alive, n: girls.length }))}`;
  if ($('matchHud').innerHTML !== html) $('matchHud').innerHTML = html;
  // カウントダウンとおじさんの待ち時間
  const nt = $('notice');
  const ntext = match.t < 0 ? String(Math.ceil(-match.t)) : match.t < 1.2 ? mt('go') : match.t < MATCH_OJI_WAIT ? mt('ojiWait', { s: Math.ceil(MATCH_OJI_WAIT - match.t) }) : '';
  if (nt.textContent !== ntext && ntext) nt.textContent = ntext;
  nt.style.opacity = ntext ? 1 : 0;
  // ドアの案内（女の子＝隠れる、おじさん＝開ける）
  nearDoor = player.hidden || match.dead ? null : findNearDoor();
  const pr = $('prompt'), hb = $('hideBtn'), key = isTouch ? '' : 'E: ';
  if (match.role === 'oji') {
    const can = nearDoor && match.t >= MATCH_OJI_WAIT;
    pr.textContent = can ? key + mt('promptOpen') : ''; hb.textContent = mt('openBtn'); hb.hidden = !can;
  } else {
    if (player.hidden) { pr.textContent = key + T('promptOut'); hb.textContent = T('out'); }
    else if (nearDoor) { pr.textContent = key + T('promptIn') + T(nearDoor.win ? 'winYes' : 'winNo'); hb.textContent = T('hide'); }
    else pr.textContent = '';
    hb.hidden = !(player.hidden || nearDoor);
  }
  pr.style.opacity = pr.textContent ? 1 : 0;
  // 女の子：おじさんが近いと画面のふちが赤く・心臓の音
  const near = match.role === 'girl' && !match.dead ? Math.max(0, 1 - nearOji / WARN_DIST) : 0;
  $('warn').textContent = near > 0 ? T(player.hidden ? 'warnHidden' : 'warnNear') : '';
  $('warn').style.opacity = near > 0 ? 1 : 0;
  $('vignette').style.boxShadow = `inset 0 0 ${140 + near * 160}px rgba(120,0,0,${0.35 + near * 0.5})`;
  beatTimer -= dt;
  if (near > 0 && beatTimer <= 0) { beatTimer = 0.95 - near * 0.55; thud(0.35 * near, 55); setTimeout(() => thud(0.25 * near, 50), 140); }
  const stb = $('stamina').firstElementChild;
  stb.style.width = (player.stamina * 100) + '%';
  stb.style.background = player.stamina < 0.2 ? '#d23b3b' : '#3fbf7f';
  const an = areaName(player.x, player.z);
  if ($('area').textContent !== an) $('area').textContent = an;
  toastTimer -= dt; $('toast').style.opacity = toastTimer > 0 ? 1 : 0;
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
      setupRoomUI();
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
// 言語が変わったら、絵の中の文字・ランキング・場所の名前を描き直す
addEventListener('langchange', () => {
  if (inited) { drawItemLabels(); drawBubbles(); }
  Rank.render();
  if ($('area')) $('area').textContent = '';
  if (inited) { updateMapLock(); roomLang(); }
  setTouchDash(touchDash);
});
})();
