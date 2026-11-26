const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function setup(flagged = [], records = ['a','b','c','d'].map(id=>({id,subject:id})), engine){
  for (const record of records) record.epochs ??= ['A', 'B', 'C'].map(id => ({id, metrics: {AWI: {time: [0, 1], values: [1, 2]}}}));
  class Element{
    constructor(tag='div'){this.tagName=tag;this.children=[];this.dataset={};this.style={};this.value='';this.text='';this.classList={toggle(){}};this.handlers={};this.attributes={};}
    append(...children){this.children.push(...children);for(const c of children)c.parentElement=this;}
    replaceChildren(...children){this.children=[];this.append(...children);}
    closest(){return this.parentElement;}
    setAttribute(name,value){this.attributes[name]=value;}
    addEventListener(name,handler){this.handlers[name]=handler;}
    click(){this.onclick?.({currentTarget:this});} remove(){} focus(){}
    matches(selector){return selector===':popover-open'&&!!this.popoverOpen;}
    showPopover(){this.popoverOpen=true;}
    hidePopover(){this.popoverOpen=false;this.handlers.toggle?.({newState:'closed'});}
    getBoundingClientRect(){return {left:100,right:110,top:100,bottom:110};}
    showModal(){this.open=true;} close(){this.open=false;this.handlers.close?.();}
    get textContent(){return this.text+this.children.map(c=>c.textContent).join(' ');}set textContent(v){this.text=String(v);}
    get options(){return this.children;}
    get selectedOptions(){return this.children.some(option => option.selected) ? this.children.filter(option => option.selected) : [{textContent:this.value}];}
    querySelectorAll(selector){return selector==='[data-dismiss]'?[this.dismiss??=new Element('button')]:[];}
    querySelector(selector){return selector==='[data-confirm]'?(this.confirm??=new Element('button')):(this.option??=new Element('option'));}
  }
  const nodes=new Map(),get=id=>{if(!nodes.has(id)){const e=new Element();e.parentElement=new Element();nodes.set(id,e);}return nodes.get(id);};
  const handlers={},plots=[],blobs=[],media=[];
  const document={getElementById:get,createElement:t=>new Element(t),addEventListener:(name,fn)=>handlers[name]=fn};
  for(const[id,value]of Object.entries({betweenFactor:'none',design:'one',nullValue:'0',permutations:'100',seed:'42',aggregation:'mean',normalization:'none',range:'intersection',interpolation:'linear',outlierSummary:'none',outlierSeries:'none'}))get(id).value=value;
  const analysis = { ...require('../js/analysis') };
  if (flagged.length) analysis.summaryFlags = () => new Map(flagged.map(id => [id, { status: 'flagged' }]));
  let session = null;
  const calls = [];
  const run = engine ?? (async options => {
    const { subjects, times, mode, epochs, groupNames, permutations } = options;
    const permutation = require('../js/permutation');
    const software = { webR: '0.6.1', R: 'R test', permuco: 'test' };
    const summaries = (mode === 'multi' ? groupNames.map((_, i) => subjects.filter(s => s.groupIndex === i)) : [subjects])
      .map(group => times.map((time, index) => {
        const values = group.map(subject => subject.values[index]);
        return { time, mean: require('../js/core').mean(values), margin: analysis.ci95(values) };
      }));
    if (mode === 'within') {
      const { omnibus, comparisons } = await require('../js/repeated').run(options);
      const points = omnibus ? [{ ...omnibus, resamples: permutations + 1 }, ...comparisons] : comparisons;
      return { points, paired: comparisons, groups: summaries, resamples: 16, software };
    }
    const points = (await permutation.run(options)).map(point => ({ ...point, resamples: permutations + 1 }));
    const posthoc = groupNames.length ? (await permutation.runPairwise(options)).map(row => ({
      ...row, resamples: 24
    })) : [];
    return { points, posthoc, groups: summaries, resamples: permutations + 1, software };
  });
  const env={AbortController,sessionStorage:{getItem:()=>session,setItem:(_,value)=>{session=value;}},MetricsSignificantMedia:{rankIntervals:items=>items,showRanges:(ranges,meta)=>media.push({ranges,meta}),show:(results,meta)=>media.push({results,meta}),clear:()=>media.push(null)},document,MetricsCore:require('../js/core'),MetricsAnalysis:analysis,MetricsIsolation:require('../js/isolation'),MetricsWebR:{run:options=>{calls.push(options);return run(options);}},MetricsBusy:{start:()=>({step:async()=>{},update(){},end(){}}),run:async(_,fn)=>fn()},Blob,URL:{createObjectURL:b=>{blobs.push(b);return 'test';},revokeObjectURL(){}},setTimeout:()=>{}};
  const sandbox=vm.createContext(env);
  for (const script of ['project','settings-dialog','cell-outliers','factorial','statistics-ui']) vm.runInContext(fs.readFileSync(require.resolve('../js/'+script),'utf8'),sandbox);
  const allRows=records.flatMap((r,i)=>['A','B','C'].map((epoch,j)=>({subject:r.subject,epoch,value:[i+1,2*i+3,3*i+2][j],n_samples:3})));
  function ready(epochs=['A','B','C'],mode='summary',rows=allRows,selection=records,prepared=()=>[],metric='AWI'){
    const ctx={mode,dataset:{recordings:records},records:selection,metric,epoch:epochs[0],o:{norm:'none',from:0,to:1},analysisInput:mode==='summary'?{epochs,rows:rows.filter(r=>epochs.includes(r.epoch))}:{items:records.map(r=>({r})),alignment:{time:[0,1],values:records.map((r,i)=>[i+1,i+2])}},exportRows:[],prepared,setVisualIsolation(){},plot:(traces,options)=>plots.push({traces,options})};
    handlers['metrics-invalidated']({detail:{mode}});handlers['metrics-ready']({detail:ctx});return ctx;
  }
  return {get,ready,plots,blobs,allRows,handlers,media,calls,statsProject:env.MetricsStatsProject,project:env.MetricsProject,getSession:()=>session};
}
test('summary UI defaults to within-subject, displays omnibus/post-hoc and exports paired metadata',async()=>{
  const ui=setup();ui.ready();assert.equal(ui.get('design').value,'within');assert.equal(ui.get('groupEditor').hidden,true);assert.equal(ui.get('nullValue').disabled,true);
  await ui.get('runStats').onclick();assert.equal(ui.get('statsStatus').textContent,'');assert.match(ui.get('statsResults').textContent,/misure ripetute/);assert.match(ui.get('statsResults').textContent,/max-/);
  assert.equal(ui.get('significantOnly').checked, false);
  const [omnibus, paired, descriptives] = ui.get('statsResults').children;
  assert.match(omnibus.children[1].textContent, /gdl 1.*gdl 2.*η² parziale/);
  assert.match(paired.children[1].textContent, /IC 95% di Δ.*Cohen d_z/);
  assert.match(descriptives.children[1].textContent, /Media.*DS/);
  assert.deepEqual(paired.children[2].children.map(row => row.children[0].textContent), ['A − B', 'A − C', 'B − C']);
  assert.equal(ui.plots[0].options.categories.length,3);assert.equal(ui.plots.length,1);assert.equal(ui.plots[0].options.target,'statsGroupPlot');
  await ui.get('exportStats').onclick();const csv=await ui.blobs[0].text();assert.match(csv,/mean_difference/);assert.match(csv,/epoch_a/);assert.match(csv,/F a misure ripetute/);assert.match(csv,/max-/);
  assert.match(csv,/"webR \/ permuco","101","nessuna \(un test omnibus\)"/);
  assert.match(csv,/"webR \/ permuco","16","max-\|T\|"/);
  assert.deepEqual(ui.calls[0].epochs, ['A', 'B', 'C']);
  assert.match(csv, /contrast_ci_low/);
  assert.match(csv, /descriptives_json/);
  await ui.get('exportStatsInput').onclick();
  const input = await ui.blobs[1].text();
  assert.match(input, /"subject_index","subject_id","subject","group_index","group","sample_index","epoch","break_before","value"/);
  assert.match(input, /"1","a","a","1","Campione statistico","2","B","false","3"/);
  assert.equal(input.trim().split('\r\n').length, 13);
  ui.get('significantOnly').checked=true;ui.get('significantOnly').onchange();
  ui.ready(['A','B']);await ui.get('runStats').onclick();assert.equal(ui.get('statsStatus').textContent,'');
  ui.ready(['A'],'series');assert.equal(ui.get('design').value,'one');await ui.get('runStats').onclick();assert.equal(ui.get('statsStatus').textContent,'');
  ui.ready(['A','B']);assert.equal(ui.get('design').value,'within');
});
test('UI reports complete-case exclusions and clears stale results on invalidation',async()=>{
  const ui=setup();ui.ready(['A','B','C'],'summary',ui.allRows.filter(r=>!(r.subject==='d'&&r.epoch==='C')));
  await ui.get('runStats').onclick();assert.equal(ui.get('statsStatus').textContent,'');assert.equal(ui.media.at(-1).results[0].n,3);assert.equal(ui.media.at(-1).meta.excluded_subjects,'d');
  ui.handlers['metrics-invalidated']({detail:{mode:'summary'}});assert.equal(ui.get('exportStats').disabled,true);assert.equal(ui.get('statsResults').textContent,'');
  ui.ready(['A']);await ui.get('runStats').onclick();assert.equal(ui.get('statsStatus').textContent,'');assert.equal(ui.calls.at(-1).mode,'one');
});

test('significant filter omits nonsignificant rows while media receives corrected full time grid',async()=>{
  const ui=setup();ui.get('significantOnly').checked=true;ui.ready(['A'],'series');await ui.get('runStats').onclick();
  const result=ui.media.at(-1);assert.equal(result.meta.view,'series');assert.equal(result.results.length,2);
  const significant=result.results.filter(r=>Number.isFinite(r.pAdjusted)&&r.pAdjusted<=.05);
  assert.deepEqual(ui.plots.at(-1).options.significancePoints.map(p=>p.time),result.results.map(p=>p.time));
  assert.deepEqual(ui.plots.at(-1).options.significancePoints.map(p=>p.pAdjusted),result.results.map(p=>p.pAdjusted));
  const first = ui.get('statsResults').children[0];
  assert.equal(first.tagName === 'table' ? first.children[2].children.length : 0, significant.length);
  ui.get('significantOnly').checked=false;ui.get('significantOnly').onchange();assert.equal(ui.get('statsResults').children[0].children[2].children.length,2);
  ui.handlers['metrics-invalidated']({detail:{mode:'series'}});assert.equal(ui.media.at(-1),null);
});

test('statistical exclusions persist across views and preserve the loaded sample', async () => {
  const ui = setup();
  const ctx = ui.ready();
  const checkbox = ui.get('statsSampleList').children[3].children[0];
  checkbox.checked = true;
  checkbox.onchange();
  await ui.get('runStats').onclick();
  assert.equal(ui.media.at(-1).results[0].n, 3);
  assert.equal(ui.media.at(-1).meta.manually_excluded_subjects, 'd');
  assert.equal(ctx.records.length, 4);

  ui.ready(['A', 'B']);
  assert.equal(ui.get('statsSampleList').children[3].children[0].checked, true);
  ui.get('includeAllStats').onclick();
  await ui.get('runStats').onclick();
  assert.equal(ui.media.at(-1).results[0].n, 4);
});

test('outliers are flagged separately from sample exclusions', () => {
  const ui = setup(['d']);
  const { records } = ui.ready();
  const flaggedRow = () => ui.get('statsSampleList').children[3];
  assert.match(flaggedRow().className, /outlier-flagged/);
  assert.equal(flaggedRow().children[0].checked, false);

  ui.ready(['A', 'B'], 'summary', ui.allRows, records.slice(0, 3));
  assert.match(flaggedRow().className, /outlier-flagged/);
  assert.equal(flaggedRow().children[0].checked, true);
  assert.equal(flaggedRow().children[0].disabled, true);
});

test('group choices made in sample rows feed the analysis and survive exclusions', async () => {
  const ui = setup();
  ui.ready(['A']);
  const rows = () => ui.get('statsSampleList').children;

  ui.get('design').value = 'multi';
  ui.get('design').onchange();
  for (const index of [1, 3]) {
    const group = rows()[index].children[1];
    group.value = 'g2';
    group.onchange();
  }

  const exclusion = rows()[3].children[0].children[0];
  exclusion.checked = true;
  exclusion.onchange();
  assert.equal(rows()[3].children[1].value, 'g2');
  ui.get('includeAllStats').onclick();
  await ui.get('runStats').onclick();
  assert.equal(ui.media.at(-1).meta.group_assignments, 'a:Gruppo 1; b:Gruppo 2; c:Gruppo 1; d:Gruppo 2');
  assert.equal(ui.calls.length, 1);
  assert.equal(ui.calls[0].groupNames.join(', '), 'Gruppo 1, Gruppo 2');
  await ui.get('exportStats').onclick();
  const csv = await ui.blobs[0].text();
  assert.match(csv, /"webR \/ permuco","24","max-\|T\| congiunto: coppie × epoche"/);
  assert.match(csv, /"t gruppi indipendenti/);
});

test('sample search mixes inclusive ranges, single numbers and names', () => {
  const records = ['02','03','04','07','08','09','12','103','112'].map(number => ({
    id: 'demo_' + number, subject: 'DEMO_' + number
  }));
  records.push({id: 'demo_06', subject: 'Rossi'}, {id: 'extra', subject: 'Verdi'});
  const ui = setup([], records);
  ui.ready();
  const search = ui.get('statsSampleSearch');
  const list = ui.get('statsSampleList');
  function searchNames(value) {
    search.value = value;
    search.handlers.input();
    return list.children.map(label => label.children[1].textContent);
  }

  assert.deepEqual(searchNames('03-08, 12'), ['DEMO_03','DEMO_04','DEMO_07','DEMO_08','DEMO_12','Rossi']);
  assert.deepEqual(searchNames('08 – 07, verdi, 08'), ['DEMO_07','DEMO_08','Verdi']);
});

test('filtered group assignments and renames only take effect on confirmation', async () => {
  const ui = setup();
  ui.ready(['A','B']);
  await ui.get('runStats').onclick();
  const dialog = ui.get('statsSettingsDialog');
  const search = ui.get('statsSampleSearch');
  const refilter = text => { search.value = text; search.handlers.input(); };
  const edit = () => {
    ui.get('openStatsSettings').click();
    ui.get('design').value = 'multi';
    ui.get('design').onchange();
    const input = ui.get('groupNames').children[1].children[0].children[0];
    input.value = 'Controllo';
    input.onchange();
    const list = ui.get('statsSampleList');
    refilter(' , ');
    assert.equal(list.children.length, 4);
    assert.equal(ui.get('statsGroupQuickAssign').hidden, true);
    refilter('D, b, , D, sconosciuto');
    assert.deepEqual(list.children.map(row => row.children[0].children[1].textContent), ['b', 'd']);
    const buttons = ui.get('statsGroupQuickButtons');
    assert.equal(buttons.children[1].textContent, 'Controllo');
    buttons.children[1].click();
    assert.deepEqual(list.children.map(row => row.children[1].value), ['g2', 'g2']);
  };
  edit();
  assert.equal(ui.getSession(), null);
  assert.equal(ui.get('exportStats').disabled, false);
  dialog.dismiss.click();
  assert.equal(ui.get('design').value, 'within');
  assert.equal(ui.get('exportStats').disabled, false);
  edit();
  dialog.confirm.click();
  assert.equal(ui.get('exportStats').disabled, true);
  const saved = JSON.parse(ui.getSession());
  assert.equal(saved.groups[1].name, 'Controllo');
  assert.deepEqual(saved.assignments, [['b','g2'],['d','g2']]);
});

test('unavailable webR leaves export disabled and permits retry', async () => {
  const ui = setup([], undefined, async () => { throw new Error('Impossibile caricare webR e permuco.'); });
  ui.ready(['A', 'B']);
  await ui.get('runStats').onclick();
  assert.match(ui.get('statsStatus').textContent, /Impossibile caricare webR/);
  assert.equal(ui.get('exportStats').disabled, true);
  assert.equal(ui.get('runStats').disabled, false);
  assert.equal(ui.get('exportStatsInput').disabled, true);
});

test('p-value thresholds apply on OK, update the report without recalculation, and reject invalid order', async () => {
  const ui = setup();
  ui.ready(['A', 'B']);
  await ui.get('runStats').onclick();
  const dialog = ui.get('statsSettingsDialog');
  ui.get('openStatsSettings').click();
  assert.equal(ui.get('pThresholdSingle').value, '0.05');
  assert.match(ui.get('pThresholdNonSignificant').textContent, /> 0,05/);
  ui.get('pThresholdTriple').value = '0.02';
  dialog.confirm.click();
  assert.equal(dialog.open, true);
  assert.equal(ui.get('pThresholdError').hidden, false);
  assert.equal(ui.getSession(), null);

  ui.get('pThresholdSingle').value = '0.2';
  ui.get('pThresholdDouble').value = '0.04';
  dialog.confirm.click();
  assert.equal(dialog.open, false);
  assert.equal(ui.calls.length, 1);
  assert.deepEqual(JSON.parse(ui.getSession()).pThresholds, { single: .2, double: .04, triple: .02 });
  assert.equal(ui.plots.at(-1).options.pThresholds.single, .2);
  assert.equal(ui.media.at(-1).meta.p_threshold_triple, .02);
  assert.match(ui.get('significantOnlyLabel').textContent, /≤ 0,2/);
  await ui.get('exportStats').onclick();
  assert.match(await ui.blobs[0].text(), /"p_threshold_single","p_threshold_double","p_threshold_triple"/);

  ui.get('openStatsSettings').click();
  ui.get('pThresholdSingle').value = '0.5';
  dialog.dismiss.click();
  assert.equal(ui.get('pThresholdSingle').value, '0.2');
  assert.equal(ui.plots.at(-1).options.pThresholds.single, .2);
});


test('independent stimulus comparison sends disjoint subjects to webR and exports their actual epoch', async () => {
  const ui = setup();
  const rows = ui.allRows.filter(row => ['a','b'].includes(row.subject) ? row.epoch==='A' : row.epoch==='B');
  ui.ready(['A','B'], 'summary', rows);
  ui.get('design').value = 'between';
  ui.get('design').onchange();
  await ui.get('runStats').onclick();
  assert.equal(ui.get('statsStatus').textContent, '');
  assert.equal(ui.calls[0].mode, 'multi');
  assert.deepEqual(Array.from(ui.calls[0].groupNames), ['A','B']);
  assert.deepEqual(Array.from(ui.calls[0].subjects, subject => subject.values.length), [1,1,1,1]);
  assert.equal(ui.media.at(-1).results.length, 1);
  assert.match(ui.media.at(-1).results[0].test, /t gruppi indipendenti/);
  assert.deepEqual(Array.from(ui.plots.at(-1).options.categories), ['A','B']);
  assert.equal(ui.plots.at(-1).options.comparisons[0].epochA, 'A');
  assert.equal(ui.plots.at(-1).options.comparisons[0].epochB, 'B');
  await ui.get('exportStatsInput').onclick();
  const csv = await ui.blobs[0].text();
  assert.match(csv, /"1","a","a","1","A","1","A"/);
  assert.match(csv, /"3","c","c","2","B","1","B"/);
});

test('manual outlier flags are scoped to a cell and do not change global subject exclusions', async () => {
  const ui = setup();
  const prepared = (records, epoch) => records.map((r, i) => ({r,series:{time:[0,1],values:[i+1,i+2]}}));
  const ctx = ui.ready(['A','B'],'summary',ui.allRows,undefined,prepared);
  ctx.exportRows.push({row_type:'subject',subject:'a',epoch:'A'}, {row_type:'subject',subject:'a',epoch:'B'});
  const anchor = ui.get('anchor');anchor.dataset.subjectId='a';
  function open(epoch='A'){
    ui.handlers['metrics-isolate-subject']({detail:{id:'a',epoch,anchor}});
  }
  open();
  assert.equal(ui.get('pointOutlierMenu').popoverOpen,true);
  assert.match(ui.get('pointOutlierIdentity').textContent,/a · A/);
  assert.equal(ui.get('resetPointOutlier').hidden,true);
  ui.get('markPointOutlier').click();
  assert.equal(ui.get('pointOutlierMenu').popoverOpen,false);
  assert.equal(ctx.exportRows[0].outlier_status,'flagged');
  assert.equal(ctx.exportRows[0].outlier_source,'manual');
  assert.equal(ctx.exportRows[1].outlier_source,'automatic');
  open('B');
  assert.equal(ui.get('resetPointOutlier').hidden,true);
  assert.equal(ui.get('markPointNormal').attributes['aria-checked'],'true');
  ui.get('closePointOutlierMenu').click();
  open();
  assert.equal(ui.get('markPointOutlier').attributes['aria-checked'],'true');
  assert.equal(ui.get('resetPointOutlier').hidden,false);
  ui.get('markPointNormal').click();
  assert.equal(ctx.exportRows[0].outlier_status,'within');
  assert.equal(ctx.exportRows[0].outlier_source,'manual');
  await ui.get('runStats').onclick();
  assert.equal(ui.media.at(-1).results[0].n,4);
  assert.equal(ui.media.at(-1).meta.manually_excluded_subjects,'');
  assert.deepEqual(JSON.parse(ui.media.at(-1).meta.manual_outlier_flags),
    [{subject_id:'a',subject:'a',epoch:'A',metric:'AWI',outlier:false}]);
  open();ui.get('resetPointOutlier').click();
  assert.equal(ctx.exportRows[0].outlier_source,'automatic');
  await ui.get('exportStats').onclick();
  assert.match(await ui.blobs[0].text(),/manual_outlier_flags/);
  ui.ready(['A','B'],'summary',ui.allRows,undefined,prepared);
  open();assert.equal(ui.get('resetPointOutlier').hidden,true);
});

test('manual flags survive view changes and clear on replacement of the dataset', () => {
  const ui = setup();
  const prepared = records => records.map((r,i)=>({r,series:{time:[0,1],values:[i+1,i+2]}}));
  const anchor=ui.get('anchor');anchor.dataset.subjectId='a';
  const open=epoch=>ui.handlers['metrics-isolate-subject']({detail:{id:'a',epoch,anchor}});
  ui.ready(['A','B'],'summary',ui.allRows,undefined,prepared);
  open('A');ui.get('markPointOutlier').click();
  let ctx=ui.ready(['A'],'series',ui.allRows,undefined,prepared);
  open('A');assert.equal(ui.get('markPointOutlier').attributes['aria-checked'],'true');
  ui.get('closePointOutlierMenu').click();
  ctx.metric='OTHER';
  ui.handlers['metrics-ready']({detail:ctx});
  open('A');assert.equal(ui.get('resetPointOutlier').hidden,true);
  ui.get('closePointOutlierMenu').click();
  ctx.metric='AWI';ui.handlers['metrics-ready']({detail:ctx});
  open('A');assert.equal(ui.get('resetPointOutlier').hidden,false);
  ui.handlers['metrics-dataset-replaced']();
  ui.handlers['metrics-ready']({detail:ctx});
  open('A');assert.equal(ui.get('resetPointOutlier').hidden,true);
});

test('Non outlier overrides a detected outlier and automatic reset restores the detector', () => {
  const records=['a','b','c','d','e','f'].map(id=>({id,subject:id}));
  const ui=setup([],records);
  ui.get('outlierSummary').value='iqr';
  const prepared=records=>records.map((r,i)=>({r,series:{time:[0,1],values:[i===5?100:i,i===5?100:i]}}));
  const ctx=ui.ready(['A','B'],'summary',ui.allRows,records,prepared);
  ctx.exportRows.push({row_type:'subject',subject:'f',epoch:'A'});
  const anchor=ui.get('anchor');anchor.dataset.subjectId='f';
  const open=()=>ui.handlers['metrics-isolate-subject']({detail:{id:'f',epoch:'A',anchor}});
  open();assert.equal(ui.get('markPointOutlier').attributes['aria-checked'],'true');
  ui.get('markPointNormal').click();
  assert.equal(ctx.exportRows[0].outlier_status,'within');
  assert.equal(ctx.exportRows[0].outlier_automatic_status,'flagged');
  open();ui.get('resetPointOutlier').click();
  assert.equal(ctx.exportRows[0].outlier_status,'flagged');
  assert.equal(ctx.exportRows[0].outlier_source,'automatic');
});

test('a single within/between model derives the engine design from measures and grouping',()=>{
 const ui=setup();ui.ready(['A','B']);
 assert.equal(ui.get('design').value,'within');
 ui.get('betweenFactor').value='assigned';ui.get('betweenFactor').onchange();
 assert.equal(ui.get('design').value,'mixed');assert.equal(ui.get('groupEditor').hidden,false);
 ui.ready(['A']);assert.equal(ui.get('design').value,'multi');
 ui.get('betweenFactor').value='none';ui.get('betweenFactor').onchange();
 assert.equal(ui.get('design').value,'one');
 ui.ready(['A','B']);assert.equal(ui.get('design').value,'within');
 ui.get('betweenFactor').value='stimulus';ui.get('betweenFactor').onchange();
 assert.equal(ui.get('design').value,'between');
 ui.ready(['A'],'series');assert.equal(ui.get('betweenFactor').value,'none');assert.equal(ui.get('design').value,'one');
 ui.ready(['A','B']);assert.equal(ui.get('betweenFactor').value,'stimulus');assert.equal(ui.get('design').value,'between');
});

for (const scenario of ['summary','series','cluster','empty cluster']) {
  test('saved report restores tables, plots and CSVs without a test run: '+scenario, async () => {
    const mode = scenario === 'summary' ? 'summary' : 'series';
    const cluster = scenario.includes('cluster');
    const engine = cluster ? async () => ({
      points:[], groups:[[{mean:2,sd:1,margin:1},{mean:3,sd:2,margin:1}]],
      clusters:scenario === 'empty cluster' ? [] : [{
        startIndex:0,endIndex:1,peakIndex:1,start:0,end:1,samples:2,
        direction:1,statistic:Infinity,peakStatistic:Infinity,pAdjusted:.01
      }], resamples:101, software:{webR:'test',R:'R',permuco:'test'}
    }) : undefined;
    const first=setup([],undefined,engine), epochs=mode==='series' ? ['A'] : ['A','B','C'];
    first.ready(epochs,mode);
    if (cluster) first.get('temporalCorrection').value='cluster';
    await first.get('runStats').onclick();
    assert.equal(first.get('exportStats').disabled,false);
    first.get('statsDetails').open=true;
    const file=first.project.pack({stats:first.statsProject.capture()},[]);
    const second=setup();
    const {state:{stats}}=await second.project.unpack(file);
    const saved=second.statsProject.readHistory(stats,mode,'AWI','A');
    second.statsProject.restore(stats,mode);
    second.ready(epochs,mode);
    second.statsProject.restoreFilters(stats);
    second.statsProject.restoreHistory(saved);
    assert.equal(second.calls.length,0);
    assert.equal(second.get('statsDetails').open,true);
    assert.equal(second.get('statsResults').textContent,first.get('statsResults').textContent);
    assert.equal(JSON.stringify(second.plots.at(-1)),JSON.stringify(first.plots.at(-1)));
    for (const id of ['exportStats','exportStatsInput']) {
      assert.equal(second.get(id).disabled,false);
      await first.get(id).onclick();
      await second.get(id).onclick();
      assert.equal(await second.blobs.at(-1).text(),await first.blobs.at(-1).text());
    }
    second.ready(epochs,mode);
    assert.equal(second.statsProject.capture().analyses.length,1);
    assert.equal(second.get('exportStats').disabled,false);
    assert.equal(second.statsProject.readAnalysis({},mode,'AWI','A'),null);
  });
}

test('multiple reports survive view changes, a failed rerun and a project opened on an untested metric', async () => {
  const first=setup();
  function select(ui,metric,epoch) { ui.ready([epoch],'series',undefined,undefined,undefined,metric); }
  for (const [metric,epoch] of [['AWI','A'],['AWI','B'],['TLI','A']]) {
    select(first,metric,epoch);
    assert.equal(first.get('exportStats').disabled,true);
    await first.get('runStats').onclick();
    assert.equal(first.get('exportStats').disabled,false);
  }
  select(first,'AWI','B');
  assert.equal(first.media.at(-1).meta.epoch,'B');
  assert.equal(first.calls.length,3);
  await first.get('runStats').onclick();
  assert.equal(first.statsProject.capture().analyses.length,3);
  first.get('seed').value='99';
  select(first,'AWI','B');
  assert.equal(first.get('exportStats').disabled,true);
  await first.get('runStats').onclick();
  first.get('seed').value='-1';
  await first.get('runStats').onclick();
  assert.equal(first.statsProject.capture().analyses.length,4);
  first.get('seed').value='42';
  select(first,'New','C');
  const second=setup(), file=first.project.pack(first.statsProject.capture(),[]);
  const {state}=await second.project.unpack(file);
  const archive=second.statsProject.readHistory(state,'series','New','C');
  second.statsProject.restore(state,'series');
  select(second,'New','C');
  second.statsProject.restoreHistory(archive);
  assert.equal(second.get('exportStats').disabled,true);
  for (const [metric,epoch] of [['TLI','A'],['AWI','B'],['AWI','A']]) {
    select(second,metric,epoch);
    assert.equal(second.get('exportStats').disabled,false);
    assert.equal(second.media.at(-1).meta.metric,metric);
    assert.equal(second.media.at(-1).meta.epoch,epoch);
  }
  second.get('seed').value='99';
  select(second,'AWI','B');
  assert.equal(second.media.at(-1).meta.seed,99);
  second.handlers['metrics-sources-changed']();
  select(second,'AWI','B');
  assert.equal(second.get('exportStats').disabled,true);
  second.get('historyChoice').value='0';
  second.get('historyChoice').onchange();
  assert.match(second.get('historyResults').textContent,/AWI/);
  await second.get('historyExport').onclick();
  assert.match(await second.blobs[0].text(),/AWI/);
  assert.equal(second.calls.length,0);
  second.handlers['metrics-dataset-replaced']();
  assert.equal(second.statsProject.capture().analyses.length,0);
});

test('single-result legacy projects migrate into the analysis archive', async () => {
  const first=setup();
  first.ready(); await first.get('runStats').onclick();
  const state=first.statsProject.capture();
  state.analysis=state.analyses[0][1];
  delete state.analyses; delete state.sourceRevision;
  const second=setup();
  const archive=second.statsProject.readHistory(state,'summary','AWI','A');
  second.statsProject.restore(state,'summary');
  second.ready(); second.statsProject.restoreHistory(archive);
  assert.equal(second.get('exportStats').disabled,false);
  assert.equal(second.statsProject.capture().analyses.length,1);
  assert.equal(second.calls.length,0);
});

test('a flagged cell is removed from statistical input without excluding the subject in other epochs',async()=>{
 const ui=setup(),prepared=records=>records.map((r,i)=>({r,series:{time:[0,1],values:[i+1,i+2]}}));
 ui.ready(['A','B'],'summary',ui.allRows,undefined,prepared);
 const anchor=ui.get('anchor');anchor.dataset.subjectId='a';
 ui.handlers['metrics-isolate-subject']({detail:{id:'a',epoch:'A',anchor}});
 ui.get('markPointOutlier').click();await ui.get('runStats').onclick();
 assert.deepEqual(ui.calls.at(-1).subjects.map(s=>s.id),['b','c','d']);
 assert.deepEqual(Array.from(ui.statsProject.capture().exclusions),[]);
 ui.ready(['B'],'summary',ui.allRows,undefined,prepared);await ui.get('runStats').onclick();
 assert.deepEqual(ui.calls.at(-1).subjects.map(s=>s.id),['a','b','c','d']);
});


test('Solo outlier previews exact subject by epoch cells, never healthy epochs of the same subject',()=>{
 const ui=setup(),prepared=records=>records.map((r,i)=>({r,series:{time:[0,1],values:[i+1,i+2]}}));
 let ctx=ui.ready(['A','B'],'summary',ui.allRows,undefined,prepared);
 const anchor=ui.get('anchor');
 for(const [id,epoch] of [['a','A'],['b','B']]){
   anchor.dataset.subjectId=id;
   ui.handlers['metrics-isolate-subject']({detail:{id,epoch,anchor}});
   ui.get('markPointOutlier').click();
 }
 ctx=ui.ready(['A','B'],'summary',ui.allRows,undefined,prepared);
 let preview;
 ctx.setVisualIsolation=(ids,pair,cells)=>{preview=JSON.parse(JSON.stringify(cells));};
 ui.get('isolateOutliers').click();
 assert.deepEqual(preview,[{id:'a',epoch:'A'},{id:'b',epoch:'B'}]);
 ui.get('subjectEpochFilter').value='B';
 ui.get('subjectEpochFilter').handlers.change();
 assert.deepEqual(preview,[{id:'b',epoch:'B'}]);
 ui.get('isolateOutliers').click();
 assert.deepEqual(preview,[]);
 assert.deepEqual(Array.from(ui.statsProject.capture().exclusions),[]);
});
