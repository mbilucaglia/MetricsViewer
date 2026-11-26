(function(root){
  'use strict';
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

  function contains(shape,p){
    const u=(p.x-shape.x)/shape.w,v=(p.y-shape.y)/shape.h;
    if(u<0 || u>1 || v<0 || v>1)return false;
    if(shape.shape==='ellipse')return (u-.5)**2+(v-.5)**2<=.25;
    if(!shape.points)return true;
    let inside=false;
    const points=shape.points;
    for(let i=0,j=points.length-1;i<points.length;j=i++){
      const a=points[i],b=points[j];
      if((a.y>p.y)!==(b.y>p.y) && p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
    }
    return inside;
  }
  function transform(shape,corner,dx,dy,width,height){
    let {x,y,w,h}=shape;
    if(!corner){
      x=clamp(x+dx,0,1-w);y=clamp(y+dy,0,1-h);
    }else{
      const right=x+w,bottom=y+h;
      const minW=Math.min(w,4/width),minH=Math.min(h,4/height);
      if(corner.endsWith('w')){x=clamp(x+dx,0,right-minW);w=right-x;}
      else w=clamp(w+dx,minW,1-x);
      if(corner.startsWith('n')){y=clamp(y+dy,0,bottom-minH);h=bottom-y;}
      else h=clamp(h+dy,minH,1-y);
    }
    if(shape.points)return root.MetricsAoiTrack.polygon(shape.points.map(p=>({...p,
      x:clamp(x+(p.x-shape.x)*w/shape.w,0,1),y:clamp(y+(p.y-shape.y)*h/shape.h,0,1)
    })));
    return {...shape,x,y,w,h};
  }

  function setupWindow(dialog){
    const heading=document.getElementById('aoiMoveWindow'),grip=document.getElementById('aoiResizeWindow');
    const expand=document.getElementById('aoiMaximize');
    let restore=null;
    const margin=8;
    function place(x,y,width,height){
      const availableW=root.innerWidth-margin*2,availableH=root.innerHeight-margin*2;
      const w=clamp(width,Math.min(360,availableW),availableW),h=clamp(height,Math.min(330,availableH),availableH);
      Object.assign(dialog.style,{margin:'0',inset:'auto',left:clamp(x,margin,root.innerWidth-w-margin)+'px',
        top:clamp(y,margin,root.innerHeight-h-margin)+'px',width:w+'px',height:h+'px'});
    }
    function fit(){
      if(!dialog.open)return;
      if(restore)place(margin,margin,root.innerWidth,root.innerHeight);
      else if(dialog.style.width){const b=dialog.getBoundingClientRect();place(b.x,b.y,b.width,b.height);}
    }
    function toggle(){
      const maximize=!restore;
      if(maximize){restore=dialog.getBoundingClientRect();fit();}
      else {place(restore.x,restore.y,restore.width,restore.height);restore=null;}
      expand.setAttribute('aria-pressed',String(maximize));grip.disabled=maximize;
      const label=maximize?'Ripristina dimensioni finestra':'Espandi finestra';
      expand.title=label;expand.setAttribute('aria-label',label);
      expand.querySelector('use').setAttribute('href',maximize?'#mv-restore':'#mv-full');
    }
    expand.onclick=toggle;heading.ondblclick=toggle;
    for(const handle of [heading,grip]){
      let drag=null;
      function change(b,dx,dy){
        if(handle===heading)place(b.x+dx,b.y+dy,b.width,b.height);
        else place(b.x,b.y,Math.min(root.innerWidth-b.x-margin,b.width+dx),Math.min(root.innerHeight-b.y-margin,b.height+dy));
      }
      handle.onpointerdown=e=>{
        if(restore || !e.isPrimary || e.button!==0)return;
        drag={id:e.pointerId,x:e.clientX,y:e.clientY,box:dialog.getBoundingClientRect()};
        handle.setPointerCapture(e.pointerId);
      };
      handle.onpointermove=e=>{if(drag?.id===e.pointerId)change(drag.box,e.clientX-drag.x,e.clientY-drag.y);};
      handle.onlostpointercapture=()=>{drag=null;};
      handle.onkeydown=e=>{
        const offset={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-16],ArrowDown:[0,16]}[e.key];
        if(!restore && offset){e.preventDefault();change(dialog.getBoundingClientRect(),...offset);}
      };
    }
    root.addEventListener('resize',fit);
    return fit;
  }
  root.MetricsAoiWorkspace={contains,transform,setupWindow};
})(globalThis);
