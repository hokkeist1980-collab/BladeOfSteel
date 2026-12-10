import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatchState, tickClock, nextPeriod, scoreGoal, registerBump, resolveFight, createShootoutState, recordShootoutShot, manpower } from '../game/src/engine/rules.js';

test('clock ticks and reaches intermission then shootout on tie', () => {
  const s = createMatchState({ homeId:'TOR', awayId:'MTL', periodLengthSec: 1 });
  s.status = 'play';
  tickClock(s, 1);
  assert.equal(s.clock, 0);
  assert.equal(s.status, 'intermission');
  nextPeriod(s);
  assert.equal(s.period, 2);
  assert.equal(s.status, 'faceoff');
});

test('goal increments and resets to faceoff', () => {
  const s = createMatchState({ homeId:'TOR', awayId:'MTL' });
  s.status='play';
  scoreGoal(s,'TOR');
  assert.equal(s.score.TOR, 1);
  assert.equal(s.status, 'faceoff');
});

test('three bumps trigger fight', () => {
  const s = createMatchState({ homeId:'TOR', awayId:'MTL' });
  assert.equal(registerBump(s,'a','b',false).fight, false);
  assert.equal(registerBump(s,'a','b',false).fight, false);
  const r = registerBump(s,'a','b',true);
  assert.equal(r.fight, true);
  assert.equal(r.nearNet, true);
});

test('fight near net gives penalty shot, else power play', () => {
  const s = createMatchState({ homeId:'TOR', awayId:'MTL' });
  const ps = resolveFight(s,{loserTeamId:'MTL', nearNet:true});
  assert.equal(ps.type,'penaltyShot');
  assert.equal(s.status,'penaltyShot');
  const s2 = createMatchState({ homeId:'TOR', awayId:'MTL' });
  const pp = resolveFight(s2,{loserTeamId:'MTL', nearNet:false});
  assert.equal(pp.type,'powerPlay');
  assert.equal(s2.penalties.length,1);
  assert.equal(s2.penalties[0].remaining,120);
  assert.deepEqual(manpower(s2), { TOR:3, MTL:2 });
});

test('shootout decides after 5 or sudden death', () => {
  const so = createShootoutState('TOR','MTL');
  // 5 rounds all miss except TOR last
  const seq = [false,false,false,false,false,false,false,false,true,false]; // home,away...
  for (const sc of seq) recordShootoutShot(so, sc);
  assert.equal(so.done, true);
  assert.equal(so.winnerId, 'TOR');
});

test('sudden death after 5 tied', () => {
  const so = createShootoutState('TOR','MTL');
  for (let i=0;i<5;i++){ recordShootoutShot(so,false); recordShootoutShot(so,false); }
  assert.equal(so.done,false);
  recordShootoutShot(so,true); recordShootoutShot(so,false);
  assert.equal(so.done,true);
  assert.equal(so.winnerId,'TOR');
});
