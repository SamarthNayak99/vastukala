import React,{createContext,useCallback,useContext,useEffect,useRef,useState} from 'react';
import {Navigate,Link,useLocation} from 'react-router-dom';
import {api} from './api';

const Visitor=createContext(null);
export const useVisitor=()=>useContext(Visitor);

export function VisitorProvider({children,login}){
 const {pathname,search}=useLocation();
 const admin=/^\/admin(\/|$)/i.test(pathname);
 const start=/^\/login\/*$/i.test(pathname);
 const [session,setSession]=useState(null);
 const [fault,setFault]=useState('');
 const revision=useRef(0);
 const refresh=useCallback(async()=>{
  const id=++revision.current;
  try{
   const current=await api('/account/session'+(start?'?start=1':''));
   if(id===revision.current){setSession(current);setFault('');}
  }catch(e){
   if(id===revision.current){setSession(null);setFault(e.message);}
  }
 },[start]);
 useEffect(()=>{
  refresh();
  const visible=()=>{if(!document.hidden)refresh();};
  document.addEventListener('visibilitychange',visible);
   window.addEventListener('visitor-expired',refresh);
  const restore=e=>{if(e.persisted)refresh();};
  window.addEventListener('pageshow',restore);
  return ()=>{
   window.removeEventListener('visitor-expired',refresh);
   document.removeEventListener('visibilitychange',visible);
   window.removeEventListener('pageshow',restore);
  };
 },[refresh]);
 async function submit(path,body={},method='POST'){
  try{
   const result=await api('/account/'+path,{method,headers:{'X-CSRF-Token':session.csrf},body:JSON.stringify(body)});
   if('user' in result){revision.current++;setSession(result);setFault('');}
   return result;
  }catch(e){
   if(/session expired|please sign in again|sign out before/i.test(e.message))refresh();
   throw e;
  }
 }
 if(!start&&!admin&&!session?.user){
  if(fault)return <main className="page" role="alert">Unable to check your session. <button onClick={refresh}>Retry</button></main>;
  if(!session)return <main className="page" role="status">Checking your session…</main>;
  const plan=pathname==='/travel'?'?trip='+encodeURIComponent(search):'';
  return <Navigate replace to={'/login'+plan}/>;
 }
 return <Visitor.Provider value={{session,user:session?.user,submit,refresh,fault}}>{start?login:children}</Visitor.Provider>;
}

export function Initials({name}){
 const letters=name.split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join('').toUpperCase();
 return <span className="visitor-initials" aria-hidden="true">{letters}</span>;
}

export function AccountLink(){
 const {user}=useVisitor();
 return <Link className="account-link" to={user?'/profile':'/login'}>
  {user?<Initials name={user.displayName}/>:<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
   <circle cx="12" cy="7.5" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2"/>
  </svg>}
  {user?'Profile':'Log in'}
 </Link>;
}

export function SaveMonument({building,compact=false}){
 const {user,submit}=useVisitor();
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const saved=user?.saved.some(item=>item.slug===building.slug);
 const icon=<svg aria-hidden="true" width="15" height="18" viewBox="0 0 16 20" stroke="currentColor" strokeWidth="1.5" fill={saved?'currentColor':'none'}>
  <path d="M2 2h12v16l-6-4-6 4z" strokeLinejoin="round"/>
 </svg>;
 if(!user)return compact?null:<Link className="save-monument" to={'/login?building='+encodeURIComponent(building.slug)}>{icon}Log in to save</Link>;
 async function toggle(){
  setBusy(true);setError('');
  try{await submit('saved/'+encodeURIComponent(building.slug),{},saved?'DELETE':'PUT');}
  catch(e){setError(e.message);}
  finally{setBusy(false);}
 }
 return <span className="save-control">
  <button type="button" className="save-monument" disabled={busy} aria-pressed={saved}
   aria-label={(saved?'Remove from saved monuments, ':'Save monument, ')+building.name} onClick={toggle}>
   {icon}{busy?'Updating…':saved?'Saved':compact?'Save':'Save monument'}
  </button>
  {error&&<span role="alert">{error}</span>}
 </span>;
}

export function AccountActivation({mutation}){
 const [ready,setReady]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [activated,setActivated]=useState(false);
 useEffect(()=>{api('/account/session?start=1').then(s=>setReady(s.ready)).catch(e=>setError(e.message));},[]);
 async function enable(){
  setBusy(true);setError('');
  try{await mutation('/admin/accounts/initialize',{});setReady(true);setActivated(true);}
  catch(e){setError(e.message);}
  finally{setBusy(false);}
 }
 if(activated)return <p className="notice" role="status">Visitor accounts are active. Sign out of administration to try visitor login.</p>;
 if(ready===false)return <div className="notice">Enable private profiles and saved monuments for visitors.{' '}
  <button type="button" onClick={enable} disabled={busy}>{busy?'Activating…':'Activate visitor accounts'}</button>
  {error&&<p role="alert">{error}</p>}
 </div>;
 return error?<p role="alert">{error}</p>:null;
}
