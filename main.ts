// Rubik's cube solver: Kociemba's two-phase algorithm, searched in six views of the cube (three rotations about the
// URF-DBL diagonal, each also inverted), with exhaustive phase-1 deepening so the best solution shrinks toward the
// optimum. All tables are built at start. The search is bounded by a node budget, never by the clock, so two runs
// write the same bytes. MIT licence (LICENSE).
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// ---------- cubie level ----------
// Corners URF UFL ULB UBR DFR DLF DBL DRB; edges UR UF UL UB DR DF DL DB FR FL BL BR. Moves: face*3+power, faces URFDLB.
const BCP = [[3,0,1,2,4,5,6,7],[4,1,2,0,7,5,6,3],[1,5,2,3,0,4,6,7],[0,1,2,3,5,6,7,4],[0,2,6,3,4,1,5,7],[0,1,3,7,4,5,2,6]];
const BCO = [[0,0,0,0,0,0,0,0],[2,0,0,1,1,0,0,2],[1,2,0,0,2,1,0,0],[0,0,0,0,0,0,0,0],[0,1,2,0,0,2,1,0],[0,0,1,2,0,0,2,1]];
const BEP = [[3,0,1,2,4,5,6,7,8,9,10,11],[8,1,2,3,11,5,6,7,4,9,10,0],[0,9,2,3,4,8,6,7,1,5,10,11],
  [0,1,2,3,5,6,7,4,8,9,10,11],[0,1,10,3,4,5,9,7,8,2,6,11],[0,1,2,11,4,5,6,10,8,9,3,7]];
const BEO = [[0,0,0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,0,0,0,0],[0,1,0,0,0,1,0,0,1,1,0,0],
  [0,0,0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,0,0,0,0],[0,0,0,1,0,0,0,1,0,0,1,1]];

function solvedCube() { return { cp: [0,1,2,3,4,5,6,7], co: [0,0,0,0,0,0,0,0], ep: [0,1,2,3,4,5,6,7,8,9,10,11], eo: [0,0,0,0,0,0,0,0,0,0,0,0] }; }
function quarter(c, f) {
  const p = BCP[f], o = BCO[f], q = BEP[f], r = BEO[f];
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let i = 0; i < 8; i++) { cp[i] = c.cp[p[i]]; co[i] = (c.co[p[i]] + o[i]) % 3; }
  for (let i = 0; i < 12; i++) { ep[i] = c.ep[q[i]]; eo[i] = (c.eo[q[i]] + r[i]) & 1; }
  return { cp, co, ep, eo };
}
function turn(c, m) { const f = (m / 3) | 0; for (let k = 0; k <= m % 3; k++) c = quarter(c, f); return c; }
function inverse(c) {
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let i = 0; i < 8; i++) { cp[c.cp[i]] = i; co[c.cp[i]] = (3 - c.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { ep[c.ep[i]] = i; eo[c.ep[i]] = c.eo[i]; }
  return { cp, co, ep, eo };
}

// ---------- facelets ----------
const FACES = 'URFDLB';
const fl = (face, n) => 9 * FACES.indexOf(face) + n - 1;
const CF = [[fl('U',9),fl('R',1),fl('F',3)],[fl('U',7),fl('F',1),fl('L',3)],[fl('U',1),fl('L',1),fl('B',3)],[fl('U',3),fl('B',1),fl('R',3)],
  [fl('D',3),fl('F',9),fl('R',7)],[fl('D',1),fl('L',9),fl('F',7)],[fl('D',7),fl('B',9),fl('L',7)],[fl('D',9),fl('R',9),fl('B',7)]];
const EF = [[fl('U',6),fl('R',2)],[fl('U',8),fl('F',2)],[fl('U',4),fl('L',2)],[fl('U',2),fl('B',2)],[fl('D',6),fl('R',8)],[fl('D',2),fl('F',8)],
  [fl('D',4),fl('L',8)],[fl('D',8),fl('B',8)],[fl('F',6),fl('R',4)],[fl('F',4),fl('L',6)],[fl('B',6),fl('L',4)],[fl('B',4),fl('R',6)]];
const CC = ['URF','UFL','ULB','UBR','DFR','DLF','DBL','DRB'];
const EC = ['UR','UF','UL','UB','DR','DF','DL','DB','FR','FL','BL','BR'];
function fromFacelets(s) {
  const c = solvedCube();
  for (let i = 0; i < 8; i++) {
    let o = 0;
    while (s[CF[i][o]] !== 'U' && s[CF[i][o]] !== 'D') o++;
    const a = s[CF[i][o]], b = s[CF[i][(o + 1) % 3]], d = s[CF[i][(o + 2) % 3]];
    c.cp[i] = CC.findIndex((x) => x[0] === a && x[1] === b && x[2] === d); c.co[i] = o;
  }
  for (let i = 0; i < 12; i++) {
    const a = s[EF[i][0]], b = s[EF[i][1]];
    let j = EC.indexOf(a + b), o = 0;
    if (j < 0) { j = EC.indexOf(b + a); o = 1; }
    c.ep[i] = j; c.eo[i] = o;
  }
  return c;
}
// 3-D sticker model, used only to rotate the cube for the extra views.
const AX = { U: [[0,1,0],[1,0,0],[0,0,1]], R: [[1,0,0],[0,0,-1],[0,-1,0]], F: [[0,0,1],[1,0,0],[0,-1,0]],
  D: [[0,-1,0],[1,0,0],[0,0,-1]], L: [[-1,0,0],[0,0,1],[0,-1,0]], B: [[0,0,-1],[-1,0,0],[0,-1,0]] };
const POS = [];
for (let f = 0; f < 6; f++) {
  const [n, cd, rd] = AX[FACES[f]];
  for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) POS.push([0,1,2].map((a) => 2 * n[a] + cd[a] * (k - 1) + rd[a] * (r - 1)));
}
const key3 = (p) => p.join(',');
const POSIDX = new Map(POS.map((p, i) => [key3(p), i]));
// rotation: U->R, R->F, F->U, i.e. v' = (v_y, v_z, v_x)
const rot = (p) => [p[1], p[2], p[0]];
const ROTPERM = POS.map((p) => POSIDX.get(key3(rot(p)))); // sticker i moves to ROTPERM[i]
const RELABEL = { U: 'R', R: 'F', F: 'U', D: 'L', L: 'B', B: 'D' };
function rotateFacelets(s) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[ROTPERM[i]] = RELABEL[s[i]];
  return out.join('');
}
// a move on face X of the rotated cube turns the original face BACK[X]
const BACKFACE = { R: 'U', F: 'R', U: 'F', L: 'D', B: 'L', D: 'B' };

// ---------- coordinates ----------
const FACT = [1,1,2,6,24,120,720,5040,40320];
function permRank(a, n) { let r = 0; for (let i = 0; i < n; i++) { let c = 0; for (let j = i + 1; j < n; j++) if (a[j] < a[i]) c++; r = r * (n - i) + c; } return r; }
function permUnrank(r, n) {
  const code = new Array(n);
  for (let i = n - 1; i >= 0; i--) { code[i] = r % (n - i); r = (r / (n - i)) | 0; }
  const pool = []; for (let i = 0; i < n; i++) pool.push(i);
  const a = new Array(n); for (let i = 0; i < n; i++) a[i] = pool.splice(code[i], 1)[0];
  return a;
}
const COMB = new Int16Array(4096).fill(-1), COMBINV = [];
for (let m = 0; m < 4096; m++) { let b = 0; for (let x = m; x; x &= x - 1) b++; if (b === 4) { COMB[m] = COMBINV.length; COMBINV.push(m); } }
const twistOf = (c) => { let t = 0; for (let i = 0; i < 7; i++) t = t * 3 + c.co[i]; return t; };
const flipOf = (c) => { let t = 0; for (let i = 0; i < 11; i++) t = t * 2 + c.eo[i]; return t; };
const sliceOf = (c) => { let m = 0; for (let i = 0; i < 12; i++) if (c.ep[i] >= 8) m |= 1 << i; return COMB[m]; };
const N_TW = 2187, N_FL = 2048, N_SL = 495, N_CP = 40320, N_EP = 40320, N_SP = 24;
const SL0 = COMB[0xf00];

function moveTable(n, decode, encode, moves) {
  const t = new Uint16Array(n * 18);
  for (let x = 0; x < n; x++) {
    let c = decode(x);
    for (let f = 0; f < 6; f++) {
      let d = c;
      for (let k = 0; k < 3; k++) { d = quarter(d, f); if (moves[f * 3 + k]) t[x * 18 + f * 3 + k] = encode(d); }
    }
  }
  return t;
}
const ALL = new Array(18).fill(true);
const P2OK = [true,true,true, false,true,false, false,true,false, true,true,true, false,true,false, false,true,false];
const P2MOVES = []; for (let m = 0; m < 18; m++) if (P2OK[m]) P2MOVES.push(m);

const twMove = moveTable(N_TW, (x) => { const c = solvedCube(); let s = 0; for (let i = 6; i >= 0; i--) { c.co[i] = x % 3; s += x % 3; x = (x / 3) | 0; } c.co[7] = (15 - s) % 3; return c; }, twistOf, ALL);
const flMove = moveTable(N_FL, (x) => { const c = solvedCube(); let s = 0; for (let i = 10; i >= 0; i--) { c.eo[i] = x & 1; s += x & 1; x >>= 1; } c.eo[11] = s & 1; return c; }, flipOf, ALL);
const slMove = moveTable(N_SL, (x) => { const c = solvedCube(); const m = COMBINV[x]; let a = 8, b = 0; for (let i = 0; i < 12; i++) c.ep[i] = (m >> i) & 1 ? a++ : b++; return c; }, sliceOf, ALL);
const cpMove = moveTable(N_CP, (x) => { const c = solvedCube(); c.cp = permUnrank(x, 8); return c; }, (c) => permRank(c.cp, 8), P2OK);
const epMove = moveTable(N_EP, (x) => { const c = solvedCube(); const p = permUnrank(x, 8); for (let i = 0; i < 8; i++) c.ep[i] = p[i]; return c; }, (c) => permRank(c.ep, 8), P2OK);
const spMove = moveTable(N_SP, (x) => { const c = solvedCube(); const p = permUnrank(x, 4); for (let i = 0; i < 4; i++) c.ep[8 + i] = 8 + p[i]; return c; }, (c) => permRank([c.ep[8] - 8, c.ep[9] - 8, c.ep[10] - 8, c.ep[11] - 8], 4), P2OK);

// pruning tables: BFS over a product of two coordinates
function prune(nA, nB, mA, mB, a0, b0, moves) {
  const n = nA * nB, t = new Uint8Array(n).fill(255), q = new Int32Array(n);
  let head = 0, tail = 0; t[a0 * nB + b0] = 0; q[tail++] = a0 * nB + b0;
  while (head < tail) {
    const x = q[head++], a = (x / nB) | 0, b = x - a * nB, d = t[x] + 1;
    for (let k = 0; k < moves.length; k++) {
      const m = moves[k], y = mA[a * 18 + m] * nB + mB[b * 18 + m];
      if (t[y] === 255) { t[y] = d; q[tail++] = y; }
    }
  }
  return t;
}
const M18 = []; for (let m = 0; m < 18; m++) M18.push(m);
const pTS = prune(N_SL, N_TW, slMove, twMove, SL0, 0, M18);
const pFS = prune(N_SL, N_FL, slMove, flMove, SL0, 0, M18);
const pTF = prune(N_TW, N_FL, twMove, flMove, 0, 0, M18);
const pCS = prune(N_CP, N_SP, cpMove, spMove, 0, 0, P2MOVES);
const pES = prune(N_EP, N_SP, epMove, spMove, 0, 0, P2MOVES);

// allowed successor of last move face (no same face, opposite faces only in order U D, R L, F B)
const OKAFTER = new Uint8Array(7 * 6);
for (let l = 0; l < 7; l++) for (let f = 0; f < 6; f++) OKAFTER[l * 6 + f] = l === 6 || (f !== l && f !== l - 3) ? 1 : 0;

// ---------- search ----------
let nodes = 0, budget = 0;
let best = 99, bestMoves = null;
const p1 = new Int32Array(32), p2 = new Int32Array(32);
let view = null; // { cube, map(move)->original-frame move list builder }

function phase2(cp, ep, sp, depth, maxd, last) {
  if (depth === maxd) return cp === 0 && ep === 0 && sp === 0;
  nodes++;
  for (let k = 0; k < P2MOVES.length; k++) {
    const m = P2MOVES[k], f = (m / 3) | 0;
    if (!OKAFTER[last * 6 + f]) continue;
    const c = cpMove[cp * 18 + m], e = epMove[ep * 18 + m], s = spMove[sp * 18 + m];
    const r = maxd - depth - 1;
    if (pCS[c * 24 + s] > r || pES[e * 24 + s] > r) continue;
    p2[depth] = m;
    if (phase2(c, e, s, depth + 1, maxd, f)) return true;
  }
  return false;
}

function atG1(d1) {
  let c = view.cube;
  for (let i = 0; i < d1; i++) c = turn(c, p1[i]);
  const cp = permRank(c.cp, 8), ep = permRank(c.ep, 8), sp = permRank([c.ep[8] - 8, c.ep[9] - 8, c.ep[10] - 8, c.ep[11] - 8], 4);
  const lim = best - 1 - d1;
  if (lim < 0) return;
  const h = Math.max(pCS[cp * 24 + sp], pES[ep * 24 + sp]);
  const last = d1 ? (p1[d1 - 1] / 3) | 0 : 6;
  for (let d2 = h; d2 <= lim; d2++) {
    if (phase2(cp, ep, sp, 0, d2, last)) {
      best = d1 + d2;
      const seq = []; for (let i = 0; i < d1; i++) seq.push(p1[i]); for (let i = 0; i < d2; i++) seq.push(p2[i]);
      bestMoves = view.toOriginal(seq);
      return;
    }
    if (nodes > budget) return;
  }
}

// Move maps between the three rotated frames, and the other two frames' phase-1 coordinates, which bound the
// distance to the solved cube (solved lies in every frame's G1): a node is cut when any frame needs more moves than
// the total length still allowed.
const MAPM = [];
for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) {
  const t = new Int8Array(18);
  for (let m = 0; m < 18; m++) {
    let x = FACES[(m / 3) | 0];
    for (let i = 0; i < k; i++) x = BACKFACE[x];
    for (let i = 0; i < j; i++) x = RELABEL[x];
    t[m] = FACES.indexOf(x) * 3 + (m % 3);
  }
  MAPM.push(t);
}
let MA = null, MB = null;
const h1 = (t, e, s) => { let h = pTS[s * N_TW + t], x = pFS[s * N_FL + e]; if (x > h) h = x; x = pTF[t * N_FL + e]; return x > h ? x : h; };
function phase1(tw, fl, sl, ta, fa, sa, tb, fb, sb, depth, maxd, last) {
  if (nodes > budget) return;
  nodes++;
  if (depth === maxd) { atG1(depth); return; }
  const r = maxd - depth - 1, rt = best - 2 - depth;
  for (let m = 0; m < 18; m++) {
    const f = (m / 3) | 0;
    if (!OKAFTER[last * 6 + f]) continue;
    if (r === 0 && P2OK[m]) continue; // a phase-1 run never ends with a move that keeps the cube in G1
    const t = twMove[tw * 18 + m], e = flMove[fl * 18 + m], s = slMove[sl * 18 + m];
    if (pTS[s * N_TW + t] > r || pFS[s * N_FL + e] > r || pTF[t * N_FL + e] > r) continue;
    const ma = MA[m], t2 = twMove[ta * 18 + ma], e2 = flMove[fa * 18 + ma], s2 = slMove[sa * 18 + ma];
    if (h1(t2, e2, s2) > rt) continue;
    const mb = MB[m], t3 = twMove[tb * 18 + mb], e3 = flMove[fb * 18 + mb], s3 = slMove[sb * 18 + mb];
    if (h1(t3, e3, s3) > rt) continue;
    p1[depth] = m;
    phase1(t, e, s, t2, e2, s2, t3, e3, s3, depth + 1, maxd, f);
    if (nodes > budget) return;
  }
}

const inv = (m) => ((m / 3) | 0) * 3 + 2 - (m % 3);
function makeViews(fac) {
  const views = [];
  let s = fac;
  for (let rk = 0; rk < 3; rk++) {
    const faceMap = []; // rotated face index -> original face index
    for (let f = 0; f < 6; f++) { let x = FACES[f]; for (let j = 0; j < rk; j++) x = BACKFACE[x]; faceMap.push(FACES.indexOf(x)); }
    const mapMove = (m) => faceMap[(m / 3) | 0] * 3 + (m % 3);
    const cube = fromFacelets(s);
    views.push({ cube, rot: rk, inv: 0, toOriginal: (seq) => seq.map(mapMove) });
    views.push({ cube: inverse(cube), rot: rk, inv: 1, toOriginal: (seq) => seq.slice().reverse().map(inv).map(mapMove) });
    s = rotateFacelets(s);
  }
  return views;
}

function solve(fac, nodeBudget) {
  const views = makeViews(fac);
  best = 99; bestMoves = null; nodes = 0; budget = nodeBudget;
  const isSolved = fac === 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';
  if (isSolved) return [];
  for (let d1 = 0; d1 < 30 && d1 < best; d1++) {
    for (const v of views) {
      view = v;
      const c = v.cube, tw = twistOf(c), fl = flipOf(c), sl = sliceOf(c);
      if (h1(tw, fl, sl) > d1) continue;
      if (d1 === 0) { atG1(0); continue; }
      const k = v.rot, ka = (k + 1) % 3, kb = (k + 2) % 3, ca = views[2 * ka + v.inv].cube, cb = views[2 * kb + v.inv].cube;
      MA = MAPM[k * 3 + ka]; MB = MAPM[k * 3 + kb];
      phase1(tw, fl, sl, twistOf(ca), flipOf(ca), sliceOf(ca), twistOf(cb), flipOf(cb), sliceOf(cb), 0, d1, 6);
      if (nodes > budget && bestMoves) return bestMoves;
      if (nodes > budget) budget += 1e6; // never give up without an answer
    }
  }
  return bestMoves;
}

const names = (seq) => seq.map((m) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3]).join(' ');
const ids = readdirSync(I).sort();
const per = 7e6; // search nodes per cube (work, not time: identical output on every run)
for (const id of ids) {
  const fac = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const sol = solve(fac, per);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), names(sol) + '\n');
}
