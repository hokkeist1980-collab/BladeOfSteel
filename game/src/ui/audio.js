let ctx;
function ensure() { if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) ctx = new C(); } if (ctx && ctx.state==='suspended') ctx.resume().catch(()=>{}); return ctx; }
function beep(freq=440, dur=0.1, type='square', vol=0.08, slide=0) {
  const c = ensure(); if (!c) return;
  const o = c.createOscillator(); const g = c.createGain();
  o.type=type; o.frequency.setValueAtTime(freq, c.currentTime);
  if (slide) o.frequency.linearRampToValueAtTime(freq+slide, c.currentTime+dur);
  g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime+dur);
  o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime+dur);
}
export const audio = {
  enabled: true,
  play(name) {
    if (!this.enabled) return;
    const map = {
      blades: ()=>{ beep(220,0.08,'square',0.08); setTimeout(()=>beep(330,0.12,'square',0.08),90); setTimeout(()=>beep(440,0.18,'square',0.08),200); },
      faceoff: ()=>{ beep(180,0.08,'sawtooth',0.06); setTimeout(()=>beep(260,0.1,'sawtooth',0.06),80); },
      fight: ()=>{ beep(120,0.12,'square',0.1); setTimeout(()=>beep(90,0.18,'square',0.1),100); },
      pass: ()=>beep(520,0.05,'square',0.04),
      shot: ()=>beep(700,0.06,'square',0.05,200),
      hit: ()=>beep(90,0.07,'sawtooth',0.09),
      goal: ()=>{ [440,660,880,660,880].forEach((f,i)=>setTimeout(()=>beep(f,0.12,'square',0.08),i*90)); },
      horn: ()=>{ beep(220,0.4,'sawtooth',0.08); setTimeout(()=>beep(165,0.5,'sawtooth',0.08),100); },
      save: ()=>beep(300,0.08,'triangle',0.06),
      wall: ()=>beep(140,0.03,'square',0.03),
      menu: ()=>beep(500,0.05,'square',0.04),
    };
    (map[name]||(()=>{}))();
  }
};
