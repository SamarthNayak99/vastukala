import React,{useEffect,useState} from 'react';
import {api} from './api';
import {Story,TranslationFields,Pages} from './MemoryText';

function Review({item,mutation,refresh}){
 const [translations,change]=useState(item.translations);
 const [busy,setBusy]=useState(false),[error,fail]=useState('');
 async function act(action){
  if(action==='delete' && !window.confirm('Permanently remove this story and its recording?'))return;
  setBusy(true);fail('');
  try{
   const url='/admin/memories/'+item.id;
   const revision=item.revision;
   if(action==='delete')await mutation(url,{revision},'DELETE');
   else await mutation(url,{revision,translations,publish:action==='publish'},'PUT');
   refresh();
  }catch(e){fail(e.message);}
  finally{setBusy(false);}
 }
 return <article className="memory-review">
  <div>
   <Story admin item={item}/>
   <p>Consent recorded {new Date(item.consent_at).toLocaleDateString()} · {item.recorded?'Transcript and voice':'Transcript only'}</p>
  </div>
  <form className="memory-form" onSubmit={e=>{e.preventDefault();act('publish');}}>
   <TranslationFields transcript={item.transcript} language={item.language} values={translations} onChange={change}/>
   <p>Check consent, privacy, recording and translation accuracy before publishing.</p>
   <div className="memory-row">
    <button className="button" disabled={busy}>{item.published_at?'Update translations':'Publish story'}</button>
    {item.published_at&&<button type="button" disabled={busy} onClick={()=>act('hide')}>Unpublish</button>}
    <button type="button" disabled={busy} onClick={()=>act('delete')}>Delete</button>
   </div>
   {error && <p role="alert">{error}</p>}
  </form>
 </article>;
}

function Queue({mutation}){
 const [status,setStatus]=useState('pending'),[page,setPage]=useState(1);
 const [data,setData]=useState(null),[error,fail]=useState(''),[version,reload]=useState(0);
 const refresh=()=>reload(n=>n+1);
 useEffect(()=>{
  let live=true;fail('');setData(null);
  api('/admin/memories?status='+status+'&page='+page)
   .then(result=>{if(live)setData(result);}).catch(e=>{if(live)fail(e.message);});
  return ()=>{live=false;};
 },[status,page,version]);
 async function initialize(){
  try{await mutation('/admin/memories/initialize',{});refresh();}
  catch(e){fail(e.message);}
 }
 return <>
  <div className="memory-row">
   {['pending','published'].map(key=><button type="button" key={key} aria-pressed={status===key}
    onClick={()=>{setPage(1);setStatus(key);}}>{key==='pending'?'Pending review':'Published stories'}</button>)}
   <button type="button" onClick={refresh}>Refresh</button>
  </div>
  {error&&<p role="alert">{error}</p>}
  {!data&&!error&&<p role="status">Opening review queue…</p>}
  {data&&!data.ready&&<div>
   <p>Create the oral history table and index on this database to enable contributions.</p>
   <button type="button" onClick={initialize}>Activate Living Memory</button>
  </div>}
  {data?.ready && <>
   {!data.items.length&&<p role="status">No stories on this page.</p>}
   {data.items.map(item=><Review key={item.id} item={item} mutation={mutation} refresh={refresh}/>)}
   <Pages page={page} more={data.more} onChange={setPage}/>
  </>}
 </>;
}

export default function MemoryReview({mutation}){
 const [open,setOpen]=useState(false);
 return <details className="memory-admin" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>Living Memory · Review stories and translations</summary>
  {open&&<Queue mutation={mutation}/>}
 </details>;
}
