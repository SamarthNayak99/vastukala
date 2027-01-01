import DemoButton from '../DemoButton';
import React,{useEffect,useMemo,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {api} from '../api';
import {Citation} from '../ArchiveFeatures';
import {studies,chronology} from './studies.mjs';
import {formatDate,forgetPhoto,personalPhotos} from './photos.mjs';
import {useComparison,Inspection} from './Compare';
import {Share,Upload,Withdraw} from './Contribute';
import './change.css';

const locations=studies.filter((s,i)=>studies.findIndex(other=>other.slug===s.slug)===i);
const endpoint='/condition-photos';

function Evidence(){
  return <section className="cd-evidence">
    <div>
      <p className="eyebrow">Material evidence · Agra</p>
      <h2>Can air pollution change marble?</h2>
    </div>
    <div>
      <p>Yes. Researchers collected airborne particles for a year and studied deposits on marble samples at the Taj Mahal. Dust, black carbon and brown carbon absorb light on the surface and can discolour the stone.</p>
      <p><strong>What these images can tell us.</strong> We can compare the apparent colour and edges of a detail. An AQI reading describes air quality over a period. It cannot tell us how much material accumulated on this particular stone. Confirming the cause would require controlled lighting, a colour reference, cleaning records and surface measurements.</p>
      <Citation href="https://pubmed.ncbi.nlm.nih.gov/25470755/">Bergin et al. · The Discoloration of the Taj Mahal due to Particulate Carbon and Dust Deposition · Environmental Science & Technology, 2015 ↗</Citation>
    </div>
  </section>;
}

function Timeline({photos,first,last,choose,remove,sharing}){
  return <section className="cd-history">
    <p className="eyebrow">Photographic record · {photos.length} visits</p>
    <h2>Timeline & sources</h2>
    <div className="cd-cards">
      {photos.map(photo=><article key={photo.id}>
        <div className="cd-between"><strong>{formatDate(photo.date)}</strong><small>{photo.local && first===photo && 'Private · '}{photo.local && last===photo && 'Private · '}{first===photo?'Earlier':last===photo?'Later':photo.local?'Private':photo.review?'Reviewed':'Archive'}</small></div>
        <img src={photo.src} alt={photo.note} loading="lazy"/>
        <p>{photo.note}</p>
        {photo.review && <p>Reviewer · {photo.review}</p>}
        <div className="cd-byline">{photo.source ? <>
          <Citation href={photo.source}>{photo.author} ↗</Citation> · <Citation href={photo.terms}>{photo.license}</Citation>
        </> : <span>{photo.author} · {photo.local?'Private copy':'Community photograph'}</span>}</div>
        <div className="cd-card-buttons">
          <button onClick={()=>choose(photo)}>Compare from here</button>
          {photo.local && <button onClick={()=>remove(photo)}>Remove</button>}
          {!photo.local && photo.source && <a download={photo.date+'-'+photo.id+'.webp'} href={photo.src}>Download image ↓</a>}
        </div>
        {photo.local && !photo.source && sharing && <Share photo={photo}/>}
      </article>)}
    </div>
    <p className="cd-caption">Archive photographs have been resized and, where needed, cropped for detail. The viewer crops and aligns the images and can overlay differences. Each image retains its linked licence. Dates come from source descriptions or camera metadata. Contributor dates are self-reported.</p>
  </section>;
}

function Workspace({study,openCatalog,demo}){
  const [mine,updateMine]=useState([]),[shared,setShared]=useState({items:[]}),[page,setPage]=useState(1);
  const [selection,select]=useState([]),[upload,toggleUpload]=useState(false);
  const [error,fail]=useState(''),[version,reload]=useState(0),[note,annotate]=useState('');
  const {slug,viewpoint}=study;
  useEffect(()=>{
    let live=true;
    personalPhotos().then(list=>{if(live)updateMine(list.filter(p=>p.slug===slug&&p.viewpoint===viewpoint));})
      .catch(()=>{if(live)fail('Private storage is unavailable. Allow site storage to add photographs.');});
    return ()=>{live=false;};
  },[slug,viewpoint]);
  useEffect(()=>{
    let live=true;
    api(endpoint+'?slug='+slug+'&viewpoint='+viewpoint+'&page='+page)
      .then(data=>{
        if(live)setShared(prev=>({...data,items:[...(page===1?[]:prev.items),...data.items.map(p=>({...p,id:'shared-'+p.id,src:'/api'+endpoint+'/'+p.id+'/image'}))]}));
      }).catch(()=>{if(live)setShared({items:[],offline:true});});
    return ()=>{live=false;};
  },[slug,viewpoint,page,version]);
  const photos=useMemo(()=>chronology([...study.photos,...mine,...shared.items]),[study,mine,shared]);
  const lookup=id=>photos.find(p=>p.id===id);
  const first=lookup(selection[0])??study.photos[0]??photos[0];
  const last=lookup(selection[1])??(study.photos[1]?.date>first?.date ? study.photos[1] : photos.findLast(p=>p.date>first.date));
  const {result,error:problem}=useComparison(first,last);
  function compare(p,q){
    annotate('');
    if(!q || p.date===q.date){select([p.id]);return;}
    select(chronology([p,q]).map(x=>x.id));
  }
  function choose(p){
    const next=photos.find(q=>q.date>p.date)??photos.findLast(q=>q.date<p.date);
    compare(p,next);
    document.getElementById('cd-pair').scrollIntoView({block:'start'});
  }
  function add(entry){
    updateMine(list=>[...list,entry]);
    const neighbour=photos.findLast(p=>p.date<entry.date)??photos.find(p=>p.date>entry.date);
    compare(entry,neighbour);
  }
  async function remove(p){
    if(!window.confirm('Remove this private copy? Any shared copy must be withdrawn separately.'))return;
    try {
      await forgetPhoto(p.id);
      updateMine(list=>list.filter(q=>q!==p));select([]);annotate('');
    } catch {fail('Could not remove the private copy. Check your storage settings.');}
  }
  const label=p=>formatDate(p.date)+' · '+p.author;
  return <>
    {study.viewpoint==='personal' && <p className="cd-tip">For a practice run, download two images from the same archive timeline. Add each here, in either order. Original downloads fill in the date and credit automatically.</p>}
    <div className="cd-between cd-heading" id="cd-pair">
      <div>
        <p className="eyebrow"><Link to={'/buildings/'+slug}>{study.name} ↗</Link> · {study.place}</p>
        <h2>{study.subject}</h2>
      </div>
      <div className="cd-actions">
        <button onClick={()=>window.print()} disabled={!result}>Print / save PDF</button>
        <button className="button" onClick={()=>toggleUpload(true)}>+ Add photograph</button>
      </div>
    </div>
    {error && <p role="alert">{error}</p>}
    {upload && <Upload study={study} close={()=>toggleUpload(false)} onAdded={add}/>}
    {first && last && <>
      <div className="cd-dates">
        <label>Earlier<select value={first.id} onChange={e=>compare(lookup(e.target.value),last)}>
          {photos.map(p=><option key={p.id} disabled={p.date===last.date} value={p.id}>{label(p)}</option>)}
        </select></label>
        <span>→</span>
        <label>Later<select value={last.id} onChange={e=>compare(first,lookup(e.target.value))}>
          {photos.map(p=><option key={p.id} disabled={p.date===first.date} value={p.id}>{label(p)}</option>)}
        </select></label>
      </div>
      <div className="cd-print-summary">{label(first)} → {label(last)}</div>
      {result ? <>
        <Inspection demo={demo} key={first.id+'-'+last.id} result={result} a={first} b={last} study={study}/>
        <p className="cd-print-summary">Method · AKAZE landmark matching, perspective alignment with RANSAC and a comparison of local greyscale patterns. Moving objects, light and viewing angle can trigger differences. Verify observations on site.</p>
        <details className="cd-details">
          <summary>How the comparison works</summary>
          <p>OpenCV finds distinctive edges and corners using AKAZE, pairs similar patterns and fits a perspective transform using RANSAC. Only matches that agree on geometry count as landmarks. The viewer keeps a rectangle shared by both images, then compares local contrast patterns in greyscale, allowing for a small alignment error.</p>
          <p>Higher sensitivity includes weaker differences. Numbered buttons take you to clusters of high scores. Reflections, shadows, visitors, repeated motifs and different viewpoints can all mislead the comparison. The lens samples the colour images separately. This tool cannot diagnose a crack, date a repair or assess structural safety.</p>
        </details>
        <details className="cd-details">
          <summary>Record an observation for the printed report</summary>
          <label>What needs checking? Include a source for any claimed intervention.
            <textarea rows="3" maxLength="1200" value={note} onChange={e=>annotate(e.target.value)} placeholder="Included in the printout for these dates. Changing views or dates clears this draft."/>
          </label>
        </details>
        {note && <p className="cd-print-summary">Field note · {note}</p>}
      </> : <>
        {problem ? <p role="alert">{problem} You can still inspect the originals below.</p> : <p role="status">Matching landmarks and aligning both photographs…</p>}
        <div className="cd-originals"><img src={first.src} alt={first.note}/><img src={last.src} alt={last.note}/></div>
      </>}
    </>}
    {(!first||!last) && <p className="cd-empty">Add {first?'a photograph taken on a different date':'two photographs from different dates'} of the same detail from the same angle. The comparison will start automatically.</p>}
    {slug==='taj-mahal-agra' && <Evidence/>}
    {photos.length>0 && <Timeline photos={photos} first={first} last={last} choose={choose} remove={remove} sharing={shared.ready}/>}
    {shared.more && <button onClick={()=>setPage(n=>n+1)}>Earlier community records</button>}
    <div className="cd-privacy">
      <strong>Private by default</strong>
      <p>Your saved photographs stay on this device. {shared.ready?'To contribute, use “Share for review” on your timeline. Only approved copies appear publicly.':'Community sharing is '+(shared.offline?'unavailable right now.':'awaiting administrator activation.')+' Private comparisons still work.'}</p>
      {shared.ready && <Withdraw refresh={()=>{setPage(1);reload(n=>n+1);select([]);}}/>}
      <button onClick={openCatalog}>Choose another monument ↑</button>
    </div>
  </>;
}

export default function ChangeDetection(){
  const [params,navigate]=useSearchParams();
  const [demoRun,replay]=useState(0);
  const demo=params.get('demo')==='scaffolding'&&params.get('site')==='taj-mahal-agra'&&params.get('view')==='minarets';
  const [records,setRecords]=useState([]),[error,fail]=useState('');
  useEffect(()=>{
    api('/buildings?limit=200').then(data=>setRecords(data.items)).catch(()=>fail('Catalogue unavailable. The four archive studies are still available.'));
  },[]);
  const slug=params.get('site')||locations[0].slug;
  const monument=records.find(b=>b.slug===slug)??locations.find(b=>b.slug===slug);
  const views=studies.filter(s=>s.slug===slug);
  const study=useMemo(()=>{
    const active=views.find(s=>s.viewpoint===params.get('view'))??views[0];
    if(active && params.get('view')!=='personal')return active;
    if(!monument)return studies[0];
    return {slug,name:monument.name,place:monument.site??monument.place,viewpoint:'personal',subject:'My field study',photos:[],target:[.5,.5]};
  },[monument,slug,params]);
  useEffect(()=>{
    const previous=document.title;
    document.title=study.name+' · Heritage Change Detection · Vastukala';
    return ()=>{document.title=previous;};
  },[study.name]);
  const go=(site,view)=>navigate(view?{site,view}:{site});
  const openCatalog=()=>{const el=document.getElementById('cd-catalogue');el.focus();el.scrollIntoView({block:'center'});};
  return <div className="explore-page feature-page cd-page">
    <div className="cd-intro">
      <div><p className="eyebrow">Vastukala / Field studies</p><h1>Heritage <em>Change Detection</em></h1></div>
      <p>Match two dates. Inspect the same detail up close. Follow the evidence before attributing a cause.</p>
    </div>
    <DemoButton onDemo={()=>{
      navigate({site:'taj-mahal-agra',view:'minarets',demo:'scaffolding'});
      replay(n=>n+1);
    }}>Taj Mahal · compare the right minaret in February and April 2016</DemoButton>
    <nav className="cd-sites" aria-label="Photographic studies">
      {locations.map(s=><button key={s.slug} aria-pressed={s.slug===study.slug} onClick={()=>go(s.slug)}>
        <img alt="" src={s.photos[0].src}/><span>{s.name}<small>{s.place}</small></span>
      </button>)}
    </nav>
    <div className="cd-between cd-tools">
      <div className="feature-toggle">
        {views.map(s=><button key={s.viewpoint} aria-pressed={s===study} onClick={()=>go(slug,s.viewpoint)}>{s.subject}</button>)}
        <button aria-pressed={study.viewpoint==='personal'} onClick={()=>go(slug,'personal')}>My field study</button>
      </div>
      <label>Monument<select id="cd-catalogue" value={study.slug} onChange={e=>go(e.target.value)}>
        {(records.length?records:locations).map(b=><option value={b.slug} key={b.slug}>{b.name} · {b.site??b.place}</option>)}
      </select></label>
    </div>
    {error && <p role="status">{error}</p>}
    <Workspace demo={demo} key={study.slug+study.viewpoint+demoRun} study={study} openCatalog={openCatalog}/>
  </div>;
}
