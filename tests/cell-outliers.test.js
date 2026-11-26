const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../js/core'),A=require('../js/analysis'),{create}=require('../js/cell-outliers');
function fixture(){
 const records=[0,1,2,3,4,100].map((v,i)=>({id:'s'+i,subject:'S'+i,values:{A:v,B:i}}));
 const dataset={recordings:records},manual=new Map(),policy=create({C,A,manual});
 let calls=0;
 const prepared=(records,epoch,metric,options,warnings,raw)=>{assert.equal(raw,true);calls++;return records.map(r=>({r,series:{time:[0,1,2,3,4],values:Array(5).fill(metric==='N'?1:r.values[epoch])}}));};
 const evaluate=(extra={})=>policy.evaluate({dataset,epochs:['A','B'],metric:'M',mode:'summary',options:{from:0,to:4},aggregation:'mean',method:'iqr',prepared,...extra});
 return {dataset,records,manual,policy,prepared,evaluate,get calls(){return calls;}};
}
test('automatic exclusion is restricted to the flagged subject/epoch/metric cell',()=>{
 const f=fixture(),original=JSON.stringify(f.dataset);f.evaluate();
 assert.equal(f.policy.isExcluded('s5','A','M','summary'),true);
 assert.equal(f.policy.isExcluded('s5','B','M','summary'),false);
 assert.equal(f.policy.isExcluded('s4','A','M','summary'),false);
 assert.equal(f.policy.isExcluded('s5','A','N','summary'),false);
 assert.deepEqual(f.policy.excluded(f.records,['A','B'],'M','summary'),[{subject_id:'s5',subject:'S5',epoch:'A',metric:'M',source:'automatic'}]);
 assert.equal(JSON.stringify(f.dataset),original);
 const calls=f.calls;f.evaluate();assert.equal(f.calls,calls);
});
test('Non outlier overrides automatic exclusion; reset restores it without removing the subject',()=>{
 const f=fixture();f.evaluate();const key=JSON.stringify(['s5','A','M']);
 f.manual.set(key,false);assert.equal(f.policy.isExcluded('s5','A','M','summary'),false);
 f.manual.delete(key);assert.equal(f.policy.isExcluded('s5','A','M','summary'),true);
 f.manual.set(JSON.stringify(['s1','B','M']),true);
 assert.equal(f.policy.isExcluded('s1','B','M','summary'),true);
 assert.equal(f.policy.isExcluded('s1','A','M','summary'),false);
 f.evaluate({method:'none'});
 assert.equal(f.policy.isExcluded('s5','A','M','summary'),false);
 assert.equal(f.policy.isExcluded('s1','B','M','summary'),true);
});
test('time-series detector uses the raw pool and flags only the corresponding epoch',()=>{
 const f=fixture();f.evaluate({mode:'series'});
 assert.equal(f.policy.isExcluded('s5','A','M','series'),true);
 assert.equal(f.policy.isExcluded('s5','B','M','series'),false);
 f.policy.reset();assert.equal(f.policy.isExcluded('s5','A','M','series'),false);
});
