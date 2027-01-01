import DemoButton from './DemoButton';
import {Credit} from './ArchivePhoto';
import React,{useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from './api';
import {formatRange} from './dates';
import {captionSuggestions,mentionedMonuments} from '../../shared/heritage-claims.mjs';
import {colourGrid,rankPhotoMatches,rasterSize} from '../../shared/claim-photos.mjs';
import './heritage-claims.css';

const example = 'Vittala Temple is in Belur and was built around 1500 CE.';
const verdicts = {
 compatible:'Consistent with the archive',
 differs:'Differs from the archive',
 partial:'Needs context',
 unresolved:'Could not verify'
};
const formats = new Set(['image/jpeg','image/png','image/webp']);

async function photoCandidates(file) {
 if(!formats.has(file.type) || file.size > 12 * 1024 * 1024) {
  throw new Error('Choose a JPEG, PNG or WebP photograph up to 12 MB.');
 }
 let photo;
 try {
  photo = await createImageBitmap(file);
 } catch {
  throw new Error('This photograph could not be opened. Try a different JPEG, PNG or WebP file.');
 }
 try {
  if(photo.width * photo.height > 48_000_000 || Math.min(photo.width, photo.height) < 48) {
   throw new Error('Use a photograph at least 48 pixels on each side and no more than 48 megapixels.');
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = rasterSize;
  const context = canvas.getContext('2d',{willReadFrequently:true});
  context.fillStyle = '#fff';
  context.fillRect(0,0,rasterSize,rasterSize);
  context.imageSmoothingQuality = 'high';
  context.drawImage(photo,0,0,rasterSize,rasterSize);
  const {data} = context.getImageData(0,0,rasterSize,rasterSize);
  const pixels = colourGrid(data);
  const {default:index} = await import('../../research/claim-photo-index.json');
  const decode = value => Uint8Array.from(atob(value),character => character.charCodeAt(0));
  return rankPhotoMatches(pixels,photo.width/photo.height,index,decode).map(match => match.key);
 } finally {
  photo.close();
 }
}

function ClaimResult({check}) {
 return <section className="claim-verdict">
  <h3>{check.kind === 'date' ? 'Date' : 'Location'}</h3>
  <p className="claim-status" data-verdict={check.status}>{verdicts[check.status]}</p>
  <dl>
   <div><dt>Claim</dt><dd>{check.claimed}</dd></div>
   <div><dt>Archive record</dt><dd>{check.recorded}</dd></div>
  </dl>
  {check.period?.referenceYear && <p className="muted">Compared as approximately {formatRange(check.period.from,check.period.to)}, relative to {check.period.referenceYear}.</p>}
  <p>{check.explanation}</p>
  {check.sourceUrl && <a className="underlined" href={check.sourceUrl} target="_blank" rel="noreferrer">Location reference ↗</a>}
  {check.sources?.length > 0 && <details>
   <summary>Date references ({check.sources.length})</summary>
   <ul>{check.sources.map(source => <li key={source.id}>
    <a href={source.url} target="_blank" rel="noreferrer">{source.title} ↗</a>
    <p>{source.author_or_publisher}{source.locator && ` · ${source.locator}`}</p>
    {source.note && <p>{source.note}</p>}
   </li>)}</ul>
  </details>}
 </section>;
}

function ShareResult({result}) {
 const [message,setMessage] = useState('');
 const text = [
  'Vastukala heritage claim check',
  result.monument && `${result.monument.name} · ${new URL(`/buildings/${result.monument.slug}`,window.location.origin)}`,
  ...result.checks.map(check => [
   `${check.kind === 'date' ? 'Date' : 'Location'} — ${verdicts[check.status]}`,
   `Claim · ${check.claimed}`, `Archive · ${check.recorded}`, check.explanation,
   ...(check.period?.referenceYear ? [`Compared as approximately ${formatRange(check.period.from,check.period.to)}, relative to ${check.period.referenceYear}.`] : []),
   ...new Set((check.sources || []).map(source => source.url)),
   ...(check.sourceUrl ? [check.sourceUrl] : [])
  ].join('\n')),
  ...(result.photoChecked ? [
   result.photos.length ? 'Possible copies of archive photographs:' : 'No close copy found in the archive photo index.',
   ...result.photos.map(photo => `${photo.name} · ${photo.author} · ${photo.licence_code}\n${photo.source_page_url}`)
  ] : []),
  new URL('/claim-checker',window.location.origin).href
 ].filter(Boolean).join('\n\n');
 async function copy() {
  try {
   await navigator.clipboard.writeText(text);
   setMessage('Result copied.');
  } catch {
   setMessage('Select and copy the result text below.');
  }
 }
 return <details className="claim-share">
  <summary>Share this result</summary>
  <button type="button" onClick={copy}>Copy result</button>
  <p role="status">{message}</p>
  <label htmlFor="claim-share-text">Result to share</label>
  <textarea id="claim-share-text" value={text} rows={5} readOnly onFocus={event=>event.target.select()}/>
 </details>;
}

export default function HeritageClaims() {
 const [catalogue,setCatalogue] = useState({items:[],loading:true,error:''});
 const [caption,setCaption] = useState('');
 const [message,setMessage] = useState('');
 const [monument,setMonument] = useState('');
 const [location,setLocation] = useState('');
 const [date,setDate] = useState('');
 const [file,setFile] = useState(null);
 const [sample,setSample] = useState(null);
 const [preparing,prepare] = useState(false);
 const [result,setResult] = useState(null);
 const [error,setError] = useState('');
 const [busy,setBusy] = useState(false);
 const resultTitle = useRef(null);
 const photoInput = useRef(null);
 useEffect(() => {
  const controller = new AbortController();
  api('/heritage-claims/monuments',{signal:controller.signal})
   .then(data => setCatalogue({...data,loading:false,error:''}))
   .catch(error => {if(!controller.signal.aborted) setCatalogue({items:[],loading:false,error:error.message});});
  return () => controller.abort();
 },[]);
 useEffect(() => {if(result) resultTitle.current?.focus();},[result]);

 function review(text) {
  const matches = mentionedMonuments(text,catalogue.items);
  const suggestion = matches.length > 1 ? {} : captionSuggestions(text);
  setMonument(matches.length === 1 ? matches[0].slug : '');
  setLocation(suggestion.location || '');
  setDate(suggestion.date || '');
  const prompts = [];
  if(matches.length > 1) prompts.push(`Several monuments are mentioned. Candidates include ${matches.map(item => `${item.name} (${item.site})`).join(', ')}. Choose the one you want to check.`);
  if(!matches.length) prompts.push('No exact name was found. Choose the monument if you recognize it.');
  prompts.push('Review the location and date below. Fill in any claim the caption reader missed.');
  setMessage(prompts.join(' '));
  setResult(null);
 }

 async function loadExample(){
  setCaption(example);
  review(example);
  setSample(null);
  setError('');
  prepare(true);
  try{
   const record=await api('/buildings/vitthala-temple-hampi');
   const image=record.images.find(item=>item.storage_key==='hampi-exterior');
   if(!image) throw new Error();
   const response=await fetch(image.display_url);
   if(!response.ok) throw new Error();
   const blob=await response.blob();
   if(!formats.has(blob.type)) throw new Error();
   setSample({image,blob});
  }catch{
   setError('The example photograph could not be loaded. You can still check the caption.');
  }finally{
   prepare(false);
  }
 }

 async function submit(event) {
  event.preventDefault();
  if(busy || preparing) return;
  const photo=sample?.blob ?? file;
  setError('');
  setResult(null);
  if(!photo && !location.trim() && !date.trim()) {
   setError('Enter a claimed location or date, or choose a photograph.');
   return;
  }
  if((location.trim() || date.trim()) && !monument) {
   setError('Choose the monument named in the claim.');
   return;
  }
  setBusy(true);
  try {
   const photoKeys = photo ? await photoCandidates(photo) : [];
   const data = monument || photoKeys.length
    ? await api('/heritage-claims',{method:'POST',body:JSON.stringify({
     ...(monument ? {monument} : {}), location:location.trim(), date:date.trim(), photoKeys
    })})
    : {monument:null,checks:[],photos:[]};
   setResult({...data,photoChecked:Boolean(photo)});
  } catch(error) {
   setError(error.message);
  } finally {
   setBusy(false);
  }
 }

 return <div className="explore-page claims-page">
  <header className="explore-heading">
   <p className="eyebrow">CHECK A HERITAGE CLAIM</p>
   <h1>Is this really that monument?</h1>
   <p>Check a caption’s location and date against Vastukala’s cited records, or look for a copy of a photograph in the archive.</p>
  </header>
  <DemoButton disabled={busy||preparing||catalogue.loading||Boolean(catalogue.error)} onDemo={loadExample}>
   {preparing?'Loading the credited photograph…':'Check a Vitthala Temple photograph and a misleading caption'}
  </DemoButton>
  <div className="claims-layout">
   <form onSubmit={submit} inert={preparing} className="claim-form" aria-label="Heritage claim">
    <fieldset disabled={busy}>
     <legend>Caption</legend>
     <label htmlFor="claim-caption">Paste a caption to extract claims</label>
     <textarea id="claim-caption" maxLength={1200} rows={4} value={caption} onChange={event => {setCaption(event.target.value); setMessage('');}}/>
     <div className="claim-actions">
      <button type="button" disabled={!caption.trim() || catalogue.loading || Boolean(catalogue.error)} onClick={() => review(caption)}>Read caption</button>
      <button type="button" disabled={catalogue.loading || Boolean(catalogue.error)} onClick={() => {setCaption(example); review(example);}}>Try an example</button>
     </div>
     {message && <p role="status" className="claim-guidance">{message}</p>}
    </fieldset>
    <fieldset disabled={busy}>
     <legend>Claims to check</legend>
     {catalogue.error && <p role="alert" className="notice error">{catalogue.error} You can still compare a photograph.</p>}
     <label htmlFor="claim-monument">Monument</label>
     <select id="claim-monument" value={monument} disabled={catalogue.loading || Boolean(catalogue.error)} onChange={event => setMonument(event.target.value)}>
      <option value="">{catalogue.loading ? 'Loading the archive…' : 'Choose a monument'}</option>
      {catalogue.items.map(item => <option key={item.slug} value={item.slug}>{item.name} · {item.site}, {item.state}</option>)}
     </select>
     <div className="claim-fields">
      <label>Claimed location<input value={location} onChange={event=>setLocation(event.target.value)} maxLength={150} placeholder="e.g. Belur, Karnataka"/></label>
      <label>Claimed date<input value={date} onChange={event=>setDate(event.target.value)} maxLength={80} placeholder="e.g. around 1500 CE"/></label>
     </div>
     <p className="muted">Enter a year, year range, century or age in years. The checker compares the record’s documented period.</p>
    </fieldset>
    <fieldset disabled={busy}>
     <legend>Photograph <span className="muted">(optional)</span></legend>
     {sample&&<figure className="claim-demo-photo">
      <img src={sample.image.display_url} alt={sample.image.alt_text}/>
      <figcaption>{sample.image.caption} · <Credit image={sample.image}/></figcaption>
      <button type="button" onClick={()=>{setSample(null);setResult(null);}}>Remove demo photograph</button>
     </figure>}
     <div hidden={Boolean(sample)}>
     <label htmlFor="claim-photo">Choose a photograph</label>
     <input id="claim-photo" ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="claim-photo-help" onChange={event => setFile(event.target.files?.[0] || null)}/>
     <p id="claim-photo-help" className="muted">JPEG, PNG or WebP up to 12 MB. The photo stays on your device. The comparison can find close copies of archive photos. A new viewpoint or a large crop may return no match.</p>
     {file && <button type="button" onClick={() => {photoInput.current.value=''; setFile(null);}}>Remove photo</button>}
     </div>
    </fieldset>
    <button type="submit" className="button" disabled={busy||preparing}>{busy ? 'Checking the archive…' : 'Check against the archive ↗'}</button>
    {error && <p role="alert" className="notice error">{error}</p>}
   </form>
   <section className="claim-results" aria-label="Claim check results" aria-busy={busy}>
    {result ? <>
     <h2 ref={resultTitle} tabIndex={-1}>Check results</h2>
     {result.monument && <p className="claim-record"><Link to={`/buildings/${result.monument.slug}`}>{result.monument.name} ↗</Link><span>{result.monument.site}, {result.monument.state}</span></p>}
     {result.checks.map(check => <ClaimResult key={check.kind} check={check}/>)}
     {result.photoChecked && <section className="claim-photo-results">
      <h3>Archive photo comparison</h3>
      {!result.photos.length && <p>No close copy was found. The photo could still depict a monument in the archive.</p>}
      {result.photos.length > 0 && <>
       <p>These are possible copies of archive photographs. Compare the views and credits. Use the separate caption checks for location and date.</p>
       <ul>{result.photos.map(photo => <li key={`${photo.slug}/${photo.storage_key}`}>
        <img src={photo.thumbnail_url} alt={photo.alt_text} loading="lazy"/>
        <div>
         <Link to={`/buildings/${photo.slug}`}>{photo.name} · {photo.site} ↗</Link>
         <p>{photo.caption}</p>
         <p><a href={photo.source_page_url} target="_blank" rel="noreferrer">{photo.author}</a> · <a href={photo.licence_url} target="_blank" rel="noreferrer">{photo.licence_code}</a></p>
        </div>
       </li>)}</ul>
      </>}
     </section>}
     <ShareResult result={result}/>
    </> : <>
     <h2>What can the archive verify?</h2>
     <p>Location, documented dates and possible copies of credited photographs are checked separately. The results apply to the claims you enter.</p>
    </>}
   </section>
  </div>
 </div>;
}
