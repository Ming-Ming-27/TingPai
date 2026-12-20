// Scan local, authorized audio/video. This command never downloads media.
import {readFile,writeFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {runInNewContext} from 'node:vm';

const page=await readFile(new URL('../studio.html',import.meta.url),'utf8');
const core=page.match(/<script id="dsp">([\s\S]+?)<\/script>/)[1];
const {source,makeDraft,builtIn}=runInNewContext(core+'\n;({source,makeDraft,builtIn})',{atob,btoa});
const dir=resolve(process.argv[2]||'recordings');
const tracks=[];
for(const part of source.parts){
 const p=part.page;
 const path=['m4a','mp4','wav','webm'].map(ext=>join(dir,'P'+p+'.'+ext)).find(f=>existsSync(f));
 if(!path){console.log('No local recording for P'+p);continue}
 try{
  const pcm=spawnSync('ffmpeg',['-v','error','-nostdin','-protocol_whitelist','file','-i',path,'-vn',
    '-ac','1','-ar','12000','-t','180','-f','f32le','pipe:1'],{timeout:30000,maxBuffer:12*1024*1024});
  if(pcm.status!==0)throw Error('Decode failed. Check ffmpeg and source file.');
  const raw=pcm.stdout;
  const x=new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
  if(Math.abs(x.length/12000-part.duration)>2)throw Error('Truncated or wrong part');
  const draft=makeDraft(x,p,builtIn.templates);
  console.log('Candidate P'+p, draft.bpm,'BPM',draft.pattern.length,'phrases',draft.pattern.flat().length,'cues');
  tracks.push(draft);
 }catch(e){console.error('P'+p,e.message);process.exitCode=1}
}
if(!tracks.length)throw Error('No usable local recordings.');
const out=join(dir,'TingPai-drafts.json');
await writeFile(out,JSON.stringify({version:1,bvid:source.bvid,tracks}),{flag:'wx'});
console.log('Review the draft against the original replay before publishing:',out);
