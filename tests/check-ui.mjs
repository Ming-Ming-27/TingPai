// Load an isolated temporary copy in CI. No external page or capture permission is opened.
import {readFile,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
const html=await readFile(new URL('../studio.html',import.meta.url),'utf8');
const d=await mkdtemp(join(tmpdir(),'studio-test-'));
const file=join(d,'check.html');
try{
 const harness=String.raw`
  window.addEventListener('load',()=>{
   const requireValue=(v)=>{if(!v)throw Error('unexpected UI state')};
   requireValue($('song').options.length===8&&!$('start').disabled);
   const select=p=>{$('song').value=String(p);$('song').dispatchEvent(new Event('change'))};
   for(let p=2;p<=8;p++){
    select(p);
    requireValue($('start').disabled&&$('oldResults').hidden&&$('ref').href.endsWith('?p='+p));
    requireValue($('tempo').textContent==='—');
   }
   select(1);
   requireValue(!$('start').disabled&&!$('oldResults').hidden&&$('tempo').textContent==='110');
   requireValue($('report').textContent.includes('40 / 43'));
   document.body.dataset.smoke='ok';
  });
`;
 await writeFile(file,html.replace('</body>','<script>'+harness+'</script></body>'));
 const test=spawnSync('google-chrome',['--headless','--no-first-run','--disable-background-networking',
   '--user-data-dir='+join(d,'chrome'),'--dump-dom',pathToFileURL(file).href],
   {encoding:'utf8',timeout:30000,maxBuffer:2000000});
 if(!test.stdout?.includes('<body data-smoke="ok"')){
   console.error(test.status,test.error?.message,test.stderr?.slice(-600));
   throw Error('Browser test failed');
 }
 console.log('Browser passed: 8 choices, pending states, exact links, P1 restore.');
}finally{await rm(d,{recursive:true,force:true})}
