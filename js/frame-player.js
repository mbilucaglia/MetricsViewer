(function(root){
  'use strict';
  const indices=new WeakMap();
  async function readIndex(loadSource){
    const [item,api]=await Promise.all([loadSource(),root.MetricsLocalLibrary.load('Mediabunny',
      new URL('js/vendor/mediabunny.min.js',document.baseURI).href)]);
    if(!item)throw new Error('Video non disponibile.');
    let blob=item.file;
    if(!blob){
      const response=await fetch(item.url);
      if(!response.ok)throw new Error('Impossibile leggere il video.');
      blob=await response.blob();
    }
    const input=new api.Input({formats:api.ALL_FORMATS,source:new api.BlobSource(blob)});
    try{
      const track=await input.getPrimaryVideoTrack();
      if(!track)throw new Error('Traccia video assente.');
      const pts=[];
      const sink=new api.EncodedPacketSink(track);
      for await(const packet of sink.packets(undefined,undefined,{metadataOnly:true})){
        if(Number.isFinite(packet.timestamp))pts.push(Math.max(0,packet.timestamp));
      }
      const times=[...new Set(pts)].sort((a,b)=>a-b);
      if(!times.length)throw new Error('Nessun fotogramma indicizzato.');
      return times;
    }finally{input.dispose();}
  }
  function frameAt(times,t){
    let lo=0,hi=times.length;
    while(lo<hi){
      const mid=Math.floor((lo+hi)/2);
      if(times[mid]<=t+1e-7)lo=mid+1;else hi=mid;
    }
    return Math.max(0,lo-1);
  }
  function getIndex(source,loadSource,signal){
    if(!indices.has(source))indices.set(source,readIndex(loadSource).catch(error=>{indices.delete(source);throw error;}));
    const index=indices.get(source);
    if(!signal)return index;
    signal.throwIfAborted();
    return new Promise((resolve,reject)=>{
      const cancel=()=>reject(signal.reason);
      signal.addEventListener('abort',cancel,{once:true});
      index.then(resolve,reject).finally(()=>signal.removeEventListener('abort',cancel));
    });
  }
  function icon(button,name,label){
    if(button.getAttribute('aria-label')===label)return;
    button.title=label;button.setAttribute('aria-label',label);
    button.querySelector('use').setAttribute('href','#mv-'+name);
  }
  function connect(prefix,video,{loadSource,seek,message,beforePlay}){
    const button=suffix=>document.getElementById(prefix+suffix);
    const prev=button('Prev'),next=button('Next'),play=button('Play');
    let source=null,times=null,enabled=false,canStep=false,version=0;
    function sync(ready=enabled,frameReady=ready){
      enabled=ready;canStep=frameReady;
      if(play){
        const paused=video.paused||video.ended;
        icon(play,paused?'play':'pause',paused?'Riproduci':'Pausa');
        play.disabled=!ready;
      }
      const i=times?frameAt(times,video.currentTime):null;
      prev.disabled=!frameReady || video.currentTime<=0 || i===0;
      next.disabled=!frameReady || video.ended || (times && i>=times.length-1);
    }
    async function step(direction){
      if(!source || !canStep)return;
      video.pause();
      const ticket=version,owner=source;
      try{
        if(!times){
          const start=video.currentTime;
          const index=await getIndex(owner,loadSource);
          if(ticket!==version || !canStep || !video.paused)return;
          // External seeks while the file is opening take precedence.
          if(!times && Math.abs(start-video.currentTime)>0.001)return;
          times=index;
        }
        const i=Math.max(0,Math.min(times.length-1,frameAt(times,video.currentTime)+direction));
        const start=times[i],end=times[i+1]??video.duration;
        // Seek just inside the target frame to avoid rounding backwards at a tick boundary.
        seek(start===0?0:start+Math.min(0.000004,Math.max(0,end-start)/4));
        sync(enabled,canStep);
      }catch(error){if(ticket===version)message('Avanzamento per fotogramma non disponibile. '+error.message);}
    }
    prev.onclick=()=>step(-1);next.onclick=()=>step(1);
    if(play)play.onclick=()=>{
      if(!enabled)return;
      version++;beforePlay?.();
      if(video.paused)video.play().catch(e=>message(e.message));else video.pause();
    };
    return {sync,setSource(item){
      if(source!==item){source=item;times=null;version++;}
    }};
  }
  root.MetricsFramePlayer={connect,icon,frameAt,getIndex};
})(globalThis);
