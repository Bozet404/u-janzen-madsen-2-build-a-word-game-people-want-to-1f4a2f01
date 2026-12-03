// Letterfall scoring: pure functions, no DOM. Every number the game shows
// comes from here, so the same rules can be unit-tested in plain Node.
import { isWord, letterValue } from "./words.mjs";

// A word must be at least 3 letters, in the dictionary, and not used
// before in this run. The reason string is shown to the player verbatim.
export function checkWord(word, usedWords) {
  const clean = (word ?? "").toLowerCase();
  if (clean.length < 3) return { ok: false, reason: "too short — spell at least 3 letters" };
  if (!isWord(clean)) return { ok: false, reason: `"${clean.toUpperCase()}" is not in the word list` };
  if (usedWords.has(clean)) return { ok: false, reason: `"${clean.toUpperCase()}" was already spelled` };
  return { ok: true, reason: "" };
}

// Combo multiplier: the first word in a streak pays x1, then it climbs
// and caps at x2. A miss or a splash resets the streak to zero.
export function comboMultiplier(combo) {
  if (combo <= 1) return 1;
  if (combo === 2) return 1.25;
  if (combo === 3) return 1.5;
  if (combo === 4) return 1.75;
  return 2;
}

// Word points: letter values summed, times word length, times the combo
// multiplier. A gold star tile in the word doubles the whole thing.
export function wordScore(word, combo, hasStar) {
  const letters = word.toLowerCase().split("");
  const base = letters.reduce((sum, ch) => sum + letterValue(ch), 0);
  const raw = base * letters.length * comboMultiplier(combo);
  return Math.round(hasStar ? raw * 2 : raw);
}

// Levels: every 5 valid words moves the storm up one level.
export function levelFor(wordsFound) {
  return 1 + Math.floor(wordsFound / 5);
}

// The rain falls faster and spawns sooner as levels rise.
export function fallSpeed(level) {
  return 46 * Math.pow(1.12, level - 1);
}

export function spawnIntervalMs(level) {
  return Math.max(450, 1150 * Math.pow(0.92, level - 1));
}

// How far along the player is toward the next level (0..1).
export function levelProgress(wordsFound) {
  return (wordsFound % 5) / 5;
}
