// Only public, anonymous playback of the eight CIDs in the checked-in catalog.
// Never log CDN links or store source media in a checkout or build artifact.
import {spawnSync} from 'node:child_process';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
export const catalog=JSON.parse(await readFile(new URL('../data/reference.json',import.meta.url),'utf8'));
const {bvid,parts}=catalog;
const headers={Referer:'https://www.bilibili.com/video/'+bvid+'/'};
async function readPublic(part){
  const endpoint=new URL('https://api.bilibili.com/x/player/playurl');
  endpoint.search=new URLSearchParams({bvid,cid:part.cid,qn:16,fnval:16,fnver:0});
  const response=await fetch(endpoint,{headers,signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error('Public playback HTTP '+response.status);
  if(!response.headers.get('content-type')?.includes('json'))throw Error('Public playback returned a non-JSON response');
  const {code,data}=await response.json();
  if(code!==0||!data||data.is_preview)throw Error('No full public stream, code '+code);
  const tracks=data.dash?.audio??[];
  const track=tracks.find(x=>x.id===30216)??tracks[0];
  const link=track?.baseUrl??track?.base_url??(data.durl?.length===1?data.durl[0].url:null);
  if(!link)throw Error('No public audio stream');
  const url=new URL(link);
  if(!/\.(?:bilivideo\.(?:com|cn)|akamaized\.net)$/.test(url.hostname)||url.username||url.password||
    !['http:','https:'].includes(url.protocol))throw Error('Unrecognized media host');
  url.protocol='https:';
  const r=await fetch(url,{headers,signal:AbortSignal.timeout(45000),redirect:'error'});
  if(!r.ok)throw Error('Public media HTTP '+r.status);
  const cap=64*1024*1024;
  const chunks=[];let size=0;
  for await (const chunk of r.body){
    if((size+=chunk.length)>cap)throw Error('Media exceeds size limit');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
export async function getSong(page,folder){
  const part=parts[page-1];
  if(!part||part.page!==page||!Number.isSafeInteger(part.cid))throw Error('Invalid part');
  let dir,path;
  try{
    if(folder)path=join(folder,'P'+page+'.m4a');
    else {
      const audio=await readPublic(part);
      dir=await mkdtemp(join(tmpdir(),'tingpai-'));
      path=join(dir,'audio.m4a');await writeFile(path,audio,{mode:0o600,flag:'wx'});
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
