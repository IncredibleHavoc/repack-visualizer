'use strict';
// Read-only viewer: all recipes are prepared and published offline.
const COLORS={M:'#4b8bb6',S1:'#d77780',S2:'#d59d53',S3:'#9d7dc1'};
const $ = (id)=>document.getElementById(id);
let dataset=null, current=null, boxType='X',yaw=0.80,pitch=0.55,zoom=1,renderScheduled=false;
const canvases={TOP:$('top-canvas'),FRONT:$('front-canvas'),SIDE:$('side-canvas'),ISOMETRIC:$('iso-canvas')};
const fmt=x=>Number(x).toLocaleString('en-US',{maximumFractionDigits:3});
function notice(msg,isError=false){$('notice').textContent=msg;$('notice').className='notice'+(isError?' error':'');}
function hexToRgb(hex){const h=hex.replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16));}
function color(id,shade=0){const [r,g,b]=hexToRgb(COLORS[id]||COLORS.M);const f=x=>Math.max(0,Math.min(255,Math.round(x*(1+shade))));return `rgb(${f(r)},${f(g)},${f(b)})`}
function canvasContext(canvas){const rect=canvas.getBoundingClientRect(), dpr=Math.min(devicePixelRatio||1,2);if(rect.width<=0||rect.height<=0)return null;const w=Math.round(rect.width*dpr),h=Math.round(rect.height*dpr);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,rect.width,rect.height);return {c,w:rect.width,h:rect.height}}
function line(c,x1,y1,x2,y2,stroke,width=1,dash=[]){c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.setLineDash(dash);c.strokeStyle=stroke;c.lineWidth=width;c.stroke();c.setLineDash([])}
function polygon(c,pts,fill,stroke='#39566a',weight=.65){c.beginPath();pts.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=weight;c.stroke()}}
function rectFilled(c,x,y,w,h,fill,stroke){c.fillStyle=fill;c.fillRect(x,y,w,h);if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.strokeRect(x,y,w,h)}}
function drawOrtho(mode,result,box,item){const canvas=canvases[mode],ctx=canvasContext(canvas);if(!ctx)return;const {c,w,h}=ctx;const margin={top:29,bottom:30,left:38,right:38};const dims=mode==='TOP'?[box[0],box[1]]:mode==='FRONT'?[box[0],box[2]]:[box[1],box[2]];const scale=Math.min((w-margin.left-margin.right)/dims[0],(h-margin.top-margin.bottom)/dims[1]);const ox=(w-dims[0]*scale)/2,oy=margin.top+(h-margin.top-margin.bottom-dims[1]*scale)/2;
  rectFilled(c,ox,oy,dims[0]*scale,dims[1]*scale,'#ffffff','#4d6e86');
  if(result){
    // Order by depth, draw intersecting segment faces with their unit-grid seams.
    const axes=mode==='TOP'?[0,1]:mode==='FRONT'?[0,2]:[1,2];
    const depth=mode==='TOP'?2:mode==='FRONT'?1:0;
    const segments=[...result.s].sort((a,b)=>b.p[depth]-a.p[depth]);
    for(const s of segments){const orient=s.o.split(','),physical=orient.map(k=>item['LWH'.indexOf(k)]);const sw=s.n[axes[0]]*physical[axes[0]],sh=s.n[axes[1]]*physical[axes[1]];const x=ox+s.p[axes[0]]*scale;const y=oy+(dims[1]-s.p[axes[1]]-sh)*scale;
      c.save();c.beginPath();c.rect(ox,oy,dims[0]*scale,dims[1]*scale);c.clip();
      rectFilled(c,x,y,sw*scale,sh*scale,color(s.id,.1),'#35596d');
      const maxLines=200;
      for(let i=1;i<s.n[axes[0]]&&i<maxLines;i++)line(c,x+i*physical[axes[0]]*scale,y,x+i*physical[axes[0]]*scale,y+sh*scale,'#244c6c77',.55);
      for(let i=1;i<s.n[axes[1]]&&i<maxLines;i++)line(c,x,y+i*physical[axes[1]]*scale,x+sw*scale,y+i*physical[axes[1]]*scale,'#244c6c77',.55);
      c.restore();
    }
  }
  c.strokeStyle='#3c5f78';c.lineWidth=1.5;c.strokeRect(ox,oy,dims[0]*scale,dims[1]*scale);
  c.font='600 12px Aptos,Segoe UI,Arial';c.fillStyle='#516b7c';c.textAlign='center';c.fillText(`${fmt(dims[0])} in`,ox+dims[0]*scale/2,oy+dims[1]*scale+19);
  c.save();c.translate(Math.max(12,ox-16),oy+dims[1]*scale/2);c.rotate(-Math.PI/2);c.fillText(`${fmt(dims[1])} in`,0,0);c.restore();
}
function drawIso(result,box,item){const ctx=canvasContext(canvases.ISOMETRIC);if(!ctx)return;const {c,w,h}=ctx;const [BL,BW,BH]=box,cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);const center=[BL/2,BW/2,BH/2];
  const project=(p)=>{const x=p[0]-center[0],y=p[1]-center[1],z=p[2]-center[2];return [x*cy-y*sy,(x*sy+y*cy)*sp-z*cp]};
  const corners=[[0,0,0],[BL,0,0],[0,BW,0],[BL,BW,0],[0,0,BH],[BL,0,BH],[0,BW,BH],[BL,BW,BH]].map(project);
  const minX=Math.min(...corners.map(x=>x[0])),maxX=Math.max(...corners.map(x=>x[0])),minY=Math.min(...corners.map(x=>x[1])),maxY=Math.max(...corners.map(x=>x[1]));
  const scale=Math.min((w-45)/(maxX-minX),(h-46)/(maxY-minY))*zoom;
  const px=p=>{const t=project(p);return [(t[0]-(minX+maxX)/2)*scale+w/2,(t[1]-(minY+maxY)/2)*scale+h/2+8]};
  if(result){
    // Painter's algorithm for the three visible faces of each packing segment.
    const faces=[];
    for(const s of result.s){const ds=s.o.split(',').map(k=>item['LWH'.indexOf(k)]),p=s.p,e=s.n.map((n,j)=>n*ds[j]);const x=p[0],y=p[1],z=p[2],X=x+e[0],Y=y+e[1],Z=z+e[2];
      const fdefs=[
        {axis:0,side:sy>=0?X:x,vertices:(a)=>[[a,y,z],[a,Y,z],[a,Y,Z],[a,y,Z]],a:1,b:2,shade:-.11},
        {axis:1,side:cy>=0?Y:y,vertices:(a)=>[[x,a,z],[X,a,z],[X,a,Z],[x,a,Z]],a:0,b:2,shade:-.05},
        {axis:2,side:pitch>=0?Z:z,vertices:(a)=>[[x,y,a],[X,y,a],[X,Y,a],[x,Y,a]],a:0,b:1,shade:.17}];
      for(const f of fdefs){const vs=f.vertices(f.side);let grid=[];
        for(let i=1;i<s.n[f.a]&&i<140;i++){
          const v1=[...vs[0]],v2=[...vs[0]];v1[f.a]=p[f.a]+i*ds[f.a];v2[f.a]=v1[f.a];v2[f.b]=p[f.b]+e[f.b];grid.push([v1,v2])
        }
        for(let i=1;i<s.n[f.b]&&i<140;i++){
          const v1=[...vs[0]],v2=[...vs[0]];v1[f.b]=p[f.b]+i*ds[f.b];v2[f.b]=v1[f.b];v2[f.a]=p[f.a]+e[f.a];grid.push([v1,v2])
        }
        const ctr=vs[0].map((_,i)=>vs.reduce((n,v)=>n+v[i],0)/4);const distance=(ctr[0]-center[0])*sy+(ctr[1]-center[1])*cy+(ctr[2]-center[2])*sp;
        faces.push({distance,vs,grid,id:s.id,shade:f.shade});
      }
    }
    faces.sort((a,b)=>a.distance-b.distance);
    for(const f of faces){polygon(c,f.vs.map(px),color(f.id,f.shade),'#385b71',.45);for(const [a,b] of f.grid)line(c,...px(a),...px(b),'#173e635a',.45)}
  }
  const outlines=[[0,1],[0,2],[0,4],[1,3],[1,5],[2,3],[2,6],[3,7],[4,5],[4,6],[5,7],[6,7]];
  for(const [a,b] of outlines)line(c,...px([[0,0,0],[BL,0,0],[0,BW,0],[BL,BW,0],[0,0,BH],[BL,0,BH],[0,BW,BH],[BL,BW,BH]][a]),...px([[0,0,0],[BL,0,0],[0,BW,0],[BL,BW,0],[0,0,BH],[BL,0,BH],[0,BW,BH],[BL,BW,BH]][b]),'#39586f',1.2,[4,3]);
  c.font='11px Aptos,Segoe UI,Arial';c.fillStyle='#5a7789';c.textAlign='center';c.fillText(`${fmt(BL)} × ${fmt(BW)} × ${fmt(BH)} in`,w/2,h-8);
}
function redraw(){if(!current)return;const record=current.b[boxType],box=dataset.boxes[boxType];for(const mode of ['TOP','FRONT','SIDE'])drawOrtho(mode,record,box,current.d);drawIso(record,box,current.d)}
function scheduleRedraw(){if(renderScheduled)return;renderScheduled=true;requestAnimationFrame(()=>{renderScheduled=false;redraw()})}
function showBox(box){boxType=box;document.querySelectorAll('.box-choice').forEach(el=>el.classList.toggle('active',el.dataset.box===box));const result=current.b[box],d=dataset.boxes[box];$('pack-title').textContent=`SKU - ${$('sku-input').value.trim()} (${box} BOX)`;$('item-dims').textContent=`ITEM: ${current.d.map(fmt).join(' × ')} in`;$('box-dims').textContent=`BOX: ${d.map(fmt).join(' × ')} in`;$('ip-count').textContent=`${result?fmt(result.q):0} IPs`;
  const legend=$('legend');legend.replaceChildren();if(result)for(const seg of result.s){const wrap=document.createElement('span');wrap.className='legend-item';const sw=document.createElement('span');sw.className='legend-swatch';sw.style.background=COLORS[seg.id];const lbl=document.createElement('span');lbl.textContent=seg.id==='M'?'MAIN':seg.id;wrap.append(sw,lbl);legend.append(wrap)}
  scheduleRedraw();}
function normalizedIdentifier(value){return String(value??'').trim().toUpperCase().replace(/[\s-]+/g,'')}
function isbn10To13(value){
  if(!/^[0-9]{9}[0-9X]$/.test(value))return null;
  let check=0;
  for(let i=0;i<9;i++)check+=(10-i)*Number(value[i]);
  check+=value[9]==='X'?10:Number(value[9]);
  if(check%11!==0)return null;
  const core='978'+value.slice(0,9);
  let sum=0;
  for(let i=0;i<12;i++)sum+=Number(core[i])*(i%2===0?1:3);
  return core+String((10-sum%10)%10);
}
function lookup(input){
  if(!dataset)return;
  const raw=String(input??'').trim();
  const clean=normalizedIdentifier(raw);
  let sku=Object.prototype.hasOwnProperty.call(dataset.items,raw)?raw:null;
  if(!sku && Object.prototype.hasOwnProperty.call(dataset.items,clean))sku=clean;
  if(!sku){
    const alternate=isbn10To13(clean);
    const keys=alternate&&alternate!==clean?[clean,alternate]:[clean];
    if(keys.some(key=>(dataset.ambiguous||[]).includes(key))){
      $('viewer').classList.add('hidden');
      notice('This barcode is associated with more than one SKU. Please enter the six-digit SKU.',true);
      return;
    }
    for(const key of keys){
      if(dataset.identifiers && Object.prototype.hasOwnProperty.call(dataset.identifiers,key)){
        sku=dataset.identifiers[key];break;
      }
    }
  }
  const product=sku?dataset.items[sku]:null;
  if(!product){
    $('viewer').classList.add('hidden');
    notice(`SKU / barcode ${raw||'(blank)'} was not found in the current published packout data.`,true);
    return;
  }
  current=product;
  $('sku-input').value=sku;
  document.querySelectorAll('.box-choice').forEach(el=>{const d=product.b[el.dataset.box];el.querySelector('.choice-qty').textContent=d?`${fmt(d.q)} IPs`:'No fit';});
  $('viewer').classList.remove('hidden');$('notice').className='notice hidden';showBox(boxType);const url=new URL(location.href);url.searchParams.set('sku',clean);history.replaceState(null,'',url.pathname+url.search)}
$('search-form').addEventListener('submit',e=>{e.preventDefault();lookup($('sku-input').value)});
document.querySelectorAll('.box-choice').forEach(el=>el.addEventListener('click',()=>{if(current)showBox(el.dataset.box)}));
$('reset-view').addEventListener('click',()=>{yaw=.8;pitch=.55;zoom=1;scheduleRedraw()});
$('full-screen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('packout-sheet').requestFullscreen()}catch(e){notice('Full-screen display is not supported in this browser.',true)}});
let dragging=false,lastPoint=null;
$('iso-canvas').addEventListener('pointerdown',e=>{dragging=true;lastPoint=[e.clientX,e.clientY];e.target.setPointerCapture(e.pointerId)});
$('iso-canvas').addEventListener('pointermove',e=>{if(!dragging||!lastPoint)return;yaw+=(e.clientX-lastPoint[0])*.009;pitch=Math.max(.12,Math.min(1.45,pitch+(e.clientY-lastPoint[1])*.007));lastPoint=[e.clientX,e.clientY];scheduleRedraw()});
for(const evt of ['pointerup','pointercancel','lostpointercapture'])$('iso-canvas').addEventListener(evt,()=>{dragging=false;lastPoint=null});
$('iso-canvas').addEventListener('wheel',e=>{e.preventDefault();zoom=Math.min(2.8,Math.max(.55,zoom*(e.deltaY>0?.9:1.1)));scheduleRedraw()},{passive:false});
// ZXing decodes common 1D product barcodes in Safari, Chrome, and other browsers.
// It runs entirely in the visitor's browser; the camera video is never uploaded.
let scannerControls=null;
let scanSession=0;
let barcodeLibraryPromise=null;
function loadBarcodeLibrary(){
  if(window.ZXingBrowser?.BrowserMultiFormatReader)return Promise.resolve();
  if(!barcodeLibraryPromise){
    barcodeLibraryPromise=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='https://unpkg.com/@zxing/browser@0.2.1';
      script.async=true;
      script.onload=()=>window.ZXingBrowser?.BrowserMultiFormatReader?resolve():reject(new Error('Decoder unavailable'));
      script.onerror=()=>reject(new Error('Could not load the barcode decoder'));
      document.head.appendChild(script);
    }).catch(e=>{barcodeLibraryPromise=null;throw e});
  }
  return barcodeLibraryPromise;
}
function stopScan(){
  ++scanSession;
  if(scannerControls){scannerControls.stop();scannerControls=null}
  const video=$('scanner-video');
  if(video.srcObject){video.srcObject.getTracks().forEach(track=>track.stop());video.srcObject=null}
  const modal=$('scanner-modal');
  if(modal.open)modal.close();
}
$('scan-button').addEventListener('click',async()=>{
  if(!navigator.mediaDevices?.getUserMedia){
    notice('Camera scanning requires HTTPS and a browser with camera access. You can enter the SKU manually.',true);
    return;
  }
  const modal=$('scanner-modal');
  modal.showModal();
  const session=++scanSession;
  $('scanner-note').textContent='Loading barcode scanner…';
  try{
    await loadBarcodeLibrary();
    if(session!==scanSession || !modal.open)return;
    $('scanner-note').textContent='Point your rear camera at a barcode.';
    const reader=new ZXingBrowser.BrowserMultiFormatReader();
    const controls=await reader.decodeFromConstraints(
      {video:{facingMode:{ideal:'environment'}},audio:false},
      $('scanner-video'),
      (result,error,activeControls)=>{
        if(!result || session!==scanSession)return;
        const code=result.getText().trim();
        if(!code)return;
        activeControls?.stop();
        stopScan();
        $('sku-input').value=code;
        lookup(code);
      }
    );
    if(session!==scanSession || !modal.open){controls.stop();return}
    scannerControls=controls;
  }catch(e){
    if(session!==scanSession)return;
    $('scanner-note').textContent='Could not start barcode scanning. Check camera permissions and your connection, or type the SKU.';
    if(scannerControls){scannerControls.stop();scannerControls=null}
    const video=$('scanner-video');
    if(video.srcObject){video.srcObject.getTracks().forEach(t=>t.stop());video.srcObject=null}
  }
});
$('scanner-close').addEventListener('click',stopScan);
$('scanner-modal').addEventListener('close',stopScan);

new ResizeObserver(scheduleRedraw).observe($('packout-sheet'));
(async()=>{try{const response=await fetch('packouts.json',{cache:'no-cache'});if(!response.ok)throw new Error('Data unavailable ('+response.status+')');dataset=await response.json();if(!dataset.items||!dataset.boxes)throw new Error('Invalid packout dataset');const sku=new URL(location.href).searchParams.get('sku');notice(`${fmt(Object.keys(dataset.items).length)} SKU records available. Enter a SKU to view its packing plan.`);if(sku)lookup(sku)}catch(e){notice('Could not load packout data. Ensure packouts.json is uploaded with the website files. '+e.message,true)}})();
