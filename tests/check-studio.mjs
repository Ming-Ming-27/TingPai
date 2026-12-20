import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const html=await readFile(new URL('../studio.html',import.meta.url),'utf8');
const [dsp,controls]=[...html.matchAll(/<script id=".+?">([\s\S]+?)<\/script>/g)].map(m=>m[1]);
new Function(dsp+'\n'+controls);
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(ids).size,ids.length);
for(const [,id] of controls.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.includes(id),'Missing '+id);
const meta=JSON.parse(await readFile(new URL('../data/reference.json',import.meta.url),'utf8'));
assert.equal(JSON.stringify(runInNewContext(dsp+'\n;source',{atob,btoa})),JSON.stringify(meta));
assert.ok(html.includes("connect-src 'none'"));
const tests=String.raw`
const ok=(v,msg)=>{if(!v)throw Error(msg)};
const reject=(fn,label)=>{let threw=false;try{fn()}catch{threw=true}ok(threw,label)};
ok(parts.length===8&&new Set(parts.map(p=>p.cid)).size===8,'distinct CIDs');
ok(pattern.length===13 && pattern.flat().length===47,'P1 chart');
reject(()=>detectSilence(),'silence rejected');
function detectSilence(){return makeDraft(new Float32Array(120000),2,builtIn.templates)}
const grid=original.pattern;
for(const bpm of [95,110,128,150]){
 const hits=grid.flatMap((slots,i)=>slots.map(k=>({t:Math.round(100*(9.77+(i*32+k)*15/bpm))/100,w:.95})));
 const fit=inferChart(hits,120);
 ok(fit.bpm===bpm&&Math.abs(fit.zero-9.77)<.01&&JSON.stringify(fit.pattern)===JSON.stringify(grid),'grid recovery '+bpm);
}
const draft={page:2,cid:parts[1].cid,bpm:120,zero:2,pattern:[...grid,...grid.slice(0,4)],clock:profile.clock+profile.clock.slice(0,864*4),intro:null};
for(const bad of [{cid:1},{clock:'!'},{pattern:[[]]},{bpm:0},{zero:999},{intro:'abc'}]){
 reject(()=>validateDraft({...draft,...bad}),'invalid draft '+JSON.stringify(bad));
}
useTrack(validateDraft(draft));
ok(!useGaps&&landmarks.length===17&&pattern.length===17&&B===.5,'switch to longer chart');
const ear=new Ear(12000),follow=new Follow(ear);ear.lastSound=100;follow.zero=0;follow.quality=3;
follow.sent.set(16*16,{key:'W',at:64.3});
ok(follow.view(65.6).phase==='ready'&&follow.view(66.03).light===0,'last phrase');
ok(follow.view(68.02).row===-1,'end of chart');
useTrack(original);
ok(useGaps&&landmarks.length===14&&pattern===original.pattern&&Math.abs(B-60/110)<1e-9,'restore original');
const t=8*8*B+HALF;
follow.sent.set(8*16+4,{key:'A',at:t-.8});
ok(follow.view(t+.02).light===-1&&follow.view(t+B+.02).light===0,'P1 rest');
// Exercise PCM -> cue detection -> fitted time grid -> profile -> live cue view.
// Generate a new 3-note timbre bank so no recording is needed.
function chime(a,t,k){
 for(let i=0;i<1550;i++){
  const p=Math.round(t*12000)+i;
  const f=[730,1420,2310][k];
  a[p]+=.42*Math.sin((f+i*.10)*i*2*Math.PI/12000)*Math.exp(-i/600);
 }
}
const synth=[];
for(let k=0;k<3;k++){
 const x=new Float32Array(12000);chime(x,.4,k);
 const v=tonePatch([x],12000,.4,1).spec;
 let high=0,bank=[];
 for(let i=6;i<24;i++)for(let j=6;j<64;j++){const q=v[64*i+j]**.7;bank.push(q);high=Math.max(q,high)}
 synth.push(...bank.map(n=>Math.round(255*n/high)));
}
const templates=decodePrototypes(btoa(String.fromCharCode(...synth)));
const x=new Float32Array(12000*34);
const expected=original.pattern.slice(0,8);
let rng=200;
for(let i=0;i<x.length;i++){
 rng=(rng*16807)%2147483647;
 x[i]=.004*(rng/2147483647-.5)+.016*Math.sin(i*(.126+.01*Math.sin(i/7440)));
}
for(let j=0;j<expected.length;j++)for(const k of expected[j])chime(x,2+j*4+k/8,(j+k)%3);
const v=makeDraft(x,2,templates);
ok(v.bpm===120&&Math.abs(v.zero-2)<.021&&JSON.stringify(v.pattern)===JSON.stringify(expected),'synthetic PCM timing');
useTrack(v);const receiver=new Ear(12000),play=new Follow(receiver,{templates});
const sampled=[];
for(let k=0;k<x.length;k+=240){
 receiver.push(x.subarray(k,k+240),k/12000);play.step(receiver.end);
 const view=play.view(receiver.end);
 if(view.light>=0)sampled.push([view.row,view.cards[view.light].slot,view.cards[view.light].key].join('/'));
}
const shown=new Set(sampled),ideal=expected.flatMap((row,j)=>row.map(k=>[j,k,'AWD'[(j+k)%3]].join('/')));
const correct=ideal.filter(key=>shown.has(key)).length;
return {bpm:v.bpm,zero:v.zero,grid:v.pattern,correct,expected:ideal.length,unexpected:[...shown].filter(s=>!ideal.includes(s))};
`;
const result=runInNewContext(dsp+'\n;(()=>{'+tests+'})()',{atob,btoa},{timeout:90000});
console.log(result);
assert.deepEqual(Array.from(result.unexpected),[]);
assert.equal(result.correct,result.expected);