import React,{useEffect,useRef,useState} from 'react';
import {Link,Navigate,useSearchParams} from 'react-router-dom';
import {Credit,Photo} from './ArchivePhoto';
import {Initials,SaveMonument,useVisitor} from './Visitor';


function Field({label,name,autoComplete,type='text',maxLength=70,children,...props}){
 const [show,toggle]=useState(false);
 const id=React.useId();
 const secret=type==='password';
 return <div className="account-field">
  <label htmlFor={id}>{label}</label>
  <div className="account-input">
   <input id={id} name={name} type={secret&&show?'text':type}
    autoComplete={autoComplete} maxLength={maxLength} required {...props}/>
   {secret&&<button type="button" aria-label={(show?'Hide ':'Show ')+label.toLowerCase()}
    onClick={()=>toggle(!show)}>{show?'Hide':'Show'}</button>}
  </div>
  {children}
 </div>;
}

function PasswordFields({change=false}){
 return <>
  <Field label={change?'New password':'Password'} name="password" type="password" autoComplete="new-password" maxLength={72} minLength={10}>
   <small>Use at least 10 characters.</small>
  </Field>
  <Field label="Confirm password" name="confirm" type="password" autoComplete="new-password" maxLength={72} minLength={10}/>
 </>;
}

let script;
function loadGoogle(){
 if(window.google?.accounts?.id)return Promise.resolve(window.google.accounts.id);
 if(!script)script=new Promise((resolve,reject)=>{
  const tag=document.createElement('script');
  tag.src='https://accounts.google.com/gsi/client';
  tag.async=true;
  tag.onload=()=>resolve(window.google?.accounts?.id);
  tag.onerror=()=>{script=null;reject(new Error('Google sign-in unavailable.'));};
  document.head.appendChild(tag);
 });
 return script;
}

function GoogleButton({session,onCredential}){
 const container=useRef(null),callback=useRef(onCredential);
 const [unavailable,setUnavailable]=useState(false);
 callback.current=onCredential;
 useEffect(()=>{
  let active=true;
  const host=container.current;
  loadGoogle().then(id=>{
   if(!active)return;
   id.initialize({client_id:session.clientId,nonce:session.nonce,auto_select:false,
    callback:result=>{if(active)callback.current(result.credential);}});
   id.renderButton(host,{theme:'outline',size:'large',type:'standard',text:'continue_with',
    width:Math.min(400,host.clientWidth),shape:'rectangular'});
  }).catch(()=>{if(active)setUnavailable(true);});
  return ()=>{active=false;host.replaceChildren();};
 },[session.clientId,session.nonce]);
 return <>
  <div className="visitor-google" ref={container}/>
  {unavailable?<small role="status">Google sign-in could not load. Try another browser or sign in with email.</small>
   :<div className="account-separator">or use email</div>}
 </>;
}

function OpenArrow(){
 return <svg className="account-arrow" aria-hidden="true" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4">
  <path d="M3 15 15 3 M4 3h11v11"/>
 </svg>;
}

function ArchiveView(){
 const image={"storage_key":"badami-verandah","width":2848,"alt_text":"Pillared verandah of Badami Cave 3","author":"Dey.sandip","source_page_url":"https://commons.wikimedia.org/wiki/File:Cave_Temple_3,_Badami.JPG","licence_url":"https://creativecommons.org/licenses/by/3.0","licence_code":"CC BY 3.0"};
 return <figure className="account-view">
  {image&&<>
   <Photo image={image} eager sizes="(max-width: 760px) 100vw, 45vw"/>
   <figcaption>
    <p className="eyebrow">KARNATAKA · INDIA</p>
    <strong>Badami Cave 3</strong>
    <Credit image={image}/>
   </figcaption>
  </>}
 </figure>;
}

function Pending(){
 const {fault,refresh}=useVisitor();
 return <div className="page">{fault?<p role="alert">Unable to open your account. <button onClick={refresh}>Try again</button></p>
  :<p role="status">Opening your account…</p>}</div>;
}

function LoginForm({mode,building,trip}){
 const {submit,session}=useVisitor();
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 const create=mode==='register',recover=mode==='recover';
 const link=action=>'/login?'+new URLSearchParams({mode:action,...(building?{building}:{}),...(trip!=null?{trip}:{})});
 const title=create?'Create an account':recover?'Reset password':'Welcome back';
 async function authenticate(path,data){
  if(busy)return;
  setBusy(true);setError('');
  try{await submit(path,data);}
  catch(e){setError(e.message);}
  finally{setBusy(false);}
 }
 function handle(event){
  event.preventDefault();
  const {confirm,...data}=Object.fromEntries(new FormData(event.currentTarget));
  if(mode!=='login'&&data.password!==confirm){setError('Passwords do not match.');return;}
  authenticate(mode,data);
 }
 return <div className="account-form-wrap">
  <p className="eyebrow">VASTUKALA  /  VISITOR ACCOUNT</p>
  <h1>{title}</h1>
  <p className="account-intro">{recover?'Enter the one-time recovery code you saved from your profile.':
   create?'Save monuments to your private collection and revisit them on any device.':
   'Sign in to explore the Indian architecture archive and save monuments.'}</p>
  {session.clientId&&!recover&&<GoogleButton session={session} onCredential={credential=>authenticate('google',{credential})}/>}
  <form className="account-form" onSubmit={handle}>
   {create&&<Field name="displayName" label="Display name" autoComplete="name" pattern=".*\S.*"/>}
   <Field name="email" type="email" label="Email address" autoComplete="username" maxLength={254} placeholder="you@example.com"/>
   {recover&&<Field name="code" label="Recovery code" autoComplete="one-time-code" maxLength={48} minLength={48} spellCheck={false}/>}
   {mode==='login'?<>
    <Field name="password" type="password" label="Password" autoComplete="current-password" maxLength={72}/>
    <Link className="account-link-text forgot-link" to={link('recover')}>Forgot password?</Link>
   </>:<PasswordFields change={recover}/>}
   {create&&<small className="recovery-note">After signing up, get a recovery code from your profile. You’ll need it if you forget your password.</small>}
   {error&&<p className="account-error" role="alert">{error}</p>}
   <button className="button" disabled={busy}>{busy?'Please wait…':create?'Create account':recover?'Reset password':'Log in'} <span aria-hidden="true">→</span></button>
  </form>
  <div className="account-switch">{create?'Already registered? ':recover?'Remember your password? ':'New to Vastukala? '}
   <Link className="account-link-text" to={link(mode==='login'?'register':'login')}>{mode==='login'?'Create an account':'Log in'}</Link>
  </div>
 </div>;
}

export function Login(){
 const {session,user}=useVisitor();
 const [params]=useSearchParams();
 const mode=['register','recover'].includes(params.get('mode'))?params.get('mode'):'login';
 const slug=params.get('building');
 const building=/^[a-z0-9-]+$/.test(slug||'')?slug:null;
 const trip=params.get('trip');
 if(user&&trip!=null)return <Navigate replace to={{pathname:'/travel',search:new URLSearchParams(trip).toString()}}/>;
 if(user)return <Navigate replace to={building?'/buildings/'+building:'/'}/>;
 if(session?.ready===undefined)return <Pending/>;
 return <section className="account-page">
  <div className="account-panel">
   <ArchiveView/>
   {session.admin||!session.ready?<div className="account-form-wrap">
    <p className="eyebrow">VASTUKALA</p><h1>Visitor accounts</h1>
    <p>{session.admin?'Sign out of collection management before logging in as a visitor.':
     'Visitor sign-in is waiting for activation by the archive administrator.'}</p>
    <Link className="account-link-text" to="/admin">{session.admin?'Collection management':'Administrator sign-in'} <OpenArrow/></Link>
   </div>:<LoginForm key={mode} mode={mode} building={building} trip={trip}/>}
  </div>
  <a className="account-guest" href="/privacy.html">Account privacy</a>
  {!session.admin&&session.ready&&<Link className="account-guest" to="/admin">Administrator sign-in →</Link>}
 </section>;
}

function ProfileEditor({close}){
 const {user,submit}=useVisitor();
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function save(event){
  event.preventDefault();
  const data=Object.fromEntries(new FormData(event.currentTarget));
  setBusy(true);setError('');
  try{await submit('profile',data,'PUT');close(true);}
  catch(e){setError(e.message);setBusy(false);}
 }
 return <form onSubmit={save} className="account-form profile-form">
  <Field name="displayName" label="Display name" defaultValue={user.displayName} autoComplete="name" pattern=".*\S.*"/>
  <div className="account-field">
   <label htmlFor="account-bio">About me</label>
   <textarea id="account-bio" name="bio" rows="3" maxLength={280} defaultValue={user.bio} placeholder="Which places or architectural details interest you?"/>
   <small>Private · Up to 280 characters</small>
  </div>
  {error&&<p className="account-error" role="alert">{error}</p>}
  <div className="account-buttons">
   <button className="button" disabled={busy}>Save changes</button>
   <button type="button" onClick={()=>close(false)} disabled={busy}>Cancel</button>
  </div>
 </form>;
}

function SecurityForm({recovery=false}){
 const {user,submit}=useVisitor();
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[result,setResult]=useState('');
 async function save(event){
  event.preventDefault();
  const form=event.currentTarget;
  const {confirm,current,password}=Object.fromEntries(new FormData(form));
  const data=recovery?{current}:{current,password};
  setResult('');setError('');
  if(!recovery&&data.password!==confirm){setError('Passwords do not match.');return;}
  setBusy(true);
  try{
   const response=await submit(recovery?'recovery-code':'password',data);
   form.reset();
   setResult(response.code||'Password changed. Other sessions have been signed out and old recovery codes retired.');
  }catch(e){setError(e.message);}
  finally{setBusy(false);}
 }
 return <details className="account-security" onToggle={e=>{
  if(!e.currentTarget.open){setResult('');setError('');e.currentTarget.querySelector('form').reset();}
 }}>
  <summary>{recovery?'Get a recovery code':'Change password'}</summary>
  {recovery&&<p>Save a code now so you can reset a forgotten password. Creating a new code replaces the previous one.</p>}
  <form className="account-form" onSubmit={save}>
   <input type="hidden" name="username" autoComplete="username" value={user.email}/>
   <Field name="current" label="Current password" type="password" autoComplete="current-password" maxLength={72}/>
   {!recovery&&<PasswordFields change/>}
   {error&&<p className="account-error" role="alert">{error}</p>}
   <button disabled={busy} className="button">{recovery?'Generate code':'Update password'}</button>
   {result&&<div role="status">{recovery?<>Store this single-use code securely. It is shown only once.<code>{result}</code></>:result}</div>}
  </form>
 </details>;
}

function PersonalArchive(){
 const {user,submit}=useVisitor();
 const [editing,edit]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 async function logout(){
  setBusy(true);setError('');
  try{await submit('logout');}
  catch(e){setError(e.message);setBusy(false);}
 }
 return <div className="profile-page">
  <div className="profile-top"><p className="eyebrow">VASTUKALA  /  MY PROFILE</p>
   <button className="account-link-text" disabled={busy} onClick={logout}>Sign out</button>
  </div>
  {error&&<p className="account-error" role="alert">{error}</p>}
  <div className="profile-layout">
   <section className="profile-info">
    <Initials name={user.displayName}/>
    <h1>{user.displayName}</h1>
    <p className="profile-email">{user.email}</p>
    <p className="profile-method">{user.google?'Signed in with Google':'Email and password'} · Private profile</p>
    {editing?<ProfileEditor close={saved=>{edit(false);if(saved)setNotice('Profile updated.');}}/>:<>
     {user.bio&&<p className="profile-bio">{user.bio}</p>}
     <button className="profile-edit" onClick={()=>{edit(true);setNotice('');}}>Edit profile</button>
     {notice&&<p role="status">{notice}</p>}
    </>}
    {!user.google&&<><SecurityForm recovery/><SecurityForm/></>}
   </section>
   <section className="saved-section">
    <div className="saved-title"><h2>Saved monuments</h2><span>{user.saved.length}</span></div>
    {user.saved.length===0?<div className="saved-empty">
     <p>Choose <strong>Save monument</strong> on a monument page to keep it here for your next visit.</p>
     <Link className="button" to="/catalogue">Explore the collection <OpenArrow/></Link>
    </div>:<div className="saved-grid">
     {user.saved.map(item=><article key={item.slug}>
      <Link to={'/buildings/'+item.slug}>
       <Photo image={item.image} sizes="(max-width: 600px) 100vw, 32vw"/>
       <p className="eyebrow">{item.state.toUpperCase()}</p><h3>{item.name} <OpenArrow/></h3>
      </Link>
      <Credit image={item.image}/>
      <SaveMonument building={item} compact/>
     </article>)}
    </div>}
   </section>
  </div>
 </div>;
}

export function Profile(){
 const {session,user}=useVisitor();
 if(!session)return <Pending/>;
 if(!user)return <Navigate replace to="/login"/>;
 return <PersonalArchive key={user.email}/>;
}
