(function (root) {
  'use strict';
  const epsilon = 0.00001;
  const geometry = ['x', 'y', 'w', 'h'];
  const trackingInterval=1/12;
  // Slots order homologous vertices around a closed contour. Older projects have
  // evenly spaced implicit slots; insertions subdivide an edge only at the edited key.
  function withSlots(points) {
    return points.map((p,i)=>({...p,slot:p.slot ?? i/points.length}));
  }
  function mix(a,b,fraction) {
    return {x:a.x+(b.x-a.x)*fraction,y:a.y+(b.y-a.y)*fraction};
  }
  function insertOnEdge(points,edge,fraction) {
    const marked=withSlots(points),a=marked[edge],b=marked[(edge+1)%marked.length];
    let slot=a.slot+fraction*(b.slot-a.slot+(b.slot<=a.slot?1:0));
    if(slot>=1)slot-=1;
    if(marked.some(p=>p.slot===slot))return null;
    const point={...mix(a,b,fraction),slot};
    const index=edge===marked.length-1 && slot<b.slot ? 0 : edge+1;
    marked.splice(index,0,point);
    return {points:marked,index};
  }
  function contourAtSlot(points,slot) {
    let lo=0,hi=points.length;
    while(lo<hi){
      const mid=Math.floor((lo+hi)/2);
      if(points[mid].slot<slot)lo=mid+1;else hi=mid;
    }
    const b=points[lo%points.length];
    if(b.slot===slot)return b;
    const a=points[(lo+points.length-1)%points.length];
    return mix(a,b,(slot-a.slot+(slot<a.slot?1:0))/(b.slot-a.slot+(b.slot<a.slot?1:0)));
  }
  function interpolateContour(left,right,fraction) {
    if(left.length===right.length && left.every((p,i)=>p.slot===right[i].slot)){
      return left.map((p,i)=>({...p,...mix(p,right[i],fraction)}));
    }
    const a=withSlots(left),b=withSlots(right);
    const slots=[...new Set([...a,...b].map(p=>p.slot))].sort((x,y)=>x-y);
    return slots.map(slot=>({...mix(contourAtSlot(a,slot),contourAtSlot(b,slot),fraction),slot}));
  }
  function polygon(points) {
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    for (const p of points) {
      left=Math.min(left,p.x); right=Math.max(right,p.x);
      top=Math.min(top,p.y); bottom=Math.max(bottom,p.y);
    }
    return {x:left,y:top,w:right-left,h:bottom-top,points};
  }
  function simplePolygon(points) {
    if (!Array.isArray(points) || points.length<3 || !points.every(p=>p &&
      Number.isFinite(p.x) && p.x>=0 && p.x<=1 && Number.isFinite(p.y) && p.y>=0 && p.y<=1)) return false;
    const n=points.length;
    const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    const between=(a,b,c)=>c.x>=Math.min(a.x,b.x) && c.x<=Math.max(a.x,b.x) &&
      c.y>=Math.min(a.y,b.y) && c.y<=Math.max(a.y,b.y);
    let twiceArea=0;
    for(let i=0;i<n;i++) {
      const a=points[i], b=points[(i+1)%n], prev=points[(i+n-1)%n];
      if(a.x===b.x && a.y===b.y) return false;
      if(cross(prev,a,b)===0 && (between(prev,a,b)||between(a,b,prev))) return false;
      twiceArea+=a.x*b.y-b.x*a.y;
      for(let j=i+2;j<n;j++) {
        if(i===0 && j===n-1)continue;
        const c=points[j],d=points[(j+1)%n];
        const ac=cross(a,b,c),ad=cross(a,b,d),ca=cross(c,d,a),cb=cross(c,d,b);
        if((ac*ad<0 && ca*cb<0) || (ac===0 && between(a,b,c)) || (ad===0 && between(a,b,d)) ||
           (ca===0 && between(c,d,a)) || (cb===0 && between(c,d,b))) return false;
      }
    }
    return Math.abs(twiceArea)>1e-12;
  }
  function lowerBound(frames, t) {
    let lo = 0, hi = frames.length;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (frames[mid].t < t - epsilon) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }
  function stabilizedFrame(frames,i,level) {
    const frame=frames[i];
    if(!level || !frame || frame.key || i===0 || i===frames.length-1)return frame;
    const prev=frames[i-1],next=frames[i+1];
    if(Math.max(frame.t-prev.t,next.t-frame.t)>trackingInterval*1.5)return frame;
    // A centered estimate preserves constant-speed motion, including unequal sample spacing.
    const fraction=(frame.t-prev.t)/(next.t-prev.t),weight=level===2?0.5:0.25;
    const box={...frame};
    for(const k of geometry){
      const prediction=prev[k]+fraction*(next[k]-prev[k]);
      box[k]+=weight*(prediction-frame[k]);
    }
    if(frame.points)box.points=frame.points.map(p=>({...p,
      x:Math.max(0,Math.min(1,box.x+(p.x-frame.x)/frame.w*box.w)),
      y:Math.max(0,Math.min(1,box.y+(p.y-frame.y)/frame.h*box.h))
    }));
    return box;
  }
  function position(segment, t, level=0) {
    const frames = segment.frames;
    const i = lowerBound(frames, t);
    const right = stabilizedFrame(frames,i,level);
    if (right && Math.abs(right.t - t) <= epsilon) return right;
    const left = stabilizedFrame(frames,i-1,level);
    if (!left || !right) return null;
    const fraction = (t - left.t) / (right.t - left.t);
    if(left.points) return polygon(interpolateContour(left.points,right.points,fraction));
    const rect = left.shape==='ellipse'?{shape:'ellipse'}:{};
    for (const k of geometry) rect[k] = left[k] + fraction * (right[k] - left[k]);
    return rect;
  }
  function segmentAt(area, t) {
    return area.segments.find(s => t >= s.frames[0].t - epsilon && t <= s.frames.at(-1).t + epsilon);
  }
  function addKey(area, t, rect) {
    let segment = segmentAt(area, t);
    if (!segment) {
      const previous = area.segments.filter(s => s.frames.at(-1).t < t).at(-1);
      if (previous && !previous.closed) segment = previous;
      else {
        segment = {frames: [], closed: false};
        area.segments.push(segment);
      }
    }
    const frames = segment.frames;
    const i = lowerBound(frames, t);
    let end = i;
    if (frames[end] && Math.abs(frames[end].t - t) <= epsilon) end++;
    while (end < frames.length && !frames[end].key) end++;
    frames.splice(i, end - i, {t, x:rect.x, y:rect.y, w:rect.w, h:rect.h,
      ...(rect.shape==='ellipse'?{shape:'ellipse'}:{}),
      ...(rect.points ? {points:rect.points.map(p=>({...p}))} : {}), key:true});
    area.segments.sort((a,b) => a.frames[0].t - b.frames[0].t);
    return segment;
  }
  function valid(areas) {
    function validFrame(f,topology) {
      const validBox = f && typeof f.key === 'boolean' && Number.isFinite(f.t) && f.t >= 0 &&
        geometry.every(k => Number.isFinite(f[k])) && f.x >= 0 && f.y >= 0 && f.w > 0 && f.h > 0 &&
        f.x + f.w <= 1 + epsilon && f.y + f.h <= 1 + epsilon;
      if (!validBox || f.shape!==topology.shape)return false;
      if (!topology.polygon) return f.points===undefined;
      if (!simplePolygon(f.points)) return false;
      if(f.points[0].slot===undefined){
        topology.legacyCount ??= f.points.length;
        if(f.points.length!==topology.legacyCount || f.points.some(p=>p.slot!==undefined))return false;
      }else if(!f.points.every((p,i)=>Number.isFinite(p.slot) && p.slot>=0 && p.slot<1 &&
        (!i || p.slot>f.points[i-1].slot)))return false;
      const bounds=polygon(f.points);
      return geometry.every(k=>Math.abs(bounds[k]-f[k])<=epsilon);
    }
    return Array.isArray(areas) && areas.every(a => {
      const first=a?.segments?.[0]?.frames?.[0];
      const topology={polygon:Array.isArray(first?.points),shape:first?.shape};
      if(topology.shape!==undefined && (topology.shape!=='ellipse' || topology.polygon))return false;
      return a && typeof a.name === 'string' &&
      (a.smoothing===undefined || [0,1,2].includes(a.smoothing)) &&
      (a.trackingMode===undefined || ['sampled','frames'].includes(a.trackingMode)) &&
      (a.reference === undefined || a.reference && Number.isFinite(a.reference.t) && a.reference.t >= 0 &&
        typeof a.reference.png === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(a.reference.png)) &&
      Array.isArray(a.segments) &&
      a.segments.length && a.segments.every((s,i) => s && typeof s.closed === 'boolean' && Array.isArray(s.frames) &&
        s.frames.length && s.frames[0]?.key && s.frames.every((f,j) => validFrame(f,topology) && (!j || f.t > s.frames[j-1].t + epsilon)) &&
        (!i || s.frames[0].t > a.segments[i-1].frames.at(-1).t + epsilon));
    });
  }

  // Compare a grid inside the object using normalized cross-correlation. The reference
  // patch limits gradual drift, while the latest accepted patch accommodates appearance changes.
  const grid = 16;
  function sampleLocations(rect) {
    const locations=[];
    for (let row = 0; row < grid; row++) {
      for (let col = 0; col < grid; col++) {
        const u=(col+0.5)/grid,v=(row+0.5)/grid;
        if(rect.shape==='ellipse' && (u-0.5)**2+(v-0.5)**2>0.25)continue;
        if (rect.points) {
          const x=rect.x+u*rect.w,y=rect.y+v*rect.h;
          let inside=false;
          for(let i=0,j=rect.points.length-1;i<rect.points.length;j=i++) {
            const a=rect.points[i],b=rect.points[j];
            if((a.y>y)!==(b.y>y) && x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x) inside=!inside;
          }
          if(!inside)continue;
        }
        locations.push({u,v});
      }
    }
    return locations;
  }
  function sample(image, width, height, rect, locations, out) {
    let sum=0,sq=0,i=0;
    for (const {u,v} of locations) {
      const x=Math.min(width-1,Math.floor((rect.x+u*rect.w)*width));
      const y=Math.min(height-1,Math.floor((rect.y+v*rect.h)*height));
      const value=image[y*width+x];
      out[i++]=value;sum+=value;sq+=value*value;
    }
    const mean = sum / i, deviation = Math.sqrt(Math.max(0, sq / i - mean * mean));
    if (deviation < 4) return false;
    for (let j = 0; j < i; j++) out[j] = (out[j] - mean) / deviation;
    return true;
  }
  function tracker(image, width, height, first) {
    const locations=sampleLocations(first);
    const anchor = new Float32Array(locations.length);
    if (locations.length<4 || !sample(image, width, height, first, locations, anchor)) return null;
    let last = anchor.slice(), box = first;
    const temp = new Float32Array(anchor.length);
    return function follow(image) {
      let best = null, score = -Infinity;
      const candidates = [];
      function examine(cx, cy, w, h) {
        const rect = {x:cx-w/2, y:cy-h/2, w, h};
        if (rect.x < -epsilon || rect.y < -epsilon || rect.x+w > 1+epsilon || rect.y+h > 1+epsilon) return;
        rect.x=Math.max(0,Math.min(1-w,rect.x)); rect.y=Math.max(0,Math.min(1-h,rect.y));
        if (!sample(image, width, height, rect, locations, temp)) return;
        let dot = 0;
        for (let i=0; i<temp.length; i++) dot += temp[i] * (0.65 * last[i] + 0.35 * anchor[i]);
        const value = dot / temp.length;
        candidates.push({cx,cy,value});
        if (value > score) { score = value; best = rect; }
      }
      const cx=box.x+box.w/2, cy=box.y+box.h/2;
      const dx=Math.max(1/width,Math.min(0.018,box.w/9)), dy=Math.max(1/height,Math.min(0.025,box.h/9));
      for (let y=-4;y<=4;y++) for (let x=-4;x<=4;x++) {
        examine(cx+x*dx,cy+y*dy,box.w,box.h);
      }
      if (!best) return null;
      const bx=best.x+best.w/2, by=best.y+best.h/2;
      for (const scale of [1,0.96,1.04]) for (let y=-2;y<=2;y++) for (let x=-2;x<=2;x++) {
        examine(bx+x*dx/3,by+y*dy/3,box.w*scale,box.h*scale);
      }
      if (score < 0.57 || candidates.some(c => c.value > score-0.035 &&
          (Math.abs(c.cx-best.x-best.w/2)>box.w*0.32 || Math.abs(c.cy-best.y-best.h/2)>box.h*0.32))) return null;
      sample(image,width,height,best,locations,last);
      box=best;
      if(first.points) return polygon(first.points.map(p=>({
        ...p,
        x:Math.min(1,Math.max(0,best.x+(p.x-first.x)/first.w*best.w)),
        y:Math.min(1,Math.max(0,best.y+(p.y-first.y)/first.h*best.h))
      })));
      return first.shape==='ellipse'?{...best,shape:'ellipse'}:best;
    };
  }
  const api = {position, segmentAt, addKey, valid, tracker, polygon, simplePolygon, withSlots, insertOnEdge, trackingInterval};
  if (typeof module !== 'undefined' && module.exports) module.exports=api;
  else root.MetricsAoiTrack=api;
})(globalThis);
