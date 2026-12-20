// Read only public part titles and durations. No login, playback URL or media.
import {readFile,writeFile} from 'node:fs/promises';
const bvid='BV1rrCezsEw1';
function catalog(response) {
  if(response?.code!==0) throw Error('目录请求未成功，状态 '+response?.code);
  const data=response.data;
  if(data?.bvid!==bvid || !Array.isArray(data.pages) || !data.pages.length) throw Error('来源或分集缺失');
  const parts=data.pages.map(({page,part,cid,duration})=>{
    if(!Number.isSafeInteger(page)||page<1||!Number.isSafeInteger(cid)||cid<1||
       typeof part!=='string'||!part.trim()||!(duration>0))throw Error('分集元数据不完整');
    return {page,part:part.trim(),cid,duration,url:'https://www.bilibili.com/video/'+bvid+'/?p='+page};
  }).sort((a,b)=>a.page-b.page);
  if(parts.some((v,i)=>v.page!==i+1)||new Set(parts.map(p=>p.cid)).size!==parts.length||
    (data.videos!=null&&data.videos!==parts.length))throw Error('分集重复或缺集，停止导入');
  return {bvid,title:data.title,author:data.owner?.name,parts};
}
async function main(){
  const [input,output]=process.argv.slice(2);
  let response;
  if(input && input!=='--public')response=JSON.parse(await readFile(input,'utf8'));
  else{
    const r=await fetch('https://api.bilibili.com/x/web-interface/view?bvid='+bvid,{signal:AbortSignal.timeout(15000)});
    if(!r.ok)throw Error('目录暂不可用，HTTP '+r.status);
    response=await r.json();
  }
  const data=catalog(response);
  if(output)await writeFile(output,JSON.stringify(data,null,2)+'\n',{flag:'wx'});
  console.log('catalog '+JSON.stringify({bvid,title:data.title,author:data.author,count:data.parts.length}));
  for(const item of data.parts)console.log('part '+JSON.stringify(item));
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
