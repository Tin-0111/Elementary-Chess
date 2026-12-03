"use strict";

/* ===== 데이터 ===== */
// 원소 순서 = 원소 도감의 원형 순서. 상성 규칙(임시): 원소는 바로 다음 원소에 강하고, 바로 이전 원소에 약하다.
const EL = [
  { n: "불", i: "🔥" }, { n: "물", i: "💧" }, { n: "번개", i: "⚡" }, { n: "풀", i: "🌿" },
  { n: "얼음", i: "❄️" }, { n: "대지", i: "⛰️" }, { n: "빛", i: "✨" }, { n: "어둠", i: "🌑" }
];
const PT = { P: "폰", N: "나이트", B: "비숍", R: "룩", Q: "퀸", K: "킹" };
const GL = { P: "♟", N: "♞", B: "♝", R: "♜", Q: "♛", K: "♚" };
const g = t => GL[t] + "\uFE0E"; // \uFE0E = 이모지가 아닌 글자 모양으로 표시
const beats = (a, b) => (a + 1) % 8 === b;
const rnd = n => Math.floor(Math.random() * n);
const KEY = "elemental-chess-v1";

// 일일 상점: [이름, 아이콘, 가격, 재화] (가격은 임시값)
const DAILY = [
  ["보석 ×5", "💎", 50, "gem"], ["폰 ×5", g("P"), 100, "gem"], ["어둠의 결정 ×10", "🔮", 150, "gem"],
  ["비숍 ×2", g("B"), 300, "gold"], ["파라오의 체스판", "🎲", 500, "gold"], ["퀸 ×1", g("Q"), 600, "gold"],
  ["체스판 업그레이드", "🧱", 750, "gem"]
];

/* ===== 저장 ===== */
const fresh = () => ({
  gem: 1250, gold: 842000, lv: 42, w: 1, s: 1, inv: {},
  pieces: [
    { t: "P", e: 1, lv: 5 }, { t: "B", e: 2, lv: 7 }, { t: "N", e: 0, lv: 8 },
    { t: "Q", e: 5, lv: 5 }, { t: "R", e: 3, lv: 6 }, { t: "K", e: 4, lv: 9 }
  ]
});
function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch (e) { return fresh(); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 저장 실패는 무시 */ }
}
let S = load();
let B = null; // 진행 중인 전투
let tab = "battle";

/* ===== 공통 ===== */
const $ = s => document.querySelector(s);
const fmt = n => (n >= 1000 ? (n / 1000).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, "") + "K" : n);
let tt;
function toast(m) {
  const t = $("#toast");
  t.textContent = m; t.className = "show";
  clearTimeout(tt); tt = setTimeout(() => (t.className = ""), 1600);
}
const power = () => S.pieces.reduce((a, p) => a + p.lv, 0) * 300;
const recommend = () => 12000 + ((S.w - 1) * 10 + S.s - 1) * 1500;

const TABS = [["shop", "🛒", "상점"], ["chess", g("N"), "체스"], ["battle", "⚔️", "전투"], ["element", "🔥", "원소"], ["profile", "👤", "프로필"]];
function go(t) { tab = t; render(); }

/* ===== 화면 ===== */
const VIEWS = {
  shop: () => `<h2>🛒 상점</h2>
    <div class="sec">일일 상점</div>
    <div class="grid">${DAILY.slice(0, 6).map((d, i) => `<button class="card" onclick="buy(${i})"><span class="ic">${d[1]}</span>${d[0]}<span class="price">${d[3] === "gem" ? "💎" : "🪙"} ${d[2]}</span></button>`).join("")}</div>
    <div class="sec">특가 상품</div>
    <button class="card wide" onclick="buy(6)"><span>🧱 체스판 업그레이드!<br><small>대리석 결정 ×100</small></span><span class="price">💎 750</span></button>
    <div class="sec">뽑기</div>
    <div class="grid two">
      <button class="card" onclick="pull(1)"><span class="ic">📦</span>상자 1 · 기물 뽑기<span class="price">🪙 1000</span></button>
      <button class="card" onclick="pull(2)"><span class="ic">🧊</span>상자 2 · 원소 결정 뽑기<span class="price">💎 10</span></button>
    </div>`,

  chess: () => `<h2>${g("N")} 체스</h2>
    <p class="hint">기물을 누르면 강화됩니다 (🪙 레벨×1000)</p>
    <div class="grid">${S.pieces.map((p, i) => `<button class="card pc" onclick="up(${i})"><small>${EL[p.e].i} ${EL[p.e].n}</small><span class="ic">${g(p.t)}</span>${PT[p.t]} Lv.${p.lv}</button>`).join("")}</div>`,

  battle: () => (B ? battleUI() : `<div class="world">월드 ${S.w} · 얼음의 성<strong>${S.w}-${S.s}</strong><small>⚔️ 권장 전투력 ${recommend().toLocaleString()} / 내 전투력 ${power().toLocaleString()}</small></div>
    <div class="preview"></div>
    <div class="center"><button class="gold-btn" onclick="startBattle()">⚔️ 전투 시작</button></div>`),

  element: () => `<h2>원소 도감</h2>
    <div class="ring">${[...EL, { n: "???", i: "❓" }, { n: "???", i: "❓" }].map((e, i) => {
      const a = (i * 36 * Math.PI) / 180;
      return `<button class="el" style="left:${50 + 38 * Math.sin(a)}%;top:${50 - 38 * Math.cos(a)}%" onclick="info(${i})"><span>${e.i}</span>${e.n}</button>`;
    }).join("")}<div class="mid" id="info">원소를 선택하세요</div></div>`,

  profile: () => `<h2>👤 프로필</h2>
    <ul><li><span>이름</span><b>Tin</b></li><li><span>레벨</span><b>Lv. ${S.lv}</b></li><li><span>진행 단계</span><b>${S.w}-${S.s}</b></li></ul>
    <div class="sec">보유 아이템</div>
    <ul>${Object.keys(S.inv).map(k => `<li><span>${k}</span><b>×${S.inv[k]}</b></li>`).join("") || "<li><span>아직 없어요. 상점에서 구매해 보세요.</span></li>"}</ul>
    <div class="center"><button class="ghost" onclick="resetAll()">데이터 초기화</button></div>`
};

function render() {
  $("#top").innerHTML = `<div class="pf">Tin<small>Lv. ${S.lv}</small></div><span class="chip">💎 ${S.gem}</span><span class="chip">🪙 ${fmt(S.gold)}</span>`;
  $("#tabs").innerHTML = TABS.map(([k, i, n]) => `<button class="${k === tab ? "on" : ""}" onclick="go('${k}')"><b>${i}</b>${n}</button>`).join("");
  $("#screen").innerHTML = VIEWS[tab]();
  if (B && B.over && tab === "battle") showResult();
  save();
}

/* ===== 상점 / 체스 / 원소 / 프로필 동작 ===== */
function buy(i) {
  const d = DAILY[i];
  if (S[d[3]] < d[2]) return toast("재화가 부족해요");
  S[d[3]] -= d[2];
  S.inv[d[0]] = (S.inv[d[0]] || 0) + 1;
  toast(d[0] + " 구매 완료");
  render();
}
function pull(k) {
  const c = k === 1 ? [1000, "gold"] : [10, "gem"];
  if (S[c[1]] < c[0]) return toast("재화가 부족해요");
  S[c[1]] -= c[0];
  const p = S.pieces[rnd(6)];
  if (k === 1) { p.lv++; toast(`${PT[p.t]} Lv.${p.lv}!`); }
  else { p.e = rnd(8); toast(`${PT[p.t]} → ${EL[p.e].n} 원소`); }
  render();
}
function up(i) {
  const p = S.pieces[i], c = p.lv * 1000;
  if (S.gold < c) return toast(`🪙 ${c} 필요해요`);
  S.gold -= c; p.lv++;
  toast(`${PT[p.t]} Lv.${p.lv}`);
  render();
}
function info(i) {
  $("#info").textContent = i < 8
    ? `${EL[i].i} ${EL[i].n}\n${EL[(i + 1) % 8].n}에 강함 / ${EL[(i + 7) % 8].n}에 약함`
    : "아직 알려지지 않은 원소";
  $("#info").style.whiteSpace = "pre-line";
}
function resetAll() {
  if (confirm("진행 데이터를 모두 지울까요?")) {
    try { localStorage.removeItem(KEY); } catch (e) { /* 무시 */ }
    S = fresh(); B = null; render();
  }
}

/* ===== 전투 (6x6 판, 킹을 잡으면 승리) ===== */
const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const OR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

function startBattle() {
  const b = Array.from({ length: 6 }, () => Array(6).fill(null));
  const lay = [["R", 5, 0], ["N", 5, 1], ["Q", 5, 2], ["K", 5, 3], ["B", 5, 4], ["P", 4, 3]];
  const bonus = (S.w - 1) * 10 + S.s - 1;
  lay.forEach(([t, r, c]) => {
    const p = S.pieces.find(x => x.t === t);
    b[r][c] = { t, e: p.e, lv: p.lv, me: 1 };
    b[5 - r][c] = { t, e: rnd(8), lv: 5 + bonus + rnd(4), me: 0 };
  });
  B = { b, turn: 1, sel: null, moves: [], over: null, msg: "" };
  tab = "battle";
  render();
}

function moves(b, r, c) {
  const p = b[r][c], out = [];
  const inb = (y, x) => y >= 0 && y < 6 && x >= 0 && x < 6;
  const add = (y, x) => {
    if (!inb(y, x)) return false;
    const q = b[y][x];
    if (!q) { out.push([y, x]); return true; }
    if (q.me !== p.me) out.push([y, x]);
    return false;
  };
  const step = (ds, slide) => ds.forEach(([dy, dx]) => {
    let y = r + dy, x = c + dx;
    while (add(y, x) && slide) { y += dy; x += dx; }
  });
  if (p.t === "N") step(KN);
  else if (p.t === "K") step([...OR, ...DG]);
  else if (p.t === "Q") step([...OR, ...DG], 1);
  else if (p.t === "R") step(OR, 1);
  else if (p.t === "B") step(DG, 1);
  else {
    const d = p.me ? -1 : 1;
    if (inb(r + d, c) && !b[r + d][c]) out.push([r + d, c]);
    [-1, 1].forEach(dx => {
      if (inb(r + d, c + dx)) {
        const q = b[r + d][c + dx];
        if (q && q.me !== p.me) out.push([r + d, c + dx]);
      }
    });
  }
  return out;
}

// 공격력 = 레벨 × 상성 배율(유리 1.5 / 불리 0.67)
const pw = (a, d) => a.lv * (beats(a.e, d.e) ? 1.5 : beats(d.e, a.e) ? 0.67 : 1);

function move(fr, fc, tr, tc) {
  const b = B.b, a = b[fr][fc], d = b[tr][tc];
  b[fr][fc] = null;
  if (!d) {
    b[tr][tc] = a; B.msg = "";
  } else if (pw(a, d) >= pw(d, a)) {
    b[tr][tc] = a;
    B.msg = `${a.me ? "내" : "적"} ${PT[a.t]}이(가) ${PT[d.t]}을(를) 쓰러뜨렸어요!`;
    if (d.t === "K") B.over = a.me ? "win" : "lose";
  } else {
    B.msg = `${a.me ? "내" : "적"} ${PT[a.t]}이(가) 반격당해 쓰러졌어요!`;
    if (a.t === "K") B.over = a.me ? "lose" : "win";
  }
  if (b[tr][tc] === a && a.t === "P" && (tr === 0 || tr === 5)) a.t = "Q"; // 폰 승급
}

function tap(r, c) {
  if (!B || B.over || !B.turn) return;
  const p = B.b[r][c];
  if (p && p.me) {
    B.sel = [r, c]; B.moves = moves(B.b, r, c);
  } else if (B.sel && B.moves.some(m => m[0] === r && m[1] === c)) {
    move(B.sel[0], B.sel[1], r, c);
    B.sel = null; B.moves = []; B.turn = 0;
    if (!B.over) setTimeout(() => { if (B) { ai(); render(); } }, 600);
  }
  render();
}

function ai() {
  const all = [];
  B.b.forEach((row, r) => row.forEach((p, c) => {
    if (p && !p.me) moves(B.b, r, c).forEach(m => {
      const d = B.b[m[0]][m[1]];
      const s = d ? (pw(p, d) >= pw(d, p) ? (d.t === "K" ? 100 : 10) : -5) : 0;
      all.push({ r, c, m, s });
    });
  }));
  if (!all.length) { B.over = "win"; return; }
  const top = Math.max(...all.map(x => x.s));
  const pick = all.filter(x => x.s === top);
  const x = pick[rnd(pick.length)];
  move(x.r, x.c, x.m[0], x.m[1]);
  B.turn = 1;
}

function battleUI() {
  const status = B.over ? "전투 종료" : B.turn ? "내 차례" : "적이 생각하는 중...";
  return `<div class="world">${S.w}-${S.s}<small>${status}</small></div>
    <div id="board">${B.b.map((row, r) => row.map((p, c) => {
      const mv = B.moves.some(m => m[0] === r && m[1] === c);
      const sel = B.sel && B.sel[0] === r && B.sel[1] === c;
      return `<button class="sq ${(r + c) % 2 ? "d" : "l"}${sel ? " sel" : ""}${mv ? " mv" : ""}" onclick="tap(${r},${c})">${p ? `<span class="${p.me ? "me" : "en"}">${g(p.t)}</span><i>${EL[p.e].i}</i><u>${p.lv}</u>` : ""}</button>`;
    }).join("")).join("")}</div>
    <p class="hint">${B.msg || "내 기물을 눌러 이동할 칸을 고르세요. 적 킹을 잡으면 승리!"}</p>
    <div class="center"><button class="ghost" onclick="B=null;render()">전투 포기</button></div>`;
}

function showResult() {
  const w = B.over === "win", m = $("#modal");
  m.hidden = false;
  m.innerHTML = `<div class="box"><h2>${w ? "승리!" : "패배"}</h2><p>${w ? "보상 🪙 5,000 · 💎 5" : "기물을 강화하고 다시 도전해 보세요"}</p><button class="gold-btn" onclick="endBattle()">확인</button></div>`;
}
function endBattle() {
  if (B && B.over === "win") { S.gold += 5000; S.gem += 5; S.s++; }
  B = null;
  $("#modal").hidden = true;
  render();
}

render();
