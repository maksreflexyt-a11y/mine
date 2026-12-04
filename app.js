// =========================================================
// PSYGAME • SEASON 2: WINTER PAWS (МОЗГИ ПРИЛОЖЕНИЯ)
// =========================================================

// 1. Конфигурация баланса и 10 Лиг (по 10 уровней на каждую)
const LEAGUES = [
  "Лига 1: Деревянный котёнок",
  "Лига 2: Бронзовый кот",
  "Лига 3: Серебряный кот",
  "Лига 4: Золотой кот",
  "Лига 5: Неоновый кот",
  "Лига 6: Кибер-кот",
  "Лига 7: Плазменный кот",
  "Лига 8: Космический кот",
  "Лига 9: Императорский кот",
  "Лига 10: Бог Психушки 👑"
];

const LEAGUE_GLOWS = [
  "#94a3b8", "#d97706", "#e2e8f0", "#fbbf24", "#38bdf8",
  "#a855f7", "#ec4899", "#22d3ee", "#f43f5e", "#facc15"
];

const TOYS_POOL = [
  { id: "ball_red", ico: "🔴", name: "Неоновый шар", bonus: 5 },
  { id: "ball_blue", ico: "🔵", name: "Ледяной шар", bonus: 5 },
  { id: "bell", ico: "🔔", name: "Кибер-колокольчик", bonus: 8 },
  { id: "candy", ico: "🍬", name: "Карамелька", bonus: 8 },
  { id: "garland", ico: "✨", name: "Плазма-гирлянда", bonus: 10 },
  { id: "star_top", ico: "🌟", name: "Звезда Психушки", bonus: 15 }
];

// 2. Состояние игрока (сохраняется в localStorage; сюда можно подключить бэкенд)
const SAVE_KEY = "psygame_s2_winter_paws_v1";
let state = JSON.parse(localStorage.getItem(SAVE_KEY) || "null") || {
  bal: 150,
  grid:, // 12 ячеек (0 = пусто, 1..100 = уровень кота)
  maxLvl: 1,
  buyCount: 0,
  toys: [], // надетые игрушки на ёлку
  tickets: 3,
  ticketResetTs: Date.now() + 86400000,
  freeCaseTs: 0,
  boostEndTs: 0,
  doneTasks: []
};

const saveState = () => localStorage.setItem(SAVE_KEY, JSON.stringify(state));

const fmt = n => {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + " B";
  if (n >= 1e6) return (n / 1e6).toFixed(2) + " M";
  if (n >= 1e3) return (n / 1e3).toFixed(2) + " K";
  return Math.floor(n * 10) / 10;
};

function showToast(msg) {
  const t = document.getElementById("toast");
  t.innerText = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2300);
}

// Звуковые эффекты (Web Audio API без внешних файлов)
let audioCtx = null;
function playSfx(type) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const now = audioCtx.currentTime;
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === "merge") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(1040, now + 0.14);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now); osc.stop(now + 0.15);
    } else if (type === "tick") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
      osc.start(now); osc.stop(now + 0.04);
    } else if (type === "win") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(523, now);
      osc.frequency.setValueAtTime(659, now + 0.08);
      osc.frequency.setValueAtTime(784, now + 0.16);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.start(now); osc.stop(now + 0.32);
    }
  } catch (e) {}
}

// Эффект вспышки частиц и конфетти на Canvas
const fxCanvas = document.getElementById("fxCanvas");
const fxCtx = fxCanvas.getContext("2d");
let particles = [];
function resizeFx() {
  fxCanvas.width = window.innerWidth;
  fxCanvas.height = window.innerHeight;
}
window.addEventListener("resize", resizeFx);
resizeFx();

function spawnParticles(x, y, count = 22) {
  const colors = ["#38bdf8", "#a855f7", "#ec4899", "#fbbf24", "#4ade80"];
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 2 + Math.random() * 5;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.5,
      life: 1,
      col: colors[i % colors.length],
      size: 4 + Math.random() * 4
    });
  }
}

(function animFx() {
  fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
  particles = particles.filter(p => p.life > 0.02);
  particles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.15;
    p.life *= 0.93;
    fxCtx.globalAlpha = p.life;
    fxCtx.fillStyle = p.col;
    fxCtx.beginPath();
    fxCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    fxCtx.fill();
  });
  fxCtx.globalAlpha = 1;
  requestAnimationFrame(animFx);
})();

// 3. Формулы экономики и рендер поля 3x4 (Коты)
const getBuyCost = () => Math.floor(50 * Math.pow(1.35, state.buyCount));
const getCatBaseIncome = lvl => 2 * Math.pow(1.28, lvl - 1);
const getTreeBonusPct = () => state.toys.reduce((sum, t) => sum + t.bonus, 0);

function getTotalIncomePerSec() {
  let raw = 0;
  state.grid.forEach(lvl => {
    if (lvl > 0) raw += getCatBaseIncome(lvl);
  });
  const treeMult = 1 + getTreeBonusPct() / 100;
  const boostMult = Date.now() < state.boostEndTs ? 2 : 1;
  return raw * treeMult * boostMult;
}

let selectedSlot = null;
let dragFromIdx = null;

function renderGrid() {
  const gridEl = document.getElementById("mergeGrid");
  gridEl.innerHTML = "";

  state.grid.forEach((lvl, idx) => {
    const slot = document.createElement("div");
    slot.className = "cat-slot" + (lvl > 0 ? " has-cat" : "") + (selectedSlot === idx ? " selected" : "");
    slot.dataset.idx = idx;

    if (lvl > 0) {
      const league = Math.min(10, Math.ceil(lvl / 10));
      const glow = LEAGUE_GLOWS[league - 1];
      slot.style.borderColor = glow;
      slot.style.boxShadow = `0 0 ${8 + (lvl % 10) * 1.4}px ${glow}55`;

      slot.innerHTML = `
        <div class="lvl-badge" style="border-color:${glow};color:${glow}">Ур. ${lvl}</div>
        <div class="cat-img-wrap">
          <img src="images/cat_${league}.png" alt="Ур.${lvl}"
               onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
          <div class="cat-fallback" style="display:none;border-color:${glow}">🐱</div>
        </div>
      `;

      // Drag & Drop для ПК
      slot.draggable = true;
      slot.ondragstart = () => { dragFromIdx = idx; slot.classList.add("dragging"); };
      slot.ondragend = () => { slot.classList.remove("dragging"); };

      // Touch-перетаскивание для смартфонов
      slot.ontouchstart = e => {
        dragFromIdx = idx;
        slot.classList.add("dragging");
      };
      slot.ontouchend = e => {
        slot.classList.remove("dragging");
        const touch = e.changedTouches[0];
        const targetEl = document.elementFromPoint(touch.clientX, touch.clientY)?.closest(".cat-slot");
        if (targetEl && dragFromIdx !== null) {
          const toIdx = parseInt(targetEl.dataset.idx, 10);
          if (toIdx !== dragFromIdx) handleMoveOrMerge(dragFromIdx, toIdx, targetEl);
        }
        dragFromIdx = null;
      };
    }

    slot.ondragover = e => e.preventDefault();
    slot.ondrop = () => {
      if (dragFromIdx !== null && dragFromIdx !== idx) {
        handleMoveOrMerge(dragFromIdx, idx, slot);
        dragFromIdx = null;
      }
    };

    // Тап по двум одинаковым котам или перемещение
    slot.onclick = () => {
      if (selectedSlot === null) {
        if (lvl > 0) {
          selectedSlot = idx;
          renderGrid();
        }
      } else if (selectedSlot === idx) {
        selectedSlot = null;
        renderGrid();
      } else {
        handleMoveOrMerge(selectedSlot, idx, slot);
        selectedSlot = null;
      }
    };

    gridEl.appendChild(slot);
  });
}
function handleMoveOrMerge(from, to, targetEl) {
  const a = state.grid[from];
  const b = state.grid[to];
  if (a <= 0) return;

  if (b === 0) {
    state.grid[to] = a;
    state.grid[from] = 0;
  } else if (a === b && a < 100) {
    const nextLvl = a + 1;
    state.grid[to] = nextLvl;
    state.grid[from] = 0;
    if (nextLvl > state.maxLvl) state.maxLvl = nextLvl;
    playSfx("merge");
    const rect = targetEl.getBoundingClientRect();
    spawnParticles(rect.left + rect.width / 2, rect.top + rect.height / 2, 26);
    showToast(`✨ Слияние! Получен кот Ур. ${nextLvl}!`);
  } else {
    state.grid[to] = a;
    state.grid[from] = b;
  }
  saveState();
  renderGrid();
  updateUI();
}

function buyCat() {
  const cost = getBuyCost();
  if (state.bal < cost) {
    showToast(`❌ Нужно ${fmt(cost)} ❄️!`);
    return;
  }
  const emptyIdx = state.grid.findIndex(x => x === 0);
  if (emptyIdx === -1) {
    showToast("⚠️ Поле 3×4 заполнено! Соедини котов.");
    return;
  }
  state.bal -= cost;
  state.grid[emptyIdx] = 1;
  state.buyCount++;
  playSfx("tick");
  saveState();
  renderGrid();
  updateUI();
}

// 4. Вкладка Ёлка (игрушки и ежедневные билеты)
function renderTree() {
  document.getElementById("treeLvl").innerText = 1 + state.toys.length;
  document.getElementById("treeTotalBonus").innerText = `+${getTreeBonusPct()}%`;
  const slotsEl = document.getElementById("ornamentSlots");
  slotsEl.innerHTML = state.toys.length
    ? state.toys.map(t => `<div class="toy-pill">${t.ico} ${t.name} (+${t.bonus}%)</div>`).join("")
    : `<span class="muted">Пока нет игрушек — открой за билет или выполни задание!</span>`;
}

function useTicketForToy() {
  if (state.tickets <= 0) {
    showToast("⏳ Билеты закончились! Жди обновления или выполни задание.");
    return;
  }
  state.tickets--;
  const toy = TOYS_POOL[Math.floor(Math.random() * TOYS_POOL.length)];
  state.toys.push(toy);
  playSfx("win");
  spawnParticles(window.innerWidth / 2, window.innerHeight / 2, 30);
  showToast(`🎄 Повешена игрушка: ${toy.ico} ${toy.name} (+${toy.bonus}%)!`);
  saveState();
  renderTree();
  updateUI();
}

// 5. Вкладка Кейсы и CS:GO рулетка
const CASES_DATA = [
  {
    id: "free",
    title: "Бесплатный Ледяной Кейс",
    img: "images/case_free.png",
    fallback: "🧊",
    type: "free",
    desc: "Раз в 24ч: Снежинки, игрушка на ёлку или кот макс. уровня!",
    loot: [
      { ico: "❄️", n: "250 ❄️", w: 40, act: () => { state.bal += 250; } },
      { ico: "❄️", n: "600 ❄️", w: 25, act: () => { state.bal += 600; } },
      { ico: "🎄", n: "Игрушка на Ёлку", w: 20, act: () => { state.toys.push(TOYS_POOL[Math.floor(Math.random() * TOYS_POOL.length)]); renderTree(); } },
      { ico: "🐱", n: "Кот Макс. Ур.!", w: 15, act: () => spawnSpecificCat(state.maxLvl) }
    ]
  },
  {
    id: "coin",
    title: "Неоновый Кейс (500 ❄️)",
    img: "images/case_coin.png",
    fallback: "📦",
    type: "coin",
    cost: 500,
    desc: "Буст скорости x2 на 10 мин, Снежинки или редкий кот!",
    loot: [
      { ico: "❄️", n: "350 ❄️", w: 35, act: () => { state.bal += 350; } },
      { ico: "⚡", n: "Буст x2 (10 мин)", w: 30, act: () => { state.boostEndTs = Math.max(Date.now(), state.boostEndTs) + 600000; } },
      { ico: "❄️", n: "1 500 ❄️", w: 20, act: () => { state.bal += 1500; } },
      { ico: "👑", n: "Кот +2 Уровня!", w: 15, act: () => spawnSpecificCat(Math.min(100, state.maxLvl + 2)) }
    ]
  },
  {
    id: "vip15",
    title: "VIP Кейс (15 ⭐️)",
    img: "images/case_vip.png",
    fallback: "⭐",
    type: "vip",
    stars: 15,
    desc: "Топ-кот +3 ур., Авто-мердж, 150 ⭐️ или NFT-подарок!",
    loot: [
      { ico: "🐱", n: "Кот +3 Ур.", w: 40, act: () => spawnSpecificCat(Math.min(100, state.maxLvl + 3)) },
      { ico: "🤖", n: "Авто-мердж полей", w: 35, act: () => autoMergeAll() },
      { ico: "⭐️", n: "150 Звёзд TG", w: 20, act: () => alert("🎁 Выигрыш: 150 Звёзд Telegram! Сделай скриншот и отправь админу чата!") },
      { ico: "✈️", n: "TG Premium 3 мес.", w: 5, act: () => alert("🎁 Выигрыш: Telegram Premium 3 мес.! Сделай скриншот и отправь админу!") }
    ]
  },
  {
    id: "vip50",
    title: "Элитный VIP Кейс (50 ⭐️)",
    img: "images/case_vip.png",
    fallback: "👑",
    type: "vip",
    stars: 50,
    desc: "Кот +5 ур., 500 ⭐️, TG Premium 6 мес. или NFT-подарок!",
    loot: [
      { ico: "👑", n: "Кот +5 Ур.", w: 45, act: () => spawnSpecificCat(Math.min(100, state.maxLvl + 5)) },
      { ico: "⭐️", n: "500 Звёзд TG", w: 30, act: () => alert("🎁 Выигрыш: 500 Звёзд Telegram! Сделай скриншот и отправь админу!") },
      { ico: "💎", n: "TG Premium 6 мес.", w: 15, act: () => alert("🎁 Выигрыш: Telegram Premium 6 мес.! Сделай скриншот и отправь админу!") },
      { ico: "🏆", n: "NFT-Подарок TG", w: 10, act: () => alert("🎁 ДЖЕКПОТ: NFT-Подарок Telegram! Сделай скриншот и отправь админу!") }
    ]
  }
];

function spawnSpecificCat(lvl) {
  const empty = state.grid.findIndex(x => x === 0);
  if (empty !== -1) {
    state.grid[empty] = lvl;
  } else {
    const minIdx = state.grid.indexOf(Math.min(...state.grid));
    state.grid[minIdx] = Math.max(state.grid[minIdx], lvl);
  }
  if (lvl > state.maxLvl) state.maxLvl = lvl;
  renderGrid();
}

function autoMergeAll() {
  let merged = false;
  for (let i = 0; i < 12; i++) {
    for (let j = i + 1; j < 12; j++) {
      if (state.grid[i] > 0 && state.grid[i] === state.grid[j] && state.grid[i] < 100) {
        state.grid[i]++;
        state.grid[j] = 0;
        if (state.grid[i] > state.maxLvl) state.maxLvl = state.grid[i];
        merged = true;
      }
    }
  }
  renderGrid();
  showToast(merged ? "🤖 Авто-мердж соединил всех парных котов!" : "🤖 Парных котов на поле сейчас нет!");
}

function renderCases() {
  const box = document.getElementById("casesList");
  const canFree = Date.now() - state.freeCaseTs >= 86400000;
  box.innerHTML = CASES_DATA.map(c => {
    let btnTxt = c.type === "free" ? (canFree ? "Открыть 🎁" : "Жди 24ч ⏳") : (c.type === "coin" ? `${c.cost} ❄️` : `${c.stars} ⭐️`);
    let dis = c.type === "free" && !canFree ? "disabled" : "";
    return `
      <div class="case-card">
        <div class="case-thumb">
          <img src="${c.img}" alt="${c.title}" onerror="this.style.display='none';this.nextElementSibling.style.display='block'">
          <span style="display:none">${c.fallback}</span>
        </div>
        <div style="flex:1;text-align:left">
          <b style="font-size:13px">${c.title}</b>
          <div class="muted">${c.desc}</div>
        </div>
        <button class="btn-neon" ${dis} onclick="openRouletteModal('${c.id}')">${btnTxt}</button>
      </div>
    `;
  }).join("");
}

let activeCase = null;
let isSpinning = false;

function openRouletteModal(id) {
  const c = CASES_DATA.find(x => x.id === id);
  if (!c) return;
  if (c.type === "free" && Date.now() - state.freeCaseTs < 86400000) return;
  if (c.type === "coin" && state.bal < c.cost) {
    showToast(`❌ Нужно ${c.cost} ❄️!`);
    return;
  }

  activeCase = c;
  document.getElementById("rCaseTitle").innerText = c.title;
  document.getElementById("rLootPreview").innerHTML = c.loot.map(l => `<span class="loot-tag">${l.ico} ${l.n}</span>`).join("");

  const track = document.getElementById("csTrack");
  track.style.transition = "none";
  track.style.transform = "translateX(-42px)";
  track.innerHTML = Array.from({ length: 18 }, (_, i) => {
    const it = c.loot[i % c.loot.length];
    return `<div class="cs-card"><span>${it.ico}</span><b>${it.n}</b></div>`;
  }).join("");

  const spinBtn = document.getElementById("spinBtn");
  spinBtn.disabled = false;
  spinBtn.onclick = startRouletteSpin;
  document.getElementById("rouletteModal").classList.add("open");
}

function closeRoulette() {
  if (!isSpinning) document.getElementById("rouletteModal").classList.remove("open");
}

function pickWeighted(items) {
  const total = items.reduce((s, x) => s + x.w, 0);
  let r = Math.random() * total;
  for (const it of items) {
    if (r < it.w) return it;
    r -= it.w;
  }
  return items;
}

function startRouletteSpin() {
  if (!activeCase || isSpinning) return;
  if (activeCase.type === "free") state.freeCaseTs = Date.now();
  if (activeCase.type === "coin") state.bal -= activeCase.cost;
  if (activeCase.type === "vip") showToast(`⭐ Симуляция VIP-открытия за ${activeCase.stars} ⭐️!`);

  isSpinning = true;
  document.getElementById("spinBtn").disabled = true;

  const winItem = pickWeighted(activeCase.loot);
  const winIndex = 28;
  const track = document.getElementById("csTrack");
  track.style.transition = "none";
  track.style.transform = "translateX(-42px)";

  track.innerHTML = Array.from({ length: 36 }, (_, i) => {
    const it = i === winIndex ? winItem : pickWeighted(activeCase.loot);
    return `<div class="cs-card"><span>${it.ico}</span><b>${it.n}</b></div>`;
  }).join("");

  const shift = -(winIndex * 90 + 42 + (Math.floor(Math.random() * 44) - 22));
  requestAnimationFrame(() => requestAnimationFrame(() => {
    track.style.transition = "transform 4.4s cubic-bezier(0.12, 0.85, 0.18, 1)";
    track.style.transform = `translateX(${shift}px)`;
  }));

  let lastStep = 0;
  const startT = performance.now();
  (function tickSound(now) {
    if (!isSpinning) return;
    const mat = new WebKitCSSMatrix(window.getComputedStyle(track).transform);
    const step = Math.floor(Math.abs(mat.m41) / 90);
    if (step !== lastStep) { lastStep = step; playSfx("tick"); }
    if (now - startT < 4400) requestAnimationFrame(tickSound);
  })(startT);

  setTimeout(() => {
    isSpinning = false;
    winItem.act();
    playSfx("win");
    spawnParticles(window.innerWidth / 2, window.innerHeight / 2, 40);
    showToast(`🎉 Выпало: ${winItem.ico} ${winItem.n}!`);
    saveState();
    renderCases();
    updateUI();
  }, 4550);
}
// 6. Вкладка Казик: Краш-Санта и Плинко-Ёлка
function showCasinoGame(name) {
  document.getElementById("game-crash").style.display = name === "crash" ? "block" : "none";
  document.getElementById("game-plinko").style.display = name === "plinko" ? "block" : "none";
  document.getElementById("btnCrash").classList.toggle("act", name === "crash");
  document.getElementById("btnPlinko").classList.toggle("act", name === "plinko");
  if (name === "plinko") drawPlinkoBoard();
}

let crashRunning = false;
let crashMult = 1.0;
let crashTarget = 2.0;
let crashBetVal = 0;
let crashTimer = null;

function handleCrashBtn() {
  const btn = document.getElementById("crashActionBtn");
  const multEl = document.getElementById("crashMult");
  const santaEl = document.getElementById("santaFly");
  const statEl = document.getElementById("crashStatus");

  if (!crashRunning) {
    const bet = parseFloat(document.getElementById("crashBet").value || "0");
    if (bet < 10 || state.bal < bet) {
      showToast("❌ Недостаточно ❄️ для ставки (мин. 10)!");
      return;
    }
    state.bal -= bet;
    saveState();
    updateUI();

    crashBetVal = bet;
    crashRunning = true;
    crashMult = 1.0;
    crashTarget = Math.random() < 0.15 ? 1.1 : +(1.15 + Math.pow(Math.random(), 2.2) * 8.85).toFixed(2);
    btn.innerText = "💰 Забрать";
    statEl.innerText = "Санта набирает высоту...";
    multEl.style.color = "#38bdf8";

    crashTimer = setInterval(() => {
      crashMult = +(crashMult + 0.04 * (1 + crashMult * 0.12)).toFixed(2);
      multEl.innerText = "x" + crashMult.toFixed(2);
      const shiftX = Math.min(220, (crashMult - 1) * 45);
      const shiftY = Math.min(105, (crashMult - 1) * 24);
      santaEl.style.transform = `translate(${shiftX}px, -${shiftY}px)`;

      if (crashMult >= crashTarget) {
        clearInterval(crashTimer);
        crashRunning = false;
        multEl.style.color = "#f87171";
        statEl.innerText = `💥 Улетел на x${crashTarget.toFixed(2)}! Ставка сгорела.`;
        btn.innerText = "🚀 Старт";
        setTimeout(() => { santaEl.style.transform = "translate(0,0)"; }, 1200);
      }
    }, 90);
  } else {
    clearInterval(crashTimer);
    crashRunning = false;
    const win = Math.floor(crashBetVal * crashMult);
    state.bal += win;
    playSfx("win");
    spawnParticles(window.innerWidth / 2, 240, 24);
    statEl.innerText = `🎉 Забрано +${fmt(win)} ❄️ (x${crashMult.toFixed(2)})!`;
    btn.innerText = "🚀 Старт";
    santaEl.style.transform = "translate(0,0)";
    saveState();
    updateUI();
  }
}

const PLINKO_MULTS = [10, 5, 2, 0.5, 0.2, 0.5, 2, 5, 10];
let plinkoBalls = [];

function drawPlinkoBoard() {
  const cvs = document.getElementById("plinkoCanvas");
  if (!cvs) return;
  const ctx = cvs.getContext("2d");
  ctx.clearRect(0, 0, cvs.width, cvs.height);

  ctx.fillStyle = "#c084fc";
  for (let row = 0; row < 7; row++) {
    const pins = row + 3;
    const spacing = 30;
    const startX = cvs.width / 2 - ((pins - 1) * spacing) / 2;
    const y = 36 + row * 28;
    for (let p = 0; p < pins; p++) {
      ctx.beginPath();
      ctx.arc(startX + p * spacing, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = "#38bdf8";
  plinkoBalls.forEach(b => {
    ctx.beginPath();
    ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
    ctx.fill();
  });
}

function dropPlinkoBall() {
  const bet = parseFloat(document.getElementById("plinkoBet").value || "0");
  if (bet < 10 || state.bal < bet) {
    showToast("❌ Недостаточно ❄️ для ставки!");
    return;
  }
  state.bal -= bet;
  saveState();
  updateUI();

  const ball = { x: 160 + (Math.random() * 8 - 4), y: 14, row: 0, bet };
  plinkoBalls.push(ball);
  playSfx("tick");
}

setInterval(() => {
  if (!plinkoBalls.length) return;
  plinkoBalls.forEach((b, idx) => {
    b.y += 4.5;
    const curRow = Math.floor((b.y - 30) / 28);
    if (curRow > b.row && curRow <= 7) {
      b.row = curRow;
      b.x += (Math.random() < 0.5 ? -1 : 1) * (13 + Math.random() * 4);
      playSfx("tick");
    }
    if (b.y >= 248) {
      const bucket = Math.max(0, Math.min(8, Math.floor((b.x - 16) / 32)));
      const mult = PLINKO_MULTS[bucket];
      const win = Math.floor(b.bet * mult);
      state.bal += win;
      if (mult >= 2) { playSfx("win"); spawnParticles(window.innerWidth / 2, 320, 20); }
      showToast(`🎄 Плинко x${mult}: +${fmt(win)} ❄️!`);
      plinkoBalls.splice(idx, 1);
      saveState();
      updateUI();
    }
  });
  drawPlinkoBoard();
}, 30);
// 7. Вкладка Задания и Реферальная ссылка
const TASKS_LIST = [
  { id: "sub_chat", title: "📢 Подписаться на наш чат", desc: "Вступай в официальную группу PsyGame", rewTxt: "+1 Игрушка на Ёлку 🎄", action: () => giveTaskToy("sub_chat") },
  { id: "invite_fr", title: "👥 Пригласить друга", desc: "Поделись реферальной ссылкой с другом", rewTxt: "+2 Билета 🎟 и +300 ❄️", action: () => shareReferral() },
  { id: "daily_in", title: "🔥 Ежедневный визит в Season 2", desc: "Забери стартовый бонус активности", rewTxt: "+250 ❄️", action: () => giveTaskCoins("daily_in", 250) },
  { id: "dress_tree", title: "✨ Нарядить Новогоднюю Ёлку", desc: "Повесь хотя бы 2 игрушки на ёлку", rewTxt: "+500 ❄️", action: () => checkTreeTask() }
];

function renderTasks() {
  const list = document.getElementById("tasksList");
  list.innerHTML = TASKS_LIST.map(t => {
    const done = state.doneTasks.includes(t.id);
    return `
      <div class="card-box row-between">
        <div>
          <b style="font-size:13px">${t.title}</b>
          <div class="muted">${t.desc}</div>
          <div style="font-size:11px;color:#38bdf8;font-weight:800;margin-top:2px">${t.rewTxt}</div>
        </div>
        <button class="btn-neon" ${done ? "disabled" : ""} onclick="runTask('${t.id}')">${done ? "Готово ✅" : "Выполнить"}</button>
      </div>
    `;
  }).join("");
}

function runTask(id) {
  const t = TASKS_LIST.find(x => x.id === id);
  if (t && !state.doneTasks.includes(id)) t.action();
}

function giveTaskToy(id) {
  state.doneTasks.push(id);
  const toy = TOYS_POOL[Math.floor(Math.random() * TOYS_POOL.length)];
  state.toys.push(toy);
  playSfx("win");
  showToast(`🎄 Получена игрушка: ${toy.ico} ${toy.name}!`);
  saveState(); renderTree(); renderTasks(); updateUI();
}

function giveTaskCoins(id, amount) {
  state.doneTasks.push(id);
  state.bal += amount;
  playSfx("win");
  showToast(`❄️ Начислено +${amount} ❄️!`);
  saveState(); renderTasks(); updateUI();
}

function checkTreeTask() {
  if (state.toys.length < 2) {
    showToast("🎄 Сначала повесь минимум 2 игрушки во вкладке «Ёлка»!");
    return;
  }
  giveTaskCoins("dress_tree", 500);
}

function shareReferral() {
  const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user;
  const uid = tgUser?.id || "player";
  const refUrl = `https://t.me{uid}`;
  const shareLink = `https://t.me{encodeURIComponent(refUrl)}&text=${encodeURIComponent("🐾 Залетай в PsyGame • Season 2: Winter Paws! Сливай котов до 100 ур. и крути кейсы!")}`;

  if (!state.doneTasks.includes("invite_fr")) {
    state.doneTasks.push("invite_fr");
    state.tickets += 2;
    state.bal += 300;
    playSfx("win");
    showToast("🎉 +2 🎟 и +300 ❄️ за приглашение!");
    saveState(); renderTasks(); updateUI();
  }
  if (window.Telegram?.WebApp?.openTelegramLink) window.Telegram.WebApp.openTelegramLink(shareLink);
  else window.open(shareLink, "_blank");
}

// 8. Навигация, загрузка рекорда Season 1 и основной игровой цикл
function enterGame(tabId) {
  playSfx("win");
  const sp = document.getElementById("splash");
  if (sp) sp.style.display = "none";
  switchTab(tabId);
}

function switchTab(tabId) {
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("act"));
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("act"));
  const target = document.getElementById("tab-" + tabId);
  if (target) target.classList.add("act");
  const btn = document.querySelector(`.nav-btn[data-tab="${tabId}"]`);
  if (btn) btn.classList.add("act");

  if (tabId === "tree") renderTree();
  if (tabId === "cases") renderCases();
  if (tabId === "tasks") renderTasks();
  if (tabId === "casino") drawPlinkoBoard();
}

function updateUI() {
  document.getElementById("balVal").innerText = fmt(state.bal);
  document.getElementById("incVal").innerText = fmt(getTotalIncomePerSec());
  document.getElementById("treeMultTag").innerText = `+${getTreeBonusPct()}% 🎄`;
  document.getElementById("buyCostVal").innerText = fmt(getBuyCost()) + " ❄️";
  document.getElementById("ticketsVal").innerText = state.tickets;

  const lgIdx = Math.min(9, Math.floor((state.maxLvl - 1) / 10));
  document.getElementById("lgName").innerText = LEAGUES[lgIdx];
  document.getElementById("lgProgTxt").innerText = `Макс: Ур. ${state.maxLvl}`;
  const pct = ((state.maxLvl - 1) % 10 + 1) * 10;
  document.getElementById("lgFill").style.width = (state.maxLvl >= 100 ? 100 : pct) + "%";

  const boostChip = document.getElementById("boostChip");
  if (Date.now() < state.boostEndTs) {
    boostChip.style.display = "inline-block";
    const rem = Math.ceil((state.boostEndTs - Date.now()) / 1000);
    const m = String(Math.floor(rem / 60)).padStart(2, "0");
    const s = String(rem % 60).padStart(2, "0");
    document.getElementById("boostTmr").innerText = `${m}:${s}`;
  } else {
    boostChip.style.display = "none";
  }

  if (Date.now() >= state.ticketResetTs) {
    state.tickets = Math.max(state.tickets, 3);
    state.ticketResetTs = Date.now() + 86400000;
    saveState();
  }
  const tRem = Math.max(0, state.ticketResetTs - Date.now());
  const th = String(Math.floor(tRem / 3600000)).padStart(2, "0");
  const tm = String(Math.floor((tRem % 3600000) / 60000)).padStart(2, "0");
  const ts = String(Math.floor((tRem % 60000) / 1000)).padStart(2, "0");
  document.getElementById("ticketTimer").innerText = `Обновление через: ${th}:${tm}:${ts}`;
}

setInterval(() => {
  const inc = getTotalIncomePerSec();
  if (inc > 0) {
    state.bal += inc;
    saveState();
  }
  updateUI();
}, 1000);

(function initApp() {
  try {
    const tg = window.Telegram?.WebApp;
    if (tg) {
      tg.ready();
      tg.expand();
      const u = tg.initDataUnsafe?.user;
      if (u) {
        document.getElementById("userChip").innerText = "🐾 " + (u.username ? "@" + u.username : u.first_name);
      }
    }
  } catch (e) {}

  const s1Raw = JSON.parse(localStorage.getItem("crystal_drop_v2") || "null");
  if (s1Raw && s1Raw.bal > 0) {
    const txt = `Ваш рекорд Season 1: ${fmt(s1Raw.bal)} 💎 (зафиксировано для Airdrop)`;
    document.getElementById("s1SplashStat").innerText = txt;
    document.getElementById("s1RecordText").innerText = txt;
  }

  renderGrid();
  renderTree();
  renderCases();
  renderTasks();
  updateUI();
})();
