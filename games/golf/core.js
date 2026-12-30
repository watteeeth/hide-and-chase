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
// 1ホール 7〜10 打が目安の長いコース。道は 90〜165 m ごとに大きく曲がる（直角や、少し戻る向きもある）
// 道は STEP m ごとの点の列 X,Y。グリーンは円、バンカー・池は楕円
const LEN = { 7: [700, 780], 8: [830, 920], 9: [960, 1060] }; // 道のりの長さ（m）
const STEP = 2, OB_W = 68, CELL = 4;
// 道の形：曲がる角ごとに向きを決め、なめらかに向きを変えながら進む
function makePath(R, S) {
  const n = Math.round(S / STEP);
  for (let t = 0; ; t++) {
    const X = [0], Y = [0], A = [], corners = [];
    let want = Math.PI / 2 + (R() - 0.5) * 0.5, a = want, side = R() < 0.5 ? -1 : 1, next = 95 + R() * 45;
    const wp = R() * 6.28, wl = 28 + R() * 12;
    for (let i = 0; i < n; i++) {
      const d = i * STEP;
      if (d >= next && S - d > 70) {
        // 40〜105度 曲がる。だいたい左右交互。奥の向きから 115度 より外れない
        let turn = side * (0.7 + R() * 1.13);
        if (Math.abs(want + turn - Math.PI / 2) > 2) turn = -turn;
        want += turn; side = turn > 0 ? -1 : 1;
        if (R() < 0.25) side = -side;
        corners.push({ i: Math.min(n - 1, i + Math.round(Math.abs(turn) * 21 / STEP)), side: turn > 0 ? -1 : 1 });
        next = d + 90 + R() * 75;
      }
      a += Math.max(-STEP / 42, Math.min(STEP / 42, want - a)); // 曲がりの半径 42 m
      const h = a + 0.16 * Math.sin(d / wl + wp);               // 小さなうねり
      A.push(h);
      X.push(X[i] + Math.cos(h) * STEP); Y.push(Y[i] + Math.sin(h) * STEP);
    }
    A.push(A[n - 1]);
    // 道どうしが近すぎる（となりの道へ近道できる）形・横に広すぎる形は作り直す
    let ok = Math.max(...X) - Math.min(...X) < 480;
    for (let i = 0; ok && i <= n; i += 4) for (let k = i + 190 / STEP; k <= n; k += 4) if (Math.hypot(X[i] - X[k], Y[i] - Y[k]) < 138) { ok = false; break; }
    if (ok || t > 300) return { X, Y, A, n, corners };
  }
}
// 自然な輪郭（池・バンカー・グリーン）：楕円を曲げて（bend：そら豆の形）、ふちをでこぼこ（amp）にする
const TAB = 64;
function blob(R, x, y, a, b, r, amp, bend) {
  const w = [2, 3, 4, 5].map(k => [k, amp * (0.5 + R() * 0.7) / (k - 1) * 1.3, R() * 6.28]);
  const T = new Float64Array(TAB + 1);
  let mx = 0;
  for (let i = 0; i < TAB; i++) {
    let v = 1;
    for (const [k, h, p] of w) v += h * Math.sin(k * i / TAB * 2 * Math.PI + p);
    T[i] = v = Math.max(0.62, Math.min(1.35, v)); mx = Math.max(mx, v);
  }
  T[TAB] = T[0];
  const reach = mx * Math.max(a, b) + Math.abs(bend) * b * mx * mx;
  return { x, y, a, b, r, cos: Math.cos(r), sin: Math.sin(r), T, bend, reach };
}
// 中心で 0、ふちで 1、外は 1 より大きい（遠ければ 9）
function depth(e, x, y) {
  const dx = x - e.x, dy = y - e.y;
  if (dx * dx + dy * dy > e.reach * e.reach * 1.7) return 9;
  const u = (dx * e.cos + dy * e.sin) / e.a, v = (-dx * e.sin + dy * e.cos) / e.b - e.bend * (u * u - 0.35);
  const q = (Math.atan2(v, u) / (2 * Math.PI) + 1) % 1 * TAB, i = Math.floor(q);
  return Math.hypot(u, v) / (e.T[i] + (e.T[i + 1] - e.T[i]) * (q - i));
}
function makeHole(seed, par) {
  const R = rng(seed);
  const between = (a, b) => a + R() * (b - a);
  const { X, Y, A, n, corners } = makePath(R, between(...(LEN[par] || LEN[8])));
  const S = n * STEP;
  const fw0 = between(21, 27), fp = R() * 6.28;
  const C = {
    par, seed, len: S, n, X, Y, A,
    tee: { x: 0, y: 4 },
    cup: { x: X[n], y: Y[n] },
    greenR: between(12, 16),
    obW: OB_W,
    box: { xa: Math.min(...X) - OB_W, xb: Math.max(...X) + OB_W, ya: Math.min(...Y) - OB_W, yb: Math.max(...Y) + OB_W },
    bunkers: [], waters: [],
    fw: (s) => (s < 22 ? -1 : fw0 * (0.85 + 0.3 * Math.sin(s / 41 + fp))), // フェアウェイの半分の幅
  };
  // 一番近い道の点を CELL m のマスごとに覚えておく（使うときに計算）
  C.gw = Math.ceil((C.box.xb - C.box.xa) / CELL) + 1;
  C.grid = new Int16Array(C.gw * (Math.ceil((C.box.yb - C.box.ya) / CELL) + 1)).fill(-1);
  // グリーンの中心（カップは真ん中とは限らない）
  const ga = R() * Math.PI * 2, gd = R() * C.greenR * 0.5;
  const gc = C.green = { x: C.cup.x + Math.cos(ga) * gd, y: C.cup.y + Math.sin(ga) * gd };
  Object.assign(gc, blob(R, gc.x, gc.y, C.greenR * between(1, 1.15), C.greenR * between(0.88, 1), R() * 6.28, 0.07, between(-0.15, 0.15)));
  // グリーンの傾き：全体のかたむき（tx,ty）＋こぶ・くぼみ2つ。単位はボールにかかる勢い（m/s²）
  const sa = R() * Math.PI * 2, sm = between(0.18, 0.34);
  C.slope = { tx: Math.cos(sa) * sm, ty: Math.sin(sa) * sm, bumps: [0, 1].map(() => {
    const an = R() * 6.28, d = between(3, 10), w = between(4, 7);
    return { x: gc.x + Math.cos(an) * d, y: gc.y + Math.sin(an) * d, w, h: (R() < 0.5 ? -1 : 1) * between(0.07, 0.17) * w / 0.6 };
  }) };
  const pond = (x, y, a, b, rot) => blob(R, x, y, a, b, rot, 0.1, between(-0.28, 0.28));
  const trap = (x, y, a, b, rot) => blob(R, x, y, a, b, rot, 0.14, between(-0.32, 0.32));
  const farFrom = (x, y, r) => Math.hypot(x - C.tee.x, y - C.tee.y) > 28 + r && Math.hypot(x - gc.x, y - gc.y) > C.greenR + r + 3;
  // i＝道の点、o＝道から右へのずれ
  const put = (list, i, o, a, b, rot) => {
    const x = X[i] + Math.sin(A[i]) * o, y = Y[i] - Math.cos(A[i]) * o;
    const e = (list === C.waters ? pond : trap)(x, y, a, b, A[i] + rot);
    if (farFrom(x, y, e.reach)) list.push(e);
  };
  // 曲がり角：内側（近道したい所）に池かバンカー
  for (const c of corners) {
    const half = C.fw(c.i * STEP);
    if (R() < 0.6) put(C.waters, c.i, c.side * (half + between(16, 22)), between(13, 21), between(10, 14), 0);
    else for (const k of [-6, 6]) put(C.bunkers, Math.max(0, Math.min(n, c.i + k)), c.side * (half + between(3, 12)), between(6, 10), between(4, 6), between(-0.4, 0.4));
  }
  // 道の途中のしかけ：110〜160 m ごとに1か所
  let prev = '';
  for (let s = between(75, 110); s < S - 60; s += between(110, 160)) {
    const i = Math.round(s / STEP), half = C.fw(s), side = R() < 0.5 ? -1 : 1, u = R();
    const kind = u < 0.38 && prev !== 'cross' ? 'cross' : u < 0.6 ? 'side' : 'sand';
    prev = kind;
    if (kind === 'cross') put(C.waters, i, between(-6, 6), half + between(6, 16), between(8, 14), Math.PI / 2); // 道を横切る池
    else if (kind === 'side') { // 横から食いこむ池と、反対側のバンカー
      const w = between(10, 16);
      put(C.waters, i, side * (half + w * 0.45), between(16, 26), w, 0);
      put(C.bunkers, i, -side * (half + 1), between(7, 12), between(3.5, 5.5), 0);
    } else { // 両側のバンカー（真ん中が狭い）
      put(C.bunkers, i, side * half * 0.75, between(8, 13), between(4, 6.5), 0);
      put(C.bunkers, i, -side * (half + 1), between(7, 12), between(4, 6), between(-0.3, 0.3));
    }
  }
  // グリーンのまわり：バンカー3〜4（手前側が多い）、半分の確率で横に池
  const back = A[n] + Math.PI, gN = 3 + (R() < 0.5 ? 1 : 0);
  for (let k = 0; k < gN; k++) {
    const an = back + (k - (gN - 1) / 2) * 1.15 + between(-0.25, 0.25);
    const b = between(3, 4.5), dd = C.greenR + b + 1;
    C.bunkers.push(trap(gc.x + Math.cos(an) * dd, gc.y + Math.sin(an) * dd, between(5, 8), b, an + Math.PI / 2));
  }
  if (R() < 0.5) {
    const an = back + (R() < 0.5 ? -1 : 1) * between(1.9, 2.5), b = between(8, 13), dd = C.greenR + b * 1.3 + 4;
    C.waters.push(pond(gc.x + Math.cos(an) * dd, gc.y + Math.sin(an) * dd, between(16, 24), b, an + Math.PI / 2));
  }
  // 風（向きと強さ）
  const ws = Math.round(between(1, 8) * 2) / 2, wa = R() * Math.PI * 2;
  C.wind = { x: Math.cos(wa) * ws, y: Math.sin(wa) * ws, s: ws };
  plantTrees(C, R, corners);
  return C;
}
// 高さは、ラフからのアイアン（最高 約 9 m）でラフの木（5〜8 m）を越せるように決めた
// 木：{ x, y, r：葉の半径, h：高さ, in：コースの中（ラフ）の木か, v：絵の種類 }
const TREE_CELL = 8, TREE_MAX = 11;
function plantTrees(C, R, corners) {
  const { X, Y, A, n } = C;
  const list = C.trees = [];
  const add = (x, y, r, h, inn) => list.push({ x, y, r, h, in: inn, v: Math.floor(R() * 4) });
  // OB の森：道の横（両側と、ティー・カップの先）。ほかの道の中に入る木はやめる
  for (let k = 0; k < 1100; k++) {
    const i = Math.floor(R() * (n + 1)), e = i < 12 ? -1 : i > n - 12 ? 1 : 0;
    const an = e ? A[i] + (e < 0 ? Math.PI : 0) + (R() - 0.5) * 3 : A[i] + (R() < 0.5 ? 1 : -1) * Math.PI / 2;
    const o = OB_W + 3 + R() * 20, x = X[i] + Math.cos(an) * o, y = Y[i] + Math.sin(an) * o;
    if (near(C, x, y).off >= OB_W + 2) add(x, y, 2.5 + R() * 3, 8 + R() * 3, false);
  }
  // ラフの木：フェアウェイ・グリーン・ティー・池・バンカーにはかぶらない所だけ
  const tryIn = (i, o) => {
    i = Math.max(0, Math.min(n, Math.round(i)));
    const x = X[i] + Math.sin(A[i]) * o, y = Y[i] - Math.cos(A[i]) * o, r = 2.8 + R() * 2.2;
    const q = near(C, x, y);
    if (q.off > OB_W - r || q.off < C.fw(q.s) + r + 1.5) return;
    if (Math.hypot(x - C.tee.x, y - C.tee.y) < 30 || Math.hypot(x - C.green.x, y - C.green.y) < C.greenR + r + 9) return;
    if (C.waters.some(e => depth(e, x, y) < 1 + 2.5 / e.b) || C.bunkers.some(e => depth(e, x, y) < 1 + r / e.b)) return;
    if (list.some(t => t.in && Math.hypot(t.x - x, t.y - y) < (t.r + r) * 0.75)) return;
    add(x, y, r, 5 + R() * 3, true);
  };
  for (const c of corners) for (let k = 0; k < 7; k++) tryIn(c.i + (R() - 0.5) * 26, c.side * (22 + R() * 34)); // 角の内側（近道をふさぐ）
  for (let d = 60; d < C.len - 40; d += 26 + R() * 26) tryIn(d / STEP, (R() < 0.5 ? -1 : 1) * (19 + R() * 40));
  // 当たりの計算を速くするため、マスごとに木を分けておく
  C.tg = new Map();
  for (const t of list) {
    const q = (v) => Math.floor(v / TREE_CELL);
    for (let a = q(t.x - t.r); a <= q(t.x + t.r); a++) for (let b = q(t.y - t.r); b <= q(t.y + t.r); b++) {
      const key = a * 4096 + b, l = C.tg.get(key);
      if (l) l.push(t); else C.tg.set(key, [t]);
    }
  }
}
// ボールが当たっている木（なければ null）。2 m より下は幹だけ、上は丸い葉
function treeAt(C, x, y, z) {
  if (z > TREE_MAX) return null;
  const l = C.tg.get(Math.floor(x / TREE_CELL) * 4096 + Math.floor(y / TREE_CELL));
  if (!l) return null;
  for (const t of l) {
    if (z >= t.h) continue;
    const k = z < 2 ? 0 : (z - (t.h + 2) / 2) / ((t.h - 2) / 2), rr = z < 2 ? 0.5 : t.r * Math.sqrt(1 - k * k);
    const dx = x - t.x, dy = y - t.y;
    if (dx * dx + dy * dy < rr * rr) return t;
  }
  return null;
}
// 道からの離れ（off）と、道に沿った位置（s：ティーからの m）。返す入れ物は使い回す
const NEAR = { off: 0, s: 0 };
function near(C, x, y) {
  const { X, Y, n, box } = C;
  if (x < box.xa || x > box.xb || y < box.ya || y > box.yb) { NEAR.off = 999; NEAR.s = 0; return NEAR; }
  const gx = Math.floor((x - box.xa) / CELL), gy = Math.floor((y - box.ya) / CELL), g = gy * C.gw + gx;
  let k = C.grid[g];
  if (k < 0) {
    const mx = box.xa + (gx + 0.5) * CELL, my = box.ya + (gy + 0.5) * CELL;
    let bd = Infinity;
    for (let i = 0; i <= n; i++) { const dx = X[i] - mx, dy = Y[i] - my, d = dx * dx + dy * dy; if (d < bd) { bd = d; k = i; } }
    C.grid[g] = k;
  }
  let best = Infinity, bs = 0;
  for (let i = Math.max(0, k - 3), e = Math.min(n - 1, k + 2); i <= e; i++) {
    const ex = X[i + 1] - X[i], ey = Y[i + 1] - Y[i], px = x - X[i], py = y - Y[i];
    const t = Math.max(0, Math.min(1, (px * ex + py * ey) / (STEP * STEP)));
    const dx = px - ex * t, dy = py - ey * t, d = dx * dx + dy * dy;
    if (d < best) { best = d; bs = (i + t) * STEP; }
  }
  NEAR.off = Math.sqrt(best); NEAR.s = bs;
  return NEAR;
}
// カップまでの残り（コースに沿った道のり。近くではまっすぐの距離）
function remain(C, x, y) { return Math.max(Math.hypot(C.cup.x - x, C.cup.y - y), C.len - near(C, x, y).s); }
// 次にねらう場所：カップが届く距離ならカップ、遠ければ道の先のフェアウェイ（角を大きく飛びこす近道はすすめない）
function target(C, b) {
  const REACH = 150;
  const s0 = near(C, b.x, b.y).s, left = C.len - s0;
  if (Math.hypot(C.cup.x - b.x, C.cup.y - b.y) <= REACH && left < REACH * 1.15) return C.cup;
  let far = null;
  for (let i = Math.min(C.n, Math.floor((s0 + REACH * 1.05) / STEP)); i * STEP > s0 + 10; i--) {
    const x = C.X[i], y = C.Y[i];
    if (Math.hypot(x - b.x, y - b.y) > REACH) continue;
    if (!far) far = { x, y };
    if (surfAt(C, x, y) === 'fairway') return { x, y };
  }
  return far || C.cup;
}
// グリーンの傾き：ボールが転がっていく向きと勢い（m/s²）。返す入れ物は使い回す
const SLOPE = { x: 0, y: 0 };
function slopeAt(C, x, y) {
  let ax = C.slope.tx, ay = C.slope.ty;
  for (const b of C.slope.bumps) {
    const dx = x - b.x, dy = y - b.y, k = b.h * Math.exp(-(dx * dx + dy * dy) / (2 * b.w * b.w)) / (b.w * b.w);
    ax += dx * k; ay += dy * k; // こぶは外へ、くぼみは中へ
  }
  SLOPE.x = ax; SLOPE.y = ay;
  return SLOPE;
}
// グリーンの高さ（m。グリーンの中心が 0）。slopeAt は「この高さの下り坂 × 重力」になっている
function heightAt(C, x, y) {
  const h = (X, Y) => {
    let v = -C.slope.tx * X - C.slope.ty * Y;
    for (const b of C.slope.bumps) { const dx = X - b.x, dy = Y - b.y; v += b.h * Math.exp(-(dx * dx + dy * dy) / (2 * b.w * b.w)); }
    return v;
  };
  return (h(x, y) - h(C.green.x, C.green.y)) / G;
}
function surfAt(C, x, y) {
  const q = near(C, x, y);
  if (q.off > OB_W) return 'oob';
  for (const w of C.waters) if (depth(w, x, y) <= 1) return 'water';
  for (const b of C.bunkers) if (depth(b, x, y) <= 1) return 'sand';
  if (depth(C.green, x, y) <= 1) return 'green';
  if (Math.abs(x - C.tee.x) <= 4 && y >= -2 && y <= 8) return 'tee';
  return q.off <= C.fw(q.s) ? 'fairway' : 'rough';
}

// ===== ボールの物理 =====
// shot：{ club, ang（ラジアン。0＝右、π/2＝奥）, pow（0〜1）, cv（曲げ −1＝左〜1＝右。パターは無し） }　wind：{x,y}（null なら無風）
// 返り値：{ x, y, st：'rest'｜'holed'｜'water'｜'oob', pts：通った点 [x,y,z,...]（rec のとき。1/60 秒ごと） }
const CURVE = 0.16; // 最大に曲げたとき、飛ぶ向きが変わる速さ（ラジアン/秒）
const curveOf = (shot) => (CLUBS[shot.club].roll ? 0 : Math.max(-1, Math.min(1, shot.cv || 0)) * CURVE);
const G = 9.8, K = 0.07, DT = 1 / 120, CUP_SPEED = 2.6, CUP_R = 0.45;
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(ax + dx * t - px, ay + dy * t - py);
}
// flat：グリーンの傾きを入れない（傾きを読めない AI の計算用）
function simulate(C, from, shot, wind, rec, flat) {
  const cl = CLUBS[shot.club] || CLUBS.iron;
  const sp = cl.v * Math.max(0, Math.min(1, shot.pow)) * lieMul(surfAt(C, from.x, from.y), shot.club);
  const ca = Math.cos(shot.ang), sa = Math.sin(shot.ang);
  const lift = cl.lift * Math.PI / 180;
  let x = from.x, y = from.y, z = 0;
  let vx = sp * Math.cos(lift) * ca, vy = sp * Math.cos(lift) * sa, vz = sp * Math.sin(lift);
  let mode = cl.roll ? 'roll' : 'air', st = 'rest', lipped = false;
  const wx = wind ? wind.x : 0, wy = wind ? wind.y : 0;
  const pts = rec ? [x, y, 0] : null, hits = []; // hits：木に当たったときの pts の番号
  let spin = CLUBS[shot.club] ? curveOf(shot) : 0;
  const bounceTree = (t, keep) => { // 木の中心から外へ跳ね返る。外へ向かっているときは当たらない
    const dx = x - t.x, dy = y - t.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d, vn = vx * nx + vy * ny;
    if (vn >= 0) return;
    vx = (vx - 1.7 * vn * nx) * keep; vy = (vy - 1.7 * vn * ny) * keep; vz *= 0.3; spin = 0;
    if (rec) hits.push(pts.length / 3);
  };
  for (let step = 1; step < 120 * 45; step++) {
    if (mode === 'air') {
      const ox = vx;
      vx += (-K * (vx - wx) + spin * vy) * DT; vy += (-K * (vy - wy) - spin * ox) * DT; vz += (-G - K * vz) * DT;
      x += vx * DT; y += vy * DT; z += vz * DT;
      const t = z > 0 && treeAt(C, x, y, z);
      if (t) bounceTree(t, 0.4);
      if (z <= 0) {
        z = 0;
        if (Math.hypot(x - C.cup.x, y - C.cup.y) < CUP_R * 0.8) { x = C.cup.x; y = C.cup.y; st = 'holed'; break; }
        const s = surfAt(C, x, y);
        if (s === 'water' || s === 'oob') { st = s; break; }
        const su = SURF[s];
        vz = -vz * su.e; vx *= su.f; vy *= su.f; spin *= 0.4;
        if (vz < 1.5) { vz = 0; mode = 'roll'; }
      }
    } else {
      const v = Math.hypot(vx, vy);
      const on = surfAt(C, x, y), dec = SURF[on].mu * DT;
      if (v <= dec) break;
      vx *= (v - dec) / v; vy *= (v - dec) / v;
      if (on === 'green' && !flat) { const g = slopeAt(C, x, y); vx += g.x * DT; vy += g.y * DT; }
      const px = x, py = y;
      x += vx * DT; y += vy * DT;
      if (on === 'rough') { const t = treeAt(C, x, y, 0); if (t) bounceTree(t, 0.5); }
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
  return { x, y, st, pts, hits };
}

// 打つ前のねらい：最初に地面に落ちる場所（風なし）。パターは止まる場所の目安
function preview(C, from, shot) {
  const cl = CLUBS[shot.club];
  const sp = cl.v * shot.pow * lieMul(surfAt(C, from.x, from.y), shot.club);
  const ca = Math.cos(shot.ang), sa = Math.sin(shot.ang);
  if (cl.roll) {
    const d = sp * sp / (2 * SURF[surfAt(C, from.x, from.y)].mu);
    return { x: from.x + ca * d, y: from.y + sa * d, roll: true, path: null };
  }
  const lift = cl.lift * Math.PI / 180;
  let x = from.x, y = from.y, z = 0, vx = sp * Math.cos(lift) * ca, vy = sp * Math.cos(lift) * sa, vz = sp * Math.sin(lift);
  const spin = curveOf(shot), path = [x, y]; // path：上から見た飛ぶ線（曲げを入れて描く）
  for (let i = 1; i < 120 * 20; i++) {
    const ox = vx;
    vx += (-K * vx + spin * vy) * DT; vy += (-K * vy - spin * ox) * DT; vz += (-G - K * vz) * DT;
    x += vx * DT; y += vy * DT; z += vz * DT;
    if (z <= 0) break;
    if (i % 15 === 0) path.push(x, y);
  }
  path.push(x, y);
  return { x, y, roll: false, path };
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
    const r = simulate(C, ball, sh, w, false, !P.wind); // 風を読めないレベルは傾きも読めない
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
  const spread = clubs[0] === 'putter' ? 0.3 : 0.9; // 曲がったコースでは、カップの方向からずらして狙う
  let best = null, bc = Infinity;
  const cand = [];
  for (let i = 0; i < P.n; i++) {
    const club = clubs[Math.floor(R() * clubs.length)];
    const sh = { club, ang: base + (R() - 0.5) * 2 * spread, pow: 0.05 + R() * 0.95, cv: P.wind && R() < 0.4 ? (R() - 0.5) * 2 : 0 }; // 上級者から上は曲げも使う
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
    const sh = { club: best.club, ang: best.ang + (R() - 0.5) * 0.12 * sc, pow: Math.max(0.02, Math.min(1, best.pow + (R() - 0.5) * 0.2 * sc)), cv: best.cv && Math.max(-1, Math.min(1, best.cv + (R() - 0.5) * 0.4 * sc)) };
    const c = safe(sh);
    if (c < bc) { bc = c; best = sh; }
  }
  // 腕前のぶんだけブレる
  return {
    club: best.club,
    ang: best.ang + gauss(R) * P.sa * Math.PI / 180,
    pow: Math.max(0.02, Math.min(1, best.pow * (1 + gauss(R) * P.sp))),
    cv: best.cv,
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

window.GolfCore = { rng, hashStr, SURF, CLUBS, CLUB_ORDER, lieMul, makeHole, near, remain, target, surfAt, depth, slopeAt, heightAt, simulate, preview, aiShot, AI_LEVELS, makeMatch };
})();
