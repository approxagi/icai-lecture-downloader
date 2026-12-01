'use strict';
const $=id=>document.getElementById(id);
let tabId=null,s={mode:'idle'},format='video',busy=false,polling=false;

let recentSignature='',recentAt=0;
async function refreshRecent(){
 if(Date.now()-recentAt<4000)return;recentAt=Date.now();
 try{
  const all=await chrome.downloads.search({state:'complete',orderBy:['-endTime'],limit:100});
  const files=all.filter(d=>d.exists&&/[\\/]ICAI Lectures[\\/]/i.test(d.filename||'')&&/\.(mp4|m4a)$/i.test(d.filename||'')).slice(0,3);
  const signature=JSON.stringify(files.map(d=>[d.id,d.filename,d.fileSize]));
  if(signature===recentSignature)return;recentSignature=signature;
  $('recent').hidden=files.length===0;
  $('recentList').replaceChildren();
  for(const d of files){
   const row=document.createElement('div');row.className='file-row';
   const check=document.createElement('span');check.className='file-check';check.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>';
   const name=document.createElement('span');name.className='file-name';name.textContent=d.filename.split(/[\\/]/).pop();name.title=name.textContent;
   const size=document.createElement('span');size.className='file-size';size.textContent=d.fileSize>0?mb(d.fileSize):'';
   const open=document.createElement('button');open.className='icon-btn';open.title='Show in folder';open.setAttribute('aria-label','Show '+name.textContent+' in folder');open.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3h7v7m0-7L10 14M10 3H3v18h18v-7"/></svg>';open.onclick=()=>chrome.downloads.show(d.id);
   row.append(check,name,size,open);$('recentList').append(row);
  }
 }catch(e){console.warn('Recent local downloads unavailable',e);}
}

const active=()=>['running','paused'].includes(s.mode);
async function req(type,extra={}){const r=await chrome.runtime.sendMessage({type,...extra});if(!r?.ok)throw Error(r?.error||'Worker unavailable');return r}
const count=()=>Math.max(1,Math.min(87,Math.floor(Number($('limit').value)||1)));
function controls(){const locked=busy||active();$('start').disabled=locked||!tabId||s.id!=null;for(const id of ['videoMode','audioMode','limit','minus','plus'])$(id).disabled=locked;$('pause').disabled=busy||s.mode!=='running';$('resume').disabled=busy||s.mode!=='paused';$('pause').hidden=s.mode==='paused';$('resume').hidden=s.mode!=='paused';$('stop').disabled=busy||(!active()&&s.mode!=='error');$('inspect').disabled=busy||!tabId;$('startText').textContent=active()?'Queue active':busy?'Working...':('Download '+count()+' lecture'+(count()===1?'':'s'));}
function select(f,persist=true){format=f==='audio'?'audio':'video';$('videoMode').setAttribute('aria-pressed',String(format==='video'));$('audioMode').setAttribute('aria-pressed',String(format==='audio'));$('formatHint').textContent=format==='audio'?'Audio only - original AAC, no re-encoding.':'Save the full original recording.';if(persist)void chrome.storage.local.set({uiPrefs:{formatMode:format,limit:count()}})}
function changeCount(n){$('limit').value=Math.max(1,Math.min(87,n));void chrome.storage.local.set({uiPrefs:{formatMode:format,limit:count()}});controls()}
const mb=n=>(Number(n||0)/1000000).toFixed(1)+' MB';
function render(r){s=r.state||{};const m=s.mode||'idle';$('status').dataset.mode=m;$('statusText').textContent=({idle:'Ready',running:'Running',paused:'Paused',done:'Complete',error:'Attention',stopped:'Stopped'})[m]||m;$('activity').className='activity '+m;$('lecture').textContent=s.title||'No lecture selected';$('note').textContent=!tabId&&!active()?'Open an ICAI lecture tab to begin.':s.note||'Ready';$('saved').textContent=s.saved??0;$('skipped').textContent=s.skipped??0;$('total').textContent=(s.processed??0)+' / '+(s.limit??1);
let value=Math.min(100,100*(s.processed||0)/Math.max(1,s.limit||1)),stage='Queue progress',detail='',ind=false;
const extraction=/^Extracting AAC:\s*(\d+)%/.exec(s.note||'');
if(active()){if(r.progress?.total>0){value=100*r.progress.received/r.progress.total;stage='Saving file';detail=mb(r.progress.received)+' / '+mb(r.progress.total)}
else if(s.phase==='audio_prepare'&&extraction){value=Number(extraction[1]);stage='Extracting audio';detail='No re-encoding'}
else if(s.phase==='audio_prepare'&&s.transferTotal>0){value=100*s.transferReceived/s.transferTotal;stage='Receiving media';detail=mb(s.transferReceived)+' / '+mb(s.transferTotal)}
else{ind=m==='running';stage=s.phase==='audio_prepare'?'Preparing audio':s.phase==='downloading'?'Saving file':'Preparing next lecture';detail=s.transferReceived?mb(s.transferReceived)+' received':r.progress?.received?mb(r.progress.received)+' received':'';}
if(s.phase==='audio_prepare'&&s.lastActivity&&Date.now()-s.lastActivity>10000)detail+=(detail?' · ':'')+'Last update '+Math.floor((Date.now()-s.lastActivity)/1000)+'s ago';
if(m==='paused')stage='Paused · '+stage;
}
value=Math.max(0,Math.min(100,value));$('stage').textContent=stage;$('percent').textContent=ind?'Working…':Math.round(value)+'%';$('detail').textContent=detail;$('track').className='track'+(ind?' indeterminate':'')+(m==='done'?' done':'');$('bar').style.width=value+'%';if(ind)$('track').removeAttribute('aria-valuenow');else $('track').setAttribute('aria-valuenow',String(Math.round(value)));
$('activityLog').textContent=(s.log||[]).map(x=>new Date(x.at).toLocaleTimeString()+' '+x.phase+' - '+x.note).join('\n')||'No activity yet.';if(active()){$('limit').value=s.limit||1;select(s.audio&&!s.video?'audio':'video',false);if(s.audio&&s.video)$('formatHint').textContent='Existing queue is saving both formats.';}controls();}
async function refresh(){if(polling)return;polling=true;try{render(await req('status'));void refreshRecent()}catch(e){$('note').textContent=e.message}finally{polling=false}}
function showError(e){$('diag').textContent=e.message;$('diagnostics').open=true}
async function action(type,extra={}){if(busy)return;busy=true;controls();try{await req(type,extra);render(await req('status'))}catch(e){showError(e)}finally{busy=false;controls()}}
$('videoMode').onclick=()=>select('video');$('audioMode').onclick=()=>select('audio');$('minus').onclick=()=>changeCount(count()-1);$('plus').onclick=()=>changeCount(count()+1);$('limit').onchange=()=>changeCount(count());
$('limit').oninput=controls;$('start').onclick=()=>{const n=count();changeCount(n);return action('start',{tabId,limit:n,authorized:true,video:format==='video',audio:format==='audio'})};for(const a of ['pause','resume','stop'])$(a).onclick=()=>action(a);
$('inspect').onclick=async()=>{if(busy)return;busy=true;controls();try{const p=await req('inspect',{tabId});$('diag').textContent=[p.title,'Eligible: '+p.eligible,'Restriction detected: '+p.blocked,'Playback help: '+p.help,...(p.details||[]),p.filename&&p.filename.replace(/\.mp4$/i,format==='audio'?'.m4a':'.mp4')].filter(Boolean).join('\n');$('diagnostics').open=true}catch(e){showError(e)}finally{busy=false;controls()}};
for(const id of ['downloads','downloadsAlt'])$(id).onclick=()=>chrome.tabs.create({url:'chrome://downloads/'});for(const id of ['downloadSettings','settingsLink'])$(id).onclick=()=>chrome.tabs.create({url:'chrome://settings/downloads'});$('setupDone').onclick=()=>{void chrome.storage.local.set({downloadSetupSeen:true});$('setup').hidden=true};$('copyLog').onclick=async()=>{try{await navigator.clipboard.writeText($('diag').textContent+'\n\n'+$('activityLog').textContent);$('copyLog').textContent='Copied'}catch(e){showError(e)}};
(async()=>{try{const [t]=await chrome.tabs.query({active:true,currentWindow:true});if(t?.url?.startsWith('https://learning.icai.org/'))tabId=t.id;const {uiPrefs,formats,downloadSetupSeen}=await chrome.storage.local.get(['uiPrefs','formats','downloadSetupSeen']);$('setup').hidden=!!downloadSetupSeen;$('limit').value=Math.max(1,Math.min(87,Number(uiPrefs?.limit)||1));select(uiPrefs?.formatMode||(formats?.audio&&!formats?.video?'audio':'video'),false);await refresh();setInterval(refresh,1000)}catch(e){showError(e)}})();