import React,{useEffect,useMemo,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {api} from './api';
import {Credit,Photo} from './ArchivePhoto';
import {mapLocations} from './map-locations.mjs';
import {itinerary,directions,distanceKm,searchLink,nearbyAttractions} from '../../shared/travel.mjs';
import sights from './nearby-attractions.json';
import stays from './nearby-stays.json';
import './travel.css';

const outside={target:'_blank',rel:'noopener noreferrer'};
const resortLinks={
 'gagron-fort':['RTDC Gavdi Talab, Jhalawar','https://www.rtdc.tourism.rajasthan.gov.in/Client/HotelDetails.aspx?HotelID=JhalawarGavdiTalab'],
 'dholavira-harappan-city':['Evoke Dholavira','https://www.evokedholavira.com/']
};
const km=n=>n<1?Math.max(1,Math.round(n*1000))+' m':n.toFixed(1)+' km';
const duration=n=>[Math.floor(n/60)?Math.floor(n/60)+' hr':'',n%60?n%60+' min':''].filter(Boolean).join(' ');

export default function TravelPlanner(){
 const [records,setRecords]=useState(null),[error,setError]=useState('');
 useEffect(()=>{
  let active=true;
  api('/travel').then(rows=>{if(active)setRecords(mapLocations(rows).records);})
   .catch(e=>{if(active)setError(e.message);});
  return ()=>{active=false;};
 },[]);
 if(error)return <div className="page" role="alert">{error} <button onClick={()=>location.reload()}>Retry</button></div>;
 if(!records?.length)return <div className="page" role="status">{records?'No published places available.':'Opening the travel planner…'}</div>;
 return <Planner records={records}/>;
}

function Planner({records}){
 const [params,setParams]=useSearchParams();
 const [search,setSearch]=useState(''),[copy,setCopy]=useState('');
 const anchor=records.find(b=>b.slug===params.get('from'))||records.find(b=>b.site==='Hampi')||records[0];
 const attractions=useMemo(()=>nearbyAttractions(anchor,sights),[anchor]);
 const {local,nearby,stops}=itinerary(records,anchor,params.get('stops'),attractions);
 const sites=useMemo(()=>new Set(records.map(b=>b.site_id)).size,[records]);
 const matches=records.filter(b=>[b.name,b.site,b.state,b.district].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
 const minutes=[30,60,90,120].find(n=>String(n)===params.get('minutes'))??60;
 const selected=b=>stops.some(s=>s.id===b.id);
 function update(changes){
  const next=new URLSearchParams(params);
  for(const [key,value] of Object.entries(changes))value==null?next.delete(key):next.set(key,value);
  setCopy('');setParams(next,{replace:true});
 }
 function choose(slug){
  setSearch('');update({from:slug,stops:null});window.scrollTo(0,0);
 }
 const setStops=items=>update({stops:items.map(b=>b.slug).join(',')});
 function move(i,by){
  const items=[...stops];items.splice(i+by,0,items.splice(i,1)[0]);setStops(items);
 }
 async function share(){
  try{await navigator.clipboard.writeText(window.location.href);setCopy('Link copied');}
  catch{setCopy('Copy the address from your browser');}
 }
 return <div className="trip">
  <div className="trip-title">
   <div><p className="eyebrow">TRAVEL PLANNER / {sites} PLACES</p><h1>Plan a visit</h1></div>
   <div className="trip-fields">
    <label>Find a place or monument
     <input type="search" placeholder="Try Hampi or Taj Mahal" value={search} onChange={e=>setSearch(e.target.value)}/>
    </label>
    <label>Start your visit
     <select value={matches.some(b=>b.id===anchor.id)?anchor.slug:''} onChange={e=>choose(e.target.value)}>
      <option disabled value="">{matches.length?'Choose a result':'No matches'}</option>
      {matches.map(b=><option value={b.slug} key={b.id}>{b.site} · {b.name} · {b.state}</option>)}
     </select>
    </label>
   </div>
  </div>
  {search.trim()&&<div className="trip-search">
   <span role="status">{matches.length} {matches.length===1?'match':'matches'}</span>
   {matches.slice(0,5).map(b=><button key={b.id} onClick={()=>choose(b.slug)}>{b.name} · {b.site}</button>)}
   <button onClick={()=>setSearch('')}>Clear</button>
  </div>}
  <div className="trip-layout">
   <section>
    <p className="eyebrow">{anchor.state} / INDIA</p>
    <h2>{anchor.site}</h2>
    <div className="trip-summary">
     <strong aria-live="polite">{stops.length} {stops.length===1?'stop':'stops'} · {duration(minutes*stops.length)} on site</strong>
     <label>Per stop <select value={minutes} onChange={e=>update({minutes:e.target.value})}>{[30,60,90,120].map(n=><option key={n} value={n}>{duration(n)}</option>)}</select></label>
    </div>
    <p className="trip-note">Allow extra time for travel. Check opening days and access before leaving.</p>
    <div className="trip-tools"><button onClick={share}>Copy plan link</button><button onClick={()=>window.print()}>Print plan</button>
     <button onClick={()=>update({stops:null,minutes:null})}>Reset</button><span role="status">{copy}</span></div>
    {stops.map((b,i)=><article key={b.id} className="trip-stop">
     <div className="trip-step"><span>{String(i+1).padStart(2,'0')}</span>
      {b.ref?<div><h3>{b.name}</h3><small>{b.kind} · {km(b.km)} from {anchor.name}</small></div>:
       <div><h3><Link to={'/buildings/'+b.slug}>{b.name}</Link></h3><small>{b.site} · {b.state}</small></div>}
     </div>
     {b.ref?<div className="trip-links trip-sight-links">
      <a {...outside} href={directions(b)}>Directions ↗</a>
      <a {...outside} href={'https://www.openstreetmap.org/'+b.ref}>View on OpenStreetMap ↗</a>
      <a {...outside} href={searchLink(b,'Hotels')}>Hotels ↗</a>
     </div>:<div className="trip-story">
      {b.image&&<figure><Photo image={b.image} sizes="(max-width:600px) 90vw, 240px" eager={i===0}/><figcaption><Credit image={b.image}/></figcaption></figure>}
      <div><p>{b.layout_notes||b.summary}</p>
       {b.details.length>0&&<><h4>What to look for</h4><ul>{b.details.map(name=><li key={name}>{name}</li>)}</ul></>}
       <div className="trip-links"><Link to={'/buildings/'+b.slug}>Explore monument</Link><a {...outside} href={directions(b)}>Directions ↗</a>
        <a {...outside} href={searchLink(b,'Hotels')}>Hotels ↗</a></div>
      </div>
     </div>}
     <div className="trip-tools">
      <button disabled={!i} aria-label={'Move up '+b.name} onClick={()=>move(i,-1)}>↑ Earlier</button>
      <button disabled={i===stops.length-1} aria-label={'Move down '+b.name} onClick={()=>move(i,1)}>↓ Later</button>
      <button disabled={stops.length===1} aria-label={'Remove '+b.name} onClick={()=>setStops(stops.filter(s=>s.id!==b.id))}>Remove</button>
     </div>
    </article>)}
   </section>
   <aside>
    <Attractions key={'sights-'+anchor.slug} anchor={anchor} items={attractions} selected={selected} add={b=>setStops([...stops,b])}/>
    <Lodging key={anchor.slug} anchor={anchor}/>
    <section className="trip-extra"><h3>More monuments</h3>
     <p className="trip-note">Other archive stops within 60 km of {anchor.name}. Distances are straight-line estimates.</p>
     {[...local,...nearby].filter(b=>!selected(b)).map(b=><div className="trip-row" key={b.id}>
      <div><Link to={'/buildings/'+b.slug}>{b.name}</Link><small>{b.site}{b.km!=null?' · '+km(b.km):' · Same place'}</small></div>
      <button aria-label={'Add '+b.name} onClick={()=>setStops([...stops,b])}>+ Add</button>
     </div>)}
     {[...local,...nearby].every(selected)&&<p>No more archive stops within range.</p>}
    </section>
   </aside>
  </div>
 </div>;
}

function Attractions({anchor,items,selected,add}){
 const [kind,setKind]=useState('');
 const [expanded,setExpanded]=useState(false);
 const filtered=items.filter(b=>!kind||b.kind===kind);
 const kinds=[...new Set(items.map(b=>b.kind))];
 return <section className="trip-sights">
  <p className="eyebrow">AROUND YOUR STARTING POINT</p>
  <h3>Nearby attractions</h3>
  <p className="trip-note">Straight-line distances from {anchor.name}. Check routes and access before visiting.</p>
  {kinds.length>1&&<select aria-label="Attraction type" value={kind} onChange={e=>{setKind(e.target.value);setExpanded(false);}}>
   <option value="">All attractions</option>
   {kinds.map(k=><option key={k} value={k}>{k[0].toUpperCase()+k.slice(1)}</option>)}
  </select>}
  {filtered.slice(0,expanded?filtered.length:4).map(b=><div className="trip-row" key={b.id}>
   <div><a {...outside} href={directions(b)}>{b.name} ↗</a><small>{b.kind} · {km(b.km)}</small></div>
   <button disabled={selected(b)} aria-label={(selected(b)?'Added ':'Add ')+b.name} onClick={()=>add(b)}>{selected(b)?'✓ Added':'+ Add'}</button>
  </div>)}
  {filtered.length>4&&<button aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?'Show fewer':'Show all '+filtered.length}</button>}
  <a {...outside} href={searchLink(anchor,'Tourist attractions')}>Explore more on Maps ↗</a>
  <small>© <a {...outside} href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · Jan 2027</small>
 </section>;
}

function Lodging({anchor}){
 const resort=resortLinks[anchor.slug];
 const [kind,setKind]=useState('All stays');
 const available=(Object.hasOwn(stays,anchor.slug)?stays[anchor.slug]:[]).map(h=>({...h,km:anchor.position?distanceKm(anchor.position,[h.lat,h.lon]):Infinity}))
  .filter(h=>h.km<=55).sort((a,b)=>a.km-b.km);
 const hotels=available.filter(h=>kind==='All stays'||h.kind===kind);
 return <section className="trip-stays">
  <p className="eyebrow">WHERE TO STAY</p><h3>Nearby hotels</h3>
  <p className="trip-note">Approximate straight-line distance from {anchor.siteOnly?anchor.site:anchor.name}.</p>
  {hotels[0]?.km>15&&<p>These stays are farther out. Check the road route before booking.</p>}
  <select aria-label="Accommodation type" value={kind} onChange={e=>setKind(e.target.value)}>
   {['All stays',...new Set(available.map(h=>h.kind))].map(k=><option key={k} value={k}>{k[0].toUpperCase()+k.slice(1)}</option>)}
  </select>
  {hotels.slice(0,5).map(h=><div className="trip-row" key={h.ref}>
   <a {...outside} href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(h.lat+','+h.lon)}>{h.name} ↗<small>{h.kind}</small></a>
   <span>{km(h.km)}</span>
  </div>)}
  {!hotels.length&&<p>No matching listings in our local guide. Search Maps for more options.</p>}
  {resort&&<div className="trip-row"><a {...outside} href={resort[1]}>{resort[0]} ↗<small>Resort website</small></a></div>}
  <a className="button" {...outside} href={searchLink(anchor,kind==='All stays'?'Hotels':kind)}>Search Google Maps ↗</a>
  <p className="trip-note">© <a {...outside} href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · Jan 2027. Confirm prices, availability and travel times directly.</p>
 </section>
}
