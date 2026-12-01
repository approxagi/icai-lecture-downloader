'use strict';
(()=>{
 const $=id=>document.getElementById(id),repo='approxagi/icai-lecture-downloader',current=chrome.runtime.getManifest().version;
 let found=null,checking=false;
 const status=s=>{$('updateStatus').textContent=s};
 const valid=v=>typeof v==='string'&&/^(0|[1-9]\d{0,4})(\.(0|[1-9]\d{0,4})){0,3}$/.test(v)&&v.split('.').every(x=>+x<=65535);
 const compare=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<4;i++){const n=(x[i]||0)-(y[i]||0);if(n)return Math.sign(n)}return 0};
 $('checkUpdate').onclick=async()=>{
  if(checking)return;checking=true;found=null;$('downloadUpdate').hidden=true;$('checkUpdate').disabled=true;status('Checking GitHub Releases...');
  try{
   const r=await fetch('https://api.github.com/repos/'+repo+'/releases/latest',{credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000),headers:{Accept:'application/vnd.github+json'}});
   if(!r.ok)throw Error(r.status===404?'No public release available.':'GitHub returned HTTP '+r.status+'.');
   const text=await r.text();if(text.length>262144)throw Error('Invalid release information.');
   const d=JSON.parse(text),v=typeof d.tag_name==='string'&&d.tag_name.startsWith('v')?d.tag_name.slice(1):'';
   if(!valid(v)||d.draft!==false||d.prerelease!==false||!Array.isArray(d.assets))throw Error('Invalid release information.');
   const name='ICAI-Lecture-Downloader-'+v+'.zip',url='https://github.com/'+repo+'/releases/download/v'+v+'/'+name;
   if(!d.assets.some(a=>a.name===name&&a.browser_download_url===url&&a.state==='uploaded'&&Number.isSafeInteger(a.size)&&a.size>0&&a.size<25000000))throw Error('Release ZIP unavailable.');
   const n=compare(v,current);
   if(n>0){found={name,url};status('Version '+v+' available. Download, extract into the existing folder, then reload in Chrome.');$('downloadUpdate').hidden=false}
   else status(n===0?'You are up to date (v'+current+').':'Installed version '+current+' is newer than the latest release '+v+'.');
  }catch(e){status('Could not check: '+(e instanceof SyntaxError?'Invalid release response.':String(e.message||e).slice(0,180)))}
  finally{checking=false;$('checkUpdate').disabled=false}
 };
 $('downloadUpdate').onclick=async()=>{if(!found)return;try{await chrome.downloads.download({url:found.url,filename:found.name,saveAs:false,conflictAction:'uniquify'});status('ZIP requested. Extract into the existing folder, then reload at chrome://extensions.')}catch{status('Could not start update download.')}};
 $('installedVersion').textContent='v'+current;
})();
