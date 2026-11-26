(function (root) {
  'use strict';
  const $ = id => document.getElementById(id);
  const model = root.MetricsAoiTrack;
  const colors = ['#52efde','#ffca55','#fd96d1','#a2c2ff','#b3f478'];
  const colorIndex=(area,i)=>Number.isSafeInteger(area?.colorIndex) && area.colorIndex>=0 ? area.colorIndex : i;
  const colorAt=(i,area)=>colors[colorIndex(area,i)%colors.length];
  const clamp = (n,min,max) => Math.min(max,Math.max(min,n));

  // Simplify a closed stroke in screen pixels so its editable vertices follow the drawn line.
  function strokePolygon(stroke,width,height){
    if(stroke.length<3)return [];
    const points=[...stroke,stroke[0]],keep=new Set([0]),ranges=[[0,points.length-1]];
    while(ranges.length){
      const [first,last]=ranges.pop(),a=points[first],b=points[last];
      const dx=(b.x-a.x)*width,dy=(b.y-a.y)*height,len=dx*dx+dy*dy;
      let split=-1,best=1.5**2;
      for(let i=first+1;i<last;i++){
        const x=(points[i].x-a.x)*width,y=(points[i].y-a.y)*height;
        const u=len?clamp((x*dx+y*dy)/len,0,1):0,d=(x-u*dx)**2+(y-u*dy)**2;
        if(d>best){best=d;split=i;}
      }
      if(split>=0){keep.add(split);ranges.push([first,split],[split,last]);}
    }
    return [...keep].sort((a,b)=>a-b).map(i=>points[i]);
  }

  function setupZoom(){
    const viewport=$('aoiViewport'),plane=$('aoiPlane'),slider=$('aoiZoom'),hand=$('aoiPan');
    let pan=null;
    function setPanning(enabled){
      if(pan && viewport.hasPointerCapture(pan.id))viewport.releasePointerCapture(pan.id);
      pan=null;
      viewport.classList.toggle('is-panning',enabled);hand.setAttribute('aria-pressed',String(enabled));
    }
    function zoom(value){
      const cx=(viewport.scrollLeft+viewport.clientWidth/2)/(plane.offsetWidth||1);
      const cy=(viewport.scrollTop+viewport.clientHeight/2)/(plane.offsetHeight||1);
      plane.style.width=plane.style.height=value+'%';
      viewport.scrollLeft=cx*plane.offsetWidth-viewport.clientWidth/2;
      viewport.scrollTop=cy*plane.offsetHeight-viewport.clientHeight/2;
      slider.value=value;$('aoiZoomLevel').value=value+'%';
      hand.disabled=$('aoiZoomReset').disabled=value===100;
      if(value===100)setPanning(false);
    }
    slider.oninput=()=>zoom(slider.valueAsNumber);
    $('aoiZoomReset').onclick=()=>zoom(100);
    hand.onclick=()=>setPanning(hand.getAttribute('aria-pressed')!=='true');
    viewport.addEventListener('pointerdown',e=>{
      if(hand.getAttribute('aria-pressed')!=='true' || e.target===viewport || e.button!==0 || !e.isPrimary)return;
      e.preventDefault();e.stopPropagation();viewport.setPointerCapture(e.pointerId);
      pan={id:e.pointerId,x:e.clientX,y:e.clientY,left:viewport.scrollLeft,top:viewport.scrollTop};
    },true);
    viewport.addEventListener('pointermove',e=>{
      if(pan?.id!==e.pointerId)return;
      viewport.scrollLeft=pan.left+pan.x-e.clientX;viewport.scrollTop=pan.top+pan.y-e.clientY;
    });
    viewport.addEventListener('lostpointercapture',e=>{if(pan?.id===e.pointerId)pan=null;});
    return {reset:()=>zoom(100),stopPan:()=>setPanning(false)};
  }

  function nearbyEdge(points,p,bounds,radius){
    let closest=null;
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      const dx=(b.x-a.x)*bounds.width,dy=(b.y-a.y)*bounds.height;
      const px=(p.x-a.x)*bounds.width,py=(p.y-a.y)*bounds.height;
      const fraction=(dx*px+dy*py)/(dx*dx+dy*dy);
      if(!(fraction>0 && fraction<1))continue;
      const distance=Math.hypot(px-fraction*dx,py-fraction*dy);
      if(distance<=radius && (!closest || distance<closest.distance))closest={edge:i,fraction,distance};
    }
    return closest;
  }

  function fitSurface(surface, video) {
    if (!video.videoWidth || !video.clientWidth) return;
    const scale = Math.min(video.clientWidth/video.videoWidth,video.clientHeight/video.videoHeight);
    const w=video.videoWidth*scale, h=video.videoHeight*scale;
    Object.assign(surface.style,{left:(video.offsetLeft+(video.clientWidth-w)/2)+'px',
      top:(video.offsetTop+(video.clientHeight-h)/2)+'px',width:w+'px',height:h+'px'});
  }
  function drawBoxes(surface, areas, time, draft, editing, transform) {
    let count=0;
    function draw(rect,label,color,handles=false,open=false) {
      const points=rect.points, type=points?'aoi-polygon':rect.shape==='ellipse'?'aoi-box aoi-ellipse':'aoi-box';
      let box=surface.children[count];
      count++;
      if (box?.className!==type) {
        const old=box;
        box=document.createElement('div'); box.className=type;
        box.append(document.createElement('span'));
        if(points) {
          const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
          svg.setAttribute('viewBox','0 0 1 1');svg.setAttribute('preserveAspectRatio','none');
          svg.append(document.createElementNS(ns,'polyline'));box.prepend(svg);
        }
        if(old)old.replaceWith(box);else surface.append(box);
      }
      if(points) {
        box.style.color=color;
        const line=box.firstChild.firstChild,tag=box.children[1];
        const path=open?points:[...points,points[0]];
        line.setAttribute('points',path.map(p=>p.x+','+p.y).join(' '));
        tag.textContent=label;tag.style.left=points[0].x*100+'%';tag.style.top=points[0].y*100+'%';
        const num=handles?points.length:0;
        while(box.children.length>2+num)box.lastChild.remove();
        for(let i=0;i<num;i++) {
          let handle=box.children[2+i];
          if(!handle){handle=document.createElement('i');handle.className='aoi-vertex';box.append(handle);}
          handle.style.left=points[i].x*100+'%';handle.style.top=points[i].y*100+'%';
          handle.classList.toggle('is-selected',i===editing.selected);
        }
        return;
      }
      Object.assign(box.style,{left:rect.x*100+'%',top:rect.y*100+'%',width:rect.w*100+'%',height:rect.h*100+'%',color});
      box.firstChild.textContent=label;
    }
    areas.forEach((area,i) => {
      if(editing?.area===area)return;
      const segment=model.segmentAt(area,time);
      if (segment) draw(transform?.area===area?transform.rect:model.position(segment,time,area.smoothing),area.name,colorAt(i,area));
    });
    if (draft) draw(draft,'','#fff',false,!!draft.points);
    if(editing?.points.length)draw({points:editing.points},'',editing.color,true,!editing.area);
    while (surface.children.length>count) surface.lastChild.remove();
  }
  function grayReader(video) {
    const canvas=document.createElement('canvas'), scale=Math.min(1,420/Math.max(video.videoWidth,video.videoHeight));
    canvas.width=Math.max(1,Math.round(video.videoWidth*scale)); canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const pixels=new Uint8Array(canvas.width*canvas.height);
    return {width:canvas.width,height:canvas.height,read(){
      ctx.drawImage(video,0,0,canvas.width,canvas.height);
      const rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      for(let i=0;i<pixels.length;i++) pixels[i]=(rgba[4*i]*77+rgba[4*i+1]*150+rgba[4*i+2]*29)>>8;
      return pixels;
    }};
  }
  function waitEvent(element,name,signal,action) {
    return new Promise((resolve,reject) => {
      const cleanup=() => {
        clearTimeout(timer);
        element.removeEventListener(name,done); element.removeEventListener('error',fail);
        signal.removeEventListener('abort',cancel);
      };
      const done=()=>{cleanup();resolve();};
      const fail=()=>{cleanup();reject(new Error('Impossibile leggere il fotogramma del video.'));};
      const cancel=()=>{cleanup();reject(new DOMException('Interrotto','AbortError'));};
      const timer=setTimeout(fail,15000);
      element.addEventListener(name,done); element.addEventListener('error',fail);
      signal.addEventListener('abort',cancel,{once:true});
      if (signal.aborted) {cancel();return;}
      try {action();} catch (error) {cleanup();reject(error);}
    });
  }
  async function seekFrame(video,t,signal) {
    if (Math.abs(video.currentTime-t)<0.000001 && !video.seeking && video.readyState>=2) return;
    await waitEvent(video,'seeked',signal,()=>{video.currentTime=t;});
  }
  function* trackingSteps(start,limit,duration,times,hasNext){
    if(times){
      const {frameAt}=root.MetricsFramePlayer;
      for(let i=frameAt(times,start);i<times.length;i++){
        const t=times[i];
        if(t<=start+0.00001)continue;
        if(t>=duration || (hasNext && t>=limit-0.00001))break;
        // Decode inside the display interval, away from rounded seek boundaries.
        const end=Math.min(times[i+1]??duration,limit);
        yield {t,seek:t+(end-t)/2};
      }
    }else{
      for(let step=1;;step++){
        const t=Math.min(start+step*model.trackingInterval,limit);
        if(t-start<0.00002 || (hasNext && t>=limit-0.00001))break;
        yield {t,seek:t};
        if(t>=limit)break;
      }
    }
  }
  function capture(video,rect,color,maxWidth=1280) {
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,maxWidth/Math.max(video.videoWidth,video.videoHeight));
    const w=canvas.width=Math.max(1,Math.round(video.videoWidth*scale));
    const h=canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
    const ctx=canvas.getContext('2d');
    ctx.drawImage(video,0,0,w,h);
    ctx.beginPath();
    if(rect.points){
      const [first,...rest]=rect.points;
      ctx.moveTo(first.x*w,first.y*h);
      for(const p of rest)ctx.lineTo(p.x*w,p.y*h);
      ctx.closePath();
    }else if(rect.shape==='ellipse'){
      ctx.ellipse((rect.x+rect.w/2)*w,(rect.y+rect.h/2)*h,rect.w*w/2,rect.h*h/2,0,0,2*Math.PI);
    }else ctx.rect(rect.x*w,rect.y*h,rect.w*w,rect.h*h);
    ctx.strokeStyle='#111'; ctx.lineWidth=Math.max(3,w/300);ctx.stroke();
    ctx.strokeStyle=color; ctx.lineWidth=Math.max(2,w/550);ctx.stroke();
    return canvas;
  }

  function create(main,mainSeek,loadSource) {
    const dialog=$('aoiDialog'), video=$('aoiMovie'), surface=$('aoiSurface'), overlay=$('aoiMainOverlay');
    let source=null, areas=[], index=0, mode='', drag=null, session=null, job=null, animation=0, ready=false;
    let editing=null,trackingPreviewTime=null;
    let renaming=null;
    const removals=new WeakMap();
    function newArea(){
      const reserved=[...areas,...(removals.get(areas)||[]).map(entry=>entry.area)];
      const names=new Set(reserved.map(a=>a.name)),used=new Set(reserved.map(colorIndex));
      let n=areas.length+1,slot=0;
      while(names.has('AOI '+n))n++;
      while(used.has(slot))slot++;
      return {name:'AOI '+n,colorIndex:slot,segments:[]};
    }
    const zoom=setupZoom();
    const workspace=root.MetricsAoiWorkspace;
    const fitWindow=workspace.setupWindow(dialog);
    const drawingTools={new:'aoiNew',polygon:'aoiNewPolygon',ellipse:'aoiNewEllipse',freehand:'aoiNewFreehand',
      correct:'aoiCorrect','ellipse-edit':'aoiCorrect'};
    const current=()=>areas[index];
    const message=text=>{$('aoiStatus').textContent=text;};
    const player=root.MetricsFramePlayer.connect('aoi',video,{loadSource,seek:navigate,message,beforePlay:cancelDraw});
    function paintMain(t=main.currentTime) {
      if (source && areas.length) drawBoxes(overlay,areas,t);
      else if (overlay.childElementCount) overlay.replaceChildren();
    }
    const observer=new ResizeObserver(()=>{fitSurface(overlay,main);fitSurface(surface,video);});
    observer.observe(main); observer.observe(video);
    main.addEventListener('loadedmetadata',()=>fitSurface(overlay,main));
    function paint() {
      if (!dialog.open) return;
      const transforming=drag?.kind==='transform'?drag:null;
      drawBoxes($('aoiOutlines'),areas,job && trackingPreviewTime!==null?trackingPreviewTime:video.currentTime,transforming?null:drag?.rect,editing,transforming);
      $('aoiSeek').value=video.currentTime;
      if (document.activeElement!==$('aoiTime')) $('aoiTime').value=video.currentTime.toFixed(3);
      player.sync(ready && !job,ready && !job && !mode);
      const hasBox=current() && model.segmentAt(current(),video.currentTime);
      const select=ready && video.paused && !job && !mode && !video.seeking;
      surface.classList.toggle('is-selectable',select);
      const selection=$('aoiSelection');
      selection.hidden=!(select && hasBox);
      if(!selection.hidden){
        const box=transforming?.rect ?? model.position(hasBox,video.currentTime,current().smoothing);
        Object.assign(selection.style,{left:box.x*100+'%',top:box.y*100+'%',width:box.w*100+'%',height:box.h*100+'%'});
      }
      $('aoiFollow').disabled=!ready || !!job || !!mode || !hasBox || video.seeking || video.currentTime>=video.duration;
      $('aoiReference').disabled=!ready || !!job || !!mode || !hasBox || video.seeking;
    }
    function controls() {
      const locked=!ready || !!job;
      const busy=locked || !!mode || !!drag;
      $('aoiRename').disabled=$('aoiDelete').disabled=busy || !current();
      $('aoiTrackingMode').disabled=$('aoiSmoothing').disabled=busy || !current();
      const last=removals.get(areas)?.at(-1);
      $('aoiUndoDelete').hidden=!last;
      $('aoiUndoDelete').disabled=busy || !last;
      $('aoiUndoDelete').title=last?'Ripristina «'+last.area.name+'»':'';
      for(const id of ['aoiNew','aoiNewPolygon','aoiNewEllipse','aoiNewFreehand','aoiSeek','aoiTime']) $(id).disabled=locked;
      for(const id of ['aoiCorrect','aoiSelect','aoiName','aoiKeys']) $(id).disabled=locked || !current();
      $('aoiStop').hidden=!job; $('aoiFollow').hidden=!!job;
      surface.classList.toggle('is-drawing',!!mode);
      const active=drawingTools[mode]||'aoiPointer';
      for(const id of ['aoiPointer',...new Set(Object.values(drawingTools))])
        $(id).setAttribute('aria-pressed',String(id===active));
      $('aoiPointer').disabled=locked;
      $('aoiPolygonTools').hidden=!editing;
      if(editing){
        const label=editing.area?'Salva fotogramma chiave':'Chiudi poligono';
        $('aoiCommitPolygon').title=label;$('aoiCommitPolygon').setAttribute('aria-label',label);
        $('aoiCommitPolygon').disabled=editing.points.length<3;
        $('aoiUndoVertex').hidden=!!editing.area;
        $('aoiUndoVertex').disabled=!editing.points.length;
        $('aoiRemoveVertex').hidden=!editing.area;
        $('aoiRemoveVertex').disabled=editing.selected<0 || editing.points.length<=3;
      }
      paint();
    }
    function lists() {
      if(renaming && renaming!==current())endRename(true);
      showSmoothing();
      const frequency=$('aoiTrackingMode'),value=current()?.trackingMode??'sampled';
      if(frequency.value!==value){
        frequency.value=value;
        frequency.dispatchEvent(new Event('change',{bubbles:true}));
      }
      $('aoiSelect').replaceChildren(...areas.map((a,i)=>new Option(a.name,String(i))));
      $('aoiSelect').value=String(index);
      const frames=current()?.segments.flatMap(s=>s.frames.filter(f=>f.key))||[];
      $('aoiKeys').replaceChildren(new Option('Vai al fotogramma…',''),...frames.map(f=>new Option(f.t.toFixed(3)+' s',String(f.t))));
      controls();
    }
    function cancelDraw() {mode='';drag=null;editing=null;controls();}
    function setSource(next,nextAreas) {
      if(areas!==nextAreas && renaming)endRename(true);
      if(source!==next && dialog.open) {session?.abort(); dialog.close();}
      source=next; areas=nextAreas; $('openAoi').hidden=!source;
      if (!source) overlay.replaceChildren();
    }
    $('openAoi').onclick=async()=>{
      if (!source || dialog.open) return;
      main.pause();
      const start=main.currentTime, owner=session=new AbortController();
      player.setSource(source);
      index=0; mode=''; drag=null; editing=null; ready=false;
      $('aoiSource').textContent=source.name; dialog.showModal(); fitWindow();zoom.reset(); lists(); message('Caricamento video…');
      try {
        const item=await loadSource();
        if (owner.signal.aborted) return;
        await waitEvent(video,'loadeddata',owner.signal,()=>{video.src=item.url;video.load();});
        await seekFrame(video,clamp(start,0,video.duration),owner.signal);
        if(owner.signal.aborted) return;
        ready=true; $('aoiTime').max=$('aoiSeek').max=video.duration;
        fitSurface(surface,video); lists();message(areas.length?'Trascina un’area per spostarla o un angolo per ridimensionarla.':'Scegli una forma per disegnarla sul video.');
      } catch(error) {if(!owner.signal.aborted) message(error.message);}
    };
    $('aoiClose').onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>{
      if(renaming)endRename(true);
      const sync=ready && !session?.signal.aborted, t=video.currentTime;
      player.setSource(null);
      job?.abort(); job=null; session?.abort(); ready=false; mode=''; drag=null; editing=null;
      video.pause();video.removeAttribute('src');video.load();
      if(sync)mainSeek(t);
      paintMain();
    });
    function tick(){paint();if(!video.paused && dialog.open)animation=requestAnimationFrame(tick);}
    video.addEventListener('play',()=>{cancelAnimationFrame(animation);tick();});
    for(const name of ['pause','timeupdate','seeked','seeking','ended'])video.addEventListener(name,paint);
    function navigate(t) {
      if (!ready || job || !Number.isFinite(t)) return;
      cancelDraw(); video.pause(); video.currentTime=clamp(t,0,video.duration);
    }
    $('aoiSeek').oninput=e=>navigate(Number(e.target.value));
    $('aoiTime').onchange=e=>navigate(e.target.valueAsNumber);
    $('aoiKeys').onchange=e=>{if(e.target.value!=='')navigate(Number(e.target.value));e.target.value='';};
    $('aoiSelect').onchange=e=>{index=Number(e.target.value);cancelDraw();lists();message('');};
    $('aoiTrackingMode').onchange=e=>{
      if(current() && !e.target.disabled && (current().trackingMode??'sampled')!==e.target.value)
        current().trackingMode=e.target.value;
    };
    function showSmoothing(){
      const level=current()?.smoothing??0,label=['Nessuna','Leggera','Forte'][level];
      $('aoiSmoothing').value=level;
      $('aoiSmoothing').setAttribute('aria-valuetext',label);
      $('aoiSmoothingValue').value=label;
    }
    $('aoiSmoothing').oninput=e=>{
      if(!current() || job || mode || drag)return;
      current().smoothing=e.target.valueAsNumber;
      showSmoothing();paint();paintMain();
    };
    const nameField=$('aoiName');
    function startRename(){
      if(!current() || $('aoiRename').disabled)return;
      renaming=current();nameField.value=renaming.name;
      $('aoiAreaPicker').hidden=true;nameField.hidden=false;
      nameField.focus();nameField.select();
    }
    function endRename(save){
      const area=renaming;
      if(!area)return;
      renaming=null;
      const name=nameField.value.trim();
      if(save && name && name!==area.name){
        area.name=name;
        const option=$('aoiSelect').options[areas.indexOf(area)];
        if(option)option.textContent=name;
        paint();paintMain();message('AOI rinominata in «'+name+'».');
      }
      nameField.hidden=true;$('aoiAreaPicker').hidden=false;
    }
    $('aoiRename').onclick=startRename;
    nameField.onblur=()=>endRename(true);
    nameField.onkeydown=e=>{
      if(e.key!=='Enter' && e.key!=='Escape')return;
      e.preventDefault();e.stopPropagation();endRename(e.key==='Enter');$('aoiRename').focus();
    };
    $('aoiDelete').onclick=()=>{
      if($('aoiDelete').disabled || drag || !current())return;
      video.pause();
      // Capture the palette assignments of pre-existing projects before shifting indices.
      areas.forEach((a,i)=>{a.colorIndex=colorIndex(a,i);});
      const [area]=areas.splice(index,1);
      if(!removals.has(areas))removals.set(areas,[]);
      removals.get(areas).push({area,index});
      index=Math.max(0,Math.min(index,areas.length-1));
      lists();paintMain();message('AOI «'+area.name+'» eliminata.');$('aoiUndoDelete').focus();
    };
    $('aoiUndoDelete').onclick=()=>{
      if($('aoiUndoDelete').disabled || drag)return;
      const entry=removals.get(areas)?.pop();
      if(!entry)return;
      video.pause();index=Math.min(entry.index,areas.length);
      areas.splice(index,0,entry.area);
      lists();paintMain();message('AOI «'+entry.area.name+'» ripristinata.');$('aoiRename').focus();
    };
    dialog.addEventListener('keydown',e=>{
      if(e.key==='F2' && !e.defaultPrevented && !renaming && !$('aoiRename').disabled){
        e.preventDefault();startRename();
      }
    });
    function beginDraw(kind) {
      zoom.stopPan();
      video.pause();mode=kind;drag=null;editing=null;
      const area=kind==='correct'?current():null;
      if(kind==='polygon' || area?.segments[0].frames[0].points) {
        let points=[];
        if(area){
          const t=video.currentTime,s=model.segmentAt(area,t);
          // Outside annotated intervals start from the nearest known contour.
          const nearest=s?model.position(s,t,area.smoothing):area.segments.flatMap(part=>[part.frames[0],part.frames.at(-1)])
            .reduce((a,b)=>Math.abs(a.t-t)<=Math.abs(b.t-t)?a:b);
          points=nearest.points.map(p=>({...p}));
        }
        editing={area,points,selected:-1,color:colorAt(index,area||newArea())};
        message(area?'Clicca un lato per aggiungere un vertice. Seleziona un vertice per spostarlo o rimuoverlo.':'Clicca lungo il contorno. Per chiuderlo, clicca il primo vertice o premi «Chiudi poligono».');
        controls();return;
      }
      if(area?.segments[0].frames[0].shape==='ellipse')mode='ellipse-edit';
      controls();
      if(mode==='freehand')message('Tieni premuto e traccia il contorno. Rilascia per chiudere l’area.');
      else message(mode.startsWith('ellipse')?'Trascina da un angolo a quello opposto per delimitare l’ellisse.':'Trascina sul fotogramma per disegnare il rettangolo.');
    }
    $('aoiNew').onclick=()=>beginDraw('new');
    $('aoiPointer').onclick=()=>{zoom.stopPan();cancelDraw();message('');};
    $('aoiNewPolygon').onclick=()=>beginDraw('polygon');
    $('aoiNewEllipse').onclick=()=>beginDraw('ellipse');
    $('aoiNewFreehand').onclick=()=>beginDraw('freehand');
    $('aoiCorrect').onclick=()=>beginDraw('correct');
    function commitPolygon(){
      if(!editing || video.seeking)return;
      if(!model.simplePolygon(editing.points)) {
        message('Disegna un contorno con almeno tre vertici distinti e lati che non si incrociano.');return;
      }
      if(!editing.area){index=areas.length;areas.push(newArea());}
      model.addKey(current(),video.currentTime,model.polygon(editing.points));
      cancelDraw();lists();paintMain();message('Fotogramma chiave salvato.');
    }
    $('aoiCommitPolygon').onclick=commitPolygon;
    $('aoiUndoVertex').onclick=()=>{editing.points.pop();controls();};
    function removeVertex(){
      if(!editing?.area || editing.selected<0 || editing.points.length<=3 || drag)return;
      editing.points=model.withSlots(editing.points);
      editing.points.splice(editing.selected,1);editing.selected=-1;controls();
    }
    $('aoiRemoveVertex').onclick=removeVertex;
    surface.onkeydown=e=>{
      if(editing?.area && (e.key==='Delete' || e.key==='Backspace')){
        e.preventDefault();removeVertex();
      }
    };
    $('aoiCancelPolygon').onclick=()=>{cancelDraw();message('');};
    dialog.addEventListener('cancel',e=>{if(mode || drag){e.preventDefault();cancelDraw();message('');}});
    function point(e) {
      const bounds=surface.getBoundingClientRect();
      return {x:clamp((e.clientX-bounds.left)/bounds.width,0,1),y:clamp((e.clientY-bounds.top)/bounds.height,0,1)};
    }
    function hitArea(p){
      for(let i=areas.length-1;i>=0;i--){
        const segment=model.segmentAt(areas[i],video.currentTime);
        if(segment && workspace.contains(model.position(segment,video.currentTime,areas[i].smoothing),p))return i;
      }
      return -1;
    }
    function beginTransform(e){
      if(!video.paused || job || !ready)return;
      const start=point(e),corner=e.target.dataset.corner;
      const selected=corner?index:hitArea(start);
      if(selected<0)return;
      index=selected;lists();
      const area=current(),t=video.currentTime,segment=model.segmentAt(area,t);
      const original=model.position(segment,t,area.smoothing);
      e.preventDefault();surface.focus({preventScroll:true});surface.setPointerCapture(e.pointerId);
      drag={kind:'transform',id:e.pointerId,area,t,start,corner,original,rect:original,moved:false};
    }
    surface.ondblclick=e=>{
      if(mode || job || !ready || !video.paused || hitArea(point(e))!==index)return;
      if(current()?.segments[0].frames[0].points)beginDraw('correct');
    };
    surface.onpointerdown=e=>{
      if(video.seeking || drag || !e.isPrimary || e.button!==0)return;
      if(!mode){beginTransform(e);return;}
      if(editing) {
        e.preventDefault();
        const p=point(e),bounds=surface.getBoundingClientRect();
        const radius=e.pointerType==='touch'?16:9;
        let nearest=-1,distance=radius;
        editing.points.forEach((v,i)=>{
          const d=Math.hypot((v.x-p.x)*bounds.width,(v.y-p.y)*bounds.height);
          if(d<=distance){nearest=i;distance=d;}
        });
        if(editing.area) {
          surface.focus({preventScroll:true});
          if(nearest<0){
            const hit=nearbyEdge(editing.points,p,bounds,radius);
            const inserted=hit && model.insertOnEdge(editing.points,hit.edge,hit.fraction);
            if(inserted){editing.points=inserted.points;nearest=inserted.index;}
          }
          editing.selected=nearest;controls();
          if(nearest>=0){
            surface.setPointerCapture(e.pointerId);
            drag={id:e.pointerId,vertex:nearest,original:editing.points[nearest],start:p};
          }
        }else if(nearest===0 && editing.points.length>=3)commitPolygon();
        else if(nearest<0){editing.points.push(p);controls();}
        return;
      }
      e.preventDefault();surface.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,start:point(e),rect:null};
      if(mode==='freehand')drag.stroke=[drag.start];
    };
    surface.onpointermove=e=>{
      if(!drag){
        surface.style.cursor=!mode && !job && ready && video.paused && hitArea(point(e))>=0?'move':'';
        return;
      }
      if(drag.id!==e.pointerId)return;
      if(drag.kind==='transform'){
        const p=point(e),dx=p.x-drag.start.x,dy=p.y-drag.start.y;
        if(!drag.moved && Math.hypot(dx*surface.clientWidth,dy*surface.clientHeight)<2)return;
        drag.moved=true;
        drag.rect=workspace.transform(drag.original,drag.corner,dx,dy,surface.clientWidth,surface.clientHeight);
        paint();return;
      }
      if(editing){
        const p=point(e);
        editing.points[drag.vertex]={...drag.original,x:clamp(drag.original.x+(p.x-drag.start.x),0,1),
          y:clamp(drag.original.y+(p.y-drag.start.y),0,1)};
        paint();return;
      }
      const p=point(e), a=drag.start;
      if(drag.stroke){
        const bounds=surface.getBoundingClientRect(),samples=e.getCoalescedEvents?.()||[];
        for(const sample of samples.length?samples:[e]){
          const v=point(sample),prev=drag.stroke.at(-1);
          if(Math.hypot((v.x-prev.x)*bounds.width,(v.y-prev.y)*bounds.height)>=2)drag.stroke.push(v);
        }
        drag.rect={points:drag.stroke};paint();return;
      }
      drag.rect={x:Math.min(a.x,p.x),y:Math.min(a.y,p.y),w:Math.abs(a.x-p.x),h:Math.abs(a.y-p.y)};
      if(mode.startsWith('ellipse'))drag.rect.shape='ellipse';
      paint();
    };
    surface.onpointercancel=()=>{if(editing && drag)editing.points[drag.vertex]=drag.original;drag=null;paint();};
    surface.onpointerup=e=>{
      if(!drag || drag.id!==e.pointerId)return;
      surface.onpointermove(e);
      if(drag.kind==='transform'){
        const change=drag;drag=null;
        if(change.moved && change.area===current() && Math.abs(change.t-video.currentTime)<0.00001){
          model.addKey(change.area,change.t,change.rect);
          lists();paintMain();message('Fotogramma chiave salvato.');
        }else paint();
        return;
      }
      if(editing){drag=null;return;}
      let rect=drag.rect;
      if(drag.stroke){
        const points=strokePolygon(drag.stroke,surface.clientWidth,surface.clientHeight);
        if(!model.simplePolygon(points)){drag=null;paint();message('Ritraccia un contorno chiuso con lati che non si incrociano.');return;}
        rect=model.polygon(points);
      }
      drag=null;
      if(rect.w*surface.clientWidth<4 || rect.h*surface.clientHeight<4){paint();message('Disegna un’area più grande.');return;}
      if(['new','ellipse','freehand'].includes(mode)){index=areas.length;areas.push(newArea());}
      model.addKey(current(),video.currentTime,rect);
      mode=''; lists();paintMain();message('Area salvata. Trascinala per spostarla o usa le maniglie agli angoli.');
    };
    $('aoiReference').onclick=()=>{
      video.pause();
      const area=current(),t=video.currentTime,segment=model.segmentAt(area,t);
      if(!segment)return;
      try {
        const png=capture(video,model.position(segment,t,area.smoothing),colorAt(index,area)).toDataURL('image/png');
        area.reference={t,png};message('Fotogramma salvato per il riepilogo a '+t.toFixed(3)+' s.');
      }catch(error){message('Fotogramma non disponibile. '+error.message);}
    };
    $('aoiStop').onclick=()=>job?.abort();
    $('aoiFollow').onclick=async()=>{
      const area=current(), start=video.currentTime, segment=model.segmentAt(area,start);
      if(job || !segment || video.seeking)return;
      video.pause();
      const controller=job=new AbortController();
      trackingPreviewTime=null;
      controls(); message('Tracking in corso…');
      try {
        let times=null;
        if(area.trackingMode==='frames'){
          message('Lettura dei tempi dei fotogrammi…');
          try{times=await root.MetricsFramePlayer.getIndex(source,loadSource,controller.signal);}
          catch(error){throw new Error('Tracking per fotogramma non disponibile. '+error.message);}
          controller.signal.throwIfAborted();
          message('Tracking in corso…');
        }
        const reader=grayReader(video),initial=model.position(segment,start,area.smoothing);
        if(initial.points && !model.simplePolygon(initial.points)){
          message('Correggi i vertici su questo fotogramma prima di avviare il tracking.');return;
        }
        const follow=model.tracker(reader.read(),reader.width,reader.height,initial);
        if(!follow){message('L’AOI contiene pochi dettagli. Prova a includere un bordo riconoscibile.');return;}
        const anchor=model.addKey(area,start,initial), pos=area.segments.indexOf(anchor);
        const firstLater=anchor.frames.findIndex(f=>f.t>start+0.00001);
        let tail=null;
        if(firstLater>=0) {
          tail={frames:anchor.frames.splice(firstLater),closed:anchor.closed};
          area.segments.splice(pos+1,0,tail);
        }
        anchor.closed=true;
        const next=area.segments[pos+1], limit=next?Math.min(next.frames[0].t,video.duration):video.duration;
        for(const {t,seek} of trackingSteps(start,limit,video.duration,times,!!next)){
          await seekFrame(video,seek,controller.signal);
          if(controller.signal.aborted)throw new DOMException('Interrotto','AbortError');
          const rect=follow(reader.read());
          if(!rect){message('Oggetto perso a '+t.toFixed(3)+' s. Usa «Correggi qui» per riprenderlo.');return;}
          anchor.frames.push({t,...rect,key:false});
          trackingPreviewTime=t;
          paint();
        }
        if(tail){
          for(const frame of tail.frames)anchor.frames.push(frame);
          anchor.closed=tail.closed;area.segments.splice(pos+1,1);
        }else if(times && !next && limit-anchor.frames.at(-1).t>0.00001){
          // Hold the final image through its display interval.
          anchor.frames.push({...anchor.frames.at(-1),t:limit,key:false});
        }
        message('Tracking completato.');
      } catch(error) {
        if(dialog.open && job===controller)message(controller.signal.aborted?'Tracking fermato.':error.message);
      } finally {
        if(job===controller){job=null;trackingPreviewTime=null;lists();paintMain();}
      }
    };
    return {setSource,paintMain};
  }
  root.MetricsAoiEditor={create,seekFrame,waitEvent,capture,colorAt,fitSurface};
})(globalThis);
