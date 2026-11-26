(function(root){
  'use strict';
  function create(movie,seek,loadSource){
    const $=id=>document.getElementById(id),et=root.MetricsEyeTracking;
    const panel=$('etReplay'),overlay=$('etOverlay'),rows=$('etRows'),legend=$('etLegend');
    const timeline=$('etTimeline');
    const outside='#697586',saccade='#bd8748',missing='#e3e5e9';
    let tracks=[],areas=[],source=null,duration=0,fallback=0,time=0;
    const canvas=document.createElement('canvas'),status=$('etViewStatus');
    let mode='points',frameTimes=null,indexJob=null,indexError='',lastHeatFrame=-1;
    const fit=()=>{root.MetricsAoiEditor.fitSurface(overlay,movie);lastHeatFrame=-1;paint(time);};
    new ResizeObserver(fit).observe(movie);
    function color(state){
      if(state==='outside')return outside;
      if(state==='saccade')return saccade;
      return root.MetricsAoiEditor.colorAt(state,areas[state]);
    }
    function key(label,ink){
      const entry=document.createElement('span'),chip=document.createElement('i');
      chip.style.backgroundColor=ink;entry.append(chip,document.createTextNode(label));legend.append(entry);
    }
    function seekTo(t){movie.pause();seek(Math.max(0,Math.min(duration,t)));}
    function showStatus(text){
      status.hidden=!text;
      if(status.textContent!==text)status.textContent=text;
    }
    function loadFrames(){
      if(indexJob || indexError || !source)return;
      const owner=source,job=root.MetricsFramePlayer.getIndex(owner,loadSource);
      indexJob=job;
      job.then(times=>{
        if(source===owner && indexJob===job)frameTimes=times;
      },error=>{
        if(source===owner && indexJob===job)indexError='Tempi dei fotogrammi non disponibili. '+error.message;
      }).finally(()=>{
        if(indexJob===job){indexJob=null;paint(time);}
      });
    }
    function drawHeat(t,kind){
      if(!frameTimes){
        canvas.width=1;
        showStatus(indexError || 'Lettura dei tempi dei fotogrammi…');loadFrames();return;
      }
      const frame=root.MetricsFramePlayer.frameAt(frameTimes,t);
      if(lastHeatFrame===frame)return;
      lastHeatFrame=frame;
      const start=frameTimes[frame],end=Math.min(frameTimes[frame+1]??duration,duration);
      const w=256,h=Math.max(1,Math.round(w*movie.videoHeight/movie.videoWidth));
      canvas.width=w;canvas.height=h;
      if(t<start || end<=start){showStatus('Nessun fotogramma disponibile.');lastHeatFrame=-1;return;}
      const density=new Float32Array(w*h),radius=w*Number($('etRadius').value)/100;
      const scale=-3.125/(radius*radius);
      let subjects=0,validSeconds=0,located=0;
      for(const item of tracks){
        const {points,valid}=et.frameSamples(item.et,start,end,kind);
        if(!valid)continue;
        subjects++;validSeconds+=valid;if(points.length)located++;
        for(const p of points){
          const cx=p.x*(w-1),cy=p.y*(h-1);
          for(let y=Math.max(0,Math.ceil(cy-radius));y<=Math.min(h-1,cy+radius);y++){
            const dy2=(y-cy)**2;
            for(let x=Math.max(0,Math.ceil(cx-radius));x<=Math.min(w-1,cx+radius);x++){
              const d=(x-cx)**2+dy2;
              if(d<=radius*radius)density[y*w+x]+=p.weight*Math.exp(d*scale);
            }
          }
        }
      }
      const ctx=canvas.getContext('2d'),image=ctx.createImageData(w,h);
      for(let i=0;i<density.length;i++)if(density[i]>0){
        const v=Math.min(1,Math.sqrt(density[i]/subjects)),j=i*4;
        image.data[j]=255*Math.min(1,2*v);image.data[j+1]=230*(1-Math.max(0,2*v-1));
        image.data[j+2]=240*Math.max(0,1-2*v);image.data[j+3]=240*v;
      }
      ctx.putImageData(image,0,0);
      const coverage=Math.min(100,Math.round(100*validSeconds/((end-start)*tracks.length)));
      showStatus('Soggetti con punti nel frame '+located+'/'+tracks.length+' · Copertura ET '+coverage+'%');
    }
    function drawScan(t){
      const w=overlay.clientWidth,h=overlay.clientHeight;
      if(!w || !h)return;
      if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h;}
      const ctx=canvas.getContext('2d');ctx.clearRect(0,0,w,h);
      ctx.lineWidth=2;ctx.lineJoin='round';ctx.lineCap='round';
      for(const item of tracks){
        const events=et.scanEvents(item.et,Math.max(0,t-2),t+1e-8,'both');
        for(const segment of et.scanSegments(events,'both')){
          ctx.globalAlpha=Math.max(.35,1-(t-segment.end)/3);
          ctx.strokeStyle=item.color;ctx.fillStyle=item.color;ctx.beginPath();
          const points=segment.points,first=points[0],last=points.at(-1);
          ctx.moveTo(first.x*w,first.y*h);
          let previous=null;
          for(const p of points){
            ctx.lineTo(p.x*w,p.y*h);
            if(Math.hypot((last.x-p.x)*w,(last.y-p.y)*h)>1)previous=p;
          }
          ctx.stroke();ctx.beginPath();
          if(previous){
            const tip=segment.joinsFixation?{x:(first.x+last.x)/2,y:(first.y+last.y)/2}:last;
            const x=tip.x*w,y=tip.y*h,angle=Math.atan2((last.y-previous.y)*h,(last.x-previous.x)*w);
            ctx.moveTo(x,y);
            for(const sign of [-1,1])ctx.lineTo(x-7*Math.cos(angle+sign*.5),y-7*Math.sin(angle+sign*.5));
            ctx.closePath();
          }else ctx.arc(last.x*w,last.y*h,2,0,2*Math.PI);
          ctx.fill();
        }
        for(const event of events){
          if(event.kind!=='fixations')continue;
          ctx.globalAlpha=Math.max(.35,1-(t-event.end)/3);
          const radius=Math.sqrt(9+100*event.weight);
          ctx.beginPath();ctx.arc(event.x*w,event.y*h,radius,0,2*Math.PI);
          ctx.fillStyle=item.color;ctx.fill();ctx.strokeStyle='white';ctx.stroke();
        }
      }
      ctx.globalAlpha=1;
      showStatus('Ultimi 2 s · Dimensione del cerchio = durata della fissazione');
    }
    function setupLayer(){
      overlay.replaceChildren();lastHeatFrame=-1;showStatus('');
      $('etKindControl').hidden=mode==='scan';
      $('etRadiusControl').hidden=mode!=='heat' || overlay.hidden;
      if(mode==='points'){
        for(const item of tracks){
          const dot=document.createElement('i');
          dot.className='et-dot';dot.style.backgroundColor=item.color;overlay.append(dot);
        }
      }else{canvas.width=1;overlay.append(canvas);}
    }
    const hasSamples = new WeakMap();
    function hasGaze(track) {
      const data = track.et;
      if (!hasSamples.has(data)) {
        hasSamples.set(data, data.time.some((_, i) => et.point(data, 'fixations', i) || et.point(data, 'saccades', i)));
      }
      return hasSamples.get(data);
    }
    function render(){
      rows.replaceChildren();overlay.replaceChildren();legend.replaceChildren();
      timeline.hidden=panel.hidden=!source || !tracks.some(hasGaze);overlay.hidden=panel.hidden || !$('etPoints').checked;
      if(panel.hidden)return;
      duration=Number.isFinite(movie.duration)?movie.duration:fallback;
      const ticks=$('etTicks');
      ticks.replaceChildren();
      for(let i=0;i<=4;i++){
        const tick=document.createElement('span');
        tick.textContent=(duration*i/4).toLocaleString('it-IT',{maximumFractionDigits:2});
        tick.style.left=i*25+'%';ticks.append(tick);
      }
      setupLayer();
      areas.forEach((area,i)=>key(area.name,color(i)));
      key('Fuori AOI',outside);key('Saccade',saccade);key('Dato mancante',missing);
      for(const item of tracks){
        const row=document.createElement('div'),name=document.createElement('span'),bar=document.createElement('canvas');
        row.className='et-row';name.textContent=item.name;name.title=item.name;
        name.style.borderColor=item.color;bar.width=1200;bar.height=18;
        bar.setAttribute('role','slider');bar.tabIndex=0;
        bar.setAttribute('aria-label','Tempo video per '+item.name);
        bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax',String(duration));
        bar.setAttribute('aria-valuenow',String(time));
        const ctx=bar.getContext('2d');ctx.fillStyle=missing;ctx.fillRect(0,0,bar.width,bar.height);
        for(const run of et.timeline(item.et,areas,duration,root.MetricsAoiTrack,root.MetricsAoiWorkspace.contains)){
          ctx.fillStyle=color(run.state);
          ctx.fillRect(run.start/duration*bar.width,0,(run.end-run.start)/duration*bar.width,bar.height);
        }
        bar.onclick=e=>{const box=bar.getBoundingClientRect();if(box.width)seekTo((e.clientX-box.left)/box.width*duration);};
        bar.onkeydown=e=>{
          const next={ArrowLeft:time-.1,ArrowRight:time+.1,Home:0,End:duration}[e.key];
          if(next!==undefined){e.preventDefault();seekTo(next);}
        };
        bar.onfocus=()=>bar.setAttribute('aria-valuenow',String(time));
        const strip=document.createElement('div');strip.className='et-strip';strip.append(bar);
        row.append(name,strip);rows.append(row);
      }
      fit();
    }
    function paint(t){
      time=t;
      if(panel.hidden)return;
      rows.style.setProperty('--et-position',Math.max(0,Math.min(100,duration?t/duration*100:0))+'%');
      if(rows.contains(document.activeElement) && document.activeElement.tagName==='CANVAS')
        document.activeElement.setAttribute('aria-valuenow',String(t));
      if(overlay.hidden)return;
      if(mode==='scan'){drawScan(t);return;}
      const kind=$('etKind').value;
      if(mode==='heat'){
        if(movie.videoWidth && movie.videoHeight)drawHeat(t,kind);
        return;
      }
      tracks.forEach((item,index)=>{
        const i=et.sampleAt(item.et,t);
        const fixation=kind==='saccades'?null:et.point(item.et,'fixations',i);
        const point=fixation || (kind==='fixations'?null:et.point(item.et,'saccades',i));
        const dot=overlay.children[index];dot.hidden=!point || point.x<0 || point.x>1 || point.y<0 || point.y>1;
        if(!dot.hidden){
          dot.style.left=point.x*100+'%';dot.style.top=point.y*100+'%';
          dot.classList.toggle('is-saccade',!fixation);
        }
      });
    }
    function setContext(item,nextAreas,nextTracks,estimate){
      const unchanged=source===item && areas===nextAreas && fallback===estimate && tracks.length===nextTracks.length &&
        tracks.every((a,i)=>a.et===nextTracks[i].et && a.name===nextTracks[i].name && a.color===nextTracks[i].color);
      if(unchanged)return;
      if(source!==item){frameTimes=null;indexJob=null;indexError='';}
      source=item;areas=nextAreas;tracks=nextTracks;fallback=estimate;render();
    }
    $('etPoints').onchange=()=>{overlay.hidden=panel.hidden || !$('etPoints').checked;setupLayer();paint(time);};
    $('etViews').onclick=e=>{
      const button=e.target.closest('button[data-view]');
      if(!button)return;
      mode=button.dataset.view;indexError='';
      for(const b of $('etViews').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===button));
      $('etPoints').checked=true;overlay.hidden=false;setupLayer();fit();
    };
    $('etRadius').oninput=()=>{$('etRadiusValue').value=$('etRadius').value+'%';lastHeatFrame=-1;paint(time);};
    $('etKind').onchange=()=>{lastHeatFrame=-1;paint(time);};
    movie.addEventListener('loadedmetadata',render);
    $('aoiDialog').addEventListener('close',render);
    return {setContext,paint};
  }
  root.MetricsEtReplay={create};
})(globalThis);
