// Letterfall: the browser layer. Owns the screens, the animation loop,
// keyboard + mouse input, the HUD, the tray, and the popups. All rules
// (scoring, rain, words) live in the sibling modules — this file only
// wires them to the page.
import { checkWord, comboMultiplier, fallSpeed, levelFor, levelProgress, spawnIntervalMs, wordScore } from "./scoring.mjs";
import { COLUMNS, FIELD_HEIGHT, TILE_SIZE, catchLetter, catchTile, createRain, spawnTile, stepRain } from "./rain.mjs";
import { setMuted, sfx } from "./sound.mjs";

const HEARTS = 3;
const FREEZE_MS = 5000;
const TRAY_MAX = 10;

const $ = (id) => document.getElementById(id);

const state = {
  screen: "menu",
  score: 0,
  best: 0,
  combo: 0,
  bestCombo: 0,
  hearts: HEARTS,
  wordsFound: 0,
  usedWords: new Set(),
  foundWords: [],
  longestWord: "",
  tray: [],
  trayHasStar: false,
  level: 1,
  rain: createRain(),
  spawnTimer: 0,
  freezeUntil: 0,
  lastTime: 0,
  raf: 0,
};

const els = {};
let tileEls = new Map();

function loadBest() {
  try {
    state.best = Number(localStorage.getItem("letterfall-best") ?? 0) || 0;
  } catch {
    state.best = 0;
  }
}

function saveBest() {
  try {
    localStorage.setItem("letterfall-best", String(state.best));
  } catch {
    // Private mode or blocked storage: best score just won't persist.
  }
}

function showScreen(name) {
  state.screen = name;
  $("screen-menu").hidden = name !== "menu";
  $("screen-pause").hidden = name !== "pause";
  $("screen-over").hidden = name !== "over";
  $("game-panel").classList.toggle("dimmed", name === "menu");
}

function setMessage(text, kind = "") {
  const el = $("message");
  el.textContent = text;
  el.className = kind ? `msg ${kind}` : "msg";
}

function renderHud() {
  $("hud-score").textContent = state.score;
  $("hud-best").textContent = state.best;
  $("hud-level").textContent = state.level;
  $("hud-combo").textContent = `x${comboMultiplier(state.combo).toFixed(2).replace(/\.?0+$/, "")}`;
  $("hud-words").textContent = state.wordsFound;
  $("hud-hearts").textContent = "♥".repeat(state.hearts) + "♡".repeat(HEARTS - state.hearts);
  $("level-fill").style.width = `${Math.round(levelProgress(state.wordsFound) * 100)}%`;
  $("level-label").textContent = `Level ${state.level} — ${state.wordsFound % 5}/5 words to next level`;
  $("tray-star").hidden = !state.trayHasStar;
}

function renderTray() {
  const tray = $("tray");
  tray.innerHTML = "";
  for (const item of state.tray) {
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = `tray-tile${item.kind === "star" ? " star" : ""}${item.kind === "freeze" ? " freeze" : ""}`;
    tile.textContent = item.letter.toUpperCase();
    tile.title = "Click to release this letter";
    tile.addEventListener("click", () => releaseTrayLetter(item.id));
    tray.appendChild(tile);
  }
  for (let i = state.tray.length; i < TRAY_MAX; i++) {
    const slot = document.createElement("span");
    slot.className = "tray-slot";
    tray.appendChild(slot);
  }
  $("btn-spell").disabled = state.tray.length === 0;
  $("btn-clear").disabled = state.tray.length === 0;
}

function popup(text, x, y) {
  const box = $("popups");
  // Only the latest score floats: an older popup still rising would
  // collide with the new one when words are spelled in quick succession.
  box.querySelectorAll(".popup").forEach((el) => el.remove());
  const el = document.createElement("div");
  el.className = "popup";
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  box.appendChild(el);
  window.setTimeout(() => el.remove(), 1100);
}

function columnX(col) {
  const area = $("rain-area");
  const colW = area.clientWidth / COLUMNS;
  return col * colW + (colW - TILE_SIZE) / 2;
}

function renderTiles() {
  const area = $("rain-area");
  const seen = new Set();
  for (const tile of state.rain.tiles) {
    seen.add(tile.id);
    let el = tileEls.get(tile.id);
    if (!el) {
      el = document.createElement("button");
      el.type = "button";
      el.className = `fall-tile${tile.kind === "star" ? " star" : ""}${tile.kind === "freeze" ? " freeze" : ""}`;
      el.dataset.tileId = String(tile.id);
      el.addEventListener("click", () => catchById(tile.id));
      area.appendChild(el);
      tileEls.set(tile.id, el);
    }
    el.textContent = tile.kind === "star" ? `★${tile.letter.toUpperCase()}` : tile.kind === "freeze" ? `❄${tile.letter.toUpperCase()}` : tile.letter.toUpperCase();
    el.style.left = `${columnX(tile.col)}px`;
    el.style.transform = `translateY(${tile.y}px)`;
  }
  for (const [id, el] of tileEls) {
    if (!seen.has(id)) {
      el.remove();
      tileEls.delete(id);
    }
  }
}

function freezeLeft() {
  return Math.max(0, state.freezeUntil - performance.now());
}

function isFrozen() {
  return freezeLeft() > 0;
}

function activateFreeze() {
  state.freezeUntil = performance.now() + FREEZE_MS;
  sfx.freeze();
  setMessage("❄ Frozen! The rain stops for 5 seconds.", "good");
  $("freeze-banner").hidden = false;
}

function addToTray(tile) {
  if (state.tray.length >= TRAY_MAX) {
    setMessage("Tray is full — spell a word or clear it.", "bad");
    return false;
  }
  state.tray.push({ id: tile.id, letter: tile.letter, kind: tile.kind });
  if (tile.kind === "star") state.trayHasStar = true;
  if (tile.kind === "freeze") activateFreeze();
  renderTray();
  renderHud();
  return true;
}

function catchByLetter(letter) {
  if (state.screen !== "playing") return;
  if (state.tray.length >= TRAY_MAX) {
    setMessage("Tray is full — spell a word or clear it.", "bad");
    return;
  }
  const tile = catchLetter(state.rain, letter);
  if (!tile) return;
  sfx.catch();
  addToTray(tile);
  renderTiles();
}

function catchById(id) {
  if (state.screen !== "playing") return;
  if (state.tray.length >= TRAY_MAX) {
    setMessage("Tray is full — spell a word or clear it.", "bad");
    return;
  }
  const tile = catchTile(state.rain, id);
  if (!tile) return;
  sfx.catch();
  addToTray(tile);
  renderTiles();
}

function releaseTrayLetter(id) {
  const idx = state.tray.findIndex((item) => item.id === id);
  if (idx < 0) return;
  state.tray.splice(idx, 1);
  state.trayHasStar = state.tray.some((item) => item.kind === "star");
  sfx.click();
  renderTray();
  renderHud();
}

function releaseLastTrayLetter() {
  const last = state.tray[state.tray.length - 1];
  if (last) releaseTrayLetter(last.id);
}

function clearTray() {
  state.tray = [];
  state.trayHasStar = false;
  renderTray();
  renderHud();
}

function spell() {
  if (state.screen !== "playing") return;
  if (state.tray.length === 0) {
    setMessage("Catch some letters first — type a letter or click a tile.", "");
    return;
  }
  const word = state.tray.map((item) => item.letter).join("");
  const check = checkWord(word, state.usedWords);
  if (!check.ok) {
    state.combo = 0;
    sfx.invalid();
    setMessage(check.reason, "bad");
    $("tray").classList.add("shake");
    window.setTimeout(() => $("tray").classList.remove("shake"), 400);
    clearTray();
    renderHud();
    return;
  }
  state.combo += 1;
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  const points = wordScore(word, state.combo, state.trayHasStar);
  state.score += points;
  state.best = Math.max(state.best, state.score);
  state.wordsFound += 1;
  state.usedWords.add(word);
  state.foundWords.push(word);
  if (word.length > state.longestWord.length) state.longestWord = word;
  sfx.valid();
  const panel = $("game-panel").getBoundingClientRect();
  const trayBox = $("tray").getBoundingClientRect();
  popup(`+${points} ${word.toUpperCase()}`, trayBox.left - panel.left + trayBox.width / 2 - 40, trayBox.top - panel.top - 84);
  const starNote = state.trayHasStar ? " ★ double!" : "";
  const comboNote = state.combo > 1 ? ` Combo x${comboMultiplier(state.combo)}!` : "";
  setMessage(`+${points} — ${word.toUpperCase()}!${starNote}${comboNote}`, "good");
  const chip = document.createElement("span");
  chip.className = "word-chip";
  chip.textContent = word.toUpperCase();
  $("found-words").appendChild(chip);
  const newLevel = levelFor(state.wordsFound);
  if (newLevel > state.level) {
    state.level = newLevel;
    sfx.levelUp();
    setMessage(`Level ${state.level}! The rain falls faster.`, "good");
  }
  clearTray();
  renderHud();
}

function loseHeart(tile) {
  state.hearts -= 1;
  state.combo = 0;
  sfx.splash();
  const area = $("rain-area");
  area.classList.add("flash");
  window.setTimeout(() => area.classList.remove("flash"), 300);
  setMessage(`"${tile.letter.toUpperCase()}" splashed! ${state.hearts} ${state.hearts === 1 ? "heart" : "hearts"} left.`, "bad");
  renderHud();
  if (state.hearts <= 0) endGame();
}

function loop(now) {
  state.raf = requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - state.lastTime) / 1000 || 0);
  state.lastTime = now;
  if (state.screen !== "playing") return;
  if (isFrozen()) {
    $("freeze-time").textContent = (freezeLeft() / 1000).toFixed(1);
  } else {
    $("freeze-banner").hidden = true;
  }
  if (!isFrozen()) {
    state.spawnTimer += dt * 1000;
    const interval = spawnIntervalMs(state.level);
    while (state.spawnTimer >= interval) {
      state.spawnTimer -= interval;
      spawnTile(state.rain, fallSpeed(state.level));
    }
    const splashed = stepRain(state.rain, dt);
    for (const tile of splashed) {
      loseHeart(tile);
      if (state.screen !== "playing") break;
    }
  }
  renderTiles();
}

function startGame() {
  state.score = 0;
  state.combo = 0;
  state.bestCombo = 0;
  state.hearts = HEARTS;
  state.wordsFound = 0;
  state.usedWords = new Set();
  state.foundWords = [];
  state.longestWord = "";
  state.tray = [];
  state.trayHasStar = false;
  state.level = 1;
  state.rain = createRain();
  state.spawnTimer = 0;
  state.freezeUntil = 0;
  tileEls.forEach((el) => el.remove());
  tileEls = new Map();
  $("found-words").innerHTML = "";
  $("freeze-banner").hidden = true;
  $("btn-pause").textContent = "Pause";
  setMessage("Type a letter or click a tile to catch it. Spell words before they splash!", "");
  renderTray();
  renderHud();
  showScreen("playing");
  state.lastTime = performance.now();
  sfx.click();
}

function endGame() {
  showScreen("over");
  sfx.gameOver();
  saveBest();
  $("final-score").textContent = state.score;
  $("final-words").textContent = state.wordsFound;
  $("final-longest").textContent = state.longestWord ? state.longestWord.toUpperCase() : "—";
  $("final-combo").textContent = state.bestCombo === 1 ? "1 word" : `${state.bestCombo} words`;
  $("final-best").textContent = state.best;
  $("over-title").textContent = state.score >= state.best && state.score > 0 ? "New best score!" : "Game over";
}

function togglePause() {
  if (state.screen === "playing") {
    showScreen("pause");
    $("btn-pause").textContent = "Resume";
  } else if (state.screen === "pause") {
    showScreen("playing");
    $("btn-pause").textContent = "Pause";
    state.lastTime = performance.now();
  }
}

function toggleMute() {
  const nowMuted = $("btn-mute").dataset.muted !== "true";
  $("btn-mute").dataset.muted = String(nowMuted);
  $("btn-mute").textContent = nowMuted ? "Sound: off" : "Sound: on";
  setMuted(nowMuted);
}

function wire() {
  for (const id of ["hud-score", "hud-best", "hud-level", "hud-combo", "hud-hearts", "hud-words", "level-fill", "level-label", "tray-star", "tray", "btn-spell", "btn-clear", "message", "found-words", "rain-area", "popups", "freeze-banner", "freeze-time", "screen-menu", "screen-pause", "screen-over", "game-panel", "final-score", "final-words", "final-longest", "final-combo", "final-best", "over-title", "menu-best", "btn-pause", "btn-mute"]) {
    els[id] = $(id);
  }
  $("btn-start").addEventListener("click", startGame);
  $("btn-again").addEventListener("click", startGame);
  $("btn-spell").addEventListener("click", spell);
  $("btn-clear").addEventListener("click", () => { clearTray(); setMessage("Tray cleared.", ""); });
  $("btn-pause").addEventListener("click", togglePause);
  $("btn-resume").addEventListener("click", togglePause);
  $("btn-mute").addEventListener("click", toggleMute);
  $("btn-howto").addEventListener("click", () => {
    const panel = $("howto-panel");
    panel.hidden = !panel.hidden;
    $("btn-howto").textContent = panel.hidden ? "How to play" : "Hide rules";
  });
  document.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (state.screen === "menu" && (key === "enter" || key === " ")) {
      event.preventDefault();
      startGame();
      return;
    }
    if (state.screen === "over" && key === "enter") {
      startGame();
      return;
    }
    if (key === "p" && (state.screen === "playing" || state.screen === "pause")) {
      togglePause();
      return;
    }
    if (state.screen !== "playing") return;
    if (/^[a-z]$/.test(key)) {
      catchByLetter(key);
    } else if (key === "enter") {
      event.preventDefault();
      spell();
    } else if (key === "backspace") {
      event.preventDefault();
      releaseLastTrayLetter();
    } else if (key === "escape") {
      clearTray();
      setMessage("Tray cleared.", "");
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state.screen === "playing") togglePause();
  });
  window.addEventListener("resize", () => {
    if (state.screen === "playing") renderTiles();
  });
}

function init() {
  loadBest();
  wire();
  $("menu-best").textContent = state.best;
  renderTray();
  renderHud();
  showScreen("menu");
  state.lastTime = performance.now();
  state.raf = requestAnimationFrame(loop);
}

// Small handle for automated checks: lets a test drive the game without
// reaching into the DOM for every step.
window.__letterfall = {
  state,
  start: startGame,
  type: catchByLetter,
  spell,
  pause: togglePause,
};

init();
