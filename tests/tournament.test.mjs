import test from 'node:test';
import assert from 'node:assert/strict';
import { createTournament, getNextPlayerMatch, reportMatchResult, serializeTournament, loadTournament } from '../game/src/engine/tournament.js';

const ids = ['ANA','BOS','BUF','CGY','CAR','CHI','COL','CBJ','DAL','DET','EDM','FLA','LAK','MIN','MTL','NSH','NJD','NYI','NYR','OTT','PHI','PIT','SJS','SEA','STL','TBL','TOR','UTA','VAN','VGK','WSH','WPG'];

test('creates 32-team 5-round bracket', () => {
  const t = createTournament({ teamIds: ids, playerTeamId:'TOR', seed:1 });
  assert.equal(t.rounds.length, 5);
  assert.equal(t.rounds[0].length, 16);
  assert.equal(t.rounds[4].length, 1);
  const all = t.rounds[0].flatMap(m=>[m.a,m.b]).sort();
  assert.deepEqual(all, [...ids].sort());
});

test('player advances on win and can become champion', () => {
  let t = createTournament({ teamIds: ids, playerTeamId:'TOR', seed:2 });
  for (let i=0;i<5;i++) {
    const m = getNextPlayerMatch(t);
    assert.ok(m, `round ${i} match exists`);
    t = reportMatchResult(t, m.id, 'TOR', {TOR:3, [m.a==='TOR'?m.b:m.a]:1});
  }
  assert.equal(t.champion, 'TOR');
  assert.equal(t.eliminated, false);
});

test('loss eliminates player', () => {
  let t = createTournament({ teamIds: ids, playerTeamId:'TOR', seed:3 });
  const m = getNextPlayerMatch(t);
  const opp = m.a === 'TOR' ? m.b : m.a;
  t = reportMatchResult(t, m.id, opp, {TOR:1,[opp]:2});
  assert.equal(t.eliminated, true);
  assert.equal(getNextPlayerMatch(t), null);
});

test('serialize/load roundtrip', () => {
  let t = createTournament({ teamIds: ids, playerTeamId:'TOR', seed:4 });
  const m = getNextPlayerMatch(t);
  t = reportMatchResult(t, m.id, 'TOR');
  const t2 = loadTournament(serializeTournament(t));
  assert.equal(t2.playerTeamId,'TOR');
  assert.equal(t2.rounds[0].find(x=>x.id===m.id).winner,'TOR');
});
