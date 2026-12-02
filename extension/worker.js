'use strict';
const initial={mode:'idle',phase:'scan',tabId:null,limit:1,processed:0,saved:0,skipped:0,title:'',lastTitle:'',lastHash:'',hash:'',id:null,fallback:false,deadline:0,after:0,note:'Open a lecture.',video:true,audio:false,kind:'video',job:null,pending:[],audioDeadline:0,advanceDeadline:0,waitingNext:false,navAttempts:0,dialogHandled:false,log:[]};
let serial=Promise.resolve(), timer;
const run=f=>{const p=serial.then(f,f);serial=p.catch(()=>{});return p};
const get=async()=>({...initial,...(await chrome.storage.local.get('queue13')).queue13});
const put=async s=>{const prior=(await chrome.storage.local.get('queue13')).queue13||{};const clean=x=>String(x||'').replace(/https?:\/\/\S+/g,'[URL omitted]');if(s.note!==prior.note||s.mode!==prior.mode||s.phase!==prior.phase){s={...s,log:[...(s.log||[]),{at:new Date().toISOString(),mode:s.mode,phase:s.phase,note:clean(s.note),title:clean(s.title)}].slice(-40)};}await chrome.storage.local.set({queue13:s});await chrome.action.setBadgeText({text:s.mode==='running'?(s.phase==='audio_prepare'?'...':String(s.processed)):s.mode==='error'?'!':''});return s};
const portal=u=>{try{const p=new URL(u);return p.protocol==='https:'&&p.hostname==='learning.icai.org'}catch{return false}};
const wake=(ms=1800)=>{clearTimeout(timer);timer=setTimeout(()=>run(tick).catch(console.error),ms)};
const error=(s,note)=>put({...s,mode:'error',note});
async function closeAudio(){try{if(await chrome.offscreen.hasDocument())await chrome.offscreen.closeDocument()}catch{}}
async function ensureAudio(){if(!await chrome.offscreen.hasDocument())await chrome.offscreen.createDocument({url:'audio.html',reasons:['BLOBS'],justification:'Extract and save audio from a permitted lecture without re-encoding.'});for(let i=0;i<25;i++){try{const r=await chrome.runtime.sendMessage({type:'audio-ping'});if(r?.ready)return;}catch{}await new Promise(r=>setTimeout(r,200));}throw Error('Audio engine did not become ready. Stop and retry.');}
// Other extensions that listen to onDeterminingFilename (e.g. GSTR Auto Downloader) make Chrome discard the
// filename passed to chrome.downloads.download(), so the file falls back to the server/blob name.
// We remember the intended name and re-assert it from our own onDeterminingFilename listener.
const wanted=new Map();
async function save(url,name){wanted.clear();wanted.set(url,name);try{await chrome.storage.session.set({wanted:{[url]:name}})}catch{}return chrome.downloads.download({url,filename:name,saveAs:false,conflictAction:'uniquify'});}
chrome.downloads.onDeterminingFilename.addListener((item,suggest)=>{
 if(item.byExtensionId!==chrome.runtime.id){suggest();return;}
 const name=wanted.get(item.url)||wanted.get(item.finalUrl);
 if(name){suggest({filename:name,conflictAction:'uniquify'});return;}
 chrome.storage.session.get('wanted').then(r=>{const m=r.wanted||{};const n=m[item.url]||m[item.finalUrl];if(n)suggest({filename:n,conflictAction:'uniquify'});else suggest();},()=>suggest());
 return true;
});
async function beginBlob(s,files){const [f,...pending]=files;if(!f)throw Error('Missing prepared media.');if(!f.url.startsWith('blob:'+chrome.runtime.getURL('')))throw Error('Unexpected media blob.');const name=filename(s.title,'https://learning.icai.org/video.mp4').replace(/\.mp4$/,f.kind==='audio'?'.m4a':'.mp4');await put({...s,phase:'starting',kind:f.kind,pending,note:'Requesting save. If Chrome prompts, check Download settings: '+name});const id=await save(f.url,name);await put({...s,phase:'downloading',kind:f.kind,pending,id,note:'Saving '+name});wake();}
const hash=async u=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(u))),x=>x.toString(16).padStart(2,'0')).join('');
function inspect(){
 const visible=e=>!!e?.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const norm=s=>(s||'').replace(/\s+/g,' ').trim();
 let title='',fallbackTitle='';const w=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_TEXT);let n;
 while(n=w.nextNode()){const t=norm(n.nodeValue);if(!visible(n.parentElement)||t.length<8||t.length>240)continue;if(/^\d+\s*[-–]\s*AIRFC[_\s-]/i.test(t)){title=t;break;}if(!fallbackTitle&&/^\d+\s*[-–]\s*\S.{8,}/.test(t))fallbackTitle=t;}
 title=title||fallbackTitle;
 const videos=[...document.querySelectorAll('video')].map(v=>{
  const restricted=!!v.mediaKeys||!!v.controlsList?.contains('nodownload');
  const classify=(s,type,origin)=>{let url='';try{url=s?new URL(s,v.ownerDocument.baseURI).href:''}catch{}return {url,origin,stream:/\.(m3u8|mpd)(?:[?#]|$)/i.test(url)||/mpegurl|dash\+xml/i.test(type||'')}};
  const active=classify(v.currentSrc,'','currentSrc');const declared=[classify(v.getAttribute('src'),v.getAttribute('type'),'video[src]'),...[...v.querySelectorAll('source[src]')].map(x=>classify(x.getAttribute('src'),x.type,'source[src]'))];const seen=new Set();
  return {active,candidates:[active,...declared].filter(c=>c.url&&!seen.has(c.url)&&seen.add(c.url)),restricted,ready:v.readyState,visible:visible(v)};
 });
 const next=document.querySelector('#next_container');
 const help=(()=>{const w=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(norm(n.nodeValue)!=='Click Here')continue;const leaf=n.parentElement;if(!visible(leaf))continue;let a=leaf;for(let i=0;a&&i<5;i++,a=a.parentElement){const t=norm(a.textContent);if(t.length<240&&/Experiencing issue while playing Video/i.test(t)){return leaf.closest('a,button,[role=button],[onclick]')||leaf;}}}return null;})();
 return {title,videos,next:!!(next&&visible(next)&&!next.disabled&&next.getAttribute('aria-disabled')!=='true'&&!next.classList.contains('disabled')),help:!!help};
}
function act(which,title){
 const visible=e=>!!e?.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';const norm=s=>(s||'').replace(/\s+/g,' ').trim();
 const w=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_TEXT);let n,ok=false;
 while(n=w.nextNode())if(norm(n.nodeValue)===title&&visible(n.parentElement)){ok=true;break;}
 if(!ok)return false;
 if(which==='next'){const e=document.querySelector('#next_container');if(!visible(e)||e.disabled||e.getAttribute('aria-disabled')==='true'||e.classList.contains('disabled'))return false;e.click();return true;}
 if([...document.querySelectorAll('video')].some(v=>v.mediaKeys||v.controlsList?.contains('nodownload')))return false;
 const e=(()=>{const w=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(norm(n.nodeValue)!=='Click Here')continue;const leaf=n.parentElement;if(!visible(leaf))continue;let a=leaf;for(let i=0;a&&i<5;i++,a=a.parentElement){const t=norm(a.textContent);if(t.length<240&&/Experiencing issue while playing Video/i.test(t)){return leaf.closest('a,button,[role=button],[onclick]')||leaf;}}}return null;})();
 if(!e)return false;e.click();return true;
}
async function scan(tabId){
 if(!portal((await chrome.tabs.get(tabId)).url))throw Error('Open the ICAI lecture tab.');
 let frames;try{frames=await chrome.scripting.executeScript({target:{tabId,allFrames:true},func:inspect})}catch{frames=await chrome.scripting.executeScript({target:{tabId},func:inspect})}
 const top=frames.find(f=>f.frameId===0)?.result||{};const all=frames.flatMap(f=>f.result?.videos||[]);
 const candidates=all.flatMap(v=>v.candidates.map(c=>({...c,ready:v.ready,restricted:v.restricted,visible:v.visible})));
 const allowed=candidates.filter(c=>portal(c.url)&&!c.restricted&&!c.stream).sort((a,b)=>Number(b.origin==='currentSrc')-Number(a.origin==='currentSrc')||b.ready-a.ready||Number(b.visible)-Number(a.visible));
 const kind=c=>!c?.url?'empty':c.url.startsWith('blob:')?'blob':portal(c.url)?(c.stream?'manifest':'same-site HTTPS'):c.url.startsWith('https:')?'other-origin HTTPS':'other';
 return {title:top.title||'',next:top.next,help:top.help,video:allowed[0],blocked:all.some(v=>v.restricted),details:all.map((v,i)=>'Video '+(i+1)+': active '+kind(v.active)+', declared '+(v.candidates.filter(c=>c.origin!=='currentSrc').map(c=>kind(c)+' ('+c.origin+')').join(', ')||'none')+', ready '+v.ready+', restriction '+(v.restricted?'yes':'no')),count:all.length};
}
function filename(t,u){
 if(!t||/(?:\.\.\.|…)\s*$/.test(t))throw Error('Full heading unavailable.');
 let name=t.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/[. ]+$/,'');let ext=new URL(u).pathname.match(/\.(mp4|webm|mov|m4v)$/i)?.[1]||'mp4';
 if(!name||new TextEncoder().encode(name+'.'+ext).length>255)throw Error('Filename exceeds filesystem limits.');
 return 'ICAI Lectures/'+name+'.'+ext;
}
function incompleteDialog(dismiss=false){
 const norm=s=>(s||'').replace(/\s+/g,' ').trim();
 const visible=e=>{if(!e||!e.getClientRects().length)return false;for(let x=e;x&&x.nodeType===1;x=x.parentElement){const c=getComputedStyle(x);if(c.visibility==='hidden'||c.display==='none'||Number(c.opacity)===0||x.hidden||x.getAttribute('aria-hidden')==='true')return false;}return true;};
 const w=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_TEXT);let n;
 while(n=w.nextNode()){
  if(!/^complete later$/i.test(norm(n.nodeValue)))continue;
  const leaf=n.parentElement;if(!visible(leaf))continue;
  for(let a=leaf,i=0;a&&i<9;a=a.parentElement,i++){
   const t=norm(a.textContent);if(t.length>1200)break;
   if(!/\bincomplete module\b/i.test(t)||!/\bmark as read\b/i.test(t)||!/\bcomplete now\b/i.test(t))continue;
   const target=leaf.closest('button,a,[role="button"],[onclick],input[type="button"]')||leaf;
   if(!a.contains(target)||!visible(target)||target.disabled||target.getAttribute('aria-disabled')==='true'||!/^complete later$/i.test(norm(target.textContent||target.value)))return false;
   if(dismiss)target.click();return true;
  }
 }return false;
}
async function tick(){
 let s=await get();try{
 if(s.phase==='downloading'&&s.id!=null&&['running','paused'].includes(s.mode)){
  const [d]=await chrome.downloads.search({id:s.id});if(!d)return error(s,'Download record missing.');
  if(d.state==='in_progress'){wake(2500);return;}
  if(d.state!=='complete')return error(s,'Download interrupted: '+(d.error||'unknown'));
  if(!(portal(d.finalUrl||d.url)||(d.url||'').startsWith('blob:'+chrome.runtime.getURL('')))||/^(text\/|application\/(json|xml|vnd\.apple\.mpegurl|dash\+xml))/i.test(d.mime||'')||!d.exists||d.fileSize===0)return error(s,'Response may not be a playable video. Queue stopped.');
  const records=(await chrome.storage.local.get('records')).records||{};const old=records[s.title];const entry=typeof old==='number'?{video:old}:old||{};entry[s.kind||'video']=s.id;records[s.title]=entry;await chrome.storage.local.set({records});
  const misnamed=!/[\\/]ICAI Lectures[\\/]/i.test(d.filename||'');
  if(s.pending?.length){await beginBlob({...s,id:null},s.pending);return;}
  if(s.job)await closeAudio();
  wanted.clear();try{await chrome.storage.session.remove('wanted')}catch{}
  s={...s,id:null,job:null,pending:[],phase:'advance',advanceDeadline:Date.now()+90000,processed:s.processed+1,saved:s.saved+1,lastTitle:s.title,lastHash:s.hash,note:misnamed?'Download completed, but another extension changed the file name/location: '+(d.filename||'').split(/[\\/]/).pop():'Download completed.'};await put(s);
 }
 if(s.mode!=='running')return;
 if(s.processed>=s.limit)return put({...s,mode:'done',note:'Requested lecture count completed.'});
 if(s.phase==='starting')return error(s,'Interrupted during download initiation. Check Downloads.');
 if(s.phase==='audio_prepare'){if(Date.now()>s.audioDeadline){await closeAudio();return error(s,'Audio preparation timed out.');}wake(3000);return;}
 if(s.after>Date.now()){wake(Math.min(3000,s.after-Date.now()));return;}
 if(s.phase==='scan'&&s.waitingNext){
  if(!portal((await chrome.tabs.get(s.tabId)).url))return error(s,'Lecture tab left the ICAI portal.');
  const [dialog]=await chrome.scripting.executeScript({target:{tabId:s.tabId},func:incompleteDialog,args:[false]});
  if(dialog?.result){
   if(s.dialogHandled){if(Date.now()>s.deadline)return error(s,'Incomplete Module dialog remained open; select Complete Later manually.');wake(1500);return;}
   await put({...s,dialogHandled:true,deadline:Date.now()+90000,after:Date.now()+2000,note:'Incomplete module: selecting Complete Later (not marking as read).'});
   const [clicked]=await chrome.scripting.executeScript({target:{tabId:s.tabId},func:incompleteDialog,args:[true]});
   if(!clicked?.result){await put({...await get(),dialogHandled:false,note:'Dialog changed; checking next lecture.'});}
   wake(2000);return;
  }
 }
 const p=await scan(s.tabId);
 if(p.blocked)return error(s,'Download restriction or encryption detected; no download attempted.');
 if(s.phase==='advance'){
  if(p.title&&p.title!==s.title)return error(s,'Lecture changed outside queue.');
  if(!p.title||!p.next){const end=s.advanceDeadline||Date.now()+90000;if(Date.now()>end)return error(s,'Next Node not available. Saved '+s.processed+' of '+s.limit+' requested lectures. Check whether the course ended or navigation is blocked.');await put({...s,advanceDeadline:end,note:'Waiting for Next Node to become available.'});wake(2500);return;}
  await put({...s,phase:'scan',waitingNext:true,dialogHandled:false,fallback:false,deadline:Date.now()+90000,after:Date.now()+2500,note:'Waiting for next lecture.'});
  const [r]=await chrome.scripting.executeScript({target:{tabId:s.tabId},func:act,args:['next',s.title]});if(!r?.result){await put({...s,phase:'advance',advanceDeadline:s.advanceDeadline||Date.now()+90000,note:'Next Node changed; checking again.'});wake(2000);return;}wake(2500);return;
 }
 if(!p.title||p.title===s.lastTitle){if(Date.now()>s.deadline)return error(s,'Lecture heading did not change after Next Node. Check for a popup or navigate manually.');wake();return;}
 if(s.waitingNext){await put({...s,waitingNext:false,title:p.title,deadline:Date.now()+90000,after:Date.now()+2000,note:'New lecture detected; waiting for its player.'});wake(2000);return;}
 if(!p.video){
  if(!s.fallback&&p.help&&Date.now()>s.deadline-85000){
   await put({...s,title:p.title,fallback:true,after:Date.now()+4000,note:'Trying portal playback-help player.'});
   const [r]=await chrome.scripting.executeScript({target:{tabId:s.tabId},func:act,args:['help',p.title]});
   if(!r?.result)return error(await get(),'Could not activate playback-help option.');wake(4000);return;
  }
  if(Date.now()>s.deadline)return error(s,'No eligible direct media source. '+p.details.join(' | '));
  await put({...s,title:p.title,note:'Waiting for direct media. '+p.details.join(' | ')});wake(2500);return;
 }
 const h=await hash(p.video.url);
 if(h===s.lastHash){if(Date.now()>s.deadline)return error(s,'Source did not change.');wake(2500);return;}
 const records=(await chrome.storage.local.get('records')).records||{};const prior=records[p.title];const entry=typeof prior==='number'?{video:prior}:prior||{};let needVideo=s.video,needAudio=s.audio;
 for(const kind of ['video','audio']){if(entry[kind]!=null){const [d]=await chrome.downloads.search({id:entry[kind]});if(d?.state==='complete'&&d.exists){if(kind==='video')needVideo=false;else needAudio=false;}}}
 if(!needVideo&&!needAudio){await put({...s,title:p.title,phase:'advance',advanceDeadline:Date.now()+90000,processed:s.processed+1,skipped:s.skipped+1,lastTitle:p.title,lastHash:h,note:'Previously saved; skipped.'});wake();return;}
 const name=filename(p.title,p.video.url);
 if(needAudio){const job=crypto.randomUUID();await put({...s,title:p.title,hash:h,job,phase:'audio_prepare',transferReceived:0,transferTotal:0,lastActivity:Date.now(),pending:[],audioDeadline:Date.now()+900000,note:'Preparing audio without re-encoding.'});await closeAudio();await ensureAudio();const r=await chrome.runtime.sendMessage({type:'audio-begin',job,url:p.video.url,video:needVideo});if(!r?.ok){await closeAudio();return error(await get(),r?.error||'Audio worker unavailable.');}wake();return;}
 await put({...s,title:p.title,hash:h,kind:'video',phase:'starting',note:'Requesting download. If Chrome prompts for a location, check Download settings.'});
 const id=await save(p.video.url,name);
 await put({...s,title:p.title,hash:h,phase:'downloading',id,note:'Downloading '+name});wake();
 }catch(e){await error(await get(),String(e.message||e).replace(/https?:\/\/\S+/g,'[URL omitted]'))}
}
chrome.runtime.onMessage.addListener((m,sender,reply)=>{if(sender.id!==chrome.runtime.id||['audio-begin','audio-release','audio-ping'].includes(m.type))return;if(m.type==='status'){(async()=>{const s=await get();let d;if(s.id!=null)[d]=await chrome.downloads.search({id:s.id});return {ok:true,state:s,progress:d?{received:d.bytesReceived,total:d.totalBytes,status:d.state}:null};})().then(reply,e=>reply({ok:false,error:String(e.message||e)}));return true;}run(async()=>{
 let s=await get();
 if(['audio-progress','audio-ready','audio-error'].includes(m.type)){if(sender.url!==chrome.runtime.getURL('audio.html')||s.job!==m.job||s.phase!=='audio_prepare'||!['running','paused'].includes(s.mode))return {};if(m.type==='audio-progress'){await put({...s,note:m.note,transferReceived:m.received||0,transferTotal:m.totalBytes||0,lastActivity:Date.now()});return {};}if(m.type==='audio-error'){await closeAudio();await error(s,m.error);return {};}await beginBlob(s,m.files);return {};}
 if(m.type==='status'){let d;if(s.id!=null)[d]=await chrome.downloads.search({id:s.id});return {state:s,progress:d?{received:d.bytesReceived,total:d.totalBytes,status:d.state}:null};}
 if(m.type==='inspect'){const p=await scan(m.tabId);return {title:p.title,eligible:!!p.video&&!p.blocked,blocked:p.blocked,help:p.help,details:p.details,filename:p.video&&!p.blocked?filename(p.title,p.video.url):''};}
 if(m.type==='start'){if(!m.authorized)throw Error('Confirm offline copying permission.');if(!m.video&&!m.audio)throw Error('Choose video or audio.');if(['running','paused'].includes(s.mode)||s.id!=null)throw Error('Stop existing queue first.');if(!portal((await chrome.tabs.get(m.tabId)).url))throw Error('Open the ICAI lecture tab.');await chrome.storage.local.remove('records');s=await put({...initial,mode:'running',video:!!m.video,audio:!!m.audio,tabId:m.tabId,limit:Math.min(87,Math.max(1,Math.floor(Number(m.limit)||1))),deadline:Date.now()+90000,note:'Scanning current lecture.'});await chrome.alarms.create('icai12',{periodInMinutes:0.5});wake(0);}
 if(m.type==='pause'&&s.mode==='running')s=await put({...s,mode:'paused',note:'Paused; existing download may finish.'});
 if(m.type==='resume'&&s.mode==='paused'){s=await put({...s,mode:'running',deadline:Date.now()+90000,note:'Resuming.'});wake(0);}
 if(m.type==='stop'){if(s.phase==='audio_prepare')await closeAudio();s=await put({...s,mode:'stopped',id:null,job:null,pending:[],note:'Stopped. Started downloads continue in Chrome.'});}
 return {state:s};
 }).then(r=>reply({ok:true,...r}),e=>reply({ok:false,error:String(e.message||e).replace(/https?:\/\/\S+/g,'[URL omitted]')}));return true});
chrome.downloads.onChanged.addListener(d=>{if(d.state)run(tick).catch(console.error)});
chrome.alarms.onAlarm.addListener(a=>{if(a.name==='icai12')run(tick).catch(console.error)});
chrome.runtime.onInstalled.addListener(()=>{chrome.alarms.create('icai12',{periodInMinutes:0.5});wake(1000);});
chrome.runtime.onStartup.addListener(()=>run(async()=>{const s=await get();if(s.mode==='running')await put({...s,mode:'paused',note:'Browser restarted. Verify lecture before resuming.'});}));
