import React,{useEffect,useState} from 'react';
import {Link,useLocation,useSearchParams} from 'react-router-dom';
import {FeaturePage,Citation} from './ArchiveFeatures';
import {Credit,Photo} from './ArchivePhoto';
import {api} from './api';
import DemoButton from './DemoButton';
import {mapLocations} from './map-locations.mjs';
import './visit-planners.css';

const needs=[
 ['steps','Step-free access','Is there a way to reach the monument without climbing steps?','ಮೆಟ್ಟಿಲುಗಳನ್ನು ಹತ್ತದೆ ಸ್ಮಾರಕಕ್ಕೆ ಹೋಗಲು ದಾರಿ ಇದೆಯೇ?'],
 ['walk','Short walk','How far is the walk from the nearest drop-off point?','ವಾಹನದಿಂದ ಇಳಿಯುವ ಸ್ಥಳದಿಂದ ಎಷ್ಟು ದೂರ ನಡೆಯಬೇಕು?'],
 ['rest','Rest stops','Where can we sit and rest on the way?','ದಾರಿಯಲ್ಲಿ ಎಲ್ಲಿ ಕುಳಿತು ವಿಶ್ರಾಂತಿ ಪಡೆಯಬಹುದು?']
];

function Stop({record,children}){
 const image=record.images[0];
 return <article className="plan-stop">
  <figure>
   <Photo key={image?.id} image={image} eager/>
   <figcaption><Credit image={image}/></figcaption>
  </figure>
  <div>
   <p className="eyebrow">{record.site} · {record.state}</p>
   <h2>{record.name}</h2>
   {children}
   <div className="plan-links">
    <Link to={'/buildings/'+record.slug}>Open record</Link>
    <Citation href={record.mapsUrl}>{record.siteOnly?'Search Google Maps':'Google Maps'} ↗</Citation>
   </div>
  </div>
 </article>;
}

function HeritagePlanner({records}){
 const [params,set]=useSearchParams();
 const record=records.find(b=>b.slug===params.get('building'));
 const need=needs.find(n=>n[0]===params.get('need'))??needs[0];
 const lang=params.get('lang')==='kn'?'kn':'en';
 const update=changes=>set({...Object.fromEntries(params),...changes});
 const source=record?.slug==='badami-cave-3'&&need[0]==='steps'&&
  record.citations.find(c=>c.url==='https://bagalkot.nic.in/en/tourist-place/badami-caves/');
 return <FeaturePage title="Heritage" accent="Planner" summary="Choose a monument and a visitor need. Prepare a question for site staff in English or Kannada.">
  <DemoButton disabled={!records.some(b=>b.slug==='badami-cave-3')} onDemo={()=>set({building:'badami-cave-3',need:'steps',lang:'en'})}>
   Badami Cave 3 · ask about a step-free approach
  </DemoButton>
  <div className="plan-fields">
   <label>Monument<select value={record?.slug||''} onChange={e=>update({building:e.target.value})}>
    <option value="">Choose a monument</option>
    {records.map(b=><option key={b.slug} value={b.slug}>{b.name} · {b.site}</option>)}
   </select></label>
   <label>Visitor need<select value={need[0]} onChange={e=>update({need:e.target.value})}>
    {needs.map(([id,title])=><option key={id} value={id}>{title}</option>)}
   </select></label>
   <label>Question language<select value={lang} onChange={e=>update({lang:e.target.value})}>
    <option value="en">English</option><option value="kn" lang="kn">ಕನ್ನಡ</option>
   </select></label>
  </div>
  <div className="plan-output" aria-live="polite">
   {record&&<Stop record={record}>
    {source?<p>The <Citation href={source.url}>Bagalkote district guide</Citation> describes a flight of steps to Cave 3. Check with staff whether an alternative route is available.</p>:
     <p>Confirm current access arrangements directly with site staff before travelling.</p>}
    <h3>Ask the site staff</h3>
    <p lang={lang} className="plan-question">{need[lang==='kn'?3:2]}</p>
   </Stop>}
  </div>
 </FeaturePage>;
}

function CityPlanner({records}){
 const [params,set]=useSearchParams();
 const sites=new Map();
 for(const b of records){
  if(!sites.has(b.site_slug))sites.set(b.site_slug,[]);
  sites.get(b.site_slug).push(b);
 }
 const choices=[...sites.values()].filter(group=>group.length>=2).sort((a,b)=>a[0].site.localeCompare(b[0].site));
 const site=params.get('site')||'';
 const options=sites.get(site)??[];
 const first=options.find(b=>b.slug===params.get('from'));
 const last=options.find(b=>b.slug===params.get('to')&&b!==first);
 const agra=sites.get('india-agra')??[];
 const destination=b=>b.siteOnly?[b.name,b.site,b.state,'India'].join(', '):b.position.join(',');
 const directions=first&&last&&new URLSearchParams({api:'1',origin:destination(first),destination:destination(last)});
 return <FeaturePage title="City" accent="Planner" summary="Choose two monuments in the same city or heritage area. Review the stops and open the route in Google Maps.">
  <DemoButton disabled={!['taj-mahal-agra','agra-fort'].every(slug=>agra.some(b=>b.slug===slug))}
   onDemo={()=>set({site:'india-agra',from:'taj-mahal-agra',to:'agra-fort'})}>
   Agra · from the Taj Mahal to Agra Fort
  </DemoButton>
  <div className="plan-fields">
   <label>City or heritage area<select value={site} onChange={e=>set({site:e.target.value})}>
    <option value="">Choose a place</option>
    {choices.map(([b])=><option key={b.site_slug} value={b.site_slug}>{b.site} · {b.state}</option>)}
   </select></label>
   {[['from','First stop',first,last],['to','Second stop',last,first]].map(([key,label,current,other])=>
    <label key={key}>{label}<select disabled={!options.length} value={current?.slug||''}
     onChange={e=>set({...Object.fromEntries(params),[key]:e.target.value})}>
     <option value="">Choose a monument</option>
     {options.map(b=><option key={b.slug} value={b.slug} disabled={b===other}>{b.name}</option>)}
    </select></label>)}
  </div>
  <div className="plan-output" aria-live="polite">
   {directions&&<>
    <div className="plan-links">
     <button type="button" onClick={()=>set({site,from:last.slug,to:first.slug})}>Reverse stops</button>
     <a className="button" target="_blank" rel="noopener noreferrer" href={'https://www.google.com/maps/dir/?'+directions}>Open route in Google Maps ↗</a>
    </div>
    <p>Check entrances and access before travelling. {first.siteOnly||last.siteOnly?'This route uses monument names because the archive has shared site coordinates.':'The pins show monument locations. Visitor entrances may differ.'}</p>
   </>}
   {[first,last].map((b,i)=>b&&<Stop key={b.slug} record={b}>
    <strong>Stop {i+1} · {b.date_label}</strong><p>{b.summary}</p>
   </Stop>)}
  </div>
 </FeaturePage>;
}

export default function VisitPlanners(){
 const {pathname}=useLocation();
 const [records,load]=useState([]),[error,fail]=useState('');
 useEffect(()=>{
  const controller=new AbortController();
  api('/buildings?limit=200',{signal:controller.signal})
   .then(({items})=>load(mapLocations(items).records))
   .catch(e=>{if(!controller.signal.aborted)fail(e.message);});
  return ()=>controller.abort();
 },[]);
 return <>
  {error&&<p className="notice error" role="alert">{error}</p>}
  {pathname==='/city-planner'?<CityPlanner records={records}/>:<HeritagePlanner records={records}/>}
 </>;
}
