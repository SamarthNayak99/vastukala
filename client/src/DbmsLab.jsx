import DemoButton from './DemoButton';
import React,{useEffect,useRef,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {api} from './api';
import {lessons,challenges,normalizationSteps} from './lab-content';
import './lab.css';
import ErDiagrams from './ErDiagrams';

function useLabData(path){const[state,set]=useState({data:null,error:'',loading:true});useEffect(()=>{let alive=true;set({data:null,error:'',loading:true});api(path).then(data=>alive&&set({data,error:'',loading:false})).catch(e=>alive&&set({data:null,error:e.message,loading:false}));return()=>{alive=false;};},[path]);return state;}
function Notice({error,loading}){return error?<p role="alert" className="lab-error">{error}</p>:loading?<p role="status">Reading the database…</p>:null;}
export function DataTable({rows=[],columns,title='Query result'}){const keys=columns||Object.keys(rows[0]||{});return <div className="lab-data"><p className="lab-table-label">{title} <span>{rows.length} {rows.length===1?'row':'rows'}</span></p>{!rows.length?<p className="lab-empty">No matching rows. Try different parameters; unknown attributes do not count as matches.</p>:<div className="lab-table-scroll" tabIndex={0} role="region" aria-label={title}><table><thead><tr>{keys.map(k=><th scope="col" key={k}>{k}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{keys.map(k=><td key={k}>{r[k]===null?<em className="lab-null">NULL</em>:typeof r[k]==='object'?JSON.stringify(r[k]):String(r[k])}</td>)}</tr>)}</tbody></table></div>}</div>;}
function Sql({sql,title='SQL executed'}){return <div className="lab-sql"><span>{title}</span><pre tabIndex={0}><code>{sql}</code></pre></div>;}
function QueryResult({result}) {
 const [showAll,setShowAll]=useState(false);
 const rows=showAll?result.rows:result.rows.slice(0,10);
 return <section className="lab-output" aria-label="Execution result">
  <div className="lab-result-heading">
   <strong role="status">{result.rowCount} {result.rowCount===1?'row':'rows'} returned</strong>
   <span>{result.elapsedMs} ms</span>
  </div>
  <p>{result.explanation}</p>
  <DataTable rows={rows} columns={result.columns}/>
  {result.rows.length>10&&<button onClick={()=>setShowAll(!showAll)}>{showAll?'Show first 10 rows':`Show all ${result.rows.length} rows`}</button>}
  <details>
   <summary>Show SQL and parameters</summary>
   <Sql sql={result.sql}/>
   <Sql title="Bound parameter values" sql={JSON.stringify(result.values,null,2)}/>
   <p className="lab-fine">{result.label} · Read-only · Up to 200 rows</p>
  </details>
  {result.relatedTables&&<details>
   <summary>See the tables behind this result</summary>
   {result.relatedTables.map(t=><DataTable key={t.name} title={t.name} rows={t.rows}/>)}
  </details>}
  {result.plan&&<Plan value={result.plan} title="Actual catalogue execution plan"/>}
 </section>;
}
function Plan({value,title}){const p=value?.[0],walk=(node,depth=0)=>node?[{node:node['Node Type'],relation:node['Relation Name']||'',index:node['Index Name']||'',estimated_rows:node['Plan Rows'],actual_rows:node['Actual Rows'],loops:node['Actual Loops'],level:depth},...(node.Plans||[]).flatMap(n=>walk(n,depth+1))]:[];return <section className="lab-plan"><h3>{title}</h3><p>Planning: {p?.['Planning Time']} ms · Execution: {p?.['Execution Time']} ms</p><DataTable rows={walk(p?.Plan)} title="Plan nodes · level indicates nesting"/><details><summary>Full PostgreSQL plan, including buffers</summary><pre>{JSON.stringify(value,null,2)}</pre></details></section>;}
function Select({label,value,onChange,items,blank=false,disabled=false}){return <label>{label}<select disabled={disabled} value={value??''} onChange={e=>onChange(e.target.value)}>{blank&&<option value="">Choose…</option>}{items.map(x=><option key={String(x.value)} value={x.value}>{x.label}</option>)}</select></label>;}
const options=items=>(items||[]).map(x=>({value:x.name,label:x.name}));
function Params({kind,p,set,tax,buildings}){const update=(k,v)=>set(old=>({...old,[k]:v}));const buildingOptions=buildings.map(b=>({value:b.id,label:`${b.name} · ${b.state}`}));return <div className="lab-params">
 {['relationships','sets'].includes(kind)&&<Select label="First monument" value={p.building} onChange={v=>update('building',Number(v))} items={buildingOptions} blank/>}
 {kind==='sets'&&<><Select label="Second monument" value={p.other} onChange={v=>update('other',Number(v))} items={buildingOptions.filter(x=>x.value!==p.building)} blank/><Select label="Set operation" value={p.operation||'shared'} onChange={v=>update('operation',v)} items={[{value:'shared',label:'Shared · INTERSECT'},{value:'first-only',label:'First only · EXCEPT'},{value:'second-only',label:'Second only · EXCEPT'}]}/></>}
 {kind==='joins'&&<Select label="Join behaviour" value={p.join||'left'} onChange={v=>update('join',v)} items={[{value:'left',label:'LEFT JOIN · keep unmatched states'},{value:'inner',label:'INNER JOIN · matched monuments only'}]}/>}
 {['filters','state','empires'].includes(kind)&&<Select label="State / UT" value={p.state||'Karnataka'} onChange={v=>update('state',v)} items={options(tax?.states)}/>}
 {kind==='filters'&&<><Select label="Required material" value={p.material||'Sandstone'} onChange={v=>update('material',v)} items={options(tax?.materials)}/><Select label="Required element" value={p.element||'Carved pillar'} onChange={v=>update('element',v)} items={options(tax?.elements)}/></>}
 {kind==='division'&&<fieldset><legend>Require every selected element · choose up to six</legend><div className="lab-element-options">{tax?.elements.map(e=><label key={e.id}><input type="checkbox" checked={(p.elements||[]).includes(e.name)} disabled={(p.elements||[]).length>=6&&!(p.elements||[]).includes(e.name)} onChange={()=>update('elements',(p.elements||[]).includes(e.name)?p.elements.filter(n=>n!==e.name):[...(p.elements||[]),e.name])}/>{e.name}</label>)}</div></fieldset>}
 {kind==='aggregation'&&<Select label="Count expression" value={String(p.distinct??true)} onChange={v=>update('distinct',v==='true')} items={[{value:'true',label:'COUNT(DISTINCT b.id) · unique monuments'},{value:'false',label:'COUNT(*) · joined-row counting trap'}]}/>}
 {kind==='indexes'&&<Select label="Site ID to search" value={p.building} onChange={v=>update('building',Number(v))} items={(tax?.sites||[]).map(s=>({value:s.id,label:`${s.name} · site ${s.id}`}))} blank/>}
 {kind==='temporal'&&<><label>Start year · negative = BCE<input type="number" min="-4000" max="2100" value={p.from??1200} onChange={e=>update('from',e.target.value)}/></label><label>End year · no year zero<input type="number" min="-4000" max="2100" value={p.to??1300} onChange={e=>update('to',e.target.value)}/></label></>}
 </div>;}
function defaultParams(id,buildings,tax){const first=buildings.find(b=>b.slug==='taj-mahal-agra')||buildings[0],second=buildings.find(b=>b.slug==='humayuns-tomb-delhi')||buildings[1];return id==='relationships'?{building:first?.id}:id==='sets'?{building:first?.id,other:second?.id,operation:'shared'}:id==='indexes'?{building:tax?.sites[0]?.id}:id==='division'?{elements:['Mandapa','Courtyard']}:id==='temporal'?{from:1200,to:1300}:{};}
function QueryExercise({lesson,tax,buildings,preset}){
 const [p,set]=useState(()=>preset?.params??defaultParams(lesson.query,buildings,tax));
 const [result,setResult]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const revision=useRef(0);
 function change(next){
  revision.current++;
  set(next);
  setResult(null);
  setError('');
  setBusy(false);
 }
 async function run(params){
  const version=++revision.current;
  setBusy(true);setError('');setResult(null);
  try{
   const r=await api('/lab/query',{method:'POST',body:JSON.stringify({template:lesson.query,params})});
   if(revision.current===version)setResult(r);
  }catch(e){if(revision.current===version)setError(e.message);}
  finally{if(revision.current===version)setBusy(false);}
 }
 function demo(){
  const examples={
   filters:{state:'Gujarat',material:'Sandstone',element:'Curvilinear shikhara'},
   division:{elements:['Dome','Garden']},temporal:{from:-3000,to:-1500},
   empires:{state:'Uttar Pradesh'},joins:{join:'left'},aggregation:{distinct:true}
  };
  const params=preset?.params??examples[lesson.query]??defaultParams(lesson.query,buildings,tax);
  set(params);
  run(params);
 }
 return <section className="lab-exercise">
  <h2>{preset?.question??'Try the query'}</h2>
  <p>{preset?.tip??'Choose your inputs, then run the query. Open the SQL after you’ve looked at the result.'}</p>
  <DemoButton disabled={busy} onDemo={demo}>Load the example and run this read-only query</DemoButton>
  <Params kind={lesson.query} p={p} set={change} tax={tax} buildings={buildings}/>
  <button className="button" disabled={busy} onClick={()=>run(p)}>{busy?'Executing…':'Run query ↗'}</button>
  <Notice error={error}/>{result&&<QueryResult result={result}/>}
 </section>;
}

function Normalization(){const[step,set]=useState(0),s=normalizationSteps[step];return <section className="lab-exercise"><p className="eyebrow">ILLUSTRATIVE NORMALIZATION WALKTHROUGH</p>
 <DemoButton onDemo={()=>set(3)}>See the tables after normalization to 3NF</DemoButton><div className="lab-step-buttons">{normalizationSteps.map((x,i)=><button key={x.title} aria-pressed={i===step} onClick={()=>set(i)}>{i+1}. {x.title}</button>)}</div><h2>{s.title}</h2><p>{s.text}</p><DataTable rows={s.rows} title="Teaching example · fictional rows"/><p className="lab-insight">{s.problem}</p>{step===3&&<Sql title="Simplified normalized DDL · illustrative example" sql={'CREATE TABLE states (name text PRIMARY KEY, kind text);\nCREATE TABLE sites (id int PRIMARY KEY, name text, state text REFERENCES states(name));\nCREATE TABLE buildings (id int PRIMARY KEY, name text, site_id int REFERENCES sites(id));\nCREATE TABLE materials (id int PRIMARY KEY, name text UNIQUE);\nCREATE TABLE building_materials (\n building_id int REFERENCES buildings(id),\n material_id int REFERENCES materials(id),\n usage_notes text, PRIMARY KEY (building_id, material_id));'}/>}</section>;}
function Practice({transactions=false}){const[scenario,set]=useState(transactions?'transaction-failure':'duplicate'),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');const run=async(value)=>{setBusy(true);setError('');setResult(null);try{setResult(await api('/lab/practice',{method:'POST',body:JSON.stringify({scenario:value})}));}catch(e){setError(e.message);}finally{setBusy(false);}};return <section className="lab-exercise"><p className="eyebrow">ISOLATED PRACTICE</p><h2>{transactions?'Watch the whole transaction.':'Make a deliberate mistake.'}</h2><p>Fresh, fictional rows in PostgreSQL temporary tables. The heritage catalogue is never written.</p><DemoButton disabled={busy} onDemo={()=>{
  const value=transactions?'transaction-failure':'foreign';
  set(value);run(value);
 }}>{transactions?'Watch a failed save roll back':'Check a missing parent key'}</DemoButton>
 <Select label="Exercise" disabled={busy} value={scenario} onChange={v=>{set(v);setResult(null);}} items={(transactions?[['transaction-failure','Failed save → ROLLBACK'],['transaction-success','Successful save → COMMIT']]:[['duplicate','Duplicate association · UNIQUE'],['foreign','Missing parent · FOREIGN KEY'],['dates','Reversed dates · CHECK']]).map(([value,label])=>({value,label}))}/><button className="button" onClick={()=>run(scenario)} disabled={busy}>{busy?'Running exercise…':'Run practice ↗'}</button><Notice error={error}/>{result&&<div className="lab-output"><span className="lab-badge">{result.label}</span><details><summary>Inspect the temporary tables and starting rows</summary><Sql title="Actual practice setup" sql={result.setup}/></details><Sql sql={result.sql}/><DataTable title="Statement-by-statement trace · inside the transaction" rows={result.trace}/>{result.error?<div className="lab-expected-error"><strong>Expected database rejection · SQLSTATE {result.error.code}</strong><p>{result.error.message}</p><small>Constraint: {result.error.constraint}</small></div>:<p className="lab-success">COMMIT succeeded within the temporary practice database session.</p>}<p>{result.explanation}</p><div className="lab-before-after">{['before','after'].map(phase=><div key={phase}><h3>{phase==='before'?'Before BEGIN':'After COMMIT / ROLLBACK'}</h3><DataTable rows={result[phase].buildings} title="lab_buildings"/><DataTable rows={result[phase].links} title="lab_links"/></div>)}</div><p className="lab-fine">{result.isolation}</p></div>}</section>;}
function Performance(){const[result,set]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');return <section className="lab-exercise"><p className="eyebrow">SEPARATE SCALE EXPERIMENT</p><h2>What changes at 40,000 rows?</h2><p>Create a disposable synthetic table, measure a selective query, add an index, and measure again. No researched monuments are generated or changed.</p><button className="button" disabled={busy} onClick={async()=>{setBusy(true);setError('');set(null);try{set(await api('/lab/performance',{method:'POST',body:'{}'}));}catch(e){setError(e.message);}finally{setBusy(false);}}}>{busy?'Measuring PostgreSQL…':'Run before / after experiment ↗'}</button><Notice error={error}/>{result&&<div className="lab-output"><span className="lab-badge">{result.label}</span><Sql title="Synthetic setup" sql={result.setup}/><Sql sql={result.sql}/><Plan title="Before the index" value={result.before}/><Sql title="Index created in this temporary session" sql={result.indexSql}/><Plan title="After the index" value={result.after}/><p>{result.explanation}</p></div>}</section>;}

function SchemaExplorer({schema,initial='buildings',highlight=[]}){
 const detail=useRef(null);
 const[selected,set]=useState(initial),sample=useLabData(`/lab/tables/${selected}`);const table=schema.tables.find(t=>t.name===selected);const positions=Object.fromEntries(schema.tables.map((t,i)=>[t.name,{x:20+(i%4)*245,y:25+Math.floor(i/4)*125}]));return <section className="lab-schema"><p className="eyebrow">ACTUAL POSTGRESQL SCHEMA</p><h2>Follow the relationships.</h2><p>Select a table to inspect its columns, constraints, indexes and public sample rows. Arrows point from the referencing table to its parent (many → one); junction pairs produce many-to-many relationships.</p><DemoButton onDemo={()=>{set('building_elements');detail.current?.scrollIntoView({block:'start'});}}>Follow the two keys in building_elements</DemoButton>
 <div className="lab-diagram" tabIndex={0} role="region" aria-label="Scrollable interactive database diagram"><svg viewBox={`0 0 1000 ${Math.ceil(schema.tables.length/4)*125+30}`} width="1000" height={Math.ceil(schema.tables.length/4)*125+30} aria-label="Public content tables and foreign-key relationships"><defs><marker id="lab-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6" fill="none" stroke="currentColor"/></marker></defs>{schema.tables.flatMap(t=>t.constraints.filter(c=>c.kind==='f'&&positions[c.referenced_table]).map(c=>{const a=positions[t.name],b=positions[c.referenced_table],hot=selected===t.name||selected===c.referenced_table;return <path key={c.name} className={hot?'is-highlighted':''} d={`M${a.x+110},${a.y+30} C${a.x+110},${a.y+85} ${b.x+110},${b.y-35} ${b.x+110},${b.y}`} markerEnd="url(#lab-arrow)"><title>{t.name} → {c.referenced_table}: {c.definition}</title></path>;}))}{schema.tables.map(t=>{const p=positions[t.name];return <g key={t.name} transform={`translate(${p.x},${p.y})`} role="button" tabIndex={0} aria-label={`Inspect table ${t.name}`} aria-pressed={selected===t.name} className={selected===t.name?'is-selected':highlight.includes(t.name)?'is-related':''} onClick={()=>set(t.name)} onKeyDown={e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();set(t.name);}}}><rect width="220" height="60" rx="3"/><text x="12" y="26">{t.name}</text><text className="lab-node-sub" x="12" y="46">{t.columns.length} columns · {t.constraints.filter(c=>c.kind==='f').length} foreign keys</text></g>;})}</svg></div><div className="lab-table-picker">{schema.tables.map(t=><button key={t.name} aria-pressed={selected===t.name} onClick={()=>set(t.name)}>{t.name}</button>)}</div>{table&&<div className="lab-schema-detail" ref={detail}><h3>{table.name}</h3><p>{table.description}</p><DataTable rows={table.columns.map(c=>({column:c.column_name,type:c.data_type,nullable:c.is_nullable}))} title="Live column definitions"/><h4>Keys and constraints</h4>{table.constraints.map(c=><p className="lab-constraint" key={c.name}><strong>{({p:'PRIMARY KEY',f:'FOREIGN KEY',u:'UNIQUE',c:'CHECK',n:'NOT NULL'})[c.kind]||c.kind}</strong> <code>{c.definition}</code>{c.referenced_table&&<button onClick={()=>set(c.referenced_table)}>Inspect {c.referenced_table} ↗</button>}</p>)}<details><summary>Actual indexes ({table.indexes.length})</summary>{table.indexes.map(i=><Sql key={i.name} title={i.name} sql={i.definition}/>)}</details><Notice {...sample}/>{sample.data&&<><Sql title="Public sample query · first eight rows" sql={sample.data.sql}/><DataTable rows={sample.data.rows} title={`Public sample: ${table.name}`}/></>}</div>}<p className="lab-fine">{schema.policy}</p></section>;}
function Challenges({tax,buildings}){const[id,setId]=useState(challenges[0].id),task=challenges.find(x=>x.id===id),[p,setP]=useState({state:'Karnataka'}),[hint,setHint]=useState(false),[solution,setSolution]=useState(false),[grade,setGrade]=useState(''),[result,setResult]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);const rev=useRef(0);useEffect(()=>{rev.current++;setResult(null);setGrade('');setBusy(false);setError('');},[p,id]);const change=v=>{setId(v);setHint(false);setSolution(false);setP(v==='state'?{state:'Karnataka'}:v==='all'?{elements:['Mandapa']}:v==='counts'?{distinct:false}: {...defaultParams('sets',buildings,tax),operation:'first-only'});};const correct=()=>id==='state'?p.state==='Rajasthan':id==='all'?p.elements?.length===2&&['Dome','Garden'].every(x=>p.elements.includes(x)):id==='counts'?p.distinct===true:p.operation==='shared'&&p.building&&p.other&&p.building!==p.other;return <section className="lab-challenges"><p className="eyebrow">GUIDED CHALLENGES</p><h2>Turn a question into a query.</h2><p>Choose parameters and an operation. This checks the guided query configuration, rather than grading arbitrary SQL text. Results come from the current published collection.</p><DemoButton disabled={busy} onDemo={()=>{
  const answers={state:{state:'Rajasthan'},all:{elements:['Dome','Garden']},counts:{distinct:true},shared:defaultParams('sets',buildings,tax)};
  setP(answers[id]);setHint(false);setSolution(false);
 }}>Fill this challenge, then select Run &amp; check</DemoButton>
 <Select label="Challenge" value={id} onChange={change} items={challenges.map(t=>({value:t.id,label:t.title}))}/><article className="lab-challenge-card"><h3>{task.title}</h3><p>{task.prompt}</p><Params kind={task.template} p={p} set={setP} tax={tax} buildings={buildings}/><div className="lab-actions"><button className="button" disabled={busy} onClick={async()=>{const v=++rev.current;setBusy(true);setError('');setResult(null);try{const r=await api('/lab/query',{method:'POST',body:JSON.stringify({template:task.template,params:p})});if(v===rev.current){setResult(r);setGrade(correct()?'Correct configuration. Compare the returned rows with the question.':'This query answers a different question. Inspect the SQL or reveal a hint.');}}catch(e){if(v===rev.current)setError(e.message);}finally{if(v===rev.current)setBusy(false);}}}>{busy?'Checking…':'Run & check ↗'}</button><button onClick={()=>setHint(!hint)}>Toggle hint</button><button onClick={()=>setSolution(!solution)}>Toggle solution</button></div>{hint&&<p className="lab-insight">{task.hint}</p>}{solution&&<div className="lab-solution"><Sql title="One correct approach" sql={task.expected}/><button onClick={()=>setP(task.id==='shared'?{...defaultParams('sets',buildings,tax),...task.params}:task.params)}>Load solution inputs</button><p>Run the loaded inputs to see the expected result rows from today’s catalogue.</p></div>}<Notice error={error}/>{grade&&<p role="status" className="lab-insight">{grade}</p>}{result&&<QueryResult result={result}/>}</article></section>;}
function StartHere({tax,buildings,total}) {
 const [selected,setSelected]=useState('filters');
 const find=slug=>buildings.find(building=>building.slug===slug)?.id;
 const examples=[
  {
   id:'filters', title:'Filter the catalogue',
   question:'Which monuments in Gujarat document sandstone and a curving shrine tower?',
   tip:'Run this example to find matches such as Somnath Temple. Then change the material and see which rows remain.',
   params:{state:'Gujarat',material:'Sandstone',element:'Curvilinear shikhara'}
  },
  {
   id:'sets', title:'Compare two monuments',
   question:'What features do Gol Gumbaz and the Qutb Shahi Tombs share?',
   tip:'Look for Dome in the shared results. Then switch to First only to see the features recorded only for Gol Gumbaz.',
   params:{building:find('gol-gumbaz-vijayapura'),other:find('qutb-shahi-tombs'),operation:'shared'}
  },
  {
   id:'temporal', title:'Search by date range',
   question:'Which monuments overlap 3000–1500 BCE?',
   tip:'Use negative numbers for BCE years. Look for Dholavira and read the date label to see what the range describes.',
   params:{from:-3000,to:-1500}
  }
 ];
 const example=examples.find(item=>item.id===selected);
 return <section aria-label="Starter queries">
  <h2>Start with a question</h2>
  <p>Try a query on the live collection of {total} published monuments. Pick an example and run it before opening the SQL.</p>
  <div className="lab-step-buttons" role="group" aria-label="Choose a starter query">
   {examples.map(item=><button key={item.id} aria-pressed={selected===item.id} onClick={()=>setSelected(item.id)}>{item.title}</button>)}
  </div>
  <QueryExercise key={example.id} lesson={lessons.find(lesson=>lesson.id===example.id)} tax={tax} buildings={buildings} preset={example}/>
 </section>;
}

export default function DbmsLab(){const[search,setSearch]=useSearchParams(),section=['start','lessons','schema','er-diagrams','challenges'].includes(search.get('section'))?search.get('section'):search.has('lesson')?'lessons':'start',lesson=lessons.find(l=>l.id===search.get('lesson'))||lessons[0],schema=useLabData('/lab/schema'),tax=useLabData('/taxonomy'),records=useLabData('/buildings?limit=200');const ready=section==='er-diagrams'||schema.data&&tax.data&&records.data;const navigate=(next,l=lesson.id)=>{setSearch({section:next,lesson:l});window.scrollTo({top:0,behavior:'smooth'});};return <div className="page dbms-lab"><div className="lab-heading"><div><h1>DBMS Lab</h1><p>Learn SQL by asking questions about Vastukala’s monuments.</p></div><Link className="underlined" to="/">Return to the heritage archive ↗</Link></div><nav className="lab-tabs" aria-label="DBMS Lab sections">{[['start','Start here'],['lessons','Concept lessons'],['schema','Schema explorer'],['er-diagrams','ER diagrams'],['challenges','Practice challenges']].map(([key,label])=><button key={key} aria-pressed={section===key} onClick={()=>navigate(key)}>{label}</button>)}</nav>{section!=='er-diagrams'&&<Notice loading={schema.loading||tax.loading||records.loading} error={schema.error||tax.error||records.error}/>}{ready&&<>{section==='er-diagrams'?<ErDiagrams onInspect={table=>setSearch({section:'schema',table})}/>:section==='start'?<StartHere tax={tax.data} buildings={records.data.items} total={records.data.total}/>:section==='lessons'?<div className="lab-layout"><aside className="lab-lesson-menu" aria-label="Concept lessons">{lessons.map(l=><button key={l.id} aria-current={lesson.id===l.id?'page':undefined} onClick={()=>navigate('lessons',l.id)}><span>{l.chapter}</span>{l.title}</button>)}</aside><article className="lab-lesson" key={lesson.id}><span className="lab-badge">{lesson.tag}</span><h2>{lesson.title}</h2><p className="lab-lead">{lesson.summary}</p><div className="lab-concept-grid"><section><h3>Understand</h3><p>{lesson.concept}</p></section><section><h3>See it in Vastukala</h3><p>{lesson.here}</p></section></div><div className="lab-implementation"><h3>Implementation map</h3><p>Relevant project sources:</p>{lesson.files.map(f=><code key={f}>{f}</code>)}<div className="lab-table-picker">{lesson.tables.map(t=><button key={t} onClick={()=>setSearch({section:'schema',lesson:lesson.id,table:t})}>{t} ↗</button>)}</div></div>{lesson.query&&<QueryExercise key={lesson.id} lesson={lesson} tax={tax.data} buildings={records.data.items}/>}{lesson.id==='normalization'&&<Normalization/>}{lesson.id==='constraints'&&<Practice/>}{lesson.id==='transactions'&&<Practice transactions/>}{lesson.id==='indexes'&&<Performance/>}<p className="lab-insight">{lesson.takeaway}</p><button onClick={()=>navigate('schema')}>Explore these tables and relationships ↗</button></article></div>:section==='schema'?<SchemaExplorer key={`${lesson.id}-${search.get('table')}`} schema={schema.data} initial={schema.data.tables.some(t=>t.name===search.get('table'))?search.get('table'):lesson.tables[0]} highlight={lesson.tables}/>:<Challenges tax={tax.data} buildings={records.data.items}/>}<details className="lab-boundaries"><summary>How the lab uses the database</summary><div className="lab-concept-grid"><div><h3>Used in Vastukala</h3><p>Relational tables, junction relationships, constraints, joins, set operations, filters, aggregations, a SQL view, indexes, save transactions, migrations and verified backups.</p></div><div><h3>Simplified explanation / practice</h3><p>Guided query templates use public records. Normalization examples are fictional. Constraint and transaction experiments use connection-local temporary tables; the scale experiment generates only synthetic temporary rows.</p></div><div><h3>Future concepts</h3><p>Audit triggers, revision history, stored publishing functions, database-role separation, concurrent-edit protection and PostGIS have not been implemented. The existing administrator login is application-level access control.</p></div><div><h3>Execution boundary</h3><p>No arbitrary SQL input is accepted. Query execution uses fixed templates, bound values, result limits and timeouts. Authentication/session tables and unpublished monuments are excluded. This is not a general SQL console.</p></div></div></details></>}</div>;}
