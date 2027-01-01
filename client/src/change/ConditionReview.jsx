import React,{useEffect,useState} from 'react';
import {api} from '../api';

function Queue({mutation}){
  const [page,setPage]=useState(1), [published,toggle]=useState(false);
  const [data,setData]=useState(), [version,reload]=useState(0), [error,fail]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    let live=true;
    fail(''); setData(null);
    api('/admin/condition-photos?page='+page+'&published='+(published?'yes':'no'))
      .then(d=>{if(live)setData(d);}).catch(e=>{if(live)fail(e.message);});
    return ()=>{live=false;};
  },[version,page,published]);
  async function act(path,body={},method='POST'){
    setBusy(true);
    try{
      await mutation('/admin/condition-photos/'+path,body,method);
      reload(v=>v+1);
    }catch(e){fail(e.message);}
    finally{setBusy(false);}
  }
  return <>
    {error && <p role="alert">{error}</p>}
    {!data && !error && <p role="status">Loading photographs…</p>}
    {data && (!data.ready ? <button disabled={busy} onClick={()=>act('initialize')}>Activate community photographs</button> : <>
      <div className="memory-row">
        {[false,true].map(p=><button key={String(p)} aria-pressed={published===p} onClick={()=>{toggle(p);setPage(1);}}>{p?'Published':'Pending'}</button>)}
      </div>
      {!data.items.length && <p>No photographs on this page.</p>}
      {data.items.map(item=><article className="memory-review" key={item.id}>
        <div>
          <img style={{width:'100%'}} src={'/api/admin/condition-photos/'+item.id+'/image'} alt={item.note}/>
          <p>{item.name} · {item.viewpoint} · {item.date} · {item.author}</p>
          <p>{item.note}</p>
        </div>
        <form className="memory-form" onSubmit={event=>{
          event.preventDefault();
          act(item.id,{revision:item.revision,publish:!published,review:event.currentTarget.elements.review.value},'PUT');
        }}>
          <p>Check the subject, date, permission and privacy. Reject identifiable bystanders or unsupported diagnoses. Consent recorded {new Date(item.consent_at).toLocaleDateString()}.</p>
          <label>Public review note and evidence
            <textarea name="review" defaultValue={item.review??''} minLength="3" maxLength="500" required/>
          </label>
          <button disabled={busy}>{published?'Unpublish':'Publish photograph'}</button>
          <button type="button" disabled={busy} onClick={()=>{
            if(window.confirm('Permanently delete this contribution?'))act(item.id,{revision:item.revision},'DELETE');
          }}>Delete</button>
        </form>
      </article>)}
      {page>1 && <button onClick={()=>setPage(page-1)}>Previous</button>}
      {data.more && <button onClick={()=>setPage(page+1)}>Next</button>}
    </>)}
  </>;
}

export default function ConditionReview({mutation}){
  const [open,setOpen]=useState(false);
  return <details className="memory-admin" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>Heritage Change Detection · Review photographs</summary>
    {open && <Queue mutation={mutation}/>}
  </details>;
}
