import React,{useState} from 'react';
import {api} from './api';
import {TranslationFields,languageOptions} from './MemoryText';
import MemoryVoice from './MemoryVoice';
import {roles} from '../../shared/memory.mjs';

async function post(path,body){
 const {csrf}=await api('/auth/session');
 return api(path,{method:'POST',headers:{'X-CSRF-Token':csrf},body:JSON.stringify(body)});
}

export function Withdraw({onRemoved}){
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 async function remove(event){
  event.preventDefault();
  const form=event.currentTarget;
  setBusy(true);setMessage('');
  try{
   await post('/memories/withdraw',{receipt:form.elements.receipt.value.trim()});
   form.reset();setMessage('Your story, translations and recording were removed from the archive.');onRemoved();
  }catch(error){setMessage(error.message);}
  finally{setBusy(false);}
 }
 return <details className="memory-withdraw">
  <summary>Withdraw a contribution</summary>
  <form className="memory-form" onSubmit={remove}>
   <label>Private withdrawal code<input type="password" autoComplete="off" name="receipt" required pattern="[a-f0-9]{48}" minLength="48" maxLength="48"/></label>
   <label className="memory-check"><input type="checkbox" required/>Permanently delete this story and its audio and translations.</label>
   <button disabled={busy}>Remove story</button>
   {message && <p role="status">{message}</p>}
  </form>
 </details>;
}

export default function MemorySubmission({places,site,close}){
 const [language,setLanguage]=useState('en'),[transcript,setTranscript]=useState('');
 const [voice,setVoice]=useState(''),[processing,setProcessing]=useState(false);
 const [translations,setTranslations]=useState({});
 const [busy,setBusy]=useState(false),[error,fail]=useState(''),[receipt,setReceipt]=useState('');
 async function submit(event){
  event.preventDefault();
  if(processing || busy)return;
  const form=new FormData(event.currentTarget);
  const input={
   site:form.get('site'),title:form.get('title'),role:form.get('role'),speaker:form.get('speaker').trim()||'Anonymous',
   language,transcript,translations,consent:form.has('consent'),voiceConsent:form.has('voiceConsent'),
   ...(voice?{voice}:{})
  };
  setBusy(true);fail('');
  try{const saved=await post('/memories',input);setReceipt(saved.receipt);}
  catch(e){fail(e.message);}
  finally{setBusy(false);}
 }
 if(receipt)return <section className="memory-receipt" role="status">
  <h2>Sent for review</h2>
  <p>Save this private withdrawal code now. Anyone with it can delete the story, including after publication. We cannot show the code again.</p>
  <label>Withdrawal code<input readOnly value={receipt} onFocus={e=>e.target.select()}/></label>
  <button type="button" className="button" onClick={close}>Back to the archive</button>
 </section>;
 return <form className="memory-form memory-submit" onSubmit={submit}>
  <div inert={busy}>
   <h2>Share a memory</h2>
   <p>What did the street sound like? Who taught you a building technique? Write in the speaker’s own words. Leave out phone numbers, home addresses and sensitive details.</p>
   <label>Heritage location
    <select name="site" defaultValue={site} required><option value="">Choose a place</option>
     {places.map(place=><option key={place.id} value={place.slug}>{place.name} · {place.state}</option>)}
    </select>
   </label>
   <label>Speaker’s connection<select name="role">{roles.map(role=><option key={role}>{role}</option>)}</select></label>
   <label>Public name or pseudonym (optional)<input name="speaker" maxLength="80" placeholder="Anonymous"/></label>
   <MemoryVoice onChange={setVoice} onBusy={setProcessing}/>
  </div>
  <div inert={busy}>
   <label>Story title<input name="title" dir="auto" required minLength="3" maxLength="140"/></label>
   <label>Original language
    <select value={language} onChange={e=>setLanguage(e.target.value)}>
     {languageOptions()}
    </select>
   </label>
   <label>Original transcript
    <textarea value={transcript} onChange={e=>setTranscript(e.target.value)} lang={language} dir="auto" required minLength="20" maxLength="6000" rows="7" placeholder="20 to 6,000 characters"/>
   </label>
   <TranslationFields language={language} transcript={transcript} values={translations} onChange={setTranslations}/>
   <p>Editors review every submission. Approved stories, translations, credits and site names are public. Keep your withdrawal code to remove your contribution. Copies made by readers may remain.</p>
   <label className="memory-check"><input type="checkbox" name="consent" required/>I am the speaker or have their permission to store, translate and publish this story and credit.</label>
   {voice && <label className="memory-check"><input type="checkbox" name="voiceConsent" required/>The speaker also agrees to storage and public playback of this recording.</label>}
   {language in translations && <p role="alert">Remove the translation that matches the original language.</p>}
   {error && <p role="alert">{error}</p>}
   <div className="memory-row">
    <button type="submit" className="button" disabled={busy||processing||language in translations}>{busy?'Submitting…':'Submit for review'}</button>
    <button type="button" disabled={busy} onClick={close}>Cancel</button>
   </div>
  </div>
 </form>;
}
