function mulberry32(a){ return function(){ let t=a+=0x6D2B79F5; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
function shuffle(arr,rng){ const a=[...arr]; for(let i=a.length-1;i>0;i--){ const j=Math.floor(rng()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }

export function createTournament({ teamIds, playerTeamId, seed = 42 }) {
  if (teamIds.length !== 32) throw new Error('Tournament requires 32 teams');
  if (!teamIds.includes(playerTeamId)) throw new Error('playerTeamId must be in teamIds');
  const rng = mulberry32(seed);
  const others = shuffle(teamIds.filter(id=>id!==playerTeamId), rng);
  // place player in a random slot, rest random
  const slot = Math.floor(rng()*32);
  const ordered = [];
  let oi=0;
  for (let i=0;i<32;i++) ordered.push(i===slot ? playerTeamId : others[oi++]);
  const rounds = [];
  // round 0: 16 matches, round 1: 8, round 2: 4, round 3: 2, round 4: 1
  let prev = ordered.map(id => ({ teamId:id }));
  for (let r=0; r<5; r++) {
    const matches = [];
    for (let m=0; m<prev.length/2; m++) {
      const a = prev[m*2].teamId ?? null;
      const b = prev[m*2+1].teamId ?? null;
      matches.push({ id:`R${r}M${m}`, round:r, a, b, winner:null, score:null });
    }
    rounds.push(matches);
    prev = matches.map(() => ({ teamId:null }));
  }
  return { teamIds:[...teamIds], playerTeamId, seed, rounds, champion:null, eliminated:false };
}

export function getNextPlayerMatch(t) {
  if (t.eliminated || t.champion) return null;
  for (const round of t.rounds) {
    for (const match of round) {
      if (!match.winner && (match.a === t.playerTeamId || match.b === t.playerTeamId)) {
        if (match.a && match.b) return match;
      }
    }
  }
  return null;
}

export function reportMatchResult(t, matchId, winnerId, score=null) {
  let found;
  for (const round of t.rounds) { found = round.find(m=>m.id===matchId); if (found) break; }
  if (!found) throw new Error('Match not found');
  if (found.winner) return t;
  if (winnerId !== found.a && winnerId !== found.b) throw new Error('Winner not in match');
  found.winner = winnerId; found.score = score;
  // propagate
  const roundIndex = found.round;
  if (roundIndex < 4) {
    const matchIndex = t.rounds[roundIndex].indexOf(found);
    const nextMatch = t.rounds[roundIndex+1][Math.floor(matchIndex/2)];
    if (matchIndex % 2 === 0) nextMatch.a = winnerId; else nextMatch.b = winnerId;
  } else {
    t.champion = winnerId;
  }
  // auto-simulate CPU-only matches in same round when both known
  for (const round of t.rounds) {
    for (const match of round) {
      if (!match.winner && match.a && match.b && match.a !== t.playerTeamId && match.b !== t.playerTeamId) {
        // deterministic pseudo-random winner based on ids
        const pick = ((match.a.charCodeAt(0)+match.b.charCodeAt(0)+match.round+match.id.length) % 2) === 0 ? match.a : match.b;
        match.winner = pick;
        const rIdx = match.round;
        if (rIdx < 4) {
          const mIdx = t.rounds[rIdx].indexOf(match);
          const nm = t.rounds[rIdx+1][Math.floor(mIdx/2)];
          if (mIdx % 2 === 0) nm.a = pick; else nm.b = pick;
        } else { t.champion = pick; }
      }
    }
  }
  // check elimination
  for (const round of t.rounds) for (const m of round) {
    if (m.winner && (m.a===t.playerTeamId || m.b===t.playerTeamId) && m.winner !== t.playerTeamId) t.eliminated = true;
  }
  if (t.champion === t.playerTeamId) t.eliminated = false;
  return t;
}

export function serializeTournament(t) { return JSON.stringify(t); }
export function loadTournament(json) { return JSON.parse(json); }
