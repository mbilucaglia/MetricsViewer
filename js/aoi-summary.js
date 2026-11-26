(function(root){
  'use strict';
  const $=id=>document.getElementById(id);
  const panel=$('aoiSummary'),popup=$('aoiPreview');
  const media=root.MetricsAoiEditor, model=root.MetricsAoiTrack;
  let lifetime=new AbortController(), filename='';
  function reset(){
    lifetime.abort();lifetime=new AbortController();
    if(popup.open)popup.close();
    panel.replaceChildren();panel.hidden=true;
  }
  $('aoiPreviewClose').onclick=()=>popup.close();
  $('aoiDownload').onclick=()=>{
    const a=document.createElement('a');
    a.href=$('aoiPreviewCanvas').toDataURL('image/png');a.download=filename+'.png';a.click();
  };
  function show(canvas,caption){
    const target=$('aoiPreviewCanvas');target.width=canvas.width;target.height=canvas.height;
    target.getContext('2d').drawImage(canvas,0,0);
    $('aoiPreviewCaption').textContent=caption;
    filename=caption.replace(/[^\p{L}\p{N}.-]+/gu,'_').slice(0,150);
    popup.showModal();
  }
  async function extract(epoch,area,index,event,signal){
    const segment=model.segmentAt(area,event.t);
    if(!segment)throw new Error('AOI fuori dall’intervallo annotato a questo istante.');
    const source=await root.MetricsVideo.exportSource(epoch);
    if(signal.aborted)throw new DOMException('Interrotto','AbortError');
    const video=document.createElement('video');video.muted=true;video.preload='auto';
    try {
      await media.waitEvent(video,'loadeddata',signal,()=>{video.src=source.url;video.load();});
      if(event.t>video.duration)throw new Error('Istante oltre la durata del video.');
      await media.seekFrame(video,event.t,signal);
      return media.capture(video,model.position(segment,event.t,area.smoothing),media.colorAt(index,area));
    }finally{video.removeAttribute('src');video.load();}
  }
  async function savedFrame(ref){
    const img=new Image();img.src=ref.png;
    await img.decode();
    const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
    canvas.getContext('2d').drawImage(img,0,0);return canvas;
  }
  function card(epoch,area,index,events,metric,section){
    const article=document.createElement('article'),title=document.createElement('strong');
    title.textContent=epoch+' · '+area.name;
    const select=document.createElement('select'),button=document.createElement('button'),note=document.createElement('small');
    select.setAttribute('aria-label','Fotogramma per '+title.textContent);
    button.type='button';button.className='aoi-thumb'; button.setAttribute('aria-label','Ingrandisci '+title.textContent);
    article.append(title,select,button,note);section.append(article);
    if(area.reference)select.add(new Option('Rappresentativo','manual'));
    events.forEach((e,i)=>select.add(new Option((e.method==='min'?'Minimo':'Massimo')+' · '+e.subject,String(i))));
    let request=null;
    const dispose=()=>request?.abort();
    lifetime.signal.addEventListener('abort',dispose,{once:true});
    async function render(){
      dispose();const owner=request=new AbortController();
      button.replaceChildren();button.disabled=true;button.hidden=true;
      if(!select.options.length){note.textContent='Scegli un frame rappresentativo nell’editor AOI.';select.hidden=true;return;}
      const manual=select.value==='manual',event=manual?area.reference:events[Number(select.value)];
      const detail=manual?'Rappresentativo':(event.method==='min'?'Minimo':'Massimo')+' · '+metric+' · '+event.subject+' · '+event.value.toLocaleString('it-IT');
      const caption=title.textContent+' · '+detail+' · '+event.t.toFixed(3)+' s';
      try {
        note.textContent='Caricamento…';
        const canvas=manual?await savedFrame(area.reference):await extract(epoch,area,index,event,owner.signal);
        if(owner.signal.aborted)return;
        button.append(canvas);button.hidden=false;button.disabled=false;
        note.textContent=detail+' · '+event.t.toFixed(3)+' s';
        button.onclick=()=>show(canvas,caption);
      }catch(error){if(!owner.signal.aborted)note.textContent=detail+' · '+event.t.toFixed(3)+' s · '+error.message;}
    }
    select.onchange=render;render();
  }
  document.addEventListener('metrics-invalidated',reset);
  document.addEventListener('metrics-ready',({detail})=>{
    reset();
    if(detail.mode!=='summary')return;
    const section=document.createElement('div');section.className='aoi-cards';
    for(const epoch of detail.analysisInput.epochs){
      const events=(detail.analysisInput.events||[]).filter(e=>e.epoch===epoch);
      root.MetricsVideo.areas(epoch).forEach((area,i)=>card(epoch,area,i,events,detail.metric,section));
    }
    if(!section.childElementCount)return;
    const title=document.createElement('h3');title.textContent='Fotogrammi AOI';
    panel.append(title,section);panel.hidden=false;
  });
})(globalThis);
