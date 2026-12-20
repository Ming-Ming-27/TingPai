// Only public, anonymous playback of the eight CIDs in the checked-in catalog.
// Never log CDN links or store source media in a checkout or build artifact.
import {spawnSync} from 'node:child_process';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
export const catalog=JSON.parse(await readFile(new URL('../data/reference.json',import.meta.url),'utf8'));
const {bvid,parts}=catalog;

async function readPublic(part,path){
  const url='https://www.bilibili.com/video/'+bvid+'/?p='+part.page;
  const r=spawnSync('yt-dlp',['--ignore-config','--no-playlist','--no-warnings','--no-progress',
    '--no-cache-dir','--socket-timeout','15','--retries','1','-f','bestaudio[ext=m4a]/bestaudio',
    '--max-filesize','32M','-o',path,'--',url],{encoding:'utf8',timeout:60000});
  if(r.status!==0){
    const msg=r.stderr??'';
    const status=msg.match(/HTTP Error \d+|[Cc]ode:?\s*-?\d+|login required|requested format is not available|unsupported URL|timed out|not available in your country/i)?.[0];
    throw Error('yt-dlp '+(status||r.error?.code||'could not read this public part'));
  }
}
export async function getSong(page,folder){
  const part=parts[page-1];
  if(!part||part.page!==page||!Number.isSafeInteger(part.cid))throw Error('Invalid part');
  let dir,path;
  try{
    if(folder)path=join(folder,'P'+page+'.m4a');
    else {
      dir=await mkdtemp(join(tmpdir(),'tingpai-'));
      path=join(dir,'audio.m4a');await readPublic(part,path);
    }
    const pcm=spawnSync('ffmpeg',['-v','error','-nostdin','-protocol_whitelist','file','-i',path,'-vn',
      '-ac','1','-ar','12000','-t','180','-f','f32le','pipe:1'],{timeout:30000,maxBuffer:12*1024*1024});
    if(pcm.status!==0)throw Error('Decode failed, check local P'+page+'.m4a and ffmpeg');
    const raw=pcm.stdout;
    const x=new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
    if(Math.abs(x.length/12000-part.duration)>2)throw Error('Truncated or unexpected recording length');
    return x;
  }finally{
    if(dir)await rm(dir,{recursive:true,force:true})
  }
}
