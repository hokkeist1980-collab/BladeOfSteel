import fs from 'node:fs';

const TEAMS_META = [
  { id:'ANA', abbr:'ANA', city:'Anaheim', name:'Ducks', colors:{primary:'#F47A38',secondary:'#111111',accent:'#B9975B'} },
  { id:'BOS', abbr:'BOS', city:'Boston', name:'Bruins', colors:{primary:'#FFB81C',secondary:'#111111',accent:'#FFFFFF'} },
  { id:'BUF', abbr:'BUF', city:'Buffalo', name:'Sabres', colors:{primary:'#003087',secondary:'#FFB81C',accent:'#FFFFFF'} },
  { id:'CGY', abbr:'CGY', city:'Calgary', name:'Flames', colors:{primary:'#D2001C',secondary:'#FAAF19',accent:'#111111'} },
  { id:'CAR', abbr:'CAR', city:'Carolina', name:'Hurricanes', colors:{primary:'#CC0000',secondary:'#111111',accent:'#FFFFFF'} },
  { id:'CHI', abbr:'CHI', city:'Chicago', name:'Blackhawks', colors:{primary:'#CF0A2C',secondary:'#111111',accent:'#FFFFFF'} },
  { id:'COL', abbr:'COL', city:'Colorado', name:'Avalanche', colors:{primary:'#6F263D',secondary:'#236192',accent:'#FFFFFF'} },
  { id:'CBJ', abbr:'CBJ', city:'Columbus', name:'Blue Jackets', colors:{primary:'#002654',secondary:'#CE1126',accent:'#FFFFFF'} },
  { id:'DAL', abbr:'DAL', city:'Dallas', name:'Stars', colors:{primary:'#006847',secondary:'#111111',accent:'#A2AAAD'} },
  { id:'DET', abbr:'DET', city:'Detroit', name:'Red Wings', colors:{primary:'#CE1126',secondary:'#FFFFFF',accent:'#CE1126'} },
  { id:'EDM', abbr:'EDM', city:'Edmonton', name:'Oilers', colors:{primary:'#041E42',secondary:'#FF4C00',accent:'#FFFFFF'} },
  { id:'FLA', abbr:'FLA', city:'Florida', name:'Panthers', colors:{primary:'#041E42',secondary:'#C8102E',accent:'#B9975B'} },
  { id:'LAK', abbr:'LAK', city:'Los Angeles', name:'Kings', colors:{primary:'#111111',secondary:'#A2AAAD',accent:'#FFFFFF'} },
  { id:'MIN', abbr:'MIN', city:'Minnesota', name:'Wild', colors:{primary:'#154734',secondary:'#A6192E',accent:'#DDCBA4'} },
  { id:'MTL', abbr:'MTL', city:'Montreal', name:'Canadiens', colors:{primary:'#AF1E2D',secondary:'#192168',accent:'#FFFFFF'} },
  { id:'NSH', abbr:'NSH', city:'Nashville', name:'Predators', colors:{primary:'#FFB81C',secondary:'#041E42',accent:'#FFFFFF'} },
  { id:'NJD', abbr:'NJD', city:'New Jersey', name:'Devils', colors:{primary:'#CE1126',secondary:'#111111',accent:'#FFFFFF'} },
  { id:'NYI', abbr:'NYI', city:'New York', name:'Islanders', colors:{primary:'#00539B',secondary:'#F47D30',accent:'#FFFFFF'} },
  { id:'NYR', abbr:'NYR', city:'New York', name:'Rangers', colors:{primary:'#0038A8',secondary:'#CE1126',accent:'#FFFFFF'} },
  { id:'OTT', abbr:'OTT', city:'Ottawa', name:'Senators', colors:{primary:'#C52032',secondary:'#111111',accent:'#C2912C'} },
  { id:'PHI', abbr:'PHI', city:'Philadelphia', name:'Flyers', colors:{primary:'#F74902',secondary:'#111111',accent:'#FFFFFF'} },
  { id:'PIT', abbr:'PIT', city:'Pittsburgh', name:'Penguins', colors:{primary:'#FCB514',secondary:'#111111',accent:'#FFFFFF'} },
  { id:'SJS', abbr:'SJS', city:'San Jose', name:'Sharks', colors:{primary:'#006D75',secondary:'#111111',accent:'#EA7200'} },
  { id:'SEA', abbr:'SEA', city:'Seattle', name:'Kraken', colors:{primary:'#001628',secondary:'#99D9D9',accent:'#E9072B'} },
  { id:'STL', abbr:'STL', city:'St. Louis', name:'Blues', colors:{primary:'#002F87',secondary:'#FCB514',accent:'#FFFFFF'} },
  { id:'TBL', abbr:'TBL', city:'Tampa Bay', name:'Lightning', colors:{primary:'#002868',secondary:'#FFFFFF',accent:'#002868'} },
  { id:'TOR', abbr:'TOR', city:'Toronto', name:'Maple Leafs', colors:{primary:'#00205B',secondary:'#FFFFFF',accent:'#00205B'} },
  { id:'UTA', abbr:'UTA', city:'Utah', name:'Mammoth', colors:{primary:'#69B3E7',secondary:'#011E41',accent:'#FFFFFF'} },
  { id:'VAN', abbr:'VAN', city:'Vancouver', name:'Canucks', colors:{primary:'#00205B',secondary:'#00843D',accent:'#FFFFFF'} },
  { id:'VGK', abbr:'VGK', city:'Vegas', name:'Golden Knights', colors:{primary:'#B4975A',secondary:'#333F42',accent:'#C8102E'} },
  { id:'WSH', abbr:'WSH', city:'Washington', name:'Capitals', colors:{primary:'#C8102E',secondary:'#041E42',accent:'#FFFFFF'} },
  { id:'WPG', abbr:'WPG', city:'Winnipeg', name:'Jets', colors:{primary:'#041E42',secondary:'#004C97',accent:'#AC162C'} },
];

async function fetchRoster(abbr) {
  const url = `https://api-web.nhle.com/v1/roster/${abbr}/current`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${abbr}`);
  const data = await res.json();
  const last = (p) => p?.lastName?.default || p?.lastName?.en || p?.lastName || 'Player';
  const forwards = (data.forwards || []).map(last);
  const defense = (data.defensemen || []).map(last);
  const goalies = (data.goalies || []).map(last);
  return { forwards, defense, goalies };
}

const fallback = {
  forwards:['Forward1','Forward2','Forward3','Forward4'], defense:['Defense1','Defense2','Defense3'], goalies:['Goalie1','Goalie2']
};

const teams = [];
for (const t of TEAMS_META) {
  let roster;
  try {
    roster = await fetchRoster(t.abbr);
    if (roster.forwards.length < 3 || roster.defense.length < 2 || roster.goalies.length < 1) roster = fallback;
    console.log('ok', t.abbr, roster.forwards.length, roster.defense.length, roster.goalies.length);
  } catch (e) {
    console.log('fallback', t.abbr, e.message);
    roster = fallback;
  }
  teams.push({ ...t, roster });
}

const out = `// Generated roster snapshot (NHL API). ${new Date().toISOString().slice(0,10)}\nexport const TEAMS = ${JSON.stringify(teams, null, 2)};\n\nexport function getTeamById(id) {\n  return TEAMS.find(t => t.id === id) || null;\n}\n\nexport function getRoster(teamId) {\n  const t = getTeamById(teamId);\n  return t ? t.roster : null;\n}\n`;
fs.writeFileSync('game/src/data/teams.js', out, 'utf8');
console.log('wrote teams.js with', teams.length, 'teams');
