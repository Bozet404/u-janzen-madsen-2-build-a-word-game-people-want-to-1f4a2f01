// Letterfall rain engine: pure falling-letter state, no DOM. The browser
// layer (game.mjs) only renders what this module returns and forwards
// key/click events to it.
import { LETTER_BAG } from "./words.mjs";

export const COLUMNS = 5;
export const FIELD_HEIGHT = 460;
export const TILE_SIZE = 52;

const STAR_CHANCE = 0.04;
const FREEZE_CHANCE = 0.03;

// A tile is one falling letter: { id, letter, col, y, speed, kind }.
// kind is "normal", "star" (gold, doubles the word it lands in) or
// "freeze" (snowflake, pauses the rain for 5 seconds when caught).

export function createRain(random = Math.random) {
  return {
    tiles: [],
    nextId: 1,
    lastColumn: -1,
    sinceVowel: 0,
    random,
  };
}

function pickLetter(rain) {
  // Guarantee a vowel at least every 4th spawn so the player can
  // always build words instead of drowning in consonants.
  if (rain.sinceVowel >= 3) {
    rain.sinceVowel = 0;
    const vowels = "aeiou";
    return vowels[Math.floor(rain.random() * vowels.length)];
  }
  const letter = LETTER_BAG[Math.floor(rain.random() * LETTER_BAG.length)];
  rain.sinceVowel = "aeiou".includes(letter) ? 0 : rain.sinceVowel + 1;
  return letter;
}

function pickKind(rain) {
  const roll = rain.random();
  if (roll < STAR_CHANCE) return "star";
  if (roll < STAR_CHANCE + FREEZE_CHANCE) return "freeze";
  return "normal";
}

export function spawnTile(rain, speed) {
  // Avoid spawning twice in a row in the same column.
  let col = Math.floor(rain.random() * COLUMNS);
  if (col === rain.lastColumn) col = (col + 1 + Math.floor(rain.random() * (COLUMNS - 1))) % COLUMNS;
  rain.lastColumn = col;
  const tile = {
    id: rain.nextId++,
    letter: pickLetter(rain),
    col,
    y: -TILE_SIZE,
    speed,
    kind: pickKind(rain),
  };
  rain.tiles.push(tile);
  return tile;
}

// Advance every tile by dt seconds. Returns the tiles that reached the
// bottom this step — the caller turns each one into a lost heart.
export function stepRain(rain, dt) {
  const splashed = [];
  for (const tile of rain.tiles) tile.y += tile.speed * dt;
  rain.tiles = rain.tiles.filter((tile) => {
    if (tile.y >= FIELD_HEIGHT - TILE_SIZE) {
      splashed.push(tile);
      return false;
    }
    return true;
  });
  return splashed;
}

// Catch the lowest (most urgent) tile carrying this letter.
export function catchLetter(rain, letter) {
  let best = null;
  for (const tile of rain.tiles) {
    if (tile.letter !== letter) continue;
    if (!best || tile.y > best.y) best = tile;
  }
  if (!best) return null;
  rain.tiles = rain.tiles.filter((tile) => tile.id !== best.id);
  return best;
}

export function catchTile(rain, id) {
  const tile = rain.tiles.find((t) => t.id === id) ?? null;
  if (tile) rain.tiles = rain.tiles.filter((t) => t.id !== id);
  return tile;
}

export function tileCount(rain) {
  return rain.tiles.length;
}
