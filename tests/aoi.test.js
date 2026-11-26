const {test}=require('node:test');
const assert=require('node:assert/strict');
const {addKey,position,segmentAt,valid,tracker,polygon,simplePolygon,insertOnEdge,withSlots}=require('../js/aoi-track');
const rect={x:0.1,y:0.1,w:0.3,h:0.2};
test('scanpath grows with elapsed fixation time and preserves completed centroids across the trail boundary',()=>{
  const {scanEvents,scanSegments}=require('../js/eye-tracking');
  const time=Array.from({length:51},(_,i)=>10+i/10);
  const data={time,video_start_s:10,coordinates:{reference:'video',unit:'normalized'},
    fixations:{x:time.map((_,i)=>i<30?(i<15?.1:.3):i>=33?.8:null),y:time.map((_,i)=>i<30 || i>=33?.5:null)},
    saccades:{x:time.map((_,i)=>i>=30 && i<33?.35+(i-30)*.15:null),y:time.map((_,i)=>i>=30 && i<33?.5:null)}};
  const get=t=>scanEvents(data,Math.max(0,t-2),t,'both');
  const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8);
  for(const t of [.5,2.2,2.75,.65,2.5])close(get(t)[0].weight,t);
  const [fix,sac,next]=get(3.6);
  close(fix.weight,3);close(fix.x,.2);close(next.weight,.3);
  assert.deepEqual(scanSegments([fix,sac,next],'both')[0].points,[fix,next]);
  assert.deepEqual(scanSegments([fix,sac],'both')[0].points,[fix,sac.points.at(-1)]);
  assert.equal(scanSegments([fix,{...next,start:fix.end+.1}],'both').length,0);
  assert.deepEqual(scanSegments([sac],'saccades')[0].points,sac.points);
});
test('heatmap weights the observed part of each sample inside a video frame',()=>{
  const {frameSamples}=require('../js/eye-tracking');
  const data={time:[1,1.02,1.03,1.05],video_start_s:1,coordinates:{reference:'video',unit:'normalized'},
    fixations:{x:[.2,.3,null,null],y:[.3,.3,null,null]},saccades:{x:[null,null,.8,null],y:[null,null,.3,null]}};
  const {valid,points}=frameSamples(data,.01,.05,'fixations');
  assert.ok(Math.abs(valid-.04)<1e-10);assert.equal(points.length,2);
  for(const p of points)assert.ok(Math.abs(p.weight-.25)<1e-10);
  assert.deepEqual(frameSamples(data,.05,.06,'both'),{points:[],valid:0});
});
test('scanpath respects event IDs, gaps and the requested time window',()=>{
  const {scanEvents}=require('../js/eye-tracking');
  const data={time:[0,.01,.02,.03,.04,.05,.06,.07,.08],coordinates:{reference:'video',unit:'normalized'},
    fixations:{x:[.1,.3,.4,null,null,null,null,null,null],y:[0,0,0,null,null,null,null,null,null],event_id:[1,1,2,null,null,null,null,null,null]},
    saccades:{x:[null,null,null,.4,.5,null,.7,.8,.9],y:[null,null,null,.4,.5,null,.7,.8,.9]}};
  const events=scanEvents(data,0,.08,'both');
  assert.deepEqual(events.map(e=>e.kind),['fixations','fixations','saccades','saccades']);
  assert.ok(Math.abs(events[0].x-.2)<1e-10);
  assert.deepEqual(events[3].points.map(p=>p.x),[.7,.8]);
  assert.equal(scanEvents(data,.05,.06,'both').length,0);
});
test('ET import merges by subject and epoch in either order and rejects conflicting or malformed samples',()=>{
  const C=require('../js/core');
  const wrap=epoch=>({schema_version:1,time_unit:'s',recordings:[{id:'one',subject:'A',epochs:[{id:'task',...epoch}]}]});
  const eye_tracking={time:[0,.01],coordinates:{reference:'video',unit:'normalized',origin:'top_left'},fixations:{x:[.2,null],y:[.3,null]}};
  const metrics={A:{time:[0],values:[1]}};
  for(const order of [[wrap({metrics}),wrap({eye_tracking})],[wrap({eye_tracking}),wrap({metrics})]]){
    const epoch=C.merge([...order,wrap({eye_tracking:structuredClone(eye_tracking)})]).recordings[0].epochs[0];
    assert.deepEqual(epoch.eye_tracking,eye_tracking);assert.deepEqual(epoch.metrics.A,metrics.A);
  }
  assert.throws(()=>C.merge([wrap({eye_tracking}),wrap({eye_tracking:{...eye_tracking,time:[0,.02]}})]),/conflitto/);
  assert.throws(()=>C.validate(wrap({eye_tracking:{...eye_tracking,time:[0]}})),/fixations.x/);
});
test('ET replay maps screen pixels to video, respects offsets and leaves dropouts uncovered',()=>{
  const et=require('../js/eye-tracking'),model=require('../js/aoi-track');
  const samples={time:[1,1.01,1.02,1.03,1.5],video_start_s:1,
    coordinates:{reference:'screen',origin:'top_left',unit:'px',width:1000,height:800,video_rect:{x:100,y:50,width:400,height:300}},
    fixations:{x:[200,null,null,490,200],y:[125,null,null,330,125]},saccades:{x:[null,null,200,null,null],y:[null,null,125,null,null]}};
  et.validate(samples,'ET');
  assert.deepEqual(et.point(samples,'fixations',0),{x:.25,y:.25});
  assert.equal(et.sampleAt(samples,.25),-1);assert.equal(et.sampleAt(samples,-.1),-1);
  const area={segments:[{closed:true,frames:[{t:0,...rect,key:true},{t:1,...rect,key:true}]}]};
  const runs=et.timeline(samples,[area],1,model,(a,p)=>p.x>=a.x && p.x<=a.x+a.w && p.y>=a.y && p.y<=a.y+a.h);
  assert.deepEqual(runs.map(r=>r.state),[0,'saccade','outside',0]);assert.ok(runs[2].end<.05);
});
test('AOI projects accept the original cadence and both per-area tracking modes',()=>{
  const area={name:'Logo',segments:[]};
  addKey(area,0,rect);
  assert.ok(valid([area,{...area,trackingMode:'frames'},{...area,trackingMode:'sampled'}]));
  assert.equal(valid([{...area,trackingMode:'unknown'}]),false);
});
test('stabilization damps automatic jitter without moving keys or altering the source trajectory',()=>{
  const dt=1/12;
  const frames=[0.1,0.22,0.18,0.22,0.3].map((x,i)=>({...rect,x,t:i*dt,key:i===0 || i===4}));
  const segment={closed:true,frames},raw=structuredClone(frames);
  assert.equal(position(segment,2*dt).x,0.18);
  assert.ok(Math.abs(position(segment,2*dt,1).x-0.19)<1e-10);
  assert.ok(Math.abs(position(segment,2*dt,2).x-0.20)<1e-10);
  assert.equal(position(segment,0,2),frames[0]);
  assert.equal(position(segment,4*dt,2),frames[4]);
  assert.equal(position(segment,5*dt,2),null);
  assert.deepEqual(frames,raw);
  frames[2].key=true;
  assert.equal(position(segment,2*dt,2),frames[2]);
});
test('centered stabilization preserves steady motion and respects long gaps and polygon geometry',()=>{
  const times=[0,0.06,0.15],points=[{x:0.1,y:0.1},{x:0.3,y:0.1},{x:0.18,y:0.3}];
  const frames=times.map((t,i)=>({...polygon(points.map(p=>({...p,x:p.x+t}))),t,key:i===0}));
  const segment={frames,closed:true};
  const smooth=position(segment,0.06,2);
  assert.ok(Math.abs(smooth.x-frames[1].x)<1e-10);
  assert.ok(simplePolygon(smooth.points));
  assert.equal(smooth.points.length,3);
  frames[2].t=1;
  assert.equal(position(segment,0.06,2),frames[1]);
});
test('ellipse keys interpolate, survive serialization and only track the interior',()=>{
  const ellipse={...rect,shape:'ellipse'},area={name:'Etichetta',segments:[]};
  const s=addKey(area,0,ellipse);
  addKey(area,2,{...ellipse,x:0.3});
  const mid=position(s,1);
  assert.equal(mid.shape,'ellipse');assert.equal(mid.x,0.2);
  assert.ok(valid(JSON.parse(JSON.stringify([area]))));
  const w=256,h=256,pixels=new Uint8Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=(x/w-rect.x)/rect.w-0.5,v=(y/h-rect.y)/rect.h-0.5;
    pixels[y*w+x]=u*u+v*v<=0.27?80:(x*43+y*17)%256;
  }
  assert.equal(tracker(pixels,w,h,ellipse),null);
  assert.ok(tracker(pixels,w,h,rect));
  delete s.frames[1].shape;
  assert.equal(valid([area]),false);
});
test('local topology edits preserve adjacent keys, including removal of the first vertex',()=>{
  const pts=[{x:0.1,y:0.1},{x:0.9,y:0.1},{x:0.9,y:0.9},{x:0.1,y:0.9}];
  const area={name:'Profilo',segments:[]},s=addKey(area,0,polygon(pts));
  addKey(area,4,polygon(pts));
  const {points,index}=insertOnEdge(pts,3,0.5);
  points[index].x=0.25;
  addKey(area,2,polygon(points));
  const after=withSlots(pts).slice(1);
  addKey(area,3,polygon(after));
  assert.deepEqual(position(s,0).points,pts);
  assert.deepEqual(position(s,4).points,pts);
  const mid=position(s,1).points;
  assert.equal(mid.length,5);
  assert.ok(Math.abs(mid[4].x-0.175)<1e-10);
  assert.ok(Math.abs(mid[4].y-0.5)<1e-10);
  assert.ok(simplePolygon(position(s,2.5).points));
  assert.equal(position(s,3).points.length,3);
  assert.ok(valid(JSON.parse(JSON.stringify([area]))));
  const wrap=insertOnEdge(after,2,0.75);
  assert.equal(wrap.index,0);
  assert.equal(wrap.points[0].slot,0.125);
  const invalid=structuredClone(area);
  invalid.segments[0].frames[1].points[2].slot=0;
  assert.equal(valid([invalid]),false);
});
test('manual corrections replace downstream estimates and preserve subsequent keys',()=>{
  const area={name:'Logo',segments:[]};
  const s=addKey(area,0,rect);
  s.frames.push({t:0.5,...rect,key:false},{t:1,...rect,key:false});
  addKey(area,2,{...rect,x:0.6});
  addKey(area,0.5,{...rect,x:0.4});
  assert.deepEqual(s.frames.map(f=>f.t),[0,0.5,2]);
  assert.equal(position(s,1.25).x,0.5);
  s.closed=true;
  const next=addKey(area,3,rect);
  assert.notEqual(s,next);
  assert.equal(segmentAt(area,2.5),undefined);
  assert.equal(valid([area]),true);
  assert.equal(valid([{...area,reference:{t:3,png:'bad'}}]),false);
});
test('tracker follows a moving textured target and stops after it disappears',()=>{
  const w=160,h=100;
  function frame(left){
    const data=new Uint8Array(w*h).fill(12);
    for(let y=0;y<40;y++)for(let x=0;x<40;x++){
      if(left>=0)data[(y+20)*w+left+x]=40+((x>>2)*53+(y>>2)*29)%200;
    }
    return data;
  }
  const follow=tracker(frame(24),w,h,{x:24/w,y:20/h,w:40/w,h:40/h});
  for(const left of [27,30,33,36,39,42]){
    const box=follow(frame(left));assert.ok(box);
    assert.ok(Math.abs((box.x+box.w/2)*w-left-20)<2);
  }
  assert.equal(follow(frame(-1)),null);
  assert.equal(tracker(frame(-1),w,h,rect),null);
});

test('polygon keys interpolate corresponding vertices and keep prior keys independent',()=>{
  const points=[{x:0.1,y:0.1},{x:0.8,y:0.2},{x:0.45,y:0.4},{x:0.7,y:0.8},{x:0.1,y:0.7}];
  const area={name:'Profilo',segments:[]};
  const segment=addKey(area,0,polygon(points));
  points[2]={x:0.55,y:0.5};
  addKey(area,2,polygon(points));
  assert.deepEqual(position(segment,1).points[2],{x:0.5,y:0.45});
  assert.equal(segment.frames[0].points[2].x,0.45);
  assert.ok(valid(JSON.parse(JSON.stringify([area]))));
  assert.equal(simplePolygon([points[0],points[3],points[1],points[4]]),false);
  segment.frames[1].points.pop();
  assert.equal(valid([area]),false);
});

test('polygon tracker moves vertices using texture inside the contour',()=>{
  const width=120,height=100;
  const points=[{x:0.2,y:0.2},{x:0.6,y:0.2},{x:0.2,y:0.7}];
  const shape=polygon(points);
  function image(offset,insideTexture){
    const data=new Uint8Array(width*height);
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const u=(x-offset-24)/48,v=(y-20)/50;
      const inside=u>=0 && v>=0 && u+v<=1;
      data[y*width+x]=inside?(insideTexture?40+(((x-offset)>>2)*53+(y>>2)*29)%200:64):(x*37+y*23)%256;
    }
    return data;
  }
  const follow=tracker(image(0,true),width,height,shape);
  const moved=follow(image(3,true));
  assert.equal(moved.points.length,3);
  moved.points.forEach((p,i)=>assert.ok(Math.abs((p.x-points[i].x)*width-3)<2));
  assert.equal(tracker(image(0,false),width,height,shape),null);
});
