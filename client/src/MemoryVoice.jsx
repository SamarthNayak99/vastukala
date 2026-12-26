import React,{useEffect,useRef,useState} from 'react';
import {maxSeconds,sampleRate,waveHeader} from '../../shared/memory.mjs';

async function samples(blob){
 if(blob.size>10*1024*1024)throw new Error('Choose audio under 10 MB.');
 const context=new OfflineAudioContext(1,1,sampleRate);
 const audio=await context.decodeAudioData(await blob.arrayBuffer());
 if(audio.duration>maxSeconds)throw new Error('Use a recording of 40 seconds or less.');
 const channels=Array.from({length:audio.numberOfChannels},(_,i)=>audio.getChannelData(i));
 const raw=new Uint8Array(audio.length*2);
 const view=new DataView(raw.buffer);
 for(let i=0;i<audio.length;i++){
  let sum=0;
  for(const channel of channels)sum+=channel[i];
  view.setInt16(i*2,Math.round(Math.max(-1,Math.min(1,sum/channels.length))*32767),true);
 }
 let binary='';
 for(let i=0;i<raw.length;i+=8192)binary+=String.fromCharCode(...raw.subarray(i,i+8192));
 return {base64:btoa(binary),wav:new Blob([waveHeader(raw.length),raw],{type:'audio/wav'})};
}

export default function MemoryVoice({onChange,onBusy}){
 const [url,setUrl]=useState(''),[stage,setStage]=useState(''),[error,fail]=useState('');
 const recorder=useRef(null),timer=useRef(null),active=useRef(true);
 useEffect(()=>{
  active.current=true;
  return ()=>{
   active.current=false;clearTimeout(timer.current);
   recorder.current?.stream.getTracks().forEach(track=>track.stop());
  };
 },[]);
 useEffect(()=>()=>{if(url) URL.revokeObjectURL(url);},[url]);
 function progress(stage){setStage(stage);onBusy(Boolean(stage));}
 async function prepare(blob){
  fail('');progress('Preparing audio…');
  try{
   const audio=await samples(blob);
   if(active.current){setUrl(URL.createObjectURL(audio.wav));onChange(audio.base64);}
  }catch(err){
   fail(err.name==='Error'?err.message:'Cannot decode that recording. Try a shorter WAV or MP3 file.');
  }finally{if(active.current)progress('');}
 }
 async function record(){
  let stream;
  fail('');progress('Waiting for microphone access…');
  try{
   stream=await navigator.mediaDevices.getUserMedia({audio:true});
   if(!active.current){stream.getTracks().forEach(t=>t.stop());return;}
   const rec=new MediaRecorder(stream),chunks=[];
   recorder.current=rec;
   rec.ondataavailable=e=>chunks.push(e.data);
   rec.onstop=()=>{
    clearTimeout(timer.current);
    stream.getTracks().forEach(track=>track.stop());
    if(active.current)prepare(new Blob(chunks,{type:rec.mimeType}));
   };
   rec.start();
   progress('Recording');
   timer.current=setTimeout(()=>{if(rec.state==='recording')rec.stop();},(maxSeconds-1)*1000);
  }catch{
   stream?.getTracks().forEach(t=>t.stop());
   fail('Could not access the microphone. Attach a clip or submit text alone.');
   progress('');
  }
 }
 return <fieldset>
  <legend>Voice recording (optional)</legend>
  <p>Up to {maxSeconds} seconds, under 10 MB. Audio is prepared on this device. A voice may identify its speaker.</p>
  {url?<div>
   <audio controls src={url} aria-label="Preview your recording"/>
   <button type="button" onClick={()=>{setUrl('');onChange('');}}>Remove recording</button>
  </div>:<>
   {navigator.mediaDevices?.getUserMedia && window.MediaRecorder &&
    <button type="button" disabled={!!stage && stage!=='Recording'}
     onClick={()=>stage==='Recording'?recorder.current.stop():record()}>
     {stage==='Recording'?'Stop recording':'Record voice'}
    </button>}
   <label>Attach an audio file
    <input type="file" accept="audio/*" disabled={!!stage} onChange={event=>{
     const file=event.target.files[0];event.target.value='';if(file)prepare(file);
    }}/>
   </label>
  </>}
  {stage && <p role="status">{stage==='Recording'?'Recording · stops automatically after 39 seconds':stage}</p>}
  {error && <p role="alert">{error}</p>}
 </fieldset>;
}
