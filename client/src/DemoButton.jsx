import React,{useId} from 'react';
import './demo.css';

// Demos use each page's normal state and data. Never submit a surrounding form.
export default function DemoButton({children,onDemo,disabled=false,compact=false}){
 const id=useId();
 return <div className={'demo-line'+(compact?' demo-compact':'')}>
  {children&&<span id={id} className="demo-example">{children}</span>}
  <button type="button" className="demo-button" aria-describedby={children?id:undefined}
   disabled={disabled} onClick={onDemo}>
   <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
    <path d="M3 2.6a1 1 0 0 1 1.5-.87l9 5.4a1 1 0 0 1 0 1.74l-9 5.4a1 1 0 0 1-1.5-.87z"/>
   </svg>
   Show demo
  </button>
 </div>;
}
