import React,{useEffect,useRef,useState} from 'react';
import {readPhoto,savePhoto,community,knownPhoto} from './photos.mjs';

export function Upload({study,close,onAdded}){
  const ref=useRef(null);
  const [credit,setCredit]=useState(null);
  const [src,setSrc]=useState(''), [error,fail]=useState(''), [busy,setBusy]=useState(false);
  useEffect(()=>{ref.current.showModal();},[]);
  async function load(file){
    setBusy(true); fail(''); setSrc('');
    if(credit){
      const {date,author,note}=ref.current.querySelector('form').elements;
      date.value=author.value=note.value='';
      setCredit(null);
    }
    try{
      const image=await readPhoto(file), original=await knownPhoto(file);
      setCredit(original);
      if(original){
        const {date,author,note}=ref.current.querySelector('form').elements;
        date.value=original.date;
        author.value=original.author;
        note.value=original.note;
      }
      setSrc(image);
    }catch(e){fail(e.message);}
    finally{setBusy(false);}
  }
  async function submit(event){
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    const entry={id:'private-'+crypto.randomUUID(),slug:study.slug,viewpoint:study.viewpoint,
      date:form.get('date'),note:form.get('note').trim()||'Personal photograph',author:form.get('author').trim()||'Private collection',
      local:true,src};
    if(credit)Object.assign(entry,{date:credit.date,author:credit.author,source:credit.source,terms:credit.terms,license:credit.license});
    setBusy(true);fail('');
    try {await savePhoto(entry);onAdded(entry);close();}
    catch {fail('Could not save in this browser. Check storage settings or free space.');setBusy(false);}
  }
  return <dialog className="cd-dialog" ref={ref} onCancel={close} aria-labelledby="cd-add">
    <form onSubmit={submit}>
      <button className="cd-close" type="button" onClick={close} aria-label="Close upload">×</button>
      <p className="eyebrow">{study.name} · {study.subject}</p>
      <h2 id="cd-add">Add a photograph</h2>
      <p>Match the same angle and include fixed edges around the detail. Use a different date for the next visit.</p>
      <label className="cd-file">
        {src && <img alt="Selected photograph" src={src}/>}
        JPEG, PNG or WebP · up to 12 MB
        <input type="file" aria-label="Choose photograph" required disabled={busy} accept="image/jpeg,image/png,image/webp" onChange={e=>load(e.target.files[0])}/>
      </label>
      {credit && <p role="status">Archive photograph recognised. Date and credit restored from the source record. Keep this practice copy private.</p>}
      <div className="cd-fields">
        <label>Date taken<input name="date" readOnly={!!credit} type="date" min="1826-01-01" max={new Date().toISOString().slice(0,10)} required/></label>
        <label>Photo credit<input name="author" readOnly={!!credit} maxLength="80" placeholder="Optional for private use"/></label>
      </div>
      <label>Field observation<textarea name="note" rows="2" maxLength="500" placeholder="What can you see? Record any known restoration work and its source."/></label>
      <p>A resized copy stays in this browser until removed or site data is cleared. GPS metadata is stripped. Sharing is a separate step.</p>
      {error && <p role="alert">{error}</p>}
      <button className="button" disabled={!src||busy}>{busy?'Preparing photograph…':'Add to timeline →'}</button>
    </form>
  </dialog>;
}

export function Share({photo}){
  const [receipt,setReceipt]=useState(''),[error,fail]=useState(''),[busy,setBusy]=useState(false);
  async function send(event){
    event.preventDefault();fail('');setBusy(true);
    const {slug,viewpoint,date,note,author,src}=photo;
    try{
      const result=await community('',{slug,viewpoint,date,note,author,image:src.split(',')[1],consent:true});
      setReceipt(result.receipt);
    }catch(e){fail(e.message);}finally{setBusy(false);}
  }
  return <details className="cd-share">
    <summary>Share for review</summary>
    {receipt ? <p role="status">Submitted privately. Save this code to withdraw even after publication. <code>{receipt}</code></p> :
      <form onSubmit={send}>
        <label><input type="checkbox" required/> I own this photo and allow Vastukala to publish the image, credit, date and note after review. There are no identifiable bystanders or private details.</label>
        <button disabled={busy}>Submit for review</button>
        {error && <p role="alert">{error}</p>}
      </form>}
  </details>;
}

export function Withdraw({refresh}){
  const [message,setMessage]=useState('');
  return <details className="cd-share">
    <summary>Withdraw a shared photograph</summary>
    <form onSubmit={async event=>{
      event.preventDefault();
      const form=event.currentTarget;
      try{
        await community('/withdraw',{receipt:form.elements.receipt.value});
        setMessage('The shared copy was removed. Your private timeline is unchanged.'); form.reset(); refresh();
      }catch(e){setMessage(e.message);}
    }}>
      <label>Withdrawal code<input name="receipt" required pattern="[0-9a-f]{48}"/></label>
      <button>Withdraw</button>
      <p role="status">{message}</p>
    </form>
  </details>;
}
