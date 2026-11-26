(function(root){
  'use strict';
  const kinds=['fixations','saccades'];
  const positive=v=>Number.isFinite(v) && v>0;
  function validate(et,where){
    function check(ok,field){if(!ok)throw new Error(where+' / eye_tracking: '+field+' non valido.');}
    check(et && Array.isArray(et.time),'time');
    check(et.time.every((t,i)=>Number.isFinite(t) && t>=0 && (!i || et.time[i-1]<t)),'ordine dei tempi');
    check(et.video_start_s===undefined || Number.isFinite(et.video_start_s),'video_start_s');
    const c=et.coordinates;
    check(c && ['video','screen'].includes(c.reference) && ['px','normalized'].includes(c.unit) && c.origin==='top_left','coordinates');
    if(c.unit==='px' || c.reference==='screen')check(positive(c.width) && positive(c.height),'dimensioni');
    if(c.reference==='screen'){
      const r=c.video_rect;
      check(r && Number.isFinite(r.x) && Number.isFinite(r.y) && positive(r.width) && positive(r.height),'video_rect in pixel');
    }
    check(kinds.some(k=>et[k]!==undefined),'fixations/saccades');
    for(const k of kinds){
      if(et[k]===undefined)continue;
      for(const axis of ['x','y']){
        const a=et[k]?.[axis];
        check(Array.isArray(a) && a.length===et.time.length && a.every(v=>v===null || Number.isFinite(v)),k+'.'+axis);
      }
      const ids=et[k].event_id;
      if(ids!==undefined)check(Array.isArray(ids) && ids.length===et.time.length &&
        ids.every(id=>id===null || typeof id==='string' || Number.isFinite(id)),k+'.event_id');
    }
  }
  function same(a,b){
    if(a===b)return true;
    if(!a || !b || typeof a!=='object' || typeof b!=='object' || Array.isArray(a)!==Array.isArray(b))return false;
    if(Array.isArray(a))return a.length===b.length && a.every((v,i)=>same(v,b[i]));
    const keys=Object.keys(a);
    return keys.length===Object.keys(b).length && keys.every(k=>Object.hasOwn(b,k) && same(a[k],b[k]));
  }
  const intervals=new WeakMap();
  function cadence(et){
    if(!intervals.has(et)){
      const delta=et.time.slice(1).map((t,i)=>t-et.time[i]).sort((a,b)=>a-b);
      intervals.set(et,delta.length?delta[(delta.length-1)>>1]:0);
    }
    return intervals.get(et);
  }
  function sampleEnd(et,i){
    const step=cadence(et),t=et.time[i],next=et.time[i+1];
    return next!==undefined && next-t<=3*step ? next : t+step;
  }
  function preceding(times,t){
    let lo=0,hi=times.length;
    while(lo<hi){const mid=Math.floor((lo+hi)/2);if(times[mid]<=t)lo=mid+1;else hi=mid;}
    return lo-1;
  }
  function sampleAt(et,videoTime){
    const t=videoTime+(et.video_start_s??0),i=preceding(et.time,t);
    return i>=0 && (t===et.time[i] || t<sampleEnd(et,i))?i:-1;
  }
  function point(et,kind,i){
    const samples=et[kind],x=samples?.x[i],y=samples?.y[i];
    if(!Number.isFinite(x) || !Number.isFinite(y))return null;
    const c=et.coordinates;
    if(c.reference==='video')return c.unit==='px'?{x:x/c.width,y:y/c.height}:{x,y};
    const r=c.video_rect;
    return {x:((c.unit==='px'?x:x*c.width)-r.x)/r.width,y:((c.unit==='px'?y:y*c.height)-r.y)/r.height};
  }
  const sampleAvailability = new WeakMap();
  function hasSamples(data) {
    if (!data) return false;
    if (!sampleAvailability.has(data)) {
      sampleAvailability.set(data, data.time.some((_, i) => point(data, 'fixations', i) || point(data, 'saccades', i)));
    }
    return sampleAvailability.get(data);
  }
  function* windowSamples(et,start,end,filter){
    const offset=et.video_start_s??0,from=start+offset,to=end+offset;
    for(let i=Math.max(0,preceding(et.time,from));i<et.time.length && et.time[i]<to;i++){
      const a=Math.max(from,et.time[i]),b=Math.min(to,sampleEnd(et,i));
      if(b<=a)continue;
      const fix=point(et,'fixations',i),sac=point(et,'saccades',i);
      if(!fix && !sac)continue;
      const kind=filter==='both'?(fix?'fixations':'saccades'):filter;
      const p=kind==='fixations'?fix:sac;
      yield {i,kind,p,start:a-offset,end:b-offset,weight:b-a,id:et[kind]?.event_id?.[i]};
    }
  }
  function onVideo(p){return p && p.x>=0 && p.x<=1 && p.y>=0 && p.y<=1;}
  function frameSamples(et,start,end,filter){
    const points=[];
    let valid=0;
    for(const s of windowSamples(et,start,end,filter)){
      valid+=s.weight;
      if(onVideo(s.p))points.push({x:s.p.x,y:s.p.y,weight:s.weight});
    }
    for(const p of points)p.weight/=valid;
    return {points,valid};
  }
  // When the trail starts inside a fixation, recover its earlier duration and
  // spatial integral. Reuse the last prefix as the left edge advances in replay.
  const fixationPrefixes=new WeakMap();
  function fixationPrefix(et,s){
    const offset=et.video_start_s??0,previous=fixationPrefixes.get(et);
    let i=s.i,first=et.time[i]-offset,x=0,y=0;
    while(i>0){
      if(previous?.i===i){
        first=previous.first;x+=previous.x;y+=previous.y;break;
      }
      const p=point(et,'fixations',i-1);
      if(!onVideo(p) || et.fixations.event_id?.[i-1]!==s.id || sampleEnd(et,i-1)<et.time[i]-1e-9)break;
      const dt=et.time[i]-et.time[i-1];
      x+=p.x*dt;y+=p.y*dt;first=et.time[--i]-offset;
    }
    fixationPrefixes.set(et,{i:s.i,first,x,y});
    const partial=Math.max(0,s.start-(et.time[s.i]-offset));
    return {start:first,weight:s.start-first,x:x+s.p.x*partial,y:y+s.p.y*partial};
  }
  function scanEvents(et,start,end,filter){
    const events=[];
    let last=null;
    for(const s of windowSamples(et,start,end,filter)){
      if(!onVideo(s.p)){last=null;continue;}
      if(!last || last.kind!==s.kind || last.id!==s.id || last.end<s.start-1e-9){
        last={kind:s.kind,id:s.id,start:s.start,end:s.end,x:0,y:0,weight:0,points:[]};
        if(s.kind==='fixations' && Math.abs(s.start-start)<1e-9)Object.assign(last,fixationPrefix(et,s));
        events.push(last);
      }
      last.end=s.end;
      if(s.kind==='saccades')last.points.push(s.p);
      else {last.x+=s.p.x*s.weight;last.y+=s.p.y*s.weight;last.weight+=s.weight;}
    }
    for(const event of events)if(event.weight){event.x/=event.weight;event.y/=event.weight;}
    return events;
  }
  function scanSegments(events,filter){
    const segments=[];
    const touches=(a,b)=>a && b && Math.abs(a.end-b.start)<1e-9;
    for(let i=0;i<events.length;i++){
      const e=events[i],prev=events[i-1],next=events[i+1];
      if(e.kind==='saccades'){
        const from=prev?.kind==='fixations' && touches(prev,e)?prev:e.points[0];
        const to=next?.kind==='fixations' && touches(e,next)?next:e.points.at(-1);
        segments.push({points:filter==='both'?[from,to]:e.points,end:e.end,joinsFixation:to===next});
      }else if(filter==='both' && prev?.kind==='fixations' && touches(prev,e)){
        segments.push({points:[prev,e],end:e.start,joinsFixation:true});
      }
    }
    return segments;
  }
  // Missing intervals are represented by the row background. Later AOIs are drawn on top.
  function timeline(et,areas,duration,model,contains){
    const runs=[],offset=et.video_start_s??0;
    for(let i=0;i<et.time.length;i++){
      const t=et.time[i]-offset;
      if(t>=duration)break;
      const start=Math.max(0,t),end=Math.min(duration,sampleEnd(et,i)-offset);
      if(end<=start)continue;
      const p=point(et,'fixations',i);
      let state='outside';
      if(p){
        for(let j=areas.length-1;j>=0;j--){
          const area=areas[j],segment=model.segmentAt(area,start);
          const box=segment && model.position(segment,start,area.smoothing);
          if(box && contains(box,p)){state=j;break;}
        }
      }else if(point(et,'saccades',i))state='saccade';
      else continue;
      const last=runs.at(-1);
      if(last && last.state===state && last.end===start)last.end=end;
      else runs.push({start,end,state});
    }
    return runs;
  }
  const api={validate,same,sampleAt,point,hasSamples,timeline,frameSamples,scanEvents,scanSegments};
  if(typeof module!=='undefined' && module.exports)module.exports=api;else root.MetricsEyeTracking=api;
})(globalThis);
