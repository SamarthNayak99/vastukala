import DemoButton from './DemoButton';
import React,{useMemo,useRef,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {Photo,Credit} from './ArchivePhoto';
import {resolveHeritageName,filterByPlace} from './name-resolver.mjs';
import './name-resolver.css';

const featuredSites = [
 ['hampi','vitthala-temple-hampi'],
 ['badami','badami-cave-3'],
 ['pattadakal','virupaksha-temple-pattadakal']
];
const examples = ['Virupaksha Temple','Lokeshwara Temple','ಗುಹೆ ೩'];
const matchLabels = {name:'Catalogue name',alias:'Catalogue alias',kannada:'Kannada name',site:'Site name'};
const pageSize = 12;

function Arrow() {
 return <svg aria-hidden="true" width="1em" height="1em" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
  <path d="M3 13 13 3M4 3h9v9"/>
 </svg>;
}

function KannadaNames({entries}) {
 return entries.map(({text,source})=>
  <div className="resolver-spelling" key={text}>
   <span lang="kn">{text}</span>
   <a href={source.url} target="_blank" rel="noreferrer" aria-label={source.publisher+' · '+source.title+' · '+text}>{source.publisher} <Arrow/></a>
  </div>);
}

function SiteIndex({records,onBrowse}) {
 return <section className="resolver-index">
  <div className="resolver-section-heading">
   <h2>Browse by site</h2>
   <p>Explore the Kannada spellings and their sources.</p>
  </div>
  <div className="resolver-sites">
   {featuredSites.map(([slug,cover])=>{
    const group=records.filter(record=>record.site_slug===slug);
    const item=group.find(record=>record.slug===cover) || group[0];
    if(!item) return null;
    return <article key={slug}>
     <Link className="resolver-site" onClick={onBrowse} to={'?'+new URLSearchParams({q:item.site})}>
      <div><Photo image={item.photo} sizes="(max-width: 760px) 90vw, 30vw"/></div>
      <h3>{item.site} <Arrow/></h3>
      <p>{item.district} district · {group.length} {group.length===1?'monument':'monuments'}</p>
     </Link>
     <KannadaNames entries={item.siteKannada}/>
     <Credit image={item.photo}/>
    </article>;
   })}
  </div>
 </section>;
}

function ResultCard({record,match}) {
 const {slug,name,site,district,state,aliases,photo}=record;
 const recordUrl='/buildings/'+slug;
 const destination=name+', '+site;
 const mapLabel=record.map_level==='site'?'View site on map':'View on map';
 const mapUrl='/map?'+new URLSearchParams({sites:record.site_id,q:name});
 const otherAliases=aliases.filter(text=>match.kind!=='alias' || match.text!==text);
 return <article className="resolver-result" aria-label={destination}>
  {photo && <figure>
   <Photo image={photo} sizes="(max-width: 760px) 90vw, (max-width: 1050px) 40vw, 20vw"/>
   <figcaption><Credit image={photo}/></figcaption>
  </figure>}
  <div className="resolver-description">
   <p className="resolver-location">{site} · {district} district, {state}</p>
   <h3><Link to={recordUrl} aria-label={destination}>{name}</Link></h3>
   <p className="resolver-date">{record.type} · {record.date_label}</p>
   <p className="resolver-match">
    <strong>{match.strength==='partial'?'Partial match · ':''}{matchLabels[match.kind]}</strong>
    {' '}<span lang={/\p{Script=Kannada}/u.test(match.text)?'kn':undefined}>{match.text}</span>
   </p>
   {!!otherAliases.length && <p className="resolver-aliases">Also listed as {otherAliases.join(' · ')}</p>}
   <KannadaNames entries={record.kannada}/>
   <div className="resolver-actions">
    <Link to={recordUrl} aria-label={'View monument · '+destination}>View monument →</Link>
    {record.map_level && <Link to={mapUrl} aria-label={mapLabel+' · '+destination}>{mapLabel} <Arrow/></Link>}
   </div>
  </div>
 </article>;
}

function Results({records,query,site,district,changePlace}) {
 const matches=useMemo(()=>resolveHeritageName(records,query),[records,query]);
 const results=filterByPlace(matches,{district,site});
 const districts=[...new Set(matches.map(({record})=>record.district))].sort();
 const sites=new Map(filterByPlace(matches,{district}).map(({record})=>[record.site_slug,record.site]));
 const exact=results.filter(hit=>hit.match.strength==='exact').length;
 const siteOnly=results.length>0 && results.every(hit=>hit.match.strength==='site');
 const count=results.length;
 let heading=count===1?'1 match':count+' possible matches';
 if(!count) heading='No matching monuments';
 else if(siteOnly) heading=count+(count===1?' monument in ':' monuments in ')+results[0].record.site;
 else if(exact>1) heading=exact+' monuments share this name';
 return <section>
  <div className="resolver-section-heading">
   <div role="status">
    <h2>{heading}</h2>
    {count>1 && !siteOnly && <p>Compare the site, district and dates before choosing a monument.</p>}
    {siteOnly && <KannadaNames entries={results[0].record.siteKannada}/>}
   </div>
   {(sites.size>1 || districts.length>1 || district || site) && <div className="resolver-filters">
    <label>District
     <select value={district} onChange={event=>changePlace({district:event.target.value})}>
      <option value="">All districts</option>
      {districts.map(value=><option key={value}>{value}</option>)}
     </select>
    </label>
    <label>Site
     <select value={site} onChange={event=>changePlace({district,site:event.target.value})}>
      <option value="">All sites</option>
      {[...sites].sort((a,b)=>a[1].localeCompare(b[1])).map(([slug,name])=><option key={slug} value={slug}>{name}</option>)}
     </select>
    </label>
    {(district || site) && <button type="button" className="text-button" onClick={()=>changePlace({})}>Clear filters</button>}
   </div>}
  </div>
  {!count && <p className="resolver-empty">{matches.length?'Clear the location filters to see the other matches.':'Try part of the name or a different spelling. Kannada names are available for Hampi, Badami and Pattadakal.'}</p>}
  <ResultList key={JSON.stringify([query,district,site])} results={results}/>
 </section>;
}

function ResultList({results}) {
 const [limit,setLimit]=useState(pageSize);
 const count=results.length;
 return <>
  <div className="resolver-results">
   {results.slice(0,limit).map(hit=><ResultCard key={hit.record.slug} {...hit}/>)}
  </div>
  {count>limit && <button className="resolver-more" onClick={()=>setLimit(limit+pageSize)}>Show more monuments ({count-limit} remaining)</button>}
 </>;
}

export default function NameResolver({records}) {
 const [params,setParams]=useSearchParams();
 const query=params.get('q') || '';
 const site=params.get('site') || '';
 const district=params.get('district') || '';
 const target=useRef(null);
 const input=useRef(null);
 function changePlace(values) {
  const next=new URLSearchParams({q:query});
  if(values.site) next.set('site',values.site);
  if(values.district) next.set('district',values.district);
  setParams(next);
 }
 function showResults() {
  target.current.focus({preventScroll:true});
  target.current.scrollIntoView({block:'start'});
 }
 function search(value) {
  setParams(value?{q:value}:{},{replace:true});
 }
 return <div className="explore-page resolver">
  <header className="resolver-intro">
   <p className="eyebrow">THE COLLECTION &nbsp; / &nbsp; NAMES &amp; PLACES</p>
   <h1>Heritage Name <em>Resolver</em></h1>
   <p>Find a monument by another spelling, a historical name or a Kannada name.</p>
   <DemoButton onDemo={()=>search(examples[0])}>Virupaksha Temple · compare two possible matches</DemoButton>
   <form role="search" onSubmit={event=>{
    event.preventDefault();
    if(query.trim()) showResults();
    else input.current.focus();
   }}>
    <div className="resolver-search">
     <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
     <input ref={input} type="search" value={query} aria-label="Monument or site name" placeholder="Monument or site name…" maxLength={200} onChange={event=>search(event.target.value)}/>
     <button className="button" type="submit">Find <span aria-hidden="true">→</span></button>
    </div>
    <div className="resolver-examples">
     <span>Try</span>
     {examples.map(text=><button key={text} type="button" lang={/\p{Script=Kannada}/u.test(text)?'kn':undefined} onClick={()=>{search(text);if(window.innerWidth<=760) showResults();}}>{text}</button>)}
     {query && <button type="button" onClick={()=>{search('');input.current.focus();}}>Clear search</button>}
    </div>
   </form>
  </header>
  <div className="resolver-content" tabIndex={-1} ref={target}>
   {query.trim()?<Results records={records} query={query} site={site} district={district} changePlace={changePlace}/>:<SiteIndex records={records} onBrowse={showResults}/>}
  </div>
 </div>;
}
