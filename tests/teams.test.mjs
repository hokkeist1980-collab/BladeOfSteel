import test from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS, getTeamById } from '../game/src/data/teams.js';

test('has 32 teams with unique ids', () => {
  assert.equal(TEAMS.length, 32);
  assert.equal(new Set(TEAMS.map(t => t.id)).size, 32);
});

test('each team has roster names and colors', () => {
  for (const t of TEAMS) {
    assert.ok(t.roster.forwards.length >= 3, `${t.id} forwards`);
    assert.ok(t.roster.defense.length >= 2, `${t.id} defense`);
    assert.ok(t.roster.goalies.length >= 1, `${t.id} goalies`);
    for (const n of [...t.roster.forwards, ...t.roster.defense, ...t.roster.goalies]) {
      assert.match(n, /\S/, `${t.id} empty name`);
      assert.notEqual(n, 'Player');
    }
    assert.match(t.colors.primary, /^#/);
  }
});

test('includes known teams', () => {
  assert.ok(getTeamById('TOR'));
  assert.ok(getTeamById('MTL'));
  assert.ok(getTeamById('UTA'));
  assert.equal(getTeamById('UTA').name, 'Mammoth');
});
