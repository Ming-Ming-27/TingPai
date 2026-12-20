// Shared with the browser recognizer. A frame hop is 10 ms.
const wrap=(a,b)=>((a%b)+b)%b;
const toneKeys=['A','W','D'], toneBands=64, toneFrames=15, tonePad=6;
const toneFFT=(()=>{
 const n=256,win=new Float64Array(n),rev=new Uint16Array(n),cs=[],sn=[];
 for(let i=0;i<n;i++){
  win[i]=.5-.5*Math.cos(2*Math.PI*i/(n-1));
  for(let b=0;b<8;b++)rev[i]=rev[i]*2+((i>>b)&1);
  cs.push(Math.cos(2*Math.PI*i/n));sn.push(-Math.sin(2*Math.PI*i/n))
 }
 const re=new Float64Array(n),im=new Float64Array(n);
 return function toneFFT(data,base,out,offset){
  im.fill(0);
  for(let i=0;i<n;i++)re[rev[i]]=data[base+i]*win[i];
  for(let len=2;len<=n;len*=2){
   const h=len/2;
   for(let j=0;j<n;j+=len)for(let k=0;k<h;k++){
    const i=j+k,q=i+h,a=k*(n/len),x=re[q]*cs[a]-im[q]*sn[a],y=re[q]*sn[a]+im[q]*cs[a];
    re[q]=re[i]-x;im[q]=im[i]-y;re[i]+=x;im[i]+=y
   }
  }
  for(let b=0;b<toneBands;b++){
   let e=0;
   const from=b<40?b+4:44+(b-40)*3,to=b<40?from+1:from+3;
   for(let k=from;k<to;k++)e+=re[k]*re[k]+im[k]*im[k];
   out[offset+b]=Math.sqrt(e/(to-from))
  }
 }
})();
function tonePatch(channels,sr,time,cutoff){
 const nf=toneFrames+tonePad*2, n=(nf-1)*120+256,first=time-.075;
 if(first<0||first+n/12000>cutoff||first+n/12000>channels[0].length/sr)return null;
 const samples=new Float32Array(n), spec=new Float32Array(nf*toneBands);
 const step=sr/12000;
 for(let i=0;i<n;i++){
  const a=Math.round(first*sr+i*step),b=Math.max(a+1,Math.round(first*sr+(i+1)*step));
  let sum=0;
  for(const ch of channels)for(let j=a;j<b;j++)sum+=ch[j]||0;
  samples[i]=sum/((b-a)*channels.length)
 }
 for(let f=0;f<nf;f++)toneFFT(samples,f*120,spec,f*toneBands);
 // Suppress stationary notes in the accompaniment and normalize recording level.
 let total=0;
 for(let k=0;k<toneBands;k++){
  const v=[];for(let t=0;t<nf;t++)v.push(spec[t*toneBands+k]);
  const floor=v.sort((a,b)=>a-b)[5];
  for(let t=0;t<nf;t++){
   const p=t*toneBands+k,mag=Math.max(0,spec[p]-floor*1.15);
   total+=mag*mag;
   spec[p]=Math.pow(mag,.68)*(k<5?.65:1)
  }
 }
 if(total<.00005||!Number.isFinite(total))return null;
 const energy=new Float64Array(nf+1);
 for(let t=0;t<nf;t++){
  let e=0;for(let k=0;k<toneBands;k++)e+=spec[t*toneBands+k]**2;
  energy[t+1]=energy[t]+e
 }
 return {spec,energy}
}
function decodePrototypes(raw){
 const a=Uint8Array.from(atob(raw),ch=>ch.charCodeAt(0)),ret=[];
 if(a.length!==3*18*58)throw Error('Invalid profile');
 for(let k=0;k<3;k++){
  const v=[],idx=[];
  let norm=0;
  for(let f=6;f<24;f++)for(let j=6;j<64;j++){
   const x=a[(k*18+f-6)*58+j-6];
   if(x){v.push(x);norm+=x*x;idx.push(f*64+j)}
  }
  ret.push({key:toneKeys[k],idx:Int32Array.from(idx),vec:Float32Array.from(v,e=>e/Math.sqrt(norm))})
 }
 return ret
}
function profileRank(patch,templates,span=2){
 if(!patch||!templates)return null;
 const x=new Float32Array(1728),energies=new Float32Array(28);
 for(let f=0;f<27;f++){
  let s=0;
  for(let b=6;b<64;b++){
   const i=f*64+b;const v=patch.spec[i]?Math.pow(patch.spec[i],.70):0;
   x[i]=v;s+=v*v
  }
  energies[f+1]=energies[f]+s
 }
 const scores=templates.map(({key,idx,vec})=>{
  let best=0,delta=0;
  for(let d=-span;d<=span;d++){
   let dot=0;
   for(let i=0;i<idx.length;i++)dot+=x[idx[i]+d*64]*vec[i];
   const q=dot/Math.sqrt(Math.max(1e-12,energies[24+d]-energies[6+d]));
   if(q>best){best=q;delta=d}
  }
  return {key,score:best,delta}
 }).sort((a,b)=>b.score-a.score);
 const {key,score,delta}=scores[0],gap=score-scores[1].score;
 return {key:score>=.535&&gap>=.10?key:'?',score,gap,delta}
}
function musicFrame(block,start,rate,head=0){
 const n=block.length;
 const a=new Float32Array(256),b=new Float32Array(64),out=new Float32Array(24);
 for(let i=0;i<256;i++){
  const lo=Math.round(start+i*rate/12000),hi=Math.round(start+(i+1)*rate/12000);
  for(let j=lo;j<hi;j++)a[i]+=block[wrap(head+j,n)];
  a[i]/=hi-lo
 }
 toneFFT(a,0,b,0);
 let avg=0,sq=0;
 for(let k=0;k<24;k++){
  const j=k<16?k:16+3*(k-16);
  out[k]=Math.sqrt(k<16?b[j]:(b[j]+b[j+1]+b[j+2])/3);
  avg+=out[k]/24
 }
 for(let k=0;k<24;k++){out[k]-=avg;sq+=out[k]*out[k]}
 const norm=Math.sqrt(sq)||1;
 for(let k=0;k<24;k++)out[k]/=norm;
 return out
}
// Columns from quiet parts of each measure. Each column spans ~21 ms.
const frameTimes=Array.from({length:27},(_,i)=>-.63+i*.02);
function musicPattern(x,sr,t){
 return frameTimes.flatMap(dt=>Array.from(musicFrame(x,(t+dt)*sr,sr)))
}
export {tonePatch,profileRank,decodePrototypes,musicFrame,musicPattern};
