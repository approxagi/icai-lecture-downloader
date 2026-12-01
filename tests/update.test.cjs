const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync('extension/update.js','utf8'),repo='approxagi/icai-lecture-downloader';
async function run(v,status=200,bad=false){
 const els=Object.fromEntries(['updateStatus','downloadUpdate','checkUpdate','installedVersion'].map(x=>[x,{textContent:'',hidden:true,disabled:false}]));
 let calls=0,opened=null;const name='ICAI-Lecture-Downloader-'+v+'.zip',url='https://github.com/'+repo+'/releases/download/v'+v+'/'+name;
 vm.runInNewContext(code,{document:{getElementById:id=>els[id]},chrome:{runtime:{getManifest:()=>({version:'1.5.6'})},downloads:{download:async x=>{opened=x.url;assert.equal(x.filename,name)}}},AbortSignal,fetch:async(u,o)=>{calls++;assert.equal(u,'https://api.github.com/repos/'+repo+'/releases/latest');assert.equal(o.credentials,'omit');return {ok:status===200,status,text:async()=>JSON.stringify({tag_name:'v'+v,draft:false,prerelease:false,assets:[{name,browser_download_url:bad?'https://example.com/a.zip':url,state:'uploaded',size:340000}]})}}});
 assert.equal(calls,0);await els.checkUpdate.onclick();assert.equal(calls,1);
 if(status!==200||bad){assert.match(els.updateStatus.textContent,/Could not check/);assert(els.downloadUpdate.hidden)}
 else if(v==='1.5.6')assert.match(els.updateStatus.textContent,/up to date/);
 else if(v==='1.5.5')assert.match(els.updateStatus.textContent,/newer than/);
 else{assert.match(els.updateStatus.textContent,/available/);await els.downloadUpdate.onclick();assert.equal(opened,url)}
 assert.equal(els.checkUpdate.disabled,false);
}
(async()=>{await run('1.5.7');await run('1.5.6');await run('1.5.5');await run('1.10.0');await run('1.5.7',404);await run('1.5.7',403);await run('1.5.7',200,true);console.log('PASS: 7 updater scenarios')})().catch(e=>{console.error(e);process.exitCode=1});
