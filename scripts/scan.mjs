import {getSong,catalog} from './replay-source.mjs';
import {readFile} from 'node:fs/promises';
import {tonePatch,profileRank,decodePrototypes} from './dsp.mjs';
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
const bank=decodePrototypes(JSON.parse(html.match(/const profile=(.+);/)[1]).tones);
function cues(x){
  const hits=[];
  for(let i=10;i<x.length/120-21;i+=3){
    const r=profileRank(tonePatch([x],12000,i/100,x.length/12000),bank);
    if(!r||r.score<.49||r.gap<.06)continue;
    const item=[i+r.delta,Math.round(r.score*100),Math.round(r.gap*100)];
    const last=hits.at(-1);
    if(!last||item[0]-last[0]>7)hits.push(item);
    else if(item[1]+.3*item[2]>last[1]+.3*last[2])hits[hits.length-1]=item;
  }
  return hits;
}
for(const {page} of catalog.parts){
  try{
    const x=await getSong(page,process.argv[2]);
    const notes=cues(x);
    console.log('scorepoints '+page+' '+JSON.stringify(notes));
  }catch(e){console.error('Unavailable P'+page+': '+e.message.slice(0,100));process.exitCode=1;if(page===1)break}
}
