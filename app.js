'use strict';
// Scanner-location signage is workstation-specific, not a physical-inch estimate.
// Edge on Windows exposes Windows through userAgentData or legacy platform/UA.
const repackOS = navigator.userAgentData?.platform || navigator.platform || navigator.userAgent || '';
if (/Windows|Win32|Win64|WinCE/i.test(repackOS)) document.documentElement.classList.add('repack-windows');
// Read-only viewer: all recipes are prepared and published offline.
const COLORS={M:'#4b8bb6',S1:'#d77780',S2:'#d59d53',S3:'#9d7dc1'};
const $ = (id)=>document.getElementById(id);
let dataset=null, current=null, boxType='X',viewMode='suggested',activeResult=null,activeItemDims=null,yaw=0.80,pitch=0.43,zoom=1.10,renderScheduled=false;
const canvases={TOP:$('top-canvas'),FRONT:$('front-canvas'),SIDE:$('side-canvas'),ISOMETRIC:$('iso-canvas')};
const fmt=x=>Number(x).toLocaleString('en-US',{maximumFractionDigits:3});
function notice(msg,isError=false){$('notice').textContent=msg;$('notice').className='notice'+(isError?' error':'');}
function hexToRgb(hex){const h=hex.replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16));}
function color(id,shade=0){const [r,g,b]=hexToRgb(COLORS[id]||COLORS.M);const f=x=>Math.max(0,Math.min(255,Math.round(x*(1+shade))));return `rgb(${f(r)},${f(g)},${f(b)})`}
function canvasContext(canvas){const rect=canvas.getBoundingClientRect(), dpr=Math.min(devicePixelRatio||1,2);if(rect.width<=0||rect.height<=0)return null;const w=Math.round(rect.width*dpr),h=Math.round(rect.height*dpr);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,rect.width,rect.height);return {c,w:rect.width,h:rect.height}}
function line(c,x1,y1,x2,y2,stroke,width=1,dash=[]){c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.setLineDash(dash);c.strokeStyle=stroke;c.lineWidth=width;c.stroke();c.setLineDash([])}
function polygon(c,pts,fill,stroke='#39566a',weight=.65){c.beginPath();pts.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=weight;c.stroke()}}
function rectFilled(c,x,y,w,h,fill,stroke){c.fillStyle=fill;c.fillRect(x,y,w,h);if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.strokeRect(x,y,w,h)}}

function segPhysical(seg,item){const dims=seg.o.split(',').map(k=>item['LWH'.indexOf(k)]);return {dims,span:seg.n.map((n,i)=>n*dims[i]),qty:seg.n.reduce((a,b)=>a*b,1)}}
function drawBadge(c,x,y,text){const padX=7,padY=3;c.save();c.font='700 12px Aptos,Segoe UI,Arial';const tw=c.measureText(String(text)).width;const w=tw+padX*2,h=20,rx=x-w/2,ry=y-h/2;c.fillStyle='rgba(255,255,255,.88)';c.strokeStyle='rgba(37,67,88,.70)';c.lineWidth=.8;c.beginPath();c.roundRect(rx,ry,w,h,6);c.fill();c.stroke();c.fillStyle='#173b53';c.textAlign='center';c.textBaseline='middle';c.fillText(String(text),x,y+1);c.restore()}
function drawBarcodeGlyph(c,x,y,w,h,color='#222'){const bars=[.06,.12,.16,.22,.31,.36,.42,.5,.57,.63,.71,.78,.84,.9];c.save();c.strokeStyle=color;for(const f of bars){const xx=x+w*f;c.lineWidth=(f*100%3===0)?1.6:1;c.beginPath();c.moveTo(xx,y);c.lineTo(xx,y+h);c.stroke()}c.restore()}
// Single-sided 6 x 4 inch carton label. Ink and backing share ONE planar transform.
const LABEL_WIDTH_IN=6, LABEL_HEIGHT_IN=4;
let labelTexture=null,labelTextureSKU='';
function getLabelTexture(sku){
  if(labelTexture&&labelTextureSKU===sku)return labelTexture;
  const canvas=document.createElement('canvas');canvas.width=600;canvas.height=400;
  const g=canvas.getContext('2d');
  g.fillStyle='#fff';g.fillRect(0,0,600,400);
  g.strokeStyle='#344d60';g.lineWidth=5;g.strokeRect(2.5,2.5,595,395);
  g.fillStyle='#172e41';g.textAlign='center';g.textBaseline='middle';
  g.font='bold 102px Aptos,Segoe UI,Arial';g.fillText(String(sku),300,160,535);
  // Deterministic barcode-style reference bars; not a certified scannable encoding.
  const text=String(sku);let seed=17;
  for(const ch of text)seed=((seed*33+ch.charCodeAt(0))>>>0);
  const bars=[];for(let i=0;i<70;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;bars.push((seed>>>28)%3+1)}
  const total=bars.reduce((t,n)=>t+n,0)+bars.length;
  let x=90;const unit=420/total;
  for(let i=0;i<bars.length;i++){if(i%2===0)g.fillRect(x,230,bars[i]*unit,83);x+=(bars[i]+1)*unit}
  labelTexture=canvas;labelTextureSKU=sku;return canvas;
}
// Exact affine map of a rectangular 6x4 decal onto the projected planar face.
function paintPlanarLabel(c,texture,topLeft,topRight,bottomLeft){
  const width=texture.width,height=texture.height;
  c.save();
  // Compose with the canvas DPR transform rather than replacing it.
  // setTransform() would switch from device pixels to CSS pixels and displace
  // the decal on high-density phone screens.
  c.transform((topRight[0]-topLeft[0])/width,(topRight[1]-topLeft[1])/width,
    (bottomLeft[0]-topLeft[0])/height,(bottomLeft[1]-topLeft[1])/height,
    topLeft[0],topLeft[1]);
  c.drawImage(texture,0,0);
  c.restore();
}
function sideLabelBounds(box){
  const [BL,BW,BH]=box,w=LABEL_WIDTH_IN,h=LABEL_HEIGHT_IN;
  // Exterior +X face.  Horizontal ink direction follows -Y (front to back).
  return {x:BL,frontY:(BW+w)/2,backY:(BW-w)/2,topZ:(BH+h)/2,bottomZ:(BH-h)/2};
}
function drawSideLabelOrtho(c,ox,oy,scale,box,sku){
  const tex=getLabelTexture(sku),b=sideLabelBounds(box);
  // SIDE reads left=Y high/front, right=Y low/back; Z high is upward.
  const topLeft=[ox+(box[1]-b.frontY)*scale,oy+(box[2]-b.topZ)*scale];
  const topRight=[ox+(box[1]-b.backY)*scale,topLeft[1]];
  const bottomLeft=[topLeft[0],oy+(box[2]-b.bottomZ)*scale];
  paintPlanarLabel(c,tex,topLeft,topRight,bottomLeft);
}
function drawIsoSideLabel(c,project,box,sku,sy){
  // A real decal cannot be read through the carton or appear on the opposite face.
  if(sy<=0.035)return null;
  const b=sideLabelBounds(box),tex=getLabelTexture(sku);
  const tl=project([b.x,b.frontY,b.topZ]),tr=project([b.x,b.backY,b.topZ]);
  const bl=project([b.x,b.frontY,b.bottomZ]),br=project([b.x,b.backY,b.bottomZ]);
  paintPlanarLabel(c,tex,tl,tr,bl);
  return [tl,tr,br,bl];
}
// Physical axes: X=box length (left-to-right in TOP/FRONT),
// Y=box width (back-to-front in TOP), Z=box height (up).
// TOP bottom edge is FRONT at Y=BW; TOP right edge is RIGHT SIDE at X=BL.
const ORTHO_MARGIN={top:29,bottom:30,left:38,right:38};
function sharedOrthoScale(box){
  // Exactly one pixels-per-inch value for all three orthographic projections.
  // A mobile one-column layout and a desktop two-column layout use the same rule.
  const definitions=[['TOP',box[0],box[1]],['FRONT',box[0],box[2]],['SIDE',box[1],box[2]]];
  let scale=Infinity;
  for(const [view,physicalW,physicalH] of definitions){
    const r=canvases[view].getBoundingClientRect();
    if(r.width<=0||r.height<=0)continue;
    scale=Math.min(scale,(r.width-ORTHO_MARGIN.left-ORTHO_MARGIN.right)/physicalW,
                         (r.height-ORTHO_MARGIN.top-ORTHO_MARGIN.bottom)/physicalH);
  }
  return Number.isFinite(scale)&&scale>0?scale:1;
}
function drawOrtho(mode,result,box,item,scale){
  const canvas=canvases[mode],ctx=canvasContext(canvas);if(!ctx)return;
  const {c,w,h}=ctx,m=ORTHO_MARGIN;
  const dims=mode==='TOP'?[box[0],box[1]]:mode==='FRONT'?[box[0],box[2]]:[box[1],box[2]];
  const axes=mode==='TOP'?[0,1]:mode==='FRONT'?[0,2]:[1,2];
  const depth=mode==='TOP'?2:mode==='FRONT'?1:0;
  const ox=(w-dims[0]*scale)/2;
  const oy=m.top+(h-m.top-m.bottom-dims[1]*scale)/2;
  rectFilled(c,ox,oy,dims[0]*scale,dims[1]*scale,'#ffffff','#4d6e86');
  const ps=[];
  if(result){
    for(const seg of result.s){
      const info=segPhysical(seg,item),d=info.dims;
      const pw=info.span[axes[0]],ph=info.span[axes[1]];
      const u=mode==='SIDE'?box[1]-seg.p[1]-pw:seg.p[axes[0]];
      const v=mode==='TOP'?seg.p[1]:dims[1]-seg.p[axes[1]]-ph;
      const near=seg.p[depth]+info.span[depth];
      ps.push({seg,info,u0:u,v0:v,u1:u+pw,v1:v+ph,near,x:ox+u*scale,y:oy+v*scale,w:pw*scale,h:ph*scale});
    }
    const byDepth=[...ps].sort((a,b)=>a.near-b.near);
    // Solid visible faces and their real unit seams, furthest first.
    for(const p of byDepth){
      const {seg,info}=p,d=info.dims;
      c.save();c.beginPath();c.rect(ox,oy,dims[0]*scale,dims[1]*scale);c.clip();
      rectFilled(c,p.x,p.y,p.w,p.h,color(seg.id,.1),'#35596d');
      for(let i=1;i<seg.n[axes[0]]&&i<200;i++)line(c,p.x+i*d[axes[0]]*scale,p.y,p.x+i*d[axes[0]]*scale,p.y+p.h,'rgba(23,62,99,.4)',.7);
      for(let i=1;i<seg.n[axes[1]]&&i<200;i++)line(c,p.x,p.y+i*d[axes[1]]*scale,p.x+p.w,p.y+i*d[axes[1]]*scale,'rgba(23,62,99,.4)',.7);
      c.restore();
    }
    // PPT/V14 behavior: ONLY hidden segment-outline edges. Split each outline
    // at nearer silhouettes and dash just the obscured portion of the edge.
    const eps=1e-6;
    function hiddenEdge(p,ua,va,ub,vb){
      const du=ub-ua,dv=vb-va;if(Math.abs(du)+Math.abs(dv)<eps)return;
      const cuts=[0,1];
      for(const other of ps){
        if(other===p||other.near<=p.near+eps)continue;
        if(Math.abs(du)>eps)for(const bound of [other.u0,other.u1]){const t=(bound-ua)/du;if(t>eps&&t<1-eps)cuts.push(t)}
        if(Math.abs(dv)>eps)for(const bound of [other.v0,other.v1]){const t=(bound-va)/dv;if(t>eps&&t<1-eps)cuts.push(t)}
      }
      cuts.sort((a,b)=>a-b);
      for(let i=1;i<cuts.length;i++){
        const lo=cuts[i-1],hi=cuts[i];if(hi-lo<eps)continue;
        const mid=(lo+hi)/2,u=ua+du*mid,v=va+dv*mid;
        const hidden=ps.some(o=>o!==p&&o.near>p.near+eps&&u>o.u0+eps&&u<o.u1-eps&&v>o.v0+eps&&v<o.v1-eps);
        if(hidden)line(c,ox+(ua+du*lo)*scale,oy+(va+dv*lo)*scale,ox+(ua+du*hi)*scale,oy+(va+dv*hi)*scale,'rgba(52,98,132,.68)',.95,[5,4]);
      }
    }
    for(const p of ps){hiddenEdge(p,p.u0,p.v0,p.u1,p.v0);hiddenEdge(p,p.u1,p.v0,p.u1,p.v1);hiddenEdge(p,p.u1,p.v1,p.u0,p.v1);hiddenEdge(p,p.u0,p.v1,p.u0,p.v0)}
    // Find a badge center INSIDE a genuinely visible section, not its
    // total projected bounding box. No labels for fully occluded segments.
    const physicalLabel=mode==='SIDE'?sideLabelBounds(box):null;
    const labelZone=physicalLabel?{
      x0:ox+(box[1]-physicalLabel.frontY)*scale,x1:ox+(box[1]-physicalLabel.backY)*scale,
      y0:oy+(box[2]-physicalLabel.topZ)*scale,y1:oy+(box[2]-physicalLabel.bottomZ)*scale}:null;
    const frontmost=(u,v)=>{let win=null;for(const p of ps){if(u<p.u0+eps||u>p.u1-eps||v<p.v0+eps||v>p.v1-eps)continue;if(!win||p.near>win.near+eps)win=p;}return win};
    for(const p of ps){
      const text=String(p.info.qty),testWidth=Math.max(25,12+text.length*8),testHeight=18;
      const marginX=testWidth/2+2,marginY=testHeight/2+2;
      const tooSmall=p.w<testWidth+3||p.h<testHeight+2;
      let best=null,bestScore=-1e9;
      const step=Math.max(4,Math.min(9,scale*.22));
      if(!tooSmall)for(let yy=p.y+marginY;yy<=p.y+p.h-marginY+.01;yy+=step){
        for(let xx=p.x+marginX;xx<=p.x+p.w-marginX+.01;xx+=step){
          if(labelZone&&xx+marginX>labelZone.x0&&xx-marginX<labelZone.x1&&yy+marginY>labelZone.y0&&yy-marginY<labelZone.y1)continue;
          let allVisible=true;
          for(const [dx,dy] of [[0,0],[-marginX,0],[marginX,0],[0,-marginY],[0,marginY],[-marginX,-marginY],[marginX,-marginY],[-marginX,marginY],[marginX,marginY]]){
            const u=(xx+dx-ox)/scale,v=(yy+dy-oy)/scale;
            if(frontmost(u,v)!==p){allVisible=false;break}
          }
          if(!allVisible)continue;
          const score=-Math.hypot((xx-(p.x+p.w/2))/Math.max(1,p.w),(yy-(p.y+p.h/2))/Math.max(1,p.h));
          if(score>bestScore){bestScore=score;best=[xx,yy]}
        }
      }
      if(best){drawBadge(c,best[0],best[1],p.info.qty)}
      else if(mode==='TOP' && p.w>=26 && p.h>2){
        // Very thin visible strips cannot fit a badge in their footprint.
        // Use a short leader into the unoccupied part of the box instead.
        const midX=p.x+p.w/2, targetY=p.y+p.h/2;
        const candidates=[p.y+p.h+15,p.y-15];
        for(const yy of candidates){
          if(yy<oy+12||yy>oy+dims[1]*scale-12)continue;
          const u=(midX-ox)/scale,v=(yy-oy)/scale;
          if(frontmost(u,v))continue;
          line(c,midX,targetY,midX,yy+(yy>targetY?-10:10),'rgba(52,98,132,.75)',.95);
          drawBadge(c,midX,yy,p.info.qty);
          break;
        }
      }
      else if(mode==='SIDE' && p.h>=26 && p.w>3){
        // A visible narrow strip may need a callout beside its outline.
        // Place that callout only in empty projected carton space.
        const centerY=p.y+p.h/2,fromX=p.x+p.w/2;
        const labelHalf=Math.max(15,6+text.length*4);
        for(const xx of [p.x-labelHalf-6,p.x+p.w+labelHalf+6]){
          if(xx-labelHalf<ox+3||xx+labelHalf>ox+dims[0]*scale-3)continue;
          const u=(xx-ox)/scale,v=(centerY-oy)/scale;
          if(frontmost(u,v))continue;
          const edgeX=xx<fromX?p.x:p.x+p.w;
          line(c,fromX,centerY,edgeX+(xx<fromX?-2:2),centerY,'rgba(52,98,132,.75)',.95);
          drawBadge(c,xx,centerY,p.info.qty);
          break;
        }
      }
    }
  }
  c.strokeStyle='#3c5f78';c.lineWidth=1.5;c.strokeRect(ox,oy,dims[0]*scale,dims[1]*scale);
  if(mode==='SIDE')drawSideLabelOrtho(c,ox,oy,scale,box,$('sku-input').value.trim());
  c.font='600 12px Aptos,Segoe UI,Arial';c.fillStyle='#516b7c';c.textAlign='center';
  c.fillText(`${fmt(dims[0])} in`,ox+dims[0]*scale/2,oy+dims[1]*scale+19);
  c.save();c.translate(Math.max(12,ox-16),oy+dims[1]*scale/2);c.rotate(-Math.PI/2);
  c.fillText(`${fmt(dims[1])} in`,0,0);c.restore();
}
// Camera basis points from +X, +Y, +Z toward the box center:
// Front is +Y, RIGHT SIDE is +X; Z is always positive UP.
// The common front-right vertical edge (X=BL,Y=BW) is leading and centered.
const INITIAL_YAW=0.80,INITIAL_PITCH=0.43,INITIAL_ZOOM=1.10;
function drawIso(result,box,item){
  const ctx=canvasContext(canvases.ISOMETRIC);if(!ctx)return;
  const {c,w,h}=ctx,[BL,BW,BH]=box;
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  const center=[BL/2,BW/2,BH/2];
  const project=p=>{const x=p[0]-center[0],y=p[1]-center[1],z=p[2]-center[2];return [x*cy-y*sy,(x*sy+y*cy)*sp-z*cp]};
  const depth=p=>{const x=p[0]-center[0],y=p[1]-center[1],z=p[2]-center[2];return (x*sy+y*cy)*cp+z*sp};
  const vertices=[[0,0,0],[BL,0,0],[0,BW,0],[BL,BW,0],[0,0,BH],[BL,0,BH],[0,BW,BH],[BL,BW,BH]];
  const projected=vertices.map(project), minX=Math.min(...projected.map(p=>p[0])),maxX=Math.max(...projected.map(p=>p[0]));
  const minY=Math.min(...projected.map(p=>p[1])),maxY=Math.max(...projected.map(p=>p[1]));
  const scale=Math.min((w-45)/(maxX-minX),(h-46)/(maxY-minY))*zoom;
  const px=p=>{const t=project(p);return [(t[0]-(minX+maxX)/2)*scale+w/2,(t[1]-(minY+maxY)/2)*scale+h/2+8]};
  const segs=result?.s||[];
  const canvas=canvases.ISOMETRIC,rw=canvas.width,rh=canvas.height,ratio=rw/w;
  const bitmap=c.createImageData(rw,rh),pix=bitmap.data;
  const zbuffer=new Float32Array(rw*rh);zbuffer.fill(-Infinity);
  const owner=new Int16Array(rw*rh);owner.fill(-1);
  const faces=[];
  function fillTri(v0,v1,v2,rgb,fi){
    const ax=v0.xy[0]*ratio,ay=v0.xy[1]*ratio,bx=v1.xy[0]*ratio,by=v1.xy[1]*ratio,cx=v2.xy[0]*ratio,cy=v2.xy[1]*ratio;
    const den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(den)<1e-7)return;
    const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(rw-1,Math.ceil(Math.max(ax,bx,cx)));
    const y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(rh-1,Math.ceil(Math.max(ay,by,cy)));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const a=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/den;
      const b=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/den,cc=1-a-b;
      if(a<-.00001||b<-.00001||cc<-.00001)continue;
      const d=a*v0.d+b*v1.d+cc*v2.d,i=y*rw+x;
      if(d>zbuffer[i]+1e-5){zbuffer[i]=d;owner[i]=fi;const o=i*4;pix[o]=rgb[0];pix[o+1]=rgb[1];pix[o+2]=rgb[2];pix[o+3]=255}
    }
  }
  for(let si=0;si<segs.length;si++){
    const seg=segs[si],info=segPhysical(seg,item),p=seg.p,e=info.span;
    const x=p[0],y=p[1],z=p[2],X=x+e[0],Y=y+e[1],Z=z+e[2];
    const defs=[
      {v:[[X,y,z],[X,Y,z],[X,Y,Z],[X,y,Z]],a:1,b:2,shade:-.10,axis:0,negative:[[x,y,z],[x,Y,z],[x,Y,Z],[x,y,Z]]},
      {v:[[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]],a:0,b:2,shade:-.03,axis:1,negative:[[x,y,z],[X,y,z],[X,y,Z],[x,y,Z]]},
      {v:[[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],a:0,b:1,shade:.14,axis:2,negative:[[x,y,z],[X,y,z],[X,Y,z],[x,Y,z]]}];
    for(const f of defs){
      const sidePositive=f.axis===0?sy>=0:f.axis===1?cy>=0:sp>=0;
      const vs=sidePositive?f.v:f.negative,points=vs.map(p=>({xy:px(p),d:depth(p)}));
      const rgb=hexToRgb(COLORS[seg.id]||COLORS.M).map(n=>Math.min(255,Math.max(0,Math.round(n*(1+f.shade)))));
      const fi=faces.length;faces.push({si,vs,seg,info,a:f.a,b:f.b});
      fillTri(points[0],points[1],points[2],rgb,fi);fillTri(points[0],points[2],points[3],rgb,fi);
    }
  }
  // Z-tested grid and border strokes: no seams can bleed through foreground segments.
  function depthLine(a,b,rgb,alpha){
    const aa=px(a),bb=px(b),ad=depth(a),bd=depth(b);
    const steps=Math.max(1,Math.ceil(Math.hypot(bb[0]-aa[0],bb[1]-aa[1])*ratio*1.6));
    for(let j=0;j<=steps;j++){
      const t=j/steps,x=Math.round((aa[0]+(bb[0]-aa[0])*t)*ratio),y=Math.round((aa[1]+(bb[1]-aa[1])*t)*ratio);
      if(x<0||x>=rw||y<0||y>=rh)continue;
      const i=y*rw+x;if(ad+(bd-ad)*t<zbuffer[i]-.025)continue;
      const o=i*4;for(let k=0;k<3;k++)pix[o+k]=Math.round(pix[o+k]*(1-alpha)+rgb[k]*alpha);pix[o+3]=255;
    }
  }
  for(const f of faces){
    const {seg,info,vs,a,b}=f;
    for(let j=1;j<seg.n[a]&&j<140;j++){
      const p=[...vs[0]],q=[...vs[0]];p[a]=seg.p[a]+j*info.dims[a];q[a]=p[a];q[b]=seg.p[b]+info.span[b];
      depthLine(p,q,[17,53,77],.55);
    }
    for(let j=1;j<seg.n[b]&&j<140;j++){
      const p=[...vs[0]],q=[...vs[0]];p[b]=seg.p[b]+j*info.dims[b];q[b]=p[b];q[a]=seg.p[a]+info.span[a];
      depthLine(p,q,[17,53,77],.55);
    }
    for(let j=0;j<4;j++)depthLine(vs[j],vs[(j+1)%4],[25,57,80],.75);
  }
  c.save();c.setTransform(1,0,0,1,0,0);c.putImageData(bitmap,0,0);c.restore();
  const edges=[[0,1],[0,2],[0,4],[1,3],[1,5],[2,3],[2,6],[3,7],[4,5],[4,6],[5,7],[6,7]];
  for(const [a,b] of edges)line(c,...px(vertices[a]),...px(vertices[b]),'#39586f',1.2,[4,3]);
  const labelQuad=drawIsoSideLabel(c,px,box,$('sku-input').value.trim(),sy);
  const labelBox=labelQuad?[Math.min(...labelQuad.map(p=>p[0]))-6,Math.min(...labelQuad.map(p=>p[1]))-6,
                  Math.max(...labelQuad.map(p=>p[0]))+6,Math.max(...labelQuad.map(p=>p[1]))+6]:null;
  // Badge candidates must have their ENTIRE footprint on visible pixels of the segment.
  for(let si=0;si<segs.length;si++){
    const qty=segPhysical(segs[si],item).qty;
    let lx=rw,rx=0,ty=rh,by=0,count=0;
    for(let i=0;i<owner.length;i++){
      const fi=owner[i];if(fi<0||faces[fi].si!==si)continue;
      const x=i%rw,y=Math.floor(i/rw);lx=Math.min(lx,x);rx=Math.max(rx,x);ty=Math.min(ty,y);by=Math.max(by,y);count++;
    }
    if(count<150)continue;
    const hx=Math.ceil(18*ratio),hy=Math.ceil(12*ratio),step=Math.max(5,Math.round(7*ratio));
    let best=null,bestScore=-Infinity;
    for(let y=ty+hy;y<=by-hy;y+=step)for(let x=lx+hx;x<=rx-hx;x+=step){
      const screenX=x/ratio,screenY=y/ratio;
      if(labelBox&&screenX>labelBox[0]&&screenX<labelBox[2]&&screenY>labelBox[1]&&screenY<labelBox[3])continue;
      let hit=0,n=0;
      for(let dy=-hy;dy<=hy;dy+=Math.max(2,Math.round(4*ratio)))for(let dx=-hx;dx<=hx;dx+=Math.max(2,Math.round(4*ratio))){
        const xx=Math.round(x+dx),yy=Math.round(y+dy);if(xx<0||yy<0||xx>=rw||yy>=rh)continue;
        const fi=owner[yy*rw+xx];if(fi>=0&&faces[fi].si===si)hit++;n++;
      }
      const visible=hit/Math.max(n,1);if(visible<.93)continue;
      const centering=1-Math.hypot(x-(lx+rx)/2,y-(ty+by)/2)/Math.max(1,Math.hypot(rx-lx,by-ty));
      const score=visible*2+centering*.4;
      if(score>bestScore){bestScore=score;best=[screenX,screenY]}
    }
    if(best)drawBadge(c,best[0],best[1],qty);
  }
  c.font='11px Aptos,Segoe UI,Arial';c.fillStyle='#5a7789';c.textAlign='center';
  c.fillText(`${fmt(BL)} × ${fmt(BW)} × ${fmt(BH)} in`,w/2,h-8);
}
function redraw(){if(!current)return;const box=dataset.boxes[boxType],item=activeItemDims||current.d,scale=sharedOrthoScale(box);for(const mode of ['TOP','FRONT','SIDE'])drawOrtho(mode,activeResult,box,item,scale);drawIso(activeResult,box,item)}
function scheduleRedraw(){if(renderScheduled)return;renderScheduled=true;requestAnimationFrame(()=>{renderScheduled=false;redraw()})}
function wmsInfo(product){const code=String(product.wms_rp||'').trim().toUpperCase();const match=/^([XRZ])\s*(\d+)$/.exec(code);if(!match||Number(match[2])<1)return null;const box=match[1];return {box,qty:Number(match[2]),data:product.modes?.[box]?.wms||null}}
function modeResult(mode,box){return mode==='wms'?(wmsInfo(current)?.data?.layout||null):(current.modes?.[box]?.suggested||current.b?.[box]||null)}
function showStatus(){const warning=$('pack-warning');warning.className='pack-warning hidden';warning.replaceChildren();if(viewMode!=='wms')return;
  const info=wmsInfo(current),data=info?.data;if(!info)return;
  const status=data?.status||'LAYOUT_UNAVAILABLE', g=data?.g;
  let head='',detail='',urgent=false;
  if(!data?.layout || status==='LAYOUT_UNAVAILABLE' || status==='CHECK_ITEM_SIZE'){
    urgent=true;
    if(data?.single_item_nominal_fit===false){head='Check Item Size';detail='The recorded item dimensions do not fit the WMS box. Confirm the measurements and box type.'}
    else {head='Confirm Packout';detail='A packing layout could not be calculated for the WMS quantity using the current item measurements.'}
  }else if(g!=null&&Number(g)<.999999){
    const pct=(1-Number(g))*100;urgent=pct>3.5+1e-7;
    head=urgent?'Check Fit':'Adjusted Fit';
    detail=urgent?'This layout requires more item-thickness adjustment than the normal allowance. Confirm the physical fit.':'This layout uses an estimated reduction in item thickness. Confirm the physical fit.';
  }
  if(head){warning.className='pack-warning'+(urgent?' urgent':'');const title=document.createElement('strong');title.textContent=head;warning.append(title,document.createTextNode(detail))}
}
function updateModeControls(){const info=wmsInfo(current);$('mode-toggle').classList.toggle('hidden',!info);for(const [id,m] of [['mode-wms','wms'],['mode-suggested','suggested']]){const el=$(id);el.classList.toggle('active',viewMode===m);el.setAttribute('aria-pressed',String(viewMode===m))}
  document.querySelectorAll('.box-choice').forEach(el=>{const box=el.dataset.box;const allowed=viewMode==='suggested'||box===info?.box;el.classList.toggle('hidden',!allowed);const result=viewMode==='wms'&&info?.box===box?{q:info.qty}:modeResult('suggested',box);el.querySelector('.choice-qty').textContent=result?`${fmt(result.q)} IPs`:'No fit'});
}
function showBox(box){if(!current)return;const info=wmsInfo(current);if(viewMode==='wms'&&info)box=info.box;boxType=box;
  document.querySelectorAll('.box-choice').forEach(el=>el.classList.toggle('active',el.dataset.box===box));
  activeResult=modeResult(viewMode,box);activeItemDims=viewMode==='wms'?(info?.data?.d||current.d):(activeResult?.d||current.d);
  const d=dataset.boxes[box];const q=viewMode==='wms'&&info?info.qty:activeResult?.q||0;
  $('pack-title').textContent=`SKU - ${$('sku-input').value.trim()} (${box} BOX)`;
  $('item-dims').textContent=`ITEM: ${current.d.map(fmt).join(' × ')} in`;
  $('box-dims').textContent=`BOX: ${d.map(fmt).join(' × ')} in`;
  $('ip-count').textContent=`${fmt(q)} IPs`;
  showStatus();
  const isUnavailable=viewMode==='wms'&&!activeResult;
  $('layout-unavailable').classList.toggle('hidden',!isUnavailable);
  $('pack-views').classList.toggle('hidden',isUnavailable);
  const legend=$('legend');legend.replaceChildren();if(activeResult)for(const seg of activeResult.s){const wrap=document.createElement('span');wrap.className='legend-item';const sw=document.createElement('span');sw.className='legend-swatch';sw.style.background=COLORS[seg.id]||COLORS.M;const lbl=document.createElement('span');lbl.textContent=(seg.id==='M'?'MAIN':seg.id)+': '+segPhysical(seg,activeItemDims||current.d).qty;wrap.append(sw,lbl);legend.append(wrap)}
  scheduleRedraw();
}
function selectMode(mode){if(!current)return;viewMode=(mode==='wms'&&wmsInfo(current))?'wms':'suggested';updateModeControls();showBox(viewMode==='wms'?wmsInfo(current).box:boxType)}
$('mode-wms').addEventListener('click',()=>selectMode('wms'));
$('mode-suggested').addEventListener('click',()=>selectMode('suggested'));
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
// Keep the keyboard-wedge scanner ready. Selecting the previous SKU lets the
// next scan overwrite it without needing an additional tap or manual clear.
function focusSkuField(){
  const input=$('sku-input');
  if($('packout-main').hidden || document.hidden)return;
  // Phones: viewing the result must not raise the on-screen keypad.
  // Preserve initial input behavior and uninterrupted Windows wedge scanning.
  if((window.matchMedia('(max-width: 600px)').matches || document.documentElement.classList.contains('repack-mobile-device')) && !$('viewer').classList.contains('hidden')){
    if(document.activeElement===input)input.blur();
    return;
  }
  input.focus({preventScroll:true});
  input.select();
}
window.repackFocusSku=focusSkuField;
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
      $('packout-main').classList.add('scan-ready');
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
    $('packout-main').classList.add('scan-ready');
    notice(`SKU / barcode ${raw||'(blank)'} was not found in the current published packout data.`,true);
    return;
  }
  current=product;viewMode=wmsInfo(product)?'wms':'suggested';
  $('sku-input').value=sku;
  if(viewMode==='wms')boxType=wmsInfo(product).box;updateModeControls();
  $('packout-main').classList.remove('scan-ready');
  $('viewer').classList.remove('hidden');$('notice').className='notice hidden';showBox(boxType);const url=new URL(location.href);url.searchParams.set('sku',clean);history.replaceState(null,'',url.pathname+url.search)}
// Hardware barcode scanners may omit the Enter suffix. Recognize rapid bursts
// of keyboard input, then submit after a short quiet period. Normal manual
// entry remains button/Enter-driven rather than submitting mid-typing.
const skuInput=$('sku-input');
let scanIdleTimer=null,scanFirstAt=0,scanLastAt=0,scanChanges=0,scanBurstFast=true;
function resetScanBurst(){
  clearTimeout(scanIdleTimer);scanIdleTimer=null;
  scanFirstAt=0;scanLastAt=0;scanChanges=0;scanBurstFast=true;
}
skuInput.addEventListener('input',event=>{
  clearTimeout(scanIdleTimer);
  const value=skuInput.value.trim();
  const now=performance.now();
  // A large gap starts a new burst; individual scanner characters are fast.
  if(!scanLastAt || now-scanLastAt>180){scanFirstAt=now;scanChanges=0;scanBurstFast=true}
  else if(now-scanLastAt>120)scanBurstFast=false;
  scanChanges++;
  scanLastAt=now;
  const pasted=event.inputType==='insertFromPaste' || event.inputType==='insertFromDrop';
  if(value.length<6 || !/^[0-9A-Za-z-]+$/.test(value))return;
  const captured=value;
  scanIdleTimer=setTimeout(()=>{
    const fastBurst=scanBurstFast && scanChanges>=6 && (scanLastAt-scanFirstAt)<=Math.max(500,(scanChanges-1)*120);
    const shouldSubmit=pasted || fastBurst;
    resetScanBurst();
    if(shouldSubmit && !document.hidden && !$('packout-main').hidden && skuInput.value.trim()===captured){
      lookup(captured);
      focusSkuField();
    }
  },220);
});
$('search-form').addEventListener('submit',e=>{e.preventDefault();resetScanBurst();lookup(skuInput.value);focusSkuField()});
document.querySelectorAll('.box-choice').forEach(el=>el.addEventListener('click',()=>{if(current)showBox(el.dataset.box)}));
$('reset-view').addEventListener('click',()=>{yaw=INITIAL_YAW;pitch=INITIAL_PITCH;zoom=INITIAL_ZOOM;scheduleRedraw()});
$('full-screen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('packout-sheet').requestFullscreen()}catch(e){notice('Full-screen display is not supported in this browser.',true)}});
let dragging=false,lastPoint=null;
$('iso-canvas').addEventListener('pointerdown',e=>{dragging=true;lastPoint=[e.clientX,e.clientY];e.target.setPointerCapture(e.pointerId)});
$('iso-canvas').addEventListener('pointermove',e=>{if(!dragging||!lastPoint)return;yaw-=(e.clientX-lastPoint[0])*.009;pitch=Math.max(.12,Math.min(1.45,pitch+(e.clientY-lastPoint[1])*.007));lastPoint=[e.clientX,e.clientY];scheduleRedraw()});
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
        focusSkuField();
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

window.repackDatasetSnapshot=()=>dataset;
new ResizeObserver(scheduleRedraw).observe($('packout-sheet'));
(async()=>{try{const response=await fetch('packouts.json',{cache:'no-cache'});if(!response.ok)throw new Error('Data unavailable ('+response.status+')');dataset=await response.json();if(!dataset.items||!dataset.boxes||!dataset.version)throw new Error('Invalid packout dataset');const sku=new URL(location.href).searchParams.get('sku');notice(`${fmt(Object.keys(dataset.items).length)} SKUs available`);if(sku)lookup(sku)}catch(e){notice('Could not load packout data. Ensure packouts.json is uploaded with the website files. '+e.message,true)}})();
