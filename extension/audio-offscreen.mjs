import {BlobSource} from './mediabunny.mjs';
import {audioCopy} from './audio-copy.mjs';
const urls=new Set();
const send=(type,job,extra={})=>chrome.runtime.sendMessage({type,job,...extra}).catch(()=>{});
let active=null;
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(s.id!==chrome.runtime.id)return; if(m.type==='audio-ping'){reply({ready:true});return;}
 if(m.type==='audio-release'){for(const u of urls)URL.revokeObjectURL(u);urls.clear();reply(true);return;}
 if(m.type!=='audio-begin')return;
 if(active){reply({ok:false,error:'Audio job already active.'});return;}
 active=m.job;reply({ok:true});
 (async()=>{try{
  const u=new URL(m.url);if(u.origin!=='https://learning.icai.org')throw Error('Unexpected media origin.');
  await send('audio-progress',m.job,{note:'Retrieving original media once...'});
  const res=await fetch(u,{credentials:'include',redirect:'error'});
  if(!res.ok)throw Error('Media request failed: HTTP '+res.status);
  if(/^(text\/|application\/(json|xml))/i.test(res.headers.get('content-type')||''))throw Error('Server did not return video media.');
  const size=Number(res.headers.get('content-length')||0);if(size>1500000000)throw Error('Original exceeds browser memory safety limit.');
  if(!res.body)throw Error('Media response has no readable body.');
  const reader=res.body.getReader();const chunks=[];let received=0,lastTransfer=0;const maxBytes=1500000000;
  try{while(true){const {done,value}=await reader.read();if(done)break;received+=value.byteLength;if(received>maxBytes){await reader.cancel();throw Error('Original exceeds browser memory safety limit.');}chunks.push(value);
  if(Date.now()-lastTransfer>1000){lastTransfer=Date.now();const mb=(received/1000000).toFixed(1);const total=size>0?' / '+(size/1000000).toFixed(1)+' MB':' MB';void send('audio-progress',m.job,{note:'Receiving media: '+mb+total,received,totalBytes:size});}
  }}finally{reader.releaseLock();}
  if(size>0&&received!==size)throw Error('Incomplete media transfer.');
  const source=new Blob(chunks,{type:res.headers.get('content-type')||'video/mp4'});chunks.length=0;
  await send('audio-progress',m.job,{note:'Extracting original AAC audio (no encoding)...'});
  let last=0;
  const r=await audioCopy(new BlobSource(source),p=>{if(Date.now()-last>2000){last=Date.now();void send('audio-progress',m.job,{note:'Extracting AAC: '+Math.round(p*100)+'%'})}});
  const audio=URL.createObjectURL(new Blob([r.buffer],{type:'audio/mp4'}));urls.add(audio);
  const files=[];if(m.video){const video=URL.createObjectURL(source);urls.add(video);files.push({kind:'video',url:video});}
  files.push({kind:'audio',url:audio});
  await send('audio-ready',m.job,{files,bytes:r.buffer.byteLength});
 }catch(e){await send('audio-error',m.job,{error:String(e.message||e).replace(/https?:\/\/\S+/g,'[URL omitted]')});}finally{active=null}})();
});