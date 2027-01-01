import DemoButton from './DemoButton';
import React,{lazy,Suspense,useEffect,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {FeaturePage,Citation} from './ArchiveFeatures';
import {Story,Pages,languageOptions} from './MemoryText';
import MemorySubmission,{Withdraw} from './MemorySubmission';
import {interviews} from './memory-sources.mjs';
import {api} from './api';

const MemoryMap=lazy(()=>import('./MemoryMap'));

function Directory({places,site,choose}){
 const selected=places.find(place=>place.slug===site);
 const originals=interviews.filter(entry=>!selected||entry.site===selected.slug);
 return <>
  {!!places.length && <section className="memory-directory">
   <div>
    <p className="eyebrow">Explore by place</p>
    <h2>{selected?.name||'Across India'}</h2>
    <label>Heritage location
     <select value={site} onChange={e=>choose(e.target.value)}>
      <option value="">All locations</option>
      {places.map(place=><option value={place.slug} key={place.id}>{place.name} · {place.state}{place.count?' ('+place.count+')':''}</option>)}
     </select>
    </label>
    <p>{selected?selected.state+' · ':''}Each marker locates the place discussed. We never ask for the speaker’s home address or GPS position.</p>
    {selected&&<div className="memory-row">
     <button type="button" onClick={()=>choose('')}>All locations</button>
     <Link className="archive-ref" to={'/catalogue?sites='+selected.id}>See monuments →</Link>
    </div>}
   </div>
   <Suspense fallback={<p role="status">Loading the map…</p>}><MemoryMap places={places} selected={selected} choose={choose}/></Suspense>
  </section>}
  {!!originals.length && <section className="memory-interviews">
   <p className="eyebrow">From the archives · External interviews</p>
   <h2>Conversations on Sahapedia</h2>
   {originals.map(entry=>{
    const place=places.find(p=>p.slug===entry.site);
    return <div key={entry.site}>
     {place?<button type="button" onClick={()=>choose(entry.site)}>{place.name}</button>:<b>Sahapedia</b>}
     <span>{entry.title}<small>{entry.speaker}</small></span>
     <Citation href={entry.url}>Open interview →</Citation>
    </div>;
   })}
  </section>}
 </>;
}

export default function LivingMemory(){
 const [params,setParams]=useSearchParams();
 const [places,setPlaces]=useState([]),[result,setResult]=useState(null),[error,fail]=useState('');
 const [version,reload]=useState(0),[writing,setWriting]=useState(false);
 const [enabled,setEnabled]=useState(false);
 const site=params.get('site')||'',language=params.get('language')||'';
 const page=Number(params.get('page'))||1;
 function filter(changes){
  const next=new URLSearchParams(params);
  next.delete('page');
  for(const [key,value] of Object.entries(changes)) value?next.set(key,value):next.delete(key);
  setParams(next);
 }
 useEffect(()=>{
  let live=true;fail('');setResult(null);
  const query=new URLSearchParams({page});
  if(site)query.set('site',site);
  if(language)query.set('language',language);
  api('/memories?'+query).then(data=>{
   if(live){setResult(data);setEnabled(data.ready);}
  }).catch(()=>{if(live)fail('Unable to load community stories.');});
  return ()=>{live=false;};
 },[site,language,page,version]);
 useEffect(()=>{
  let live=true;
  api('/memories/places').then(({items})=>{
   if(live)setPlaces(items);
  }).catch(()=>{if(live)fail('The location map is temporarily unavailable.');});
  return ()=>{live=false;};
 },[version]);
 const choose=slug=>filter({site:slug});
 const share=()=>{setWriting(true);window.scrollTo(0,0);};
 const close=()=>{setWriting(false);window.scrollTo(0,0);};
 return <FeaturePage title="India’s" accent="Living Memory" summary="Listen to the people who know a place. Preserve a resident’s recollection, an artisan’s craft or a historian’s account in the original language.">
  {!writing&&<DemoButton disabled={!places.some(place=>place.slug==='india-ellora')} onDemo={()=>setParams({site:'india-ellora'})}>
   Ellora · explore Yatin Pandya’s interview
  </DemoButton>}
  {error&&<p role="alert">{error} <button onClick={()=>{setParams({});reload(n=>n+1);}}>Reload archive</button></p>}
  {writing?<MemorySubmission places={places} site={site} close={close}/>:<>
   {result && !result.ready&&<p role="status">Contributions are waiting for administrator activation. You can explore the linked interviews now.</p>}
   {enabled&&
    <div className="memory-row memory-actions">
     {!!places.length&&<button className="button" type="button" onClick={share}>Share a memory</button>}
     <a href="#stories">Community stories ↓</a>
     <a href="#withdraw">Withdraw a contribution ↓</a>
    </div>}
   {(places.length>0 || error) && <Directory places={places} site={site} choose={choose}/>}
   {!enabled&&!result&&!error && <p role="status">Reading the archive…</p>}
   {enabled&&<>
   <section className="memory-community" id="stories">
    <div className="memory-row">
     <h2>Community stories</h2>
     <label>Original or translated language
      <select value={language} onChange={e=>filter({language:e.target.value})}>
       <option value="">All languages</option>{languageOptions()}
      </select>
     </label>
    </div>
    {!result&&!error && <p role="status">Reading the archive…</p>}
    {result?.ready && <>
     {!result.items.length&&<p role="status">{site||language||page>1?'No published stories match these filters.':'The community archive is ready for its first contribution. Each story is reviewed before publication.'}</p>}
     {result.items.map(item=><article className="memory-story" key={item.id}>
      <Story item={item} language={language}/>
      <div className="memory-row">
       <button type="button" onClick={()=>{choose(item.site_slug);window.scrollTo(0,0);}}>Locate on map</button>
       <Link className="archive-ref" to={'/catalogue?sites='+item.site_id}>Explore this place →</Link>
      </div>
     </article>)}
     <Pages page={page} more={result.more} onChange={n=>filter({page:n})}/>
     <p>These are personal recollections. Publication records the speaker’s account and does not independently verify each claim.</p>
    </>}
   </section>
   <div id="withdraw"><Withdraw onRemoved={()=>reload(n=>n+1)}/></div>
   </>}
  </>}
 </FeaturePage>;
}
