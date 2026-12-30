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
  return surf === 'sand' ? 0.5 : surf === 'rough' ? 0.7 : 1;
}

// ===== コース（1ホール）をつくる =====
// 1ホール 7〜10 打が目安の長いコース。フェアウェイは曲がりくねった帯（中心線 cx(y)）、グリーンは円、バンカー・池は楕円
// 幅は道に直角に測った値を決め、斜めの所では横に q(y) 倍して使う（fw(y)・ob(y) は横に測った半分の幅）
const LEN = { 7: [640, 720], 8: [770, 850], 9: [890, 980] }; // 道のりの長さ（m）
function makeHole(seed, par) {
  const R = rng(seed);
  const between = (a, b) => a + R() * (b - a);
  const S = between(...(LEN[par] || LEN[8]));
  // 中心線：大きな曲がり＋小さなうねり。ティー（y=0）で x=0
  let a1 = between(65, 110); const w1 = between(1.4, 2.4) * Math.PI, p1 = R() * Math.PI * 2;
  let a2 = between(8, 20); const w2 = between(3, 4.5) * Math.PI, p2 = R() * Math.PI * 2;
  const raw = (t) => a1 * Math.sin(p1 + w1 * t) + a2 * Math.sin(p2 + w2 * t);
  // 道のりが S になるように、縦の長さ L を決める
  let L = S;
  for (let k = 0; k < 10; k++) {
    let len = 0, top = 0;
    for (let i = 0; i < 200; i++) { const dx = raw((i + 1) / 200) - raw(i / 200); len += Math.hypot(L / 200, dx); top = Math.max(top, Math.abs(dx) / (L / 200)); }
    L *= S / len;
    if (top > 1.3) { a1 *= 1.3 / top; a2 *= 1.3 / top; } // 曲がりが急すぎると、近道だけで終わってしまう
  }
  L = Math.round(L);
  // 1m ごとの表：中心線 X、道に直角な幅を横幅に直す倍率 Q、カップまでの道のり D
  const X = [], Q = [], D = [];
  for (let y = 0; y <= L; y++) X.push(raw(y / L) - raw(0));
  for (let y = 0; y <= L; y++) { const a = Math.max(0, y - 2), b = Math.min(L, y + 2); Q.push(Math.hypot(1, (X[b] - X[a]) / (b - a))); }
  D[L] = 0;
  for (let y = L - 1; y >= 0; y--) D[y] = D[y + 1] + Math.hypot(1, X[y + 1] - X[y]);
  const at = (T, y) => { const v = Math.min(Math.max(y, 0), L), i = Math.min(L - 1, Math.floor(v)); return T[i] + (T[i + 1] - T[i]) * (v - i); };
  const fw0 = between(13, 17), fp = R() * 6.28;
  const C = {
    par, L, seed, len: Math.round(D[0]),
    tee: { x: 0, y: 4 },
    cup: { x: X[L], y: L },
    greenR: between(12, 16),
    obW: 68,
    yMin: -25, yMax: L + 45,
    bunkers: [], waters: [],
    cx: (y) => at(X, y),
    fw: (y) => fw0 * (0.85 + 0.3 * Math.sin(y / 41 + fp)) * at(Q, y),
    ob: (y) => 68 * at(Q, y),
    rem: (y) => at(D, y),
  };
  // グリーンの中心（カップは真ん中とは限らない）
  const ga = R() * Math.PI * 2, gd = R() * C.greenR * 0.5;
  const gc = C.green = { x: C.cup.x + Math.cos(ga) * gd, y: L + Math.sin(ga) * gd };
  const farFrom = (x, y, r) => Math.hypot(x - C.tee.x, y - C.tee.y) > 28 + r && Math.hypot(x - gc.x, y - gc.y) > C.greenR + r + 3;
  // 道の途中のしかけ：100〜140 m ごとに1か所
  const yOf = (d) => { let y = 0; while (y < L && D[y] > d) y++; return y; }; // カップまでの道のりが d の所
  const dir = (y) => { const a = Math.max(0, y - 3), b = Math.min(L, y + 3); return Math.atan2(b - a, X[b] - X[a]); }; // 道の向き
  let prev = '';
  for (let d = D[0] - between(75, 110); d > 60; d -= between(100, 140)) {
    const y = yOf(d), th = dir(y), nx = Math.sin(th), ny = -Math.cos(th); // n＝道に直角（右）
    const half = C.fw(y) / at(Q, y), side = R() < 0.5 ? -1 : 1;
    const u = R();
    const kind = u < 0.42 && prev !== 'cross' ? 'cross' : u < 0.7 ? 'side' : 'sand';
    prev = kind;
    const put = (list, o, a, b, rot) => {
      const x = X[y] + nx * o, yy = y + ny * o;
      if (farFrom(x, yy, Math.max(a, b))) list.push({ x, y: yy, a, b, r: rot });
    };
    if (kind === 'cross') put(C.waters, between(-6, 6), half + between(8, 22), between(9, 17), th - Math.PI / 2); // 道を横切る池
    else if (kind === 'side') { // 横から食いこむ池と、反対側のバンカー
      const w = between(12, 20);
      put(C.waters, side * (half + w * 0.45), between(20, 34), w, th);
      put(C.bunkers, -side * (half + 1), between(7, 12), between(3.5, 5.5), th);
    } else { // 両側のバンカー（真ん中が狭い）
      put(C.bunkers, side * half * 0.75, between(8, 13), between(4, 6.5), th);
      put(C.bunkers, -side * (half + 1), between(7, 12), between(4, 6), th + between(-0.3, 0.3));
      if (R() < 0.5) put(C.bunkers, side * half * 2, between(6, 10), between(4, 6), th);
    }
  }
  // グリーンのまわり：バンカー3〜4（手前側が多い）、半分の確率で横に池
  const back = dir(L) + Math.PI, gN = 3 + (R() < 0.5 ? 1 : 0);
  for (let k = 0; k < gN; k++) {
    const an = back + (k - (gN - 1) / 2) * 1.15 + between(-0.25, 0.25);
    const b = between(3, 4.5), dd = C.greenR + b;
    C.bunkers.push({ x: gc.x + Math.cos(an) * dd, y: gc.y + Math.sin(an) * dd, a: between(5, 8), b, r: an + Math.PI / 2 });
  }
  if (R() < 0.5) {
    const an = back + (R() < 0.5 ? -1 : 1) * between(1.9, 2.5), b = between(8, 13), dd = C.greenR + b + 4;
    C.waters.push({ x: gc.x + Math.cos(an) * dd, y: gc.y + Math.sin(an) * dd, a: between(16, 24), b, r: an + Math.PI / 2 });
  }
  // 風（向きと強さ）
  const ws = Math.round(between(1, 8) * 2) / 2, wa = R() * Math.PI * 2;
  C.wind = { x: Math.cos(wa) * ws, y: Math.sin(wa) * ws, s: ws };
  return C;
}
// カップまでの残り（コースに沿った道のり。近くではまっすぐの距離）
function remain(C, x, y) { return Math.max(Math.hypot(C.cup.x - x, C.cup.y - y), C.rem(y)); }
// 次にねらう場所：カップが届く距離ならカップ、遠ければ道の先のフェアウェイ
function target(C, b) {
  const REACH = 150;
  if (Math.hypot(C.cup.x - b.x, C.cup.y - b.y) <= REACH) return C.cup;
  let far = null;
  for (let y = Math.min(C.L, Math.floor(b.y + REACH)); y > b.y + 10; y -= 2) {
    const x = C.cx(y);
    if (Math.hypot(x - b.x, y - b.y) > REACH) continue;
    if (!far) far = { x, y };
    if (surfAt(C, x, y) === 'fairway') return { x, y };
  }
  return far || C.cup;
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
  if (off > C.ob(cy)) return 'oob';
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
  const dist = Math.hypot(C.cup.x - ball.x, C.cup.y - ball.y), T = target(C, ball), base = Math.atan2(T.y - ball.y, T.x - ball.x), left = remain(C, ball.x, ball.y);
  const surf = surfAt(C, ball.x, ball.y);
  const cost = (sh) => {
    const r = simulate(C, ball, sh, w, false);
    if (r.st === 'holed') return -20;
    if (r.st === 'water' || r.st === 'oob') return left + 45;
    let c = remain(C, r.x, r.y);
    const s = surfAt(C, r.x, r.y);
    if (s === 'sand') c += 25; else if (s === 'rough') c += 12;
    // 池・OB のすぐそばは、少しブレると落ちるので避ける
    for (const [ox, oy] of [[7, 0], [-7, 0], [0, 7], [0, -7]]) { const e = surfAt(C, r.x + ox, r.y + oy); if (e === 'water' || e === 'oob') { c += 18; break; } }
    return c;
  };
  const bad = surf === 'sand' || surf === 'rough'; // バンカー・ラフからはパターだと進まない
  const clubs = surf === 'green' ? ['putter'] : dist < 16 ? (bad ? ['iron', 'putter'] : ['putter']) : dist < 40 ? ['putter', 'iron'] : dist < 150 ? ['iron', 'wood'] : ['wood', 'iron'];
  const spread = clubs[0] === 'putter' ? 0.15 : 0.9; // 曲がったコースでは、カップの方向からずらして狙う
  let best = null, bc = Infinity;
  const cand = [];
  for (let i = 0; i < P.n; i++) {
    const club = clubs[Math.floor(R() * clubs.length)];
    const sh = { club, ang: base + (R() - 0.5) * 2 * spread, pow: 0.05 + R() * 0.95 };
    cand.push([cost(sh), sh]);
  }
  // 自分のブレも考えて選ぶ（少しずれただけで池に落ちる打ち方を避ける）
  const da = P.sa * Math.PI / 180, dp = P.sp;
  const safe = (sh) => (sh.club === 'putter' ? cost(sh)
    : (cost(sh) + cost({ ...sh, ang: sh.ang + da, pow: Math.min(1, sh.pow * (1 + dp)) }) + cost({ ...sh, ang: sh.ang - da, pow: sh.pow * (1 - dp) })) / 3);
  cand.sort((a, b) => a[0] - b[0]);
  for (const [, sh] of cand.slice(0, 8)) { const c = safe(sh); if (c < bc) { bc = c; best = sh; } }
  // 一番よかった打ち方のまわりを細かく探す
  const n2 = Math.min(150, P.n);
  for (let i = 0, sc = 1; i < n2; i++, sc *= 0.985) {
    const sh = { club: best.club, ang: best.ang + (R() - 0.5) * 0.12 * sc, pow: Math.max(0.02, Math.min(1, best.pow + (R() - 0.5) * 0.2 * sc)) };
    const c = safe(sh);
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
    const par = r < 0.35 ? 7 : r < 0.75 ? 8 : 9;
    list.push({ par, seed: (hashStr('hole' + i, seed) ^ Math.floor(R() * 4294967296)) >>> 0 });
  }
  return list;
}

window.GolfCore = { rng, hashStr, SURF, CLUBS, CLUB_ORDER, lieMul, makeHole, remain, target, surfAt, inEll, simulate, preview, aiShot, AI_LEVELS, makeMatch };
})();
