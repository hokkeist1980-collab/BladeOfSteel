export const DIFFICULTY = {
  junior:  { cpuSpeed: 0.75, shotAccuracy: 0.25, aggression: 0.25, goalieSkill: 0.35 },
  college: { cpuSpeed: 1.0,  shotAccuracy: 0.45, aggression: 0.45, goalieSkill: 0.55 },
  pro:     { cpuSpeed: 1.25, shotAccuracy: 0.65, aggression: 0.65, goalieSkill: 0.75 },
};

export function createMatchState({ homeId, awayId, difficulty = 'college', periodLengthSec = 180 }) {
  return {
    homeId, awayId, difficulty,
    period: 1,
    maxPeriods: 3,
    clock: periodLengthSec,
    periodLengthSec,
    score: { [homeId]: 0, [awayId]: 0 },
    penalties: [], // { teamId, remaining }
    bumpCount: {}, // key "a|b" -> count
    status: 'faceoff', // faceoff|play|fight|penaltyShot|intermission|shootout|finished
    lastGoalTeam: null,
  };
}

export function tickClock(state, dtSec) {
  if (state.status !== 'play') return state;
  state.clock = Math.max(0, state.clock - dtSec);
  // tick penalties
  for (const p of state.penalties) p.remaining = Math.max(0, p.remaining - dtSec);
  state.penalties = state.penalties.filter(p => p.remaining > 0);
  if (state.clock === 0) {
    if (state.period < state.maxPeriods) {
      state.status = 'intermission';
    } else {
      const a = state.score[state.homeId];
      const b = state.score[state.awayId];
      state.status = a === b ? 'shootout' : 'finished';
    }
  }
  return state;
}

export function nextPeriod(state) {
  if (state.period < state.maxPeriods) {
    state.period += 1;
    state.clock = state.periodLengthSec;
    state.status = 'faceoff';
    state.bumpCount = {};
  }
  return state;
}

export function scoreGoal(state, teamId) {
  if (state.score[teamId] == null) state.score[teamId] = 0;
  state.score[teamId] += 1;
  state.lastGoalTeam = teamId;
  state.status = 'faceoff';
  state.bumpCount = {};
  return state;
}

function bumpKey(aId, bId) { return [aId, bId].sort().join('|'); }

export function registerBump(state, aId, bId, nearNet = false) {
  const key = bumpKey(aId, bId);
  state.bumpCount[key] = (state.bumpCount[key] || 0) + 1;
  if (state.bumpCount[key] >= 3) {
    state.bumpCount[key] = 0;
    return { fight: true, nearNet: !!nearNet, aId, bId };
  }
  return { fight: false };
}

export function resolveFight(state, { loserTeamId, nearNet }) {
  if (nearNet) {
    state.status = 'penaltyShot';
    return { type: 'penaltyShot', against: loserTeamId };
  }
  state.penalties.push({ teamId: loserTeamId, remaining: 120 });
  state.status = 'play';
  return { type: 'powerPlay', against: loserTeamId, seconds: 120 };
}

export function manpower(state) {
  const homePen = state.penalties.filter(p => p.teamId === state.homeId).length;
  const awayPen = state.penalties.filter(p => p.teamId === state.awayId).length;
  return { [state.homeId]: Math.max(1, 3 - homePen), [state.awayId]: Math.max(1, 3 - awayPen) };
}

export function createShootoutState(homeId, awayId) {
  return { homeId, awayId, round: 1, homeShots: 0, awayShots: 0, homeGoals: 0, awayGoals: 0, turn: 'home', done: false, winnerId: null };
}

export function recordShootoutShot(so, scored) {
  if (so.done) return so;
  if (so.turn === 'home') { so.homeShots++; if (scored) so.homeGoals++; so.turn = 'away'; }
  else { so.awayShots++; if (scored) so.awayGoals++; so.turn = 'home'; }
  // after 5 each (10 shots total)
  const shotsEach = Math.max(so.homeShots, so.awayShots);
  if (so.homeShots === so.awayShots) {
    if (shotsEach >= 5) {
      if (so.homeGoals !== so.awayGoals) { so.done = true; so.winnerId = so.homeGoals > so.awayGoals ? so.homeId : so.awayId; }
    }
    if (shotsEach < 5 && so.homeShots === so.awayShots) {
      // check if unreachable? keep simple: decide after both shot in round
      const remaining = 5 - shotsEach;
      if (remaining >= 0 && shotsEach < 5) {
        const homeMax = so.homeGoals + (5 - so.homeShots);
        const awayMax = so.awayGoals + (5 - so.awayShots);
        if (so.homeGoals > awayMax) { so.done = true; so.winnerId = so.homeId; }
        else if (so.awayGoals > homeMax) { so.done = true; so.winnerId = so.awayId; }
      }
    }
  }
  if (so.homeShots >= 5 && so.awayShots >= 5 && so.homeShots === so.awayShots && so.homeGoals !== so.awayGoals) {
    so.done = true; so.winnerId = so.homeGoals > so.awayGoals ? so.homeId : so.awayId;
  }
  if (so.homeShots > 5 && so.homeShots === so.awayShots && so.homeGoals !== so.awayGoals) {
    so.done = true; so.winnerId = so.homeGoals > so.awayGoals ? so.homeId : so.awayId;
  }
  return so;
}
