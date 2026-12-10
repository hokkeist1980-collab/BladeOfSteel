import { TEAMS, getTeamById } from '../data/teams.js';
import { DIFFICULTY, createMatchState, tickClock, nextPeriod, scoreGoal, registerBump, resolveFight, createShootoutState, recordShootoutShot, manpower } from '../engine/rules.js';
import { createTournament, getNextPlayerMatch, reportMatchResult, serializeTournament, loadTournament } from '../engine/tournament.js';
import { audio } from './audio.js';

const W=960,H=540, RINK={l:70,r:890,t:70,b:470,cx:480,cy:270};
const PERIOD_LEN=120; // mobile-friendly
const STORAGE='blades_remake_v1';

function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
function rand(a,b){return a+Math.random()*(b-a);}
function pick(arr){return arr[Math.floor(Math.random()*arr.length)];}
function loadSave(){ try{return JSON.parse(localStorage.getItem(STORAGE)||'{}');}catch{return {};} }
function writeSave(patch){ const s={...loadSave(),...patch}; localStorage.setItem(STORAGE,JSON.stringify(s)); return s; }

export function startApp(){
  const canvas=document.getElementById('game');
  const ctx=canvas.getContext('2d');
  const ui=document.getElementById('ui');
  const save=loadSave();
  const state={
    screen:'menu', // menu,teamSelect,bracket,playing,intermission,shootout,gameover,cup
    mode:'exhibition', // exhibition|tournament
    difficulty: save.difficulty || 'college',
    sound: save.sound !== false,
    playerTeamId: save.playerTeamId || 'TOR',
    cpuTeamId: 'MTL',
    tournament:null,
    match:null,
    message:'',
    messageTimer:0,
  };
  audio.enabled = state.sound;
  if (save.tournament) { try { state.tournament = loadTournament(save.tournament); } catch {} }

  // Input
  const keys={};
  window.addEventListener('keydown',e=>{ keys[e.key.toLowerCase()]=true; if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(e.key.toLowerCase())) e.preventDefault(); if(e.key.toLowerCase()==='m'){state.sound=!state.sound; audio.enabled=state.sound; writeSave({sound:state.sound});}});
  window.addEventListener('keyup',e=>{ keys[e.key.toLowerCase()]=false; });
  const touch={joy:{active:false,id:null,ox:0,oy:0,x:0,y:0}, a:false,b:false,aId:null,bId:null, any:false};
  function bindTouch(){
    const mkBtn=(label,side,bottom,kind)=>{ const b=document.createElement('button'); b.textContent=label; Object.assign(b.style,{position:'fixed', [side]:'24px', bottom:bottom+'px', width:'84px',height:'84px',borderRadius:'50%',border:'2px solid rgba(255,255,255,.5)',background:'rgba(0,0,0,.25)',color:'#fff',fontSize:'28px',pointerEvents:'auto',touchAction:'none'}); b.dataset.kind=kind; ui.appendChild(b); return b; };
    ui.style.pointerEvents='none';
    const joyBase=document.createElement('div'); Object.assign(joyBase.style,{position:'fixed',left:'24px',bottom:'24px',width:'140px',height:'140px',borderRadius:'50%',border:'2px solid rgba(255,255,255,.35)',background:'rgba(0,0,0,.15)',pointerEvents:'auto',touchAction:'none'}); ui.appendChild(joyBase);
    const knob=document.createElement('div'); Object.assign(knob.style,{position:'absolute',left:'45px',top:'45px',width:'50px',height:'50px',borderRadius:'50%',background:'rgba(255,255,255,.35)'}); joyBase.appendChild(knob);
    const btnA=mkBtn('A','right',30,'a'); const btnB=mkBtn('B','right',130,'b');
    const setKnob=(dx,dy)=>{ knob.style.left=(45+dx)+'px'; knob.style.top=(45+dy)+'px'; };
    joyBase.addEventListener('pointerdown',e=>{ joyBase.setPointerCapture(e.pointerId); touch.joy.active=true; touch.joy.id=e.pointerId; const r=joyBase.getBoundingClientRect(); touch.joy.ox=r.left+r.width/2; touch.joy.oy=r.top+r.height/2; touch.joy.x=0; touch.joy.y=0; touch.any=true; audio.play('menu'); });
    joyBase.addEventListener('pointermove',e=>{ if(!touch.joy.active||e.pointerId!==touch.joy.id) return; const dx=e.clientX-touch.joy.ox, dy=e.clientY-touch.joy.oy; const m=Math.hypot(dx,dy)||1; const lim=40; const nx=dx/m*Math.min(m,lim), ny=dy/m*Math.min(m,lim); touch.joy.x=nx/lim; touch.joy.y=ny/lim; setKnob(nx,ny); });
    const joyEnd=e=>{ if(e.pointerId!==touch.joy.id) return; touch.joy.active=false; touch.joy.id=null; touch.joy.x=0; touch.joy.y=0; setKnob(0,0); };
    joyBase.addEventListener('pointerup',joyEnd); joyBase.addEventListener('pointercancel',joyEnd);
    function bindBtn(btn,kind){ btn.addEventListener('pointerdown',e=>{ btn.setPointerCapture(e.pointerId); touch[kind]=true; touch[kind+'Id']=e.pointerId; touch.any=true; }); const up=e=>{ if(e.pointerId===touch[kind+'Id']){touch[kind]=false; touch[kind+'Id']=null;} }; btn.addEventListener('pointerup',up); btn.addEventListener('pointercancel',up); btn.addEventListener('pointerleave',up); }
    bindBtn(btnA,'a'); bindBtn(btnB,'b');
    // menu tap
    canvas.addEventListener('pointerdown',()=>{ touch.any=true; });
    state._uiEls={joyBase,btnA,btnB};
  }
  bindTouch();

  function inputVec(){ let x=0,y=0; if(keys['arrowleft']||keys['a'])x-=1; if(keys['arrowright']||keys['d'])x+=1; if(keys['arrowup']||keys['w'])y-=1; if(keys['arrowdown']||keys['s'])y+=1; x+=touch.joy.x; y+=touch.joy.y; const m=Math.hypot(x,y); if(m>1){x/=m;y/=m;} return {x,y}; }
  function pressedA(){ return keys['z']||keys[' ']||touch.a; }
  function pressedB(){ return keys['x']||keys['shift']||touch.b; }

  // helpers
  function teamName(id){ const t=getTeamById(id); return t?`${t.city} ${t.name}`:id; }
  function teamColors(id){ const t=getTeamById(id); return t? t.colors : {primary:'#888',secondary:'#333',accent:'#fff'}; }
  function showMsg(text,sec=1.5){ state.message=text; state.messageTimer=sec; audio.play('horn'); }
  function showNote(text,sec=1.2){ state.message=text; state.messageTimer=sec; }

  // Match creation
  function makeMatch(homeId, awayId){
    const home=getTeamById(homeId), away=getTeamById(awayId);
    const m={
      homeId, awayId, difficulty:state.difficulty,
      rules:createMatchState({homeId,awayId,difficulty:state.difficulty,periodLengthSec:PERIOD_LEN}),
      players:[], puck:{x:RINK.cx,y:RINK.cy,vx:0,vy:0,owner:null,free:true},
      lastTouch:{}, bumpCd:0, faceoffCd:1.2, paused:false,
      shotCd:0, passCd:0, goalPause:0, aiTimer:0,
      fight:null, penaltyShot:null, shootout:null, intermissionMini:null,
    };
    function makeSkater(teamId, roster, idx, role, x,y){
      return { id:`${teamId}-${role}-${idx}`, teamId, role, idx, name: roster[role==='G'?'goalies':role==='D'?'defense':'forwards'][idx] || role, x,y,vx:0,vy:0,dir: teamId===homeId?1:-1, speed: 120, hasPuck:false };
    }
    const hr=home.roster, ar=away.roster;
    const homeSkaters=[
      makeSkater(homeId,hr,0,'F',RINK.cx-120,RINK.cy-90),
      makeSkater(homeId,hr,1,'F',RINK.cx-120,RINK.cy),
      makeSkater(homeId,hr,2,'F',RINK.cx-120,RINK.cy+90),
      makeSkater(homeId,hr,0,'D',RINK.cx-260,RINK.cy-60),
      makeSkater(homeId,hr,1,'D',RINK.cx-260,RINK.cy+60),
      makeSkater(homeId,hr,0,'G',RINK.l+35,RINK.cy),
    ];
    const awaySkaters=[
      makeSkater(awayId,ar,0,'F',RINK.cx+120,RINK.cy-90),
      makeSkater(awayId,ar,1,'F',RINK.cx+120,RINK.cy),
      makeSkater(awayId,ar,2,'F',RINK.cx+120,RINK.cy+90),
      makeSkater(awayId,ar,0,'D',RINK.cx+260,RINK.cy-60),
      makeSkater(awayId,ar,1,'D',RINK.cx+260,RINK.cy+60),
      makeSkater(awayId,ar,0,'G',RINK.r-35,RINK.cy),
    ];
    m.players=[...homeSkaters,...awaySkaters];
    m.playerTeamId=state.playerTeamId;
    m.controlledId=homeSkaters[1].id;
    return m;
  }

  function resetForFaceoff(m){
    const home=m.homeId, away=m.awayId;
    const set=(teamId, side)=>{
      const sk=m.players.filter(p=>p.teamId===teamId && p.role!=='G');
      const g=m.players.find(p=>p.teamId===teamId && p.role==='G');
      const xs= side==='L'?[RINK.cx-90,RINK.cx-90,RINK.cx-90,RINK.cx-240,RINK.cx-240]:[RINK.cx+90,RINK.cx+90,RINK.cx+90,RINK.cx+240,RINK.cx+240];
      const ys=[RINK.cy-90,RINK.cy,RINK.cy+90,RINK.cy-60,RINK.cy+60];
      sk.forEach((p,i)=>{p.x=xs[i];p.y=ys[i];p.vx=0;p.vy=0;});
      if(g){g.x= side==='L'?RINK.l+35:RINK.r-35; g.y=RINK.cy; g.vx=0; g.vy=0;}
    };
    set(home,'L'); set(away,'R');
    m.puck.x=RINK.cx; m.puck.y=RINK.cy; m.puck.vx=0; m.puck.vy=0; m.puck.owner=null;
    m.faceoffCd=1.0; m.rules.status='faceoff';
  }

  function drawRink(ctx){
    ctx.clearRect(0,0,W,H);
    // ice
    ctx.fillStyle='#cfeaf5'; ctx.fillRect(0,0,W,H);
    ctx.strokeStyle='#d85a5a'; ctx.lineWidth=4;
    // border
    roundRect(ctx,RINK.l,RINK.t,RINK.r-RINK.l,RINK.b-RINK.t,40); ctx.stroke();
    // center line
    ctx.strokeStyle='#cc3333'; ctx.beginPath(); ctx.moveTo(RINK.cx,RINK.t); ctx.lineTo(RINK.cx,RINK.b); ctx.stroke();
    // blue lines
    ctx.strokeStyle='#2f62c8'; ctx.lineWidth=5;
    ctx.beginPath(); ctx.moveTo(RINK.cx-140,RINK.t); ctx.lineTo(RINK.cx-140,RINK.b); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(RINK.cx+140,RINK.t); ctx.lineTo(RINK.cx+140,RINK.b); ctx.stroke();
    // center circle
    ctx.strokeStyle='#2f62c8'; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(RINK.cx,RINK.cy,52,0,Math.PI*2); ctx.stroke();
    ctx.fillStyle='#cc3333'; ctx.beginPath(); ctx.arc(RINK.cx,RINK.cy,6,0,Math.PI*2); ctx.fill();
    // goals
    ctx.strokeStyle='#aa2222'; ctx.lineWidth=3;
    ctx.strokeRect(RINK.l-10,RINK.cy-45,18,90);
    ctx.strokeRect(RINK.r-8,RINK.cy-45,18,90);
    // creases
    ctx.strokeStyle='#7bb3d6'; ctx.beginPath(); ctx.arc(RINK.l+35,RINK.cy,38,-Math.PI/2,Math.PI/2); ctx.stroke();
    ctx.beginPath(); ctx.arc(RINK.r-35,RINK.cy,38,Math.PI/2,-Math.PI/2); ctx.stroke();
  }
  function roundRect(ctx,x,y,w,h,r){ ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }

  function drawPlayer(ctx,p,controlled,showName){
    const colors=teamColors(p.teamId);
    const r = p.role==='G'?12:10;
    // body
    ctx.fillStyle=colors.primary; ctx.beginPath(); ctx.arc(p.x,p.y,r,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle=colors.secondary; ctx.lineWidth=2; ctx.stroke();
    // stripe
    ctx.strokeStyle=colors.accent; ctx.beginPath(); ctx.moveTo(p.x-r+3,p.y); ctx.lineTo(p.x+r-3,p.y); ctx.stroke();
    // direction marker
    ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(p.x + (p.dir||1)*4, p.y-2, 2,0,Math.PI*2); ctx.fill();
    // name
    if (showName) {
      ctx.fillStyle='rgba(0,0,0,.55)'; const text=p.name; ctx.font='10px Arial'; const tw=ctx.measureText(text).width;
      ctx.fillRect(p.x-tw/2-3,p.y-r-16,tw+6,12);
      ctx.fillStyle='#fff'; ctx.textAlign='center'; ctx.fillText(text,p.x,p.y-r-6);
    }
    if (controlled) { ctx.strokeStyle='#ffe14a'; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(p.x,p.y,r+4,0,Math.PI*2); ctx.stroke(); }
  }
  function drawPuck(ctx,puck){ ctx.fillStyle='#111'; ctx.beginPath(); ctx.arc(puck.x,puck.y,5,0,Math.PI*2); ctx.fill(); ctx.fillStyle='#444'; ctx.beginPath(); ctx.arc(puck.x-1,puck.y-1,2,0,Math.PI*2); ctx.fill(); }

  function drawHUD(ctx,m){
    const home=getTeamById(m.homeId), away=getTeamById(m.awayId);
    ctx.fillStyle='rgba(0,0,0,.45)'; ctx.fillRect(180,8,600,52);
    ctx.fillStyle='#fff'; ctx.textAlign='center'; ctx.font='bold 18px Arial';
    ctx.fillText(`${home.city} ${home.name}`, 330, 28);
    ctx.fillText(`${away.city} ${away.name}`, 630, 28);
    ctx.font='bold 30px Arial';
    ctx.fillText(`${m.rules.score[m.homeId] ?? 0}  -  ${m.rules.score[m.awayId] ?? 0}`, 480, 52);
    ctx.font='14px Arial';
    const t=m.rules.clock; const mm=Math.floor(t/60); const ss=Math.floor(t%60).toString().padStart(2,'0');
    ctx.fillText(`P${m.rules.period}  ${mm}:${ss}`, 480, 24);
    // penalties
    const mp = manpower(m.rules);
    ctx.font='12px Arial'; ctx.fillStyle='#ffe08a';
    const hp=m.rules.penalties.filter(p=>p.teamId===m.homeId).map(p=>Math.ceil(p.remaining)+'s').join(' ');
    const ap=m.rules.penalties.filter(p=>p.teamId===m.awayId).map(p=>Math.ceil(p.remaining)+'s').join(' ');
    if(hp) ctx.fillText(`PEN ${hp} (${mp[m.homeId]}v${mp[m.awayId]})`, 300, 72);
    if(ap) ctx.fillText(`PEN ${ap} (${mp[m.awayId]}v${mp[m.homeId]})`, 660, 72);
  }

  function activePlayer(m){
    let p=m.players.find(x=>x.id===m.controlledId && x.teamId===m.playerTeamId && x.role!=='G');
    if(!p){ p=m.players.find(x=>x.teamId===m.playerTeamId && x.role!=='G'); m.controlledId=p.id; }
    return p;
  }
  function nearestSkater(m, teamId, x,y, excludeId){
    let best=null,bd=1e9; for(const p of m.players){ if(p.teamId!==teamId||p.role==='G'||p.id===excludeId) continue; const d=Math.hypot(p.x-x,p.y-y); if(d<bd){bd=d;best=p;} } return best;
  }
  function nearestToPuck(m, teamId){
    let best=null,bd=1e9; for(const p of m.players){ if(p.teamId!==teamId||p.role==='G') continue; const d=dist(p,m.puck); if(d<bd){bd=d;best=p;} } return best;
  }
  function allSkaters(m,teamId){ return m.players.filter(p=>p.teamId===teamId && p.role!=='G'); }
  function goalie(m,teamId){ return m.players.find(p=>p.teamId===teamId && p.role==='G'); }

  function givePuck(m,p){ m.puck.owner=p.id; p.hasPuck=true; }
  function loosePuck(m, vx=0,vy=0){ if(m.puck.owner){ const o=m.players.find(x=>x.id===m.puck.owner); if(o) o.hasPuck=false; } m.puck.owner=null; m.puck.vx=vx; m.puck.vy=vy; }

  function startMatch(homeId, awayId){
    state.match = makeMatch(homeId, awayId);
    state.screen='playing';
    state.match.rules.status='faceoff';
    state.match.faceoffCd=1.0;
    showNote('FACEOFF!',1.0); audio.play('faceoff');
  }

  function doFaceoff(m){
    if (m.faceoffCd>0) return;
    m.rules.status='play';
    // give puck to random center-ish
    const candidates = m.players.filter(p=>p.role==='F');
    givePuck(m, pick(candidates));
    audio.play('faceoff');
  }

  function shootPuck(m, p, targetX, targetY, power=260){
    const ang=Math.atan2(targetY-p.y,targetX-p.x);
    loosePuck(m, Math.cos(ang)*power, Math.sin(ang)*power);
    m.shotCd=0.3; audio.play('shot');
  }
  function passPuck(m,p,target){
    const ang=Math.atan2(target.y-p.y,target.x-p.x);
    loosePuck(m, Math.cos(ang)*220, Math.sin(ang)*220);
    m.passCd=0.2; audio.play('pass');
  }

  function triggerFight(m, p1, p2, nearNet){
    const cpu = p1.teamId===m.playerTeamId ? p2 : p1;
    const pl = p1.teamId===m.playerTeamId ? p1 : p2;
    m.fight = { p1:pl, p2:cpu, nearNet, phase:'prefight', timer:1.0, plHealth:5, cpuHealth:5, winner:null, loser:null };
    m.rules.status='fight';
    showNote('FIGHT!', 1.0); audio.play('fight');
  }

  function resolveFightResult(m){
    const f=m.fight; if(!f||!f.loser) return;
    const loserTeam=f.loser.teamId;
    const res = resolveFight(m.rules, { loserTeamId: loserTeam, nearNet: f.nearNet });
    m.fight=null;
    if (res.type==='penaltyShot') {
      const attackerTeam = loserTeam===m.homeId ? m.awayId : m.homeId;
      m.penaltyShot = { attackerTeam, defenderTeam: loserTeam, phase:'aim', timer:8, x:RINK.cx, y:RINK.cy, vx:0,vy:0, result:null };
      m.rules.status='penaltyShot';
      setupPenaltyShot(m);
      showNote('PENALTY SHOT!',1.2);
    } else {
      showNote('PENALTY!',1.2);
      resetForFaceoff(m); m.rules.status='faceoff'; m.faceoffCd=1.0;
    }
  }

  function setupPenaltyShot(m){
    const ps=m.penaltyShot; const atk=ps.attackerTeam; const def=ps.defenderTeam;
    // place shooter and goalie
    const shooter = nearestSkater(m, atk, RINK.cx, RINK.cy) || allSkaters(m,atk)[0];
    m.players.forEach(p=>{p.vx=0;p.vy=0;p.hasPuck=false;});
    m.puck.owner=null; m.puck.vx=0;m.puck.vy=0;
    const defSide = def===m.homeId ? 'L' : 'R';
    const atkSide = defSide==='L' ? 'R' : 'L';
    shooter.x = atkSide==='L' ? RINK.cx-120 : RINK.cx+120; shooter.y=RINK.cy; shooter.dir = atkSide==='L'?1:-1;
    const g=goalie(m,def); g.x = defSide==='L'?RINK.l+35:RINK.r-35; g.y=RINK.cy;
    m.puck.x=shooter.x + shooter.dir*16; m.puck.y=shooter.y; givePuck(m, shooter);
    m.controlledId = atk===m.playerTeamId ? shooter.id : g.id;
    ps.shooterId=shooter.id; ps.goalieId=g.id; ps.aim=0; ps.power=0; ps.shot=false; ps.saved=false;
  }

  function startShootout(m){
    const so=createShootoutState(m.homeId,m.awayId);
    m.shootout=so; m.rules.status='shootout';
    startShootoutRound(m);
  }
  function startShootoutRound(m){
    const so=m.shootout; if(so.done){ finishMatch(m, so.winnerId); return; }
    const attacker = so.turn==='home' ? m.homeId : m.awayId;
    const defender = attacker===m.homeId ? m.awayId : m.homeId;
    m.penaltyShot = { attackerTeam: attacker, defenderTeam:defender, phase:'aim', timer:8, aim:0, power:0, shot:false, result:null, isShootout:true };
    setupPenaltyShot(m);
    showNote(`SHOOTOUT: ${teamName(attacker)}`,1.0);
  }

  function finishMatch(m, winnerIdOverride=null){
    const a=m.rules.score[m.homeId], b=m.rules.score[m.awayId];
    let winner = winnerIdOverride || (a===b?null:(a>b?m.homeId:m.awayId));
    if (!winner && m.shootout && m.shootout.winnerId) winner=m.shootout.winnerId;
    m.rules.status='finished';
    state.lastResult = { homeId:m.homeId, awayId:m.awayId, homeScore:a, awayScore:b, winnerId:winner };
    if (state.mode==='tournament' && state.tournament) {
      const tm = getNextPlayerMatch(state.tournament);
      if (tm) {
        reportMatchResult(state.tournament, tm.id, winner, { [m.homeId]:a, [m.awayId]:b });
        writeSave({ tournament: serializeTournament(state.tournament) });
        if (state.tournament.champion===state.playerTeamId) { state.screen='cup'; audio.play('goal'); return; }
        if (state.tournament.eliminated) { state.screen='gameover'; return; }
        state.screen='bracket'; return;
      }
    }
    state.screen='gameover';
  }

  function updateMatch(dt){
    const m=state.match; if(!m) return;
    if (state.messageTimer>0) state.messageTimer-=dt;
    if (m.goalPause>0){ m.goalPause-=dt; if(m.goalPause<=0){ resetForFaceoff(m); m.faceoffCd=1.0; } return; }
    if (m.rules.status==='intermission') { updateIntermission(m,dt); return; }
    if (m.rules.status==='fight') { updateFight(m,dt); return; }
    if (m.rules.status==='penaltyShot' || m.rules.status==='shootout') { updatePenaltyShot(m,dt); return; }
    if (m.rules.status==='finished') return;

    if (m.rules.status==='faceoff'){
      m.faceoffCd -= dt;
      if (m.faceoffCd<=0) doFaceoff(m);
      return;
    }

    // playing
    m.rules.status='play';
    m.shotCd=Math.max(0,m.shotCd-dt); m.passCd=Math.max(0,m.passCd-dt); m.bumpCd=Math.max(0,m.bumpCd-dt);
    const iv=inputVec();
    const controlled=activePlayer(m);
    // switch control
    if (pressedB() && m.puck.owner!==controlled.id && !m._bHeld) {
      const n=nearestToPuck(m,m.playerTeamId); if(n) m.controlledId=n.id;
    }
    // move controlled
    const spd = 150;
    if (controlled) {
      controlled.vx = iv.x*spd; controlled.vy = iv.y*spd;
      if (Math.abs(iv.x)>0.01||Math.abs(iv.y)>0.01) controlled.dir = iv.x>=0?1:-1;
      // shoot/pass/check
      if (pressedA() && !m._aHeld) {
        if (m.puck.owner===controlled.id && m.shotCd<=0) {
          const goalX = controlled.teamId===m.homeId ? RINK.r : RINK.l;
          shootPuck(m, controlled, goalX, RINK.cy + rand(-40,40), 300);
        } else {
          // check
          const opp = allSkaters(m, controlled.teamId===m.homeId?m.awayId:m.homeId);
          for (const o of opp){ if (dist(controlled,o)<18) { o.vx += (o.x-controlled.x)*6; o.vy += (o.y-controlled.y)*6; loosePuck(m, (o.x-controlled.x)*2,(o.y-controlled.y)*2); audio.play('hit'); bumpPair(m,controlled,o); } }
        }
      }
      if (pressedB() && !m._bHeld && m.puck.owner===controlled.id && m.passCd<=0) {
        const mate = nearestSkater(m, controlled.teamId, controlled.x+controlled.dir*120, controlled.y, controlled.id);
        if (mate) passPuck(m, controlled, mate);
      }
    }
    m._aHeld=pressedA(); m._bHeld=pressedB();

    // AI
    updateAI(m, dt);

    // integrate players
    for (const p of m.players){
      if (p.role==='G') { updateGoalie(m,p,dt); continue; }
      p.x += p.vx*dt; p.y += p.vy*dt;
      p.vx *= 0.85; p.vy *= 0.85;
      p.x = clamp(p.x, RINK.l+14, RINK.r-14);
      p.y = clamp(p.y, RINK.t+14, RINK.b-14);
      // pick up puck
      if (!m.puck.owner && Math.hypot(m.puck.x-p.x,m.puck.y-p.y) < 14) { givePuck(m,p); }
    }
    // puck
    if (m.puck.owner) {
      const o=m.players.find(x=>x.id===m.puck.owner);
      if(o){ m.puck.x = o.x + (o.dir||1)*12; m.puck.y = o.y + 4; m.puck.vx=0;m.puck.vy=0; }
    } else {
      m.puck.x += m.puck.vx*dt; m.puck.y += m.puck.vy*dt;
      m.puck.vx *= 0.985; m.puck.vy *= 0.985;
      if (m.puck.y < RINK.t+10){ m.puck.y=RINK.t+10; m.puck.vy*=-0.8; audio.play('wall'); }
      if (m.puck.y > RINK.b-10){ m.puck.y=RINK.b-10; m.puck.vy*=-0.8; audio.play('wall'); }
      // goals
      if (m.puck.x < RINK.l+8 && m.puck.y > RINK.cy-45 && m.puck.y < RINK.cy+45) { goalScored(m, m.awayId); return; }
      if (m.puck.x > RINK.r-8 && m.puck.y > RINK.cy-45 && m.puck.y < RINK.cy+45) { goalScored(m, m.homeId); return; }
      if (m.puck.x < RINK.l+10){ m.puck.x=RINK.l+10; m.puck.vx*=-0.8; }
      if (m.puck.x > RINK.r-10){ m.puck.x=RINK.r-10; m.puck.vx*=-0.8; }
    }

    tickClock(m.rules, dt);
    // end of period handled
    if (m.rules.status==='intermission') {
      startIntermission(m);
    } else if (m.rules.status==='shootout') {
      startShootout(m);
    } else if (m.rules.status==='finished') {
      finishMatch(m);
    }
  }

  function goalScored(m, teamId){
    scoreGoal(m.rules, teamId);
    audio.play('goal');
    showMsg('GOAL!', 1.5);
    loosePuck(m,0,0); m.puck.x=RINK.cx; m.puck.y=RINK.cy;
    m.goalPause=1.2;
    // after pause, rules.status is faceoff; but we manage pause ourselves
  }

  function bumpPair(m,a,b){
    if (m.bumpCd>0) return;
    m.bumpCd=0.8;
    const nearNet = (a.x < RINK.l+120 || a.x>RINK.r-120 || b.x<RINK.l+120 || b.x>RINK.r-120);
    const res = registerBump(m.rules, a.id, b.id, nearNet);
    if (res.fight) triggerFight(m,a,b,res.nearNet);
  }

  function updateGoalie(m,g,dt){
    const defLeft = g.teamId===m.homeId;
    const gx = defLeft ? RINK.l+35 : RINK.r-35;
    const targetY = clamp(m.puck.y + (m.puck.vy*0.15), RINK.cy-38, RINK.cy+38);
    const skill = DIFFICULTY[m.difficulty]?.goalieSkill ?? 0.5;
    g.y += clamp((targetY - g.y), -90*dt*(0.7+skill), 90*dt*(0.7+skill));
    g.x = gx;
    // save
    if (!m.puck.owner && Math.hypot(m.puck.x-g.x,m.puck.y-g.y) < 16) {
      const saveChance = skill + (defLeft ? (m.puck.vx>0?0.1:-0.1) : (m.puck.vx<0?0.1:-0.1));
      if (Math.random() < saveChance) {
        loosePuck(m, defLeft? rand(120,200):rand(-200,-120), rand(-120,120));
        audio.play('save');
      }
    }
  }

  function updateAI(m,dt){
    const diff=DIFFICULTY[m.difficulty]||DIFFICULTY.college;
    const cpuTeam = m.playerTeamId===m.homeId ? m.awayId : m.homeId;
    const humanTeam = m.playerTeamId;
    // CPU skaters
    for (const p of allSkaters(m,cpuTeam)){
      let tx,ty, spd=120*diff.cpuSpeed;
      const has = m.puck.owner===p.id;
      const carrier = m.puck.owner ? m.players.find(x=>x.id===m.puck.owner) : null;
      if (has) {
        // attack toward human goal
        const goalX = cpuTeam===m.homeId ? RINK.r : RINK.l;
        const goalY = RINK.cy + Math.sin((Date.now()/500)+p.idx)*50;
        tx = goalX; ty = goalY;
        // shoot if close
        const distGoal = Math.hypot(goalX-p.x, goalY-p.y);
        if (distGoal < 220 && m.shotCd<=0 && Math.random()<diff.shotAccuracy*dt*2.2) {
          shootPuck(m,p,goalX,goalY+rand(-35,35), 280+diff.shotAccuracy*80);
        } else if (Math.random()<0.005 && m.passCd<=0) {
          const mate=nearestSkater(m,cpuTeam,p.x,p.y,p.id); if(mate) passPuck(m,p,mate);
        }
      } else if (carrier && carrier.teamId===cpuTeam) {
        // support
        tx = carrier.x + (cpuTeam===m.homeId?120:-120); ty = carrier.y + (p.idx-1)*60;
      } else if (carrier && carrier.teamId===humanTeam) {
        // defend/chase
        tx = carrier.x; ty = carrier.y; spd*=1.05;
        if (dist(p,carrier)<18 && Math.random()<diff.aggression*dt*2) { carrier.vx += (carrier.x-p.x)*4; carrier.vy += (carrier.y-p.y)*4; loosePuck(m,(carrier.x-p.x)*2,(carrier.y-p.y)*2); audio.play('hit'); bumpPair(m,p,carrier); }
      } else {
        // chase puck
        tx = m.puck.x; ty = m.puck.y;
      }
      // basic zone/home
      if (p.role==='D') {
        const homeX = cpuTeam===m.homeId ? RINK.cx-180 : RINK.cx+180;
        if (!has && (!carrier || carrier.teamId!==humanTeam)) tx = (tx+homeX)/2;
      }
      const dx=tx-p.x, dy=ty-p.y; const d=Math.hypot(dx,dy)||1;
      p.vx += (dx/d)*spd*dt*3; p.vy += (dy/d)*spd*dt*3;
      const max=spd; const vm=Math.hypot(p.vx,p.vy); if(vm>max){p.vx=p.vx/vm*max; p.vy=p.vy/vm*max;}
      if (Math.abs(dx)>1) p.dir = dx>0?1:-1;
    }
    // human team AI for non-controlled
    for (const p of allSkaters(m,humanTeam)){
      if (p.id===m.controlledId) continue;
      let tx,ty,spd=110;
      const has=m.puck.owner===p.id;
      const carrier=m.puck.owner?m.players.find(x=>x.id===m.puck.owner):null;
      if (has){ const goalX=humanTeam===m.homeId?RINK.r:RINK.l; tx=goalX; ty=RINK.cy; if(Math.hypot(goalX-p.x,RINK.cy-p.y)<220 && m.shotCd<=0) shootPuck(m,p,goalX,RINK.cy+rand(-30,30),280); }
      else if (carrier && carrier.teamId===humanTeam){ tx=carrier.x+(humanTeam===m.homeId?100:-100); ty=carrier.y+(p.idx-1)*70; }
      else if (carrier && carrier.teamId!==humanTeam){ tx=carrier.x; ty=carrier.y; }
      else { tx=m.puck.x; ty=m.puck.y; }
      if (p.role==='D'){ const homeX=humanTeam===m.homeId?RINK.cx-180:RINK.cx+180; if(!has && (!carrier||carrier.teamId===humanTeam)) tx=(tx+homeX)/2; }
      const dx=tx-p.x,dy=ty-p.y,d=Math.hypot(dx,dy)||1;
      p.vx += (dx/d)*spd*dt*2.4; p.vy += (dy/d)*spd*dt*2.4;
      const vm=Math.hypot(p.vx,p.vy); if(vm>spd){p.vx=p.vx/vm*spd;p.vy=p.vy/vm*spd;}
      if(Math.abs(dx)>1) p.dir=dx>0?1:-1;
    }
  }

  function updateFight(m,dt){
    const f=m.fight; if(!f) { m.rules.status='play'; return; }
    f.timer-=dt;
    if (f.phase==='prefight') {
      if (f.timer<=0){ f.phase='fight'; f.timer=10; showNote('PUNCH! (A) BLOCK (B)',1.0); }
      return;
    }
    // simple fight: player uses A to punch, B to block; CPU random
    f._cool = (f._cool||0)-dt; f._cpuCool=(f._cpuCool||0)-dt;
    if (!f._cpuCool || f._cpuCool<=0){ f._cpuCool=rand(0.3,0.8); const cpuPunch=Math.random()>0.35; const cpuHigh=Math.random()>0.5; if(cpuPunch){ if(!(m._bHeld)) { f.plHealth--; audio.play('hit'); } } }
    if (pressedA() && !m._aHeld && (f._cool||0)<=0){ f._cool=0.35; // player punch
      if(Math.random()>0.3){ f.cpuHealth--; audio.play('hit'); }
    }
    m._aHeld=pressedA(); m._bHeld=pressedB();
    if (f.cpuHealth<=0 || f.plHealth<=0 || f.timer<=0){
      if (f.cpuHealth<=f.plHealth){ f.winner=f.p1; f.loser=f.p2; } else { f.winner=f.p2; f.loser=f.p1; }
      if (f.cpuHealth===f.plHealth) { f.loser=f.p2; f.winner=f.p1; }
      showNote(f.loser.teamId===m.playerTeamId?'YOU LOST FIGHT!':'YOU WON FIGHT!',1.2);
      resolveFightResult(m);
    }
  }

  function updatePenaltyShot(m,dt){
    const ps=m.penaltyShot; if(!ps) return;
    const shooter=m.players.find(p=>p.id===ps.shooterId);
    const goalieP=m.players.find(p=>p.id===ps.goalieId);
    const attackerIsPlayer = ps.attackerTeam===m.playerTeamId;
    const iv=inputVec();
    if (!ps.shot) {
      // aim
      ps.aim = clamp((ps.aim||0) + iv.y*dt*1.2, -1, 1);
      const moveX = (attackerIsPlayer? iv.x : (Math.sin(Date.now()/400)*0.5))*dt*120;
      shooter.x = clamp(shooter.x + moveX, RINK.cx-200, RINK.cx+200);
      m.puck.x=shooter.x + shooter.dir*16; m.puck.y=shooter.y;
      // goalie player control if defending
      if (!attackerIsPlayer){ goalieP.y = clamp(goalieP.y + iv.y*140*dt, RINK.cy-45, RINK.cy+45); }
      else { // AI goalie
        goalieP.y = clamp(goalieP.y + clamp((m.puck.y-goalieP.y),-70*dt,70*dt), RINK.cy-45, RINK.cy+45);
      }
      if ((attackerIsPlayer && pressedA() && !m._aHeld) || (!attackerIsPlayer && ps.timer<6.5 && Math.random()<dt*0.7)) {
        ps.shot=true;
        const goalX = ps.defenderTeam===m.homeId ? RINK.l : RINK.r;
        const targetY = RINK.cy + ps.aim*35 + (attackerIsPlayer?0:rand(-30,30));
        shootPuck(m, shooter, goalX, targetY, 360);
      }
      ps.timer-=dt; if(ps.timer<=0 && !ps.shot){ ps.shot=true; shootPuck(m,shooter, ps.defenderTeam===m.homeId?RINK.l:RINK.r, RINK.cy, 320); }
    } else {
      // puck moving
      m.puck.x += m.puck.vx*dt; m.puck.y += m.puck.vy*dt;
      // goalie AI if attacker is player
      if (attackerIsPlayer){ goalieP.y = clamp(goalieP.y + clamp((m.puck.y-goalieP.y),-95*dt,95*dt), RINK.cy-45, RINK.cy+45); }
      // save / goal
      const goalLeft = ps.defenderTeam===m.homeId;
      const gx = goalLeft?RINK.l+10:RINK.r-10;
      if (Math.hypot(m.puck.x-goalieP.x,m.puck.y-goalieP.y) < 16){ ps.saved=true; ps.result='save'; }
      if (!ps.result && ((goalLeft && m.puck.x < RINK.l+8) || (!goalLeft && m.puck.x > RINK.r-8)) && m.puck.y>RINK.cy-45 && m.puck.y<RINK.cy+45){ ps.result='goal'; }
      if (!ps.result && (m.puck.x < RINK.l-20 || m.puck.x > RINK.r+20 || Math.abs(m.puck.vx)<5)) { if(!ps.result) ps.result='miss'; }
      if (ps.result) {
        if (ps.result==='goal'){ m.rules.score[ps.attackerTeam]++; audio.play('goal'); showNote('GOAL!',1.0); }
        else { audio.play('save'); showNote('SAVE!',1.0); }
        if (ps.isShootout) {
          recordShootoutShot(m.shootout, ps.result==='goal');
          m.penaltyShot=null;
          setTimeoutLike(m, ()=>{ startShootoutRound(m); }, 0); // immediate
          if (m.shootout.done) { finishMatch(m, m.shootout.winnerId); return; }
          startShootoutRound(m);
          return;
        } else {
          m.penaltyShot=null; resetForFaceoff(m); m.rules.status='faceoff'; m.faceoffCd=1.2; return;
        }
      }
    }
    m._aHeld=pressedA(); m._bHeld=pressedB();
  }
  function setTimeoutLike(m,fn){ fn(); } // placeholder

  function startIntermission(m){
    m.intermissionMini = { t:15, score:0, playerX:RINK.cx, shots:[], enemies:[], spawn:0, done:false };
    showNote('INTERMISSION MINI-GAME! (A shoot)',1.5);
  }
  function updateIntermission(m,dt){
    const mg=m.intermissionMini; if(!mg){ nextPeriod(m.rules); resetForFaceoff(m); return; }
    mg.t -= dt; mg.spawn -= dt;
    const iv=inputVec(); mg.playerX = clamp(mg.playerX + iv.x*220*dt, RINK.l+40, RINK.r-40);
    if (pressedA() && !m._aHeld) mg.shots.push({x:mg.playerX,y:RINK.b-70,vy:-260});
    if (mg.spawn<=0){ mg.spawn=0.6; mg.enemies.push({x:rand(RINK.l+40,RINK.r-40),y:RINK.t+40,vy:rand(40,90)}); }
    for(const s of mg.shots) s.y+=s.vy*dt; for(const e of mg.enemies) e.y+=e.vy*dt;
    for(const s of mg.shots){ for(const e of mg.enemies){ if(!e.dead && Math.hypot(s.x-e.x,s.y-e.y)<16){ e.dead=true; s.dead=true; mg.score++; audio.play('hit'); } } }
    mg.shots=mg.shots.filter(s=>!s.dead && s.y>RINK.t); mg.enemies=mg.enemies.filter(e=>!e.dead && e.y<RINK.b-40);
    if (mg.t<=0 || (pressedB() && !m._bHeld)) { m.intermissionMini=null; nextPeriod(m.rules); resetForFaceoff(m); showNote('FACEOFF!',1.0); }
    m._aHeld=pressedA(); m._bHeld=pressedB();
  }

  function drawMatch(m){
    drawRink(ctx);
    // draw players
    const controlled=activePlayer(m);
    for(const p of m.players){ drawPlayer(ctx,p, controlled&&p.id===controlled.id, p.role!=='G'); }
    drawPuck(ctx,m.puck);
    drawHUD(ctx,m);
    if (state.messageTimer>0) {
      ctx.fillStyle='rgba(0,0,0,.5)'; ctx.fillRect(W/2-180, H/2-40, 360, 70);
      ctx.fillStyle='#ffe14a'; ctx.textAlign='center'; ctx.font='bold 34px Arial'; ctx.fillText(state.message, W/2, H/2+8);
    }
    // fight overlay
    if (m.rules.status==='fight' && m.fight) {
      ctx.fillStyle='rgba(0,0,0,.6)'; ctx.fillRect(120,90,720,320);
      ctx.fillStyle='#fff'; ctx.textAlign='center'; ctx.font='bold 40px Arial'; ctx.fillText('FIGHT!',W/2,150);
      const f=m.fight;
      ctx.font='22px Arial'; ctx.fillText(`${f.p1.name} (YOU)  HP:${f.plHealth}`, W/2, 220);
      ctx.fillText(`${f.p2.name} (CPU)  HP:${f.cpuHealth}`, W/2, 260);
      ctx.font='18px Arial'; ctx.fillText('Tap/Press A = PUNCH   B = BLOCK', W/2, 320);
      ctx.fillText(`Time: ${Math.ceil(f.timer)}`, W/2, 360);
    }
    // intermission mini game
    if (m.rules.status==='intermission' && m.intermissionMini) {
      const mg=m.intermissionMini;
      ctx.fillStyle='rgba(0,0,20,.75)'; ctx.fillRect(90,60,780,420);
      ctx.fillStyle='#7ef'; ctx.textAlign='center'; ctx.font='bold 28px Arial'; ctx.fillText('INTERMISSION MINI-GAME',W/2,100);
      ctx.fillStyle='#fff'; ctx.font='18px Arial'; ctx.fillText(`Score ${mg.score}   Time ${Math.ceil(mg.t)}   (B skip)`,W/2,130);
      // player ship
      ctx.fillStyle='#7cf'; ctx.fillRect(mg.playerX-18,RINK.b-70,36,18);
      ctx.fillStyle='#fff'; for(const s of mg.shots) ctx.fillRect(s.x-3,s.y-8,6,12);
      ctx.fillStyle='#f66'; for(const e of mg.enemies){ ctx.beginPath(); ctx.moveTo(e.x,e.y+14); ctx.lineTo(e.x-14,e.y-10); ctx.lineTo(e.x+14,e.y-10); ctx.closePath(); ctx.fill(); }
    }
  }

  function button(ctx,x,y,w,h,label,hot=false){
    ctx.fillStyle=hot?'#2d6fd6':'#16345f'; roundRect(ctx,x,y,w,h,10); ctx.fill(); ctx.strokeStyle='#8ec6ff'; ctx.lineWidth=2; ctx.stroke();
    ctx.fillStyle='#fff'; ctx.textAlign='center'; ctx.font='bold 22px Arial'; ctx.fillText(label,x+w/2,y+h/2+8);
    return {x,y,w,h,label};
  }
  function hitBtn(mx,my,b){ return mx>=b.x&&mx<=b.x+b.w&&my>=b.y&&my<=b.y+b.h; }
  function canvasPos(e){ const r=canvas.getBoundingClientRect(); return { x:(e.clientX-r.left)*(W/r.width), y:(e.clientY-r.top)*(H/r.height) }; }

  let menuButtons=[];
  function drawMenu(){
    drawRink(ctx);
    ctx.fillStyle='rgba(0,0,0,.45)'; ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#ffe14a'; ctx.textAlign='center'; ctx.font='bold 58px Arial'; ctx.fillText('BLADES OF STEEL', W/2, 120);
    ctx.font='bold 28px Arial'; ctx.fillStyle='#fff'; ctx.fillText('MOBILE REMAKE', W/2, 160);
    menuButtons=[];
    menuButtons.push(button(ctx,330,210,300,54,'EXHIBITION'));
    menuButtons.push(button(ctx,330,280,300,54,'TOURNAMENT'));
    menuButtons.push(button(ctx,330,350,300,54,`DIFFICULTY: ${state.difficulty.toUpperCase()}`));
    menuButtons.push(button(ctx,330,420,300,54,`SOUND: ${state.sound?'ON':'OFF'}`));
    ctx.font='16px Arial'; ctx.fillStyle='#d7eef7'; ctx.fillText(`Team: ${teamName(state.playerTeamId)}   (pick in Exhibition/Tournament)`, W/2, 505);
  }

  function drawTeamSelect(){
    drawRink(ctx); ctx.fillStyle='rgba(0,0,0,.55)'; ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#ffe14a'; ctx.textAlign='center'; ctx.font='bold 34px Arial'; ctx.fillText(state.mode==='tournament'?'SELECT YOUR TEAM (TOURNAMENT)':'SELECT YOUR TEAM (EXHIBITION)', W/2, 48);
    menuButtons=[];
    const cols=8, rows=4, bw=104,bh=58, startX=40, startY=80, gapX=8,gapY=8;
    TEAMS.forEach((t,i)=>{
      const col=i%cols,row=Math.floor(i/cols); const x=startX+col*(bw+gapX), y=startY+row*(bh+gapY);
      const selected=t.id===state.playerTeamId;
      ctx.fillStyle=selected?'#2d6fd6':t.colors.primary; roundRect(ctx,x,y,bw,bh,8); ctx.fill(); ctx.strokeStyle=selected?'#ffe14a':'#fff'; ctx.lineWidth=selected?3:1; ctx.stroke();
      ctx.fillStyle='#fff'; ctx.font='bold 14px Arial'; ctx.textAlign='center'; ctx.fillText(t.id,x+bw/2,y+24);
      ctx.font='10px Arial'; ctx.fillText(t.name,x+bw/2,y+42);
      menuButtons.push({x,y,w:bw,h:bh,label:t.id,teamId:t.id});
    });
    menuButtons.push(button(ctx,330,470,140,48,'BACK'));
    menuButtons.push(button(ctx,490,470,140,48,'PLAY'));
  }

  function drawBracket(){
    drawRink(ctx); ctx.fillStyle='rgba(0,0,0,.65)'; ctx.fillRect(0,0,W,H);
    const t=state.tournament; if(!t){ state.screen='menu'; return; }
    ctx.fillStyle='#ffe14a'; ctx.textAlign='center'; ctx.font='bold 30px Arial'; ctx.fillText('STANLEY CUP TOURNAMENT (32)',W/2,40);
    ctx.fillStyle='#fff'; ctx.font='14px Arial'; ctx.fillText(`Your team: ${teamName(t.playerTeamId)}`,W/2,62);
    // show rounds summary
    const names=['R32','R16','QF','SF','FINAL'];
    ctx.textAlign='left'; ctx.font='12px Arial';
    for(let r=0;r<5;r++){
      const x=30 + r*180;
      ctx.fillStyle='#9fd3ff'; ctx.fillText(names[r],x,90);
      const matches=t.rounds[r];
      for(let i=0;i<matches.length;i++){
        const m=matches[i]; const y=105+i*22 - (r===0?0: (r===1?110: r===2?165: r===3?190:200));
        if (y>500) continue;
        const a=m.a||'?', b=m.b||'?';
        const mark = m.winner ? (m.winner===t.playerTeamId?'*':'') : '';
        const line=`${a}-${b}${m.winner?` > ${m.winner}`:''}${mark}`;
        ctx.fillStyle = (m.a===t.playerTeamId||m.b===t.playerTeamId)?'#ffe14a':'#ddd';
        ctx.fillText(line.substring(0,24), x, y);
      }
    }
    menuButtons=[];
    const next=getNextPlayerMatch(t);
    if (t.champion){ ctx.fillStyle='#7CFC7C'; ctx.textAlign='center'; ctx.font='bold 28px Arial'; ctx.fillText(`CHAMPION: ${teamName(t.champion)}`,W/2,500); menuButtons.push(button(ctx,400,510,160,40,'MENU')); }
    else if (t.eliminated){ ctx.fillStyle='#ff8a8a'; ctx.textAlign='center'; ctx.font='bold 28px Arial'; ctx.fillText('ELIMINATED - TRY AGAIN',W/2,500); menuButtons.push(button(ctx,300,510,160,40,'NEW')); menuButtons.push(button(ctx,500,510,160,40,'MENU')); }
    else if (next){ const opp = next.a===t.playerTeamId?next.b:next.a; ctx.fillStyle='#fff'; ctx.textAlign='center'; ctx.font='20px Arial'; ctx.fillText(`Next: ${teamName(t.playerTeamId)} vs ${teamName(opp)}`,W/2,490); menuButtons.push(button(ctx,400,510,160,40,'PLAY')); }
    else { menuButtons.push(button(ctx,400,510,160,40,'MENU')); }
  }

  function drawGameOver(){
    drawRink(ctx); ctx.fillStyle='rgba(0,0,0,.6)'; ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#ffe14a'; ctx.textAlign='center'; ctx.font='bold 48px Arial'; ctx.fillText('GAME OVER',W/2,170);
    const r=state.lastResult;
    if(r){ ctx.fillStyle='#fff'; ctx.font='28px Arial'; ctx.fillText(`${teamName(r.homeId)} ${r.homeScore} - ${r.awayScore} ${teamName(r.awayId)}`,W/2,250);
      const win = r.winnerId===state.playerTeamId; ctx.fillStyle=win?'#7CFC7C':'#ff9b9b'; ctx.fillText(win?'YOU WIN!':'YOU LOSE',W/2,300); }
    menuButtons=[]; menuButtons.push(button(ctx,330,360,300,54,'MENU')); menuButtons.push(button(ctx,330,430,300,54,'PLAY AGAIN'));
  }
  function drawCup(){
    drawRink(ctx); ctx.fillStyle='rgba(0,0,0,.55)'; ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#ffe14a'; ctx.textAlign='center'; ctx.font='bold 52px Arial'; ctx.fillText('YOU WON THE CUP!',W/2,200);
    ctx.fillStyle='#fff'; ctx.font='28px Arial'; ctx.fillText(teamName(state.playerTeamId),W/2,260);
    menuButtons=[]; menuButtons.push(button(ctx,330,360,300,54,'MENU'));
  }

  function handleMenuClick(mx,my){
    for(const b of menuButtons){
      if(!hitBtn(mx,my,b)) continue;
      audio.play('menu');
      if (state.screen==='menu'){
        if (b.label==='EXHIBITION'){ state.mode='exhibition'; state.screen='teamSelect'; }
        else if (b.label==='TOURNAMENT'){ state.mode='tournament'; state.screen='teamSelect'; }
        else if (b.label.startsWith('DIFFICULTY')){ const order=['junior','college','pro']; state.difficulty=order[(order.indexOf(state.difficulty)+1)%3]; writeSave({difficulty:state.difficulty}); }
        else if (b.label.startsWith('SOUND')){ state.sound=!state.sound; audio.enabled=state.sound; writeSave({sound:state.sound}); }
      } else if (state.screen==='teamSelect'){
        if (b.teamId){ state.playerTeamId=b.teamId; writeSave({playerTeamId:state.playerTeamId}); }
        else if (b.label==='BACK'){ state.screen='menu'; }
        else if (b.label==='PLAY'){
          if (state.mode==='exhibition'){
            const cpu = pick(TEAMS.filter(t=>t.id!==state.playerTeamId)).id;
            startMatch(state.playerTeamId, cpu);
          } else {
            const t = createTournament({ teamIds: TEAMS.map(x=>x.id), playerTeamId: state.playerTeamId, seed: Date.now()%100000 });
            state.tournament=t; writeSave({tournament:serializeTournament(t)}); state.screen='bracket';
          }
        }
      } else if (state.screen==='bracket'){
        if (b.label==='PLAY'){ const next=getNextPlayerMatch(state.tournament); if(next){ const opp=next.a===state.playerTeamId?next.b:next.a; startMatch(state.playerTeamId,opp); } }
        else if (b.label==='NEW'){ const t=createTournament({teamIds:TEAMS.map(x=>x.id), playerTeamId:state.playerTeamId, seed:Date.now()%100000}); state.tournament=t; writeSave({tournament:serializeTournament(t)}); }
        else if (b.label==='MENU'){ state.screen='menu'; }
      } else if (state.screen==='gameover'){
        if (b.label==='MENU') state.screen='menu';
        if (b.label==='PLAY AGAIN'){
          if (state.mode==='exhibition'){ const cpu=pick(TEAMS.filter(t=>t.id!==state.playerTeamId)).id; startMatch(state.playerTeamId,cpu); }
          else { state.screen='bracket'; }
        }
      } else if (state.screen==='cup'){
        if (b.label==='MENU') state.screen='menu';
      }
      return;
    }
  }

  canvas.addEventListener('click',e=>{ const p=canvasPos(e); handleMenuClick(p.x,p.y); });
  canvas.addEventListener('touchend',e=>{ if(state.screen==='playing') return; const t=e.changedTouches[0]; if(!t) return; const p=canvasPos(t); handleMenuClick(p.x,p.y); e.preventDefault(); }, {passive:false});

  let last=performance.now();
  function frame(now){
    const dt=Math.min(0.033,(now-last)/1000); last=now;
    if (state.screen==='menu') drawMenu();
    else if (state.screen==='teamSelect') drawTeamSelect();
    else if (state.screen==='bracket') drawBracket();
    else if (state.screen==='gameover') drawGameOver();
    else if (state.screen==='cup') drawCup();
    else if (state.screen==='playing') { updateMatch(dt); drawMatch(state.match); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

