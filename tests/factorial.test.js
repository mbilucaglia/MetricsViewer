const {test}=require('node:test'),assert=require('node:assert/strict'),F=require('../js/factorial');
const factor=(id,name,assignments)=>({id,name,groups:[{id:'a',name:'A'},{id:'b',name:'B'}],assignments,nextGroup:3});
test('subjects have independent levels for each selected factor; unselected factors do not form groups',()=>{
 const subjects=['s0','s1','s2','s3'].map(id=>({id,values:[1,2]}));
 const a=factor('group','Gruppo',[['s2','b'],['s3','b']]),b=factor('sex','Genere',[['s1','b'],['s3','b']]);
 const both=F.compose(subjects,[a,b]);assert.equal(both.groups.length,4);
 assert.deepEqual(both.subjects.map(s=>s.factorLevels),[[0,0],[0,1],[1,0],[1,1]]);
 const single=F.compose(subjects,[b]);assert.equal(single.groups.length,2);
 assert.deepEqual(single.subjects.map(s=>s.groupIndex),[0,1,0,1]);assert.deepEqual(subjects[0].values,[1,2]);
});
test('factor validation rejects duplicate names, invalid assignments and nonexistent selected factors',()=>{
 const state={factors:[factor('group','Gruppo',[])],active:'group',selected:['group']};
 assert.equal(F.validate(state),state);
 assert.throws(()=>F.validate({...state,factors:[...state.factors,factor('sex','gruppo',[])]}));
 assert.throws(()=>F.validate({...state,selected:['missing']}));
 assert.throws(()=>F.compose([{id:'s0'}],state.factors),/meno di due livelli/);
});
