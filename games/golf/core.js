// Golf Duel（仮）の中身：コースづくり・ボールの物理・AI の狙い方（上から見た版。12/9 夜に横から見た版から作り替え）
// 画面には触らない（テストしやすいように golf.js と分けている）。単位はメートル・秒
// 座標：x＝右、y＝奥（ティーからカップへ向かう方向）、z＝高さ
(() => {
'use strict';

// ===== 乱数（種が同じなら同じ並び。ルーム対戦で2台が同じコースを作るため） =====
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(str, seed = 0x811c9dc5) {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}

// ===== 地面の種類 =====
// e：はね返り　f：着地で残る横の勢い　mu：転がりのブレーキ（m/s²）
const SURF = {
  tee:     { e: .35, f: .70, mu: 2.4 },
  fairway: { e: .35, f: .70, mu: 2.4 },
  rough:   { e: .22, f: .45, mu: 6 },
  sand:    { e: .04, f: .12, mu: 16 },
  green:   { e: .28, f: .80, mu: 0.9 },
  water:   { e: 0, f: 0, mu: 99 },
  oob:     { e: .2, f: .4, mu: 8 },
};
// v：最大の初速（m/s）　lift：打ち出しの角度（度）　roll：地面を転がす（パター）
const CLUBS = {
  wood:   { v: 58, lift: 15 },
  iron:   { v: 40, lift: 30 },
  putter: { v: 9, lift: 0, roll: true },
};
const CLUB_ORDER = ['wood', 'iron', 'putter'];
// 打つ場所による強さの割合（バンカー・ラフからは飛ばない）
function lieMul(surf, club) {
  if (club === 'putter') return surf === 'green' ? 1 : surf === 'sand' ? 0.4 : surf === 'rough' ? 0.7 : 1;
  return surf === 'sand' ? 0.55 : surf === 'rough' ? 0.85 : 1;
}

// ===== コース（1ホール）をつくる =====
// フェアウェイは曲がった帯（中心線 cx(y)・半分の幅 fw(y)）、グリーンは円、バンカー・池は楕円
function makeHole(seed, par) {
  const R = rng(seed);
  const len = par === 3 ? 120 + R() * 55 : par === 4 ? 230 + R() * 80 : 340 + R() * 70;
  const L = Math.round(len);
  // 中心線：ティー（y=0）で x=0。ドッグレッグ（左右の曲がり）をサイン波で
  const bend = (R() - 0.5) * (par === 3 ? 30 : 70);
  const ph = R() * Math.PI;
  const wav = 0.6 + R() * 0.8;
  const cxRaw = (y) => bend * (Math.sin(ph + wav * Math.PI * y / L) - Math.sin(ph));
  const fw0 = par === 3 ? 9 + R() * 3 : 12 + R() * 5;
  const C = {
    par, L, seed,
    tee: { x: 0, y: 4 },
    cup: { x: cxRaw(L), y: L },
    greenR: 12 + R() * 4,
    obW: 48,
    yMin: -18, yMax: L + 32,
    bunkers: [], waters: [],
    cx: cxRaw,
    fw: (y) => fw0 * (0.85 + 0.25 * Math.sin(y / 37 + ph)),
  };
  const gc = { x: C.cup.x + (R() - 0.5) * 6, y: L + (R() - 0.3) * 6 }; // グリーンの中心（カップと少しずらす）
  C.green = gc;

  const farFrom = (x, y, r) => Math.hypot(x - C.tee.x, y - C.tee.y) > 28 + r && Math.hypot(x - gc.x, y - gc.y) > C.greenR + r + 2;
  // 池
  const wantWater = par === 3 ? R() < 0.5 : R() < 0.65;
  if (wantWater) {
    for (let t = 0; t < 20; t++) {
      const cross = par === 3 || R() < 0.5; // フェアウェイを横切る池か、横にある池か
      const y = par === 3 ? 35 + R() * (L - 75) : L * (0.3 + R() * 0.35);
      const a = cross ? C.fw(y) + 6 + R() * 10 : 6 + R() * 8, b = cross ? 5 + R() * 7 : 10 + R() * 14;
      const x = cross ? C.cx(y) + (R() - 0.5) * 8 : C.cx(y) + (R() < 0.5 ? -1 : 1) * (C.fw(y) + a * 0.6);
      if (!farFrom(x, y, Math.max(a, b))) continue;
      C.waters.push({ x, y, a, b, r: (R() - 0.5) * 0.5 });
      break;
    }
  }
  // バンカー：グリーンのまわりに1〜2、フェアウェイのわきに0〜2
  const gN = 1 + (R() < 0.6 ? 1 : 0);
  for (let k = 0; k < gN; k++) {
    const an = -Math.PI / 2 + (R() - 0.5) * 2.4; // 手前側が多い
    const d = C.greenR + 1.5;
    C.bunkers.push({ x: gc.x + Math.cos(an) * d, y: gc.y + Math.sin(an) * d, a: 4 + R() * 3, b: 2.5 + R() * 1.5, r: an + Math.PI / 2 });
  }
  const fN = par === 3 ? 0 : Math.floor(R() * 3);
  for (let k = 0; k < fN; k++) {
    const y = L * (0.4 + R() * 0.4), side = R() < 0.5 ? -1 : 1;
    const x = C.cx(y) + side * (C.fw(y) - 1 + R() * 3);
    if (!farFrom(x, y, 6)) continue;
    C.bunkers.push({ x, y, a: 3 + R() * 2.5, b: 6 + R() * 5, r: (R() - 0.5) * 0.4 });
  }
  // 風（向きと強さ）
  const ws = Math.round(R() * (par === 3 ? 5 : 7) * 2) / 2, wa = R() * Math.PI * 2;
  C.wind = { x: Math.cos(wa) * ws, y: Math.sin(wa) * ws, s: ws };
  return C;
}
function inEll(e, x, y) {
  const dx = x - e.x, dy = y - e.y, c = Math.cos(e.r), s = Math.sin(e.r);
  const u = (dx * c + dy * s) / e.a, v = (-dx * s + dy * c) / e.b;
  return u * u + v * v <= 1;
}
function surfAt(C, x, y) {
  if (y < C.yMin || y > C.yMax) return 'oob';
  const cy = Math.min(Math.max(y, 0), C.L);
  const off = Math.abs(x - C.cx(cy));
  if (off > C.obW) return 'oob';
  for (const w of C.waters) if (inEll(w, x, y)) return 'water';
  for (const b of C.bunkers) if (inEll(b, x, y)) return 'sand';
  if (Math.hypot(x - C.green.x, y - C.green.y) <= C.greenR) return 'green';
  if (Math.abs(x - C.tee.x) <= 4 && y >= -2 && y <= 8) return 'tee';
  if (y >= 22 && y <= C.L && off <= C.fw(y)) return 'fairway';
  return 'rough';
}

// ===== ボールの物理 =====
// shot：{ club, ang（ラジアン。0＝右、π/2＝奥）, pow（0〜1） }　wind：{x,y}（null なら無風）
// 返り値：{ x, y, st：'rest'｜'holed'｜'water'｜'oob', pts：通った点 [x,y,z,...]（rec のとき。1/60 秒ごと） }
const G = 9.8, K = 0.07, DT = 1 / 120, CUP_SPEED = 2.6, CUP_R = 0.45;
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(ax + dx * t - px, ay + dy * t - py);
}
function simulate(C, from, shot, wind, rec) {
  const cl = CLUBS[shot.club] || CLUBS.iron;
  const sp = cl.v * Math.max(0, Math.min(1, shot.pow)) * lieMul(surfAt(C, from.x, from.y), shot.club);
  const ca = Math.cos(shot.ang), sa = Math.sin(shot.ang);
  const lift = cl.lift * Math.PI / 180;
  let x = from.x, y = from.y, z = 0;
  let vx = sp * Math.cos(lift) * ca, vy = sp * Math.cos(lift) * sa, vz = sp * Math.sin(lift);
  let mode = cl.roll ? 'roll' : 'air', st = 'rest', lipped = false;
  const wx = wind ? wind.x : 0, wy = wind ? wind.y : 0;
  const pts = rec ? [x, y, 0] : null;
  for (let step = 1; step < 120 * 45; step++) {
    if (mode === 'air') {
      vx += -K * (vx - wx) * DT; vy += -K * (vy - wy) * DT; vz += (-G - K * vz) * DT;
      x += vx * DT; y += vy * DT; z += vz * DT;
      if (z <= 0) {
        z = 0;
        if (Math.hypot(x - C.cup.x, y - C.cup.y) < CUP_R * 0.8) { x = C.cup.x; y = C.cup.y; st = 'holed'; break; }
        const s = surfAt(C, x, y);
        if (s === 'water' || s === 'oob') { st = s; break; }
        const su = SURF[s];
        vz = -vz * su.e; vx *= su.f; vy *= su.f;
        if (vz < 1.5) { vz = 0; mode = 'roll'; }
      }
    } else {
      const v = Math.hypot(vx, vy);
      const dec = SURF[surfAt(C, x, y)].mu * DT;
      if (v <= dec) break;
      vx *= (v - dec) / v; vy *= (v - dec) / v;
      const px = x, py = y;
      x += vx * DT; y += vy * DT;
      const s = surfAt(C, x, y);
      if (s === 'water' || s === 'oob') { st = s; break; }
      const dc = segDist(C.cup.x, C.cup.y, px, py, x, y);
      if (dc < CUP_R) {
        if (v < CUP_SPEED) { x = C.cup.x; y = C.cup.y; st = 'holed'; break; }
        if (!lipped) { lipped = true; vx *= 0.8; vy *= 0.8; } // ふちで弾かれて少し遅くなる
      } else if (dc > CUP_R * 2) lipped = false;
    }
    if (rec && step % 2 === 0) pts.push(x, y, z);
  }
  if (rec) pts.push(x, y, 0);
  return { x, y, st, pts };
}

// 打つ前のねらい：最初に地面に落ちる場所（風なし）。パターは止まる場所の目安
function preview(C, from, shot) {
  const cl = CLUBS[shot.club];
  const sp = cl.v * shot.pow * lieMul(surfAt(C, from.x, from.y), shot.club);
  const ca = Math.cos(shot.ang), sa = Math.sin(shot.ang);
  if (cl.roll) {
    const d = sp * sp / (2 * SURF[surfAt(C, from.x, from.y)].mu);
    return { x: from.x + ca * d, y: from.y + sa * d, roll: true };
  }
  const lift = cl.lift * Math.PI / 180;
  let x = from.x, y = from.y, z = 0, vx = sp * Math.cos(lift) * ca, vy = sp * Math.cos(lift) * sa, vz = sp * Math.sin(lift);
  for (let i = 0; i < 120 * 20; i++) {
    vx += -K * vx * DT; vy += -K * vy * DT; vz += (-G - K * vz) * DT;
    x += vx * DT; y += vy * DT; z += vz * DT;
    if (z <= 0) break;
  }
  return { x, y, roll: false };
}

// ===== AI =====
// n：試し打ちの数　wind：風を読むか　sa：狙いの角度のブレ（度）　sp：強さのブレ（割合）
const AI_LEVELS = [
  null,
  { n: 30,  wind: false, sa: 6,   sp: 0.18 },
  { n: 50,  wind: false, sa: 4,   sp: 0.12 },
  { n: 100, wind: true,  sa: 2.5, sp: 0.07 },
  { n: 180, wind: true,  sa: 1.3, sp: 0.04 },
  { n: 360, wind: true,  sa: 0.5, sp: 0.015 },
];
function gauss(R) { let u = 0; for (let i = 0; i < 6; i++) u += R(); return (u - 3) / Math.sqrt(0.5); }
function aiShot(C, ball, level, wind, R = Math.random) {
  const P = AI_LEVELS[level] || AI_LEVELS[3];
  const w = P.wind ? wind : null;
  const dx = C.cup.x - ball.x, dy = C.cup.y - ball.y, dist = Math.hypot(dx, dy), base = Math.atan2(dy, dx);
  const surf = surfAt(C, ball.x, ball.y);
  const cost = (sh) => {
    const r = simulate(C, ball, sh, w, false);
    if (r.st === 'holed') return -20;
    if (r.st === 'water' || r.st === 'oob') return dist + 45;
    let c = Math.hypot(r.x - C.cup.x, r.y - C.cup.y);
    const s = surfAt(C, r.x, r.y);
    if (s === 'sand') c += 12; else if (s === 'rough') c += 5;
    return c;
  };
  const bad = surf === 'sand' || surf === 'rough'; // バンカー・ラフからはパターだと進まない
  const clubs = surf === 'green' ? ['putter'] : dist < 16 ? (bad ? ['iron', 'putter'] : ['putter']) : dist < 40 ? ['putter', 'iron'] : dist < 150 ? ['iron', 'wood'] : ['wood', 'iron'];
  const spread = clubs[0] === 'putter' ? 0.15 : 0.9; // 曲がったコースでは、カップの方向からずらして狙う
  let best = null, bc = Infinity;
  for (let i = 0; i < P.n; i++) {
    const club = clubs[Math.floor(R() * clubs.length)];
    const sh = { club, ang: base + (R() - 0.5) * 2 * spread, pow: 0.05 + R() * 0.95 };
    const c = cost(sh);
    if (c < bc) { bc = c; best = sh; }
  }
  // 一番よかった打ち方のまわりを細かく探す
  for (let i = 0, sc = 1; i < P.n; i++, sc *= 0.985) {
    const sh = { club: best.club, ang: best.ang + (R() - 0.5) * 0.12 * sc, pow: Math.max(0.02, Math.min(1, best.pow + (R() - 0.5) * 0.2 * sc)) };
    const c = cost(sh);
    if (c < bc) { bc = c; best = sh; }
  }
  // 腕前のぶんだけブレる
  return {
    club: best.club,
    ang: best.ang + gauss(R) * P.sa * Math.PI / 180,
    pow: Math.max(0.02, Math.min(1, best.pow * (1 + gauss(R) * P.sp))),
  };
}

// ===== 試合のホール並び =====
function makeMatch(seed, holes) {
  const R = rng(seed ^ 0x5bd1e995);
  const list = [];
  for (let i = 0; i < holes; i++) {
    const r = R();
    const par = r < 0.3 ? 3 : r < 0.75 ? 4 : 5;
    list.push({ par, seed: (hashStr('hole' + i, seed) ^ Math.floor(R() * 4294967296)) >>> 0 });
  }
  return list;
}

window.GolfCore = { rng, hashStr, SURF, CLUBS, CLUB_ORDER, lieMul, makeHole, surfAt, inEll, simulate, preview, aiShot, AI_LEVELS, makeMatch };
})();
