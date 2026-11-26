(function(root){
  'use strict';
  function create({C,A,manual=new Map()}){
    const key=(id,epoch,metric)=>JSON.stringify([id,epoch,metric]);
    let cached=null,automatic=new Map(),activeMode=null;
    function evaluate({dataset,epochs,metric,mode,options,aggregation,method,prepared}){
      const signature=JSON.stringify([epochs,metric,mode,options,aggregation,method]);
      if(cached?.dataset===dataset&&cached.signature===signature&&cached.prepared===prepared)return cached.flags;
      const flags=new Map();automatic=new Map();activeMode=mode;
      for(const epoch of epochs){
        const items=prepared(dataset.recordings,epoch,metric,options,[],true);
        const result=mode==='series'
          ? A.temporalFlags(items,{from:options.from,to:options.to,step:options.step,maxGap:options.maxGap},method)
          : A.scalarFlags(items.map(item=>({id:item.r.id,value:C.aggregate(item.series,aggregation,options.from,options.to,C.gapLimit(item.series,options.maxGap)).value})),method);
        flags.set(epoch,result);
        for(const [id,flag]of result)automatic.set(key(id,epoch,metric),flag);
      }
      cached={dataset,signature,prepared,flags};return flags;
    }
    function flag(id,epoch,metric,mode){
      const at=key(id,epoch,metric),base=mode===activeMode?automatic.get(at):null;
      return manual.has(at)?{...base,status:manual.get(at)?'flagged':'within',manual:true}:base;
    }
    const isExcluded=(id,epoch,metric,mode)=>flag(id,epoch,metric,mode)?.status==='flagged';
    function excluded(records,epochs,metric,mode){
      return records.flatMap(record=>epochs.flatMap(epoch=>isExcluded(record.id,epoch,metric,mode)
        ?[{subject_id:record.id,subject:record.subject,epoch,metric,source:manual.has(key(record.id,epoch,metric))?'manual':'automatic'}]:[]));
    }
    return {evaluate,flag,isExcluded,excluded,reset(){cached=null;automatic.clear();activeMode=null;}};
  }
  if(typeof module==='object'&&module.exports)module.exports={create};else root.MetricsCellOutliers={create};
})(globalThis);
