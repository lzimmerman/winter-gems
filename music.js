/* ---------- Music: short melodies, made up as they play, in the manner of French and English hymns of the 12th to 15th centuries ----------
   None of them is a real hymn. Each has the old form: a phrase that stops away from the home note, the same phrase
   again closing on it, then an answer that starts higher. The psaltery and the cellos are recordings (samples.js, made by
   tools/prep-samples.js), with strings modelled here, as in Hollowmere's music.js, until they have loaded or if they cannot. The setting belongs to the device, so it is not part of the save. */
window.winterMusic=(()=>{
'use strict';
const KEY='winter-gems-music';let prefs={on:false,volume:.6};try{prefs={...prefs,...JSON.parse(localStorage.getItem(KEY))}}catch{}
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(prefs))}catch{}};
// The medieval modes: the steps of the scale, the home note, and the lowest note of the drone.
const MODES=[{n:'Dorian',scale:[0,2,3,5,7,9,10],top:62,home:38},{n:'Mixolydian',scale:[0,2,4,5,7,9,10],top:55,home:43},{n:'Aeolian',scale:[0,2,3,5,7,8,10],top:57,home:45},{n:'Lydian',scale:[0,2,4,6,7,9,11],top:53,home:41},{n:'Ionian',scale:[0,2,4,5,7,9,11],top:60,home:36}];
// Who plays: the first has the melody, and a second holds the first note of each bar.
const PLAYERS=[['psaltery'],['cello'],['psaltery','cello'],['cello','psaltery']];
// The rhythms of a bar of three beats. Most tunes use one pattern more than the others.
const BARS=[[2,1],[1,1,1],[1,2],[1.5,.5,1],[2,.5,.5]];
const any=a=>a[Math.floor(Math.random()*a.length)],chance=p=>Math.random()<p;
// Three bars that go from one step of the scale to another by way of a high point, mostly by single steps. Returns [step, beats].
function phrase(from,peak,to,own){const bars=[own,chance(.6)?own:any(BARS),chance(.5)?own:any(BARS)],B=bars.flatMap(b=>b.map((d,i)=>[d,i===0])),n=B.length,hi=Math.ceil(n*rand(.35,.6)),out=[[from,B[0][0]]];
  peak=Math.min(peak,from+Math.ceil(hi*1.3),to+Math.ceil((n-1-hi)*1.3));   // no higher than these notes can climb and come down again
  let p=from,was=0;
  for(let i=1;i<n;i++){const goal=i<=hi?peak:to,left=(i<=hi?hi:n-1)-i,opts=[];
    for(const d of[-2,-1,0,1,2]){const q=p+d;if(q<-3||q>8||Math.abs(goal-q)>left*2)continue;
      let w=[.25,.5,2][Math.abs(d)===1?2:d?1:0];if(Math.abs(was)===2)w*=d===-Math.sign(was)?4:.3;   // a leap is answered by a step back
      if(d===0&&was===0)w=.01;if(B[i][1]&&[0,2,4].includes((q+7)%7))w*=2.5;if(Math.abs(goal-q)<Math.abs(goal-p))w*=1.8;opts.push([d,w])}
    if(!opts.length)opts.push([Math.sign(goal-p)||-1,1]);
    let r=Math.random()*opts.reduce((a,o)=>a+o[1],0),d=opts.at(-1)[0];for(const o of opts)if((r-=o[1])<=0){d=o[0];break}
    p+=d;was=d;out.push([p,B[i][0]])}
  return out}
// A whole melody: [note, beats, first in its bar?, first in its phrase?]
function compose(mode){const own=any(BARS),open=any([1,4,-1]),a=phrase(any([0,0,2,4]),any([4,5,6]),any([2,3]),own),b=phrase(any([4,5,7]),any([7,7,8]),any([2,3]),own);
  const shut=chance(.5)?[[1,2],[-1,1],[0,3]]:[[1,2],[1,1],[0,3]],stop=[[open+1,2],[open+1,1],[open,3]],parts=[[...a,...stop],[...a,...shut]];
  if(chance(.75))parts.push([...b,...stop],[...b,...shut]);if(chance(.4))parts.push([...a,...shut]);
  return parts.flatMap(p=>{let at=0;return p.map(([k,d],i)=>{const x=[mode.top+mode.scale[(k+7)%7]+12*Math.floor(k/7),d,at%3===0,i===0];at+=d;return x})})}
let ctx=null,main,dry,wet,out=null,timer=null,next=0,queue=[],mode=null,who=null,strings=new Map();
const hz=m=>440*2**((m-69)/12),rand=(a,b)=>a+Math.random()*(b-a),level=()=>1.5*prefs.volume**2;
function setUp(c){ctx=c;strings=new Map();main=ctx.createGain();main.gain.value=level();const lim=ctx.createDynamicsCompressor();main.connect(lim).connect(ctx.destination);
  dry=ctx.createGain();dry.gain.value=.75;dry.connect(main);
  const n=Math.round(ctx.sampleRate*3.2),b=ctx.createBuffer(2,n,ctx.sampleRate);   // a stone church: noise that dies away, different in each ear
  for(let k=0;k<2;k++){const d=b.getChannelData(k);let low=0;for(let i=0;i<n;i++){low=low*.6+(Math.random()*2-1)*.4;d[i]=low*(1-i/n)**3}}
  const verb=ctx.createConvolver();verb.buffer=b;wet=ctx.createGain();wet.gain.value=.5;wet.connect(verb).connect(main)}
function newOut(){queue=[];out=ctx.createGain();out.connect(dry);out.connect(wet)}
function env(t,d,v,up,down){const g=ctx.createGain();up=Math.min(up,d/3);down=Math.min(down,d/2);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+up);g.gain.setValueAtTime(v,t+d-down);g.gain.linearRampToValueAtTime(0,t+d);g.connect(out);return g}
// a bowed string: two slightly mistuned sawtooth waves through resonances of [frequency, sharpness, strength]
function bow(m,t,d,g,peaks,spread,wobble){const ins=peaks.map(([f,q,a])=>{const p=ctx.createBiquadFilter(),x=ctx.createGain();p.type='bandpass';p.frequency.value=f;p.Q.value=q;x.gain.value=a;p.connect(x).connect(g);return p});
  for(const k of[-1,1]){const o=ctx.createOscillator();o.type='sawtooth';o.frequency.value=hz(m);o.detune.value=k*rand(spread/2,spread);ins.forEach(i=>o.connect(i));
    if(wobble&&d>.5){const w=ctx.createOscillator(),x=ctx.createGain();w.frequency.value=rand(4.6,5.4);x.gain.setValueAtTime(0,t);x.gain.linearRampToValueAtTime(wobble,t+Math.min(.8,d));w.connect(x).connect(o.detune);w.start(t);w.stop(t+d+.1)}
    o.start(t);o.stop(t+d+.1)}}
const CELLO=[[150,1.1,1],[330,1.6,.9],[700,2,.5],[1500,2.2,.2]];
// one plucked wire string, made once for each note (Karplus-Strong)
function wire(m){if(strings.has(m))return strings.get(m);const sr=22050,f=hz(m),p=Math.max(2,Math.floor(sr/f-.5)),n=sr*3,b=ctx.createBuffer(1,n,sr),d=b.getChannelData(0);let soft=0,peak=0;
  for(let i=0;i<p;i++){soft=soft*.35+(Math.random()*2-1)*.65;d[i]=soft}for(let i=p;i<n;i++)d[i]=.4988*(d[i-p]+(i>p?d[i-p-1]:0));
  for(let i=0;i<n;i++)peak=Math.max(peak,Math.abs(d[i]));for(let i=0;i<n;i++)d[i]=d[i]/(peak||1)*Math.min(1,(n-i)/5000);
  const r={b,rate:f*(p+.5)/sr};strings.set(m,r);return r}
// The recordings, once decoded: {psaltery:[{key,buf}],cello:[...]}. A note uses the nearest one, played a little faster or slower.
let bank=null,loading=null,loaded=false;
const load=()=>loading??=(async()=>{if(!window.WINTER_SAMPLES)await new Promise(r=>{const s=document.createElement('script');s.src='samples.js';s.onload=s.onerror=r;document.head.append(s)});
  const from=window.WINTER_SAMPLES;if(!from)return;const got={},dec=new OfflineAudioContext(1,1,44100);
  for(const [set,rows] of Object.entries(from)){got[set]=[];for(const [key,b64] of rows)got[set].push({key,buf:await dec.decodeAudioData(Uint8Array.from(atob(b64),c=>c.charCodeAt(0)).buffer)})}
  bank=got})().catch(()=>{}).then(()=>{loaded=true});   // the music waits for this, and plays the modelled strings if it fails
function recorded(set,m,t,g){const x=bank[set].reduce((a,b)=>Math.abs(b.key-m)<Math.abs(a.key-m)?b:a),s=ctx.createBufferSource();s.buffer=x.buf;s.playbackRate.value=2**((m-x.key)/12);s.connect(g);s.start(t);return s}
function pluck(m,t,v){while(m<67)m+=12;if(bank){const g=ctx.createGain();g.gain.value=v*rand(.85,1);g.connect(out);recorded('psaltery',m,t+rand(0,.015),g);return}
  const {b,rate}=wire(m),src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();src.buffer=b;src.playbackRate.value=rate;f.type='lowpass';f.frequency.value=3000;g.gain.value=v*rand(.85,1);src.connect(f).connect(g).connect(out);src.start(t+rand(0,.015))}
const PLAY={
  psaltery:(m,t,d,v,up)=>{pluck(m+up,t,.42*v);if(d>1.1)pluck(m+up,t+d*.66,.15*v)},   // a long note is struck again, softly
  cello:(m,t,d,v)=>bank?recorded('cello',m-12,t,env(t,d*1.06,.5*v,.05,.16)).stop(t+d*1.06+.1):bow(m-12,t,d*1.04,env(t,d*1.04,.19*v,.09,.12),CELLO,4,6)};
const drone=(home,t,d,peaks,v)=>[[0,.075],[7,.045],[12,.03]].forEach(([up,a])=>bow(home+up,t,d,env(t,d,a*v,1.4,2),peaks,5,0));
// notes wait here and are made about two seconds before they sound, so that a phone never works on a whole tune at once
const later=(t,f)=>queue.push([t,f]),flush=until=>{const due=queue.filter(q=>q[0]<=until);queue=queue.filter(q=>q[0]>until);due.forEach(q=>q[1]())};
// One melody over its drone. The next one has another mode and other players.
function play(t){mode=any(MODES.filter(m=>m!==mode));who=any(PLAYERS.filter(w=>w!==who));return perform(compose(mode),mode,who,t)}
function perform(notes,{home,top},[lead,low],t){const up=top<59?24:12;   // the psaltery is a high instrument
  const beat=rand(.4,.56),dur=notes.reduce((n,x)=>n+x[1],0)*beat,from=t;
  later(from,()=>drone(home,from,dur+4.5,CELLO,.8));t+=1.6;
  for(const [m,b,bar,first] of notes){const s=t,d=b*beat,grace=b>=2&&chance(.12);
    later(s,()=>{if(grace){PLAY[lead](m+2,s,.1,.6,up);PLAY[lead](m,s+.1,d-.1,.95,up)}else PLAY[lead](m,s,d,b<1?.88:1,up);   // now and then a small ornament from above
      if(low&&bar)PLAY[low](m,s,3*beat,low==='psaltery'?.6:.45,up);
      if(first&&lead==='cello')[12,19,24].forEach((up,k)=>pluck(home+up,s+k*.09,.12))});   // a soft chord opens each phrase
    t+=d}
  return t+rand(3,7)}
function tick(){if(!ctx||ctx.state!=='running')return;if(!out)newOut();if(next<ctx.currentTime+1.5&&loaded)next=play(Math.max(next,ctx.currentTime+.2));flush(ctx.currentTime+2)}
function start(){load();try{if(!ctx)setUp(new AudioContext());ctx.resume().catch(()=>{});main.gain.cancelScheduledValues(ctx.currentTime);main.gain.setTargetAtTime(level(),ctx.currentTime,.3);if(!timer)timer=setInterval(tick,250)}catch{}}
function stop(){clearInterval(timer);timer=null;if(!ctx)return;main.gain.setTargetAtTime(0,ctx.currentTime,.2);setTimeout(()=>{if(!timer)ctx.suspend().catch(()=>{})},1200)}
document.addEventListener('pointerdown',()=>{if(prefs.on&&(!timer||ctx?.state!=='running'))start()},true);   // a browser starts sound only after a tap
document.addEventListener('visibilitychange',()=>{if(prefs.on)document.hidden?stop():ctx&&start()});
return{MODES,PLAYERS,compose,prefs:()=>({...prefs}),
  set(on){prefs.on=on;keep();on?start():stop()},
  volume(v){prefs.volume=Math.max(0,Math.min(1,v));keep();if(ctx&&timer)main.gain.setTargetAtTime(level(),ctx.currentTime,.1)},
  ready:()=>load().then(()=>bank&&Object.fromEntries(Object.entries(bank).map(([k,v])=>[k,v.length]))),
  // one melody without a speaker, to check how loud it is (tests/smoke.js)
  async render(m,w,seconds){await load();const was=[ctx,main,dry,wet,out,queue,strings],off=new OfflineAudioContext(2,44100*seconds,44100);setUp(off);main.gain.value=1.5*.36;newOut();perform(compose(MODES[m]),MODES[m],PLAYERS[w],.1);flush(seconds);
    const b=await off.startRendering();[ctx,main,dry,wet,out,queue,strings]=was;return b}}})();
