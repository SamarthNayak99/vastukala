import React,{useState} from 'react';
import {languages} from '../../shared/memory.mjs';
import './memory.css';

export const languageOptions=()=>Object.entries(languages).map(([code,name])=><option value={code} key={code}>{name}</option>);

export function TranslationFields({language,transcript,values,onChange}){
 const [busy,setBusy]=useState(false);
 const [error,fail]=useState('');
 const entries=Object.entries(values);
 async function draft(targetLanguage){
  let translator;
  fail('');setBusy(true);
  try{
   const options={sourceLanguage:language,targetLanguage};
   if(await window.Translator.availability(options)==='unavailable')throw new Error();
   translator=await window.Translator.create(options);
   const text=await translator.translate(transcript);
   if(!text.trim() || text.length>6000)throw new Error();
   onChange({...values,[targetLanguage]:text});
  }catch{
   fail('This browser could not translate that text. You can still enter a translation by hand.');
  }finally{translator?.destroy();setBusy(false);}
 }
 return <fieldset className="memory-translations" disabled={busy}>
  <legend>Translations (optional)</legend>
  <p>Keep the original wording above. Add up to three translations and check each one before submitting.</p>
  {entries.map(([code,value])=><div key={code}>
   <label>{languages[code]} translation
    <textarea lang={code} dir="auto" required value={value} rows="4" maxLength="6000"
     onChange={e=>onChange({...values,[code]:e.target.value})}/>
   </label>
   <div className="memory-row">
    {window.Translator && language!=='und' && !value && transcript.trim() &&
     <button type="button" onClick={()=>draft(code)}>Draft on this device</button>}
    <button type="button" onClick={()=>{const next={...values};delete next[code];onChange(next);}}>Remove {languages[code]}</button>
   </div>
  </div>)}
  {entries.length<3 && <label>Add a language
   <select value="" onChange={e=>{if(e.target.value)onChange({...values,[e.target.value]:''});}}>
    <option value="">Choose a translation language</option>
    {Object.entries(languages).filter(([code])=>code!==language && code!=='und' && !(code in values))
     .map(([code,name])=><option key={code} value={code}>{name}</option>)}
   </select>
  </label>}
  {busy&&<p role="status">Preparing a draft on this device…</p>}
  {error&&<p role="alert">{error}</p>}
 </fieldset>;
}

export function Story({item,admin=false,language}){
 const [selected,select]=useState(language && item.translations[language]?language:item.language);
 const audio='/api/'+(admin?'admin/':'')+'memories/'+item.id+'/audio';
 return <div className="memory-text">
  <p className="eyebrow">{item.site} · {item.state}</p>
  <h3 dir="auto" lang={item.language}>{item.title}</h3>
  <p><bdi>{item.speaker}</bdi> · {item.role} · {languages[item.language]}</p>
  {item.recorded && <audio controls preload="none" src={audio} aria-label={'Recording in '+languages[item.language]}/>}
  {!admin && Object.keys(item.translations).length>0 && <div className="memory-row">
   {[item.language,...Object.keys(item.translations)].map(code=><button type="button" key={code}
    aria-pressed={code===selected} onClick={()=>select(code)}>
    {languages[code]}{code===item.language?' · Original':''}
   </button>)}
  </div>}
  <p className="memory-transcript" lang={selected} dir="auto">{selected===item.language?item.transcript:item.translations[selected]}</p>
 </div>;
}

export function Pages({page,more,onChange}){
 if(page===1 && !more)return null;
 return <div className="memory-row">
  <button type="button" disabled={page===1} onClick={()=>onChange(page-1)}>Previous</button>
  <span>Page {page}</span>
  <button type="button" disabled={!more} onClick={()=>onChange(page+1)}>Next</button>
 </div>;
}
