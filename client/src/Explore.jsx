import DemoButton from './DemoButton';
import {comparisonIds,chariotClues,domeRange} from './demo-examples.mjs';
import {formatYear,formatRange} from './dates';
import React,{useEffect,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {api} from './api';
import './explore.css';
import './detail-finder.css';

function useResource(path){const[state,set]=useState({loading:true,data:null,error:''});useEffect(()=>{let active=true;set({loading:true,data:null,error:''});api(path).then(data=>active&&set({loading:false,data,error:''})).catch(e=>active&&set({loading:false,data:null,error:e.message}));return()=>{active=false;};},[path]);return state;}
function Notice({state}){return state.error?<p role="alert" className="notice error">{state.error}</p>:state.loading?<p role="status" className="notice">Reading the archive…</p>:null;}
function Evidence({items=[],empty='No attribute-specific citation is recorded.'}){return <div className="evidence-links">{items.length?items.map(c=><a key={c.id} href={c.url} target="_blank" rel="noreferrer">{c.title}<span>{c.locator||c.author_or_publisher} ↗</span></a>):<small>{empty}</small>}</div>;}
function ImageCredit({image}){return image&&<span className="explore-credit"><a href={image.source_page_url} target="_blank" rel="noreferrer">{image.author}</a> · <a href={image.licence_url} target="_blank" rel="noreferrer">{image.licence_code}</a></span>;}
function Intro({number,kicker,title,children}){return <header className="explore-heading"><p className="eyebrow">{number} / THE CONNECTED ARCHIVE · {kicker}</p><h1>{title}</h1><p>{children}</p><div className="explore-tabs"><Link to="/compare">Resemblance</Link><Link to="/anatomy">Anatomy</Link><Link to="/across-time">Across time</Link><Link to="/life-stories">Life stories</Link><Link to="/photographs">Photo study</Link></div></header>;}
export function ExploreInvitation(){return <section className="connected-invitation"><div><p className="eyebrow">THREE WAYS TO LOOK CLOSER</p><h2>Beyond the building.</h2><p>Follow the evidence, find the detail, and put a familiar form in time.</p></div><div className="connected-cards">{[['01','/compare','Why do they look alike?','Put two monuments beside each other. Trace their shared features to the evidence.'],['02','/anatomy','Read the stone.','Click a photograph to discover the architectural details within it.'],['03','/across-time','Forms through time.','Explore recorded features across approximate building-date ranges.']].map(([n,url,title,text])=><Link key={n} to={url}><span>{n} ↗</span><h3>{title}</h3><p>{text}</p></Link>)}</div></section>;}

export function CompareExperience(){
 const[params,setParams]=useSearchParams();const list=useResource('/buildings?limit=200');
 const raw=params.get('ids')||'';const ids=raw.split(',');const [left,setLeft]=useState(ids[0]||''),[right,setRight]=useState(ids[1]||'');
 useEffect(()=>{if(!raw)return;const values=raw.split(',');setLeft(values[0]||'');setRight(values[1]||'');},[raw]);
 const result=useResource(raw?`/compare?ids=${encodeURIComponent(raw)}`:'/health');const data=raw?result.data:null;
 const choices=list.data?.items||[];
 const demoIds=comparisonIds(choices);
 function choose(side,value){const a=side===0?value:left,b=side===1?value:right;setLeft(a);setRight(b);if(a&&b&&a!==b)setParams({ids:`${a},${b}`});else setParams({});}
 return <div className="explore-page"><Intro number="01" kicker="RESEMBLANCE" title={<>A shared language.<br/><em>A different story.</em></>}>Why do these buildings look alike? Compare documented features, then follow the references behind them.</Intro>
 <DemoButton disabled={!demoIds} onDemo={()=>setParams({ids:demoIds})}>Taj Mahal and Humayun’s Tomb · shared materials and features</DemoButton>
 <div className="compare-picker">{[[left,0,'First monument'],[right,1,'Second monument']].map(([value,index,label])=><label key={index}>{label}<select value={value} onChange={e=>choose(index,e.target.value)}><option value="">Choose a monument…</option>{choices.map(b=><option key={b.id} value={b.id} disabled={String(b.id)===String(index===0?right:left)}>{b.name} · {b.site}</option>)}</select></label>)}</div>
 <Notice state={list}/>{raw&&<Notice state={result}/>} {!raw&&<div className="compare-start"><span>↔</span><h2>Two places. One closer look.</h2><p>Choose a pair above, or begin with the two Hoysala monuments below.</p><button className="button" disabled={!choices.length} onClick={()=>{const pair=['hoysaleswara-temple-halebidu','keshava-temple-somanathapura'].map(slug=>choices.find(b=>b.slug===slug)?.id);if(pair.every(Boolean))setParams({ids:pair.join(',')});}}>Compare Halebidu & Somanathapura ↗</button></div>}
 {data?.buildings&&<><div className="pair-portraits">{data.buildings.map((b,i)=><article key={b.id}><div><img src={b.images[0]?.display_url} alt={b.images[0]?.alt_text}/><span className="portrait-index">0{i+1} / {b.site}</span></div><ImageCredit image={b.images[0]}/><h2><Link to={`/buildings/${b.slug}`}>{b.name} ↗</Link></h2><p>{b.date_label}</p><p>{b.summary}</p></article>)}</div>
 <section className="comparison-insight"><p className="eyebrow">READING THE RESEMBLANCE</p><h2>The connections, with their evidence.</h2><p className="insight-lead">{data.summary}</p><div className="insight-metrics"><span><strong>{data.shared.materials.length}</strong> shared materials</span><span><strong>{data.shared.elements.length}</strong> shared features</span><span><strong>{data.shared.styles.length}</strong> shared traditions</span></div></section>
 <div className="evidence-groups">{data.groups.map(group=><section key={group.key}><div className="evidence-group-title"><h2>{group.title}</h2><span>{String(group.items.length).padStart(2,'0')}</span></div>{group.items.length?group.items.map(item=><article className="shared-claim" key={item.id}><h3>{item.name}</h3><div>{item.sides.map((side,i)=><section key={i}><p className="eyebrow">{data.buildings[i].site} / {data.buildings[i].name}</p><p>{side.notes||'Documented on this record.'}</p><Evidence items={side.evidence}/></section>)}</div></article>):<p className="muted">No shared attributes documented in this group. This is a limit of the records, not proof of absence.</p>}</section>)}</div>
 <section className="differences-section"><p className="eyebrow">WHERE THEIR STORIES DIVERGE</p><h2>Different records. Distinct details.</h2><p>{data.caution}</p><div className="difference-pair">{data.buildings.map((b,i)=><article key={b.id}><p className="eyebrow">{b.site}</p><h3>{b.name}</h3>{[['materials','Materials'],['elements','Spatial features & details'],['styles','Traditions']].map(([kind,label])=><section key={kind}><h4>{label} documented only in this record</h4>{data.differences[kind][i].length?data.differences[kind][i].map(x=><details key={x.id}><summary>{x.name}</summary><p>{x.notes}</p><Evidence items={x.evidence}/></details>):<p className="muted">No additional documented attributes in this group.</p>}</section>)}<h4>Reading the layout</h4><p>{b.layout_notes||'Layout is not yet documented.'}</p><Evidence items={b.citations.filter(c=>!c.target_kind)}/></article>)}</div></section>
 <section className="chronology-callout"><span aria-hidden="true">↔</span><div><h3>A resemblance is not a lineage.</h3><p>{data.chronology.note}</p><Link to="/across-time">Explore recorded dates across the collection ↗</Link></div></section></>}
 </div>;
}

export function AnatomyExperience(){
 const[params,setParams]=useSearchParams();const slug=params.get('building')||'';
 const state=useResource(`/explore/anatomy${slug?`?building=${encodeURIComponent(slug)}`:''}`);
 const[asset,setAsset]=useState(''),[active,setActive]=useState(null);
 const [demoRun,replay]=useState(0);
 const requestedPhoto=params.get('photo'),requestedElement=params.get('element');
 useEffect(()=>{
  const b=state.data?.building;
  if(!b)return;
  const im=b.images.find(x=>x.storage_key===requestedPhoto)||b.images.find(x=>x.hotspots.length)||b.images[0];
  const point=im?.hotspots.find(h=>String(h.element_id)===requestedElement)||im?.hotspots[0];
  setAsset(im?.storage_key||'');
  setActive(point?.element_id??null);
 },[state.data,requestedPhoto,requestedElement,demoRun]);
 const data=state.data,b=data?.building,im=b?.images.find(x=>x.storage_key===asset),point=im?.hotspots.find(x=>x.element_id===active);
 return <div className="explore-page anatomy-page"><Intro number="02" kicker="ANATOMY" title={<>Read the stone.<br/><em>One detail at a time.</em></>}>A photograph becomes a doorway. Select a numbered marker to explore a documented architectural element.</Intro>
 <DemoButton onDemo={()=>{setParams({building:'vitthala-temple-hampi',photo:'hampi-exterior'});replay(n=>n+1);}}>Vitthala Temple · inspect the stone chariot</DemoButton>
 <Link className="button finder-entry" to="/anatomy/detail-finder">Open the Architectural Detail Finder ↗</Link>
 <div className="anatomy-toolbar"><label>Annotated monument<select value={b?.slug||slug} onChange={e=>setParams({building:e.target.value})}>{b&&!data.catalogue.some(x=>x.slug===b.slug)&&<option value={b.slug}>{b.name} · {b.site} (not annotated)</option>}{data?.catalogue.map(x=><option key={x.id} value={x.slug}>{x.name} · {x.site}</option>)}</select></label><p>{data?.catalogue.length||0} monuments with reviewed hotspots · markers are curated, not automatically detected</p></div>
 <Notice state={state}/>{b&&im&&<><div className="anatomy-title"><div><p className="eyebrow">{b.site} / {b.type}</p><h2>{b.name}</h2></div><Link to={`/buildings/${b.slug}`}>Read the full record ↗</Link></div><div className="anatomy-layout"><section className="anatomy-stage"><div className="hotspot-photo"><img src={im.display_url} alt={im.alt_text}/>{im.hotspots.map((h,i)=><button key={h.element_id} className={`hotspot-marker ${active===h.element_id?'active':''}`} style={{left:`${h.x}%`,top:`${h.y}%`}} aria-label={`${i+1}. ${h.label}`} aria-pressed={active===h.element_id} onClick={()=>setActive(h.element_id)}>{i+1}</button>)}</div><div className="anatomy-caption"><span>{im.caption}</span><ImageCredit image={im}/></div><div className="anatomy-thumbnails">{b.images.map(image=><button key={image.id} aria-pressed={image.storage_key===asset} onClick={()=>{setAsset(image.storage_key);setActive(image.hotspots[0]?.element_id??null);}}><img src={image.thumbnail_url} alt={image.alt_text}/><span>{image.hotspots.length} marked {image.hotspots.length===1?'detail':'details'}</span></button>)}</div>{im.hotspots.length>0&&<div className="hotspot-list" aria-label="Details in this photograph">{im.hotspots.map((h,i)=><button key={h.element_id} aria-pressed={active===h.element_id} onClick={()=>setActive(h.element_id)}><span>{i+1}</span>{h.label}</button>)}</div>}</section>
 <aside className="anatomy-note" aria-live="polite">{point?<><p className="eyebrow">DETAIL {String(im.hotspots.indexOf(point)+1).padStart(2,'0')} / IN FOCUS</p><h2>{point.element.name}</h2><p className="element-definition">{point.element.description||'An architectural feature documented on this building.'}</p><p>{point.note}</p><p>{point.element.notes}</p><h3>The evidence</h3><Evidence items={point.evidence}/><a className="underlined" href={`/media/${im.storage_key}-2400.webp`} target="_blank" rel="noreferrer">Open the larger photograph ↗</a><h3>Follow this feature</h3><p className="muted">Other published records documenting {point.element.name.toLowerCase()}.</p><div className="related-elements">{point.related.length?point.related.map(x=><Link key={x.id} to={`/buildings/${x.slug}`}>{x.storage_key&&<img src={`/media/${x.storage_key}-480.webp`} alt=""/>}<span>{x.name}<small>{x.site} ↗</small></span></Link>):<p>No other published records document this feature yet.</p>}</div><Link className="feature-time-link" to={`/across-time?element=${point.element_id}`}>Follow this feature through time ↗</Link></>:<><p className="eyebrow">A CLOSER LOOK</p><h2>No reviewed markers on this view yet.</h2><p>Try another photograph or choose an annotated monument. We mark visible, cited features rather than guess at hidden details.</p></>}</aside></div></>}
 </div>;
}

function finderAnatomyLink(monument, asset, elementId){
 const params = new URLSearchParams({building: monument.slug, photo: asset, element: elementId});
 return `/anatomy?${params}`;
}

function FinderCard({item}){
 const {monument, clue, image, hotspot, element, evidence, related} = item;
 return <article className="finder-card">
  <header>
   <p className="eyebrow">{monument.site}</p>
   <h2>{monument.name}</h2>
  </header>
  <figure>
   <div className="hotspot-photo">
    <img src={image.display_url} srcSet={`${image.thumbnail_url} 480w, ${image.display_url} 1600w`}
     sizes="(max-width: 700px) 90vw, (max-width: 1100px) 45vw, 30vw"
     alt={`Architectural detail at ${monument.name}. ${clue}`}
     width={image.width} height={image.height} loading="lazy"/>
    <span className="hotspot-marker active finder-marker" aria-hidden="true"
     style={{left: `${hotspot.x}%`, top: `${hotspot.y}%`}}/>
   </div>
   <figcaption><ImageCredit image={image}/></figcaption>
  </figure>
  <div className="finder-card-body">
   <p className="finder-clue">{clue}</p>
   <p className="muted">{item.form} · {item.placement}</p>
   <details className="finder-reveal">
    <summary>Reveal name and function</summary>
    <div className="finder-answer">
     <h3>{element.name}</h3>
     <p className="finder-label">{hotspot.label}</p>
     <p>{element.description}</p>
     {hotspot.note && <p>{hotspot.note}</p>}
     {element.notes && <p>{element.notes}</p>}
     <h4>Sources</h4>
     <Evidence items={evidence}/>
     <Link className="underlined" to={finderAnatomyLink(monument, image.storage_key, element.id)}>View marked photograph in Anatomy ↗</Link>
     {related.length > 0 && <>
      <h4>Related examples</h4>
      <ul>{related.map(example => <li key={`${example.monument.slug}/${example.asset}`}>
       <Link to={finderAnatomyLink(example.monument, example.asset, element.id)}>
        {example.label} · {example.monument.name}, {example.monument.site} ↗
       </Link>
      </li>)}</ul>
     </>}
    </div>
   </details>
  </div>
 </article>;
}

const finderFilters = [['site', 'Site'], ['form', 'Form'], ['placement', 'Placement']];
const clueValue = (item, key) => key === 'site' ? item.monument.site : item[key];

export function DetailFinder(){
 const state = useResource('/explore/detail-finder');
 const [filters, setFilters] = useState({});
 const [demoRun,replay]=useState(0);
 const items = state.data?.items || [];
 const matches = items.filter(item => finderFilters.every(([key]) => !filters[key] || filters[key] === clueValue(item, key)));

 return <div className="explore-page finder-page">
  <header className="explore-heading">
   <Link className="back" to="/anatomy">← Anatomy</Link>
   <h1>Architectural Detail Finder</h1>
   <p>Use the shape and placement clues to find a detail, then reveal its name and what it does.</p>
  </header>
  <Notice state={state}/>
  {state.data && <>
   <DemoButton onDemo={()=>{setFilters(chariotClues);replay(n=>n+1);}}>Hampi · follow the wheels, then reveal the detail</DemoButton>
   <div className="anatomy-toolbar finder-filters" role="group" aria-label="Filter architectural details">
    {finderFilters.map(([key, label]) => <div className="finder-filter" key={key}>
     <label htmlFor={`finder-${key}`}>{label}</label>
     <select id={`finder-${key}`} value={filters[key] || ''} onChange={event => setFilters({...filters, [key]: event.target.value})}>
      <option value="">All {label.toLowerCase()}s</option>
      {[...new Set(items.map(item => clueValue(item, key)))].sort().map(value => <option key={value}>{value}</option>)}
     </select>
    </div>)}
    <button type="button" onClick={() => setFilters({})} disabled={!Object.values(filters).some(Boolean)}>Clear filters</button>
   </div>
   <p className="finder-count" role="status">{matches.length} of {items.length} details</p>
   {matches.length ? <section key={demoRun} className="finder-grid" aria-label="Architectural details">
    {matches.map(item => <FinderCard key={`${item.monument.slug}/${item.image.storage_key}/${item.element.id}`} item={item}/>)}
   </section> : <p className="notice">{items.length ? 'No details match these clues. Try a different combination or clear the filters.' : 'No documented details are currently available.'}</p>}
  </>}
 </div>;
}

export function AcrossTimeExperience(){
 const[params,setParams]=useSearchParams();const tax=useResource('/taxonomy');
 const element=params.get('element')||'',from=params.get('from')||'-3000',to=params.get('to')||'2000';
 const state=useResource(`/explore/time?${new URLSearchParams({...(element?{element}:{}),from,to})}`);
 const[range,setRange]=useState({from,to});useEffect(()=>setRange({from,to}),[from,to]);
 const data=state.data,span=data?Math.max(1,data.filters.to-data.filters.from):1100;
 const dome=tax.data?.elements.find(e=>e.name==='Dome');
 function changeElement(value){const next=new URLSearchParams(params);value?next.set('element',value):next.delete('element');setParams(next);}
 return <div className="explore-page time-page"><Intro number="03" kicker="ACROSS TIME" title={<>A form can endure.<br/><em>Dates tell another story.</em></>}>Follow documented features across the collection. Read approximate ranges, shared periods and the gaps in our knowledge.</Intro>
 <DemoButton disabled={!dome} onDemo={()=>{setRange(domeRange);setParams({...domeRange,element:dome.id});}}>Domes in monuments dated 1500–1700 CE</DemoButton>
 <form className="time-controls" onSubmit={e=>{e.preventDefault();const next=new URLSearchParams(params);next.set('from',range.from);next.set('to',range.to);setParams(next);}}><label>Architectural feature<select value={element} onChange={e=>changeElement(e.target.value)}><option value="">All recorded features</option>{tax.data?.elements.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label>From year<input type="number" min="-4000" max="2100" required value={range.from} onChange={e=>setRange({...range,from:e.target.value})}/></label><label>To year<input type="number" min="-4000" max="2100" required value={range.to} onChange={e=>setRange({...range,to:e.target.value})}/></label><button className="button">Explore range ↗</button></form>
 <p className="fine-print">Use negative years for BCE and positive years for CE. There is no year zero.</p><Notice state={state}/>{data&&<><section className="time-summary"><div><p className="eyebrow">{data.element?.name||'THE COLLECTION'} / RECORDED CHRONOLOGY</p><h2>{data.dated.length} dated {data.dated.length===1?'record':'records'}.<br/><em>{data.undated.length} without an assigned range.</em></h2></div><p>{data.note}</p></section>
 <div className="time-legend"><span><i className="legend-range"/>Recorded range</span><span><i className="legend-dot"/>Year / approximate year</span><span>Ranges are clipped to the selected window.</span></div>
 <div className="timeline-scroll"><div className="time-axis"><span>Monument / recorded period</span><div>{[0,.25,.5,.75,1].map(t=><span key={t} style={{left:`${t*100}%`}}>{formatYear(Math.round(data.filters.from+span*t))}</span>)}</div></div><div className="timeline-rows">{data.dated.map(b=>{const start=Math.max(data.filters.from,b.year_from),end=Math.min(data.filters.to,b.year_to),left=(start-data.filters.from)/span*100,width=(end-start)/span*100;return <details className="timeline-record" key={b.id}><summary><div><strong>{b.name}</strong><small>{b.site} · {b.date_label}</small></div><div className="time-track"><span className={`time-bar ${b.year_from===b.year_to?'point':''} ${b.date_precision==='approximate'?'approximate':''}`} style={{left:`${left}%`,width:`${Math.max(.55,width)}%`}}><span className="sr-only">{formatRange(b.year_from,b.year_to)}</span></span></div></summary><div className="timeline-evidence"><p>{b.date_label}. Stored bounds: {formatRange(b.year_from,b.year_to)}. These are building-record dates, not a separately established date for each feature.</p>{data.element&&<><h4>Evidence for {data.element.name}</h4><Evidence items={b.feature_evidence}/></>}<h4>Building history / date references</h4><Evidence items={b.date_evidence}/><Link to={`/buildings/${b.slug}`}>Open the complete record ↗</Link></div></details>;})}</div></div>
 {!data.dated.length&&<p className="notice">No dated records match this feature and range.</p>}
 <section className="century-panel"><div><p className="eyebrow">OVERLAPPING DATE BANDS</p><h2>A pattern, with limits.</h2><p>A broad date range can intersect several bands. These counts are not dates of invention or evidence of architectural influence.</p></div><div className="century-bars">{data.centuries.map(c=><div key={c.from}><span>{formatRange(c.from,c.to)}</span><div><i style={{width:`${c.count/Math.max(1,...data.centuries.map(x=>x.count))*100}%`}}/></div><strong>{c.count}</strong></div>)}</div></section>
 <section className="undated-records"><p className="eyebrow">SPACE FOR UNCERTAINTY</p><h2>Unassigned, not forgotten.</h2><p>Records without complete bounds stay outside the dated axis. They remain visible here regardless of the selected year window.</p><div>{data.undated.length?data.undated.map(b=><article key={b.id}><small>{b.site}</small><h3><Link to={`/buildings/${b.slug}`}>{b.name} ↗</Link></h3><p>{b.date_label}</p><Evidence items={data.element?b.feature_evidence:b.date_evidence}/></article>):<p>No matching records have unassigned dates.</p>}</div></section></>}
 </div>;
}
