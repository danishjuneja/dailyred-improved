import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { dailySeed } from '../web/daily.js';
import { SPECIES } from '../web/species-data.js';
import { selectDailyTeam } from '../web/team.js';
import { learnableMoves, MOVES } from './party.mjs';

const total = (team) => team.species.reduce((sum, mon) => sum + mon.baseStats, 0);

test('catalogue covers the FireRed Gen 1–3 species and all letters', () => {
  assert.equal(SPECIES.length, 386);
  for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
    assert.ok(SPECIES.some((species) => !species[3] && species[1].startsWith(letter.toUpperCase())), letter);
  }
  assert.deepEqual(SPECIES.filter((species) => species[1].startsWith('Z')).map((species) => species[1]),
    ['ZUBAT', 'ZAPDOS', 'ZIGZAGOON', 'ZANGOOSE']);
});

test('every possible star can learn a damaging move', () => {
  const moves = readFileSync(new URL('../pokefirered/src/data/battle_moves.h', import.meta.url), 'utf8');
  const damaging = new Set([...moves.matchAll(/\[MOVE_(\w+)\]\s*=\s*\{([^}]*)\}/g)]
    .filter((match) => Number(match[2].match(/\.power\s*=\s*(\d+)/)?.[1] ?? 0) > 0)
    .map((match) => match[1]));
  const stars = new Map();
  for (const species of SPECIES) {
    if (!species[3] && species[2] > 530) stars.set(species[0], species);
  }
  // Words whose letters have nothing above 530 fall back to the strongest
  // non-legendary for each letter.
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    const best = SPECIES.filter((species) => !species[3] && species[1].startsWith(letter))
      .reduce((winner, species) => species[2] > winner[2] ? species : winner);
    stars.set(best[0], best);
  }
  for (const star of stars.values()) {
    assert.ok([...learnableMoves(star[0])].some((id) => damaging.has(MOVES.get(id))), star[1]);
  }
});

test('daily team draws its star from the strong letter matches', () => {
  const seed = dailySeed('2026-10-12');
  const word = 'slate';
  const team = selectDailyTeam(word, seed);
  assert.deepEqual(team, selectDailyTeam(word, seed));
  assert.ok(team.species[team.starSlot].baseStats > 530);
  assert.equal(team.species[team.starSlot].name[0].toLowerCase(), word[team.starSlot]);
  assert.ok(team.species.slice(0, 5).every((species, index) => species.name.startsWith(word[index].toUpperCase())));
  assert.ok(team.species.slice(0, 5).every((species) => !species.legendary));
  assert.equal(team.species.filter((species) => species.legendary).length, 1);
  assert.equal(team.species[5].legendary, true);
  assert.ok(total(team) >= 2700);

  const stars = new Set();
  for (let day = 1; day <= 12; day++) {
    const date = `2026-11-${String(day).padStart(2, '0')}`;
    const daily = selectDailyTeam(word, dailySeed(date));
    stars.add(daily.species[daily.starSlot].name);
  }
  assert.ok(stars.size > 1, 'the star should vary with the day, not always be the strongest match');
});

test('letters with nothing above 530 keep the strongest star', () => {
  const seed = dailySeed('2026-10-12');
  const fizzy = selectDailyTeam('fizzy', seed);
  assert.equal(fizzy.species[fizzy.starSlot].name, 'FERALIGATR');
  assert.equal(fizzy.starSlot, 0);
  assert.ok(total(fizzy) >= 2700);
});

test('repeated letters use distinct species first and repeat when necessary', () => {
  const seed = dailySeed('2026-10-12');
  const yodel = selectDailyTeam('yodel', seed);
  assert.equal(new Set(yodel.species.slice(0, 5).map((species) => species.id)).size, 5);
  const zzzzz = selectDailyTeam('zzzzz', seed);
  assert.ok(new Set(zzzzz.species.slice(0, 5).map((species) => species.id)).size < 5);
  assert.ok(total(zzzzz) >= 2700);
});
