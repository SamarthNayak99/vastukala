import React,{useEffect,useMemo,useRef,useState} from 'react';
import {summarize} from './vision.mjs';
import {pixels,formatDate} from './photos.mjs';

export function useComparison(a,b){
  const [state,set]=useState({});
  useEffect(()=>{
    if(!a || !b)return;
    let live=true,worker;
    const finish=data=>{
      clearTimeout(timer); worker?.terminate();
      if(live)set({...data,a,b});
      live=false;
    };
    const timer=setTimeout(()=>finish({error:'Comparison timed out. Check your connection and try again.'}),45000);
    async function run(){
      try {
        const [early,late]=await Promise.all([pixels(a.src),pixels(b.src)]);
        if(!live)return;
        worker=new Worker(new URL('./change.worker.js',import.meta.url),{type:'module'});
        worker.onmessage=e=>finish(e.data);
        worker.onerror=()=>finish({error:'The comparison engine could not load. Refresh or try a browser with WebAssembly support.'});
        worker.postMessage({early,late},[early.data.buffer,late.data.buffer]);
      }catch{finish({error:'Could not open both photographs. Check the files or select another pair.'});}
    }
    run();
    return ()=>{live=false;clearTimeout(timer);worker?.terminate();};
  },[a,b]);
  return state.a===a && state.b===b ? state : {};
}

function raster(data,width,height){
  const canvas=document.createElement('canvas');
  canvas.width=width; canvas.height=height;
  canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data.buffer),width,height),0,0);
  return canvas;
}

function Loupe({canvas,x,y,side,label}){
  const ref=useRef(null);
  const [rgb,set]=useState([]);
  useEffect(()=>{
    const ctx=ref.current.getContext('2d');
    ctx.drawImage(canvas,x-side/2,y-side/2,side,side,0,0,360,360);
    const values=canvas.getContext('2d').getImageData(Math.round(x)-6,Math.round(y)-6,13,13).data;
    const sum=[0,0,0];
    for(let i=0;i<values.length;i+=4)for(let c=0;c<3;c++)sum[c]+=values[i+c];
    set(sum.map(v=>Math.round(v/169)));
  },[canvas,x,y,side]);
  return <figure><figcaption>{label}</figcaption><div><canvas width="360" height="360" ref={ref} aria-label={label+' magnified'}/></div>
    <small><i style={{background:'rgb('+rgb.join(',')+')'}}/>RGB {rgb.join(' · ')}</small></figure>;
}

export function Inspection({result:r,a,b,study,demo}){
  const {width:w,height:h}=r;
  const [mode,setMode]=useState(demo?'Change map':'Swipe'), [split,move]=useState(41), [threshold,setThreshold]=useState(.52);
  const [focus,pick]=useState(study.target), [zoom,setZoom]=useState(4);
  const overlay=useRef(null);
  const [early,late]=useMemo(()=>[r.before,r.after].map(d=>raster(d,w,h)),[r]);
  const {flags,percent,focus:zones}=useMemo(()=>summarize(r,threshold),[r,threshold]);
  const side=Math.round(Math.min(w,h)/zoom);
  const clamp=(value,dimension)=>Math.round(Math.max(side/2,Math.min(dimension-side/2,value*dimension)));
  const x=clamp(focus[0],w),y=clamp(focus[1],h);
  useEffect(()=>{
    const ctx=overlay.current.getContext('2d');
    ctx.drawImage(early,0,0);
    if(mode==='Swipe'){
      ctx.save();ctx.beginPath();ctx.rect(w*split/100,0,w,h);ctx.clip();ctx.drawImage(late,0,0);ctx.restore();
    }else if(mode!=='Earlier'){
      ctx.drawImage(late,0,0);
      if(mode==='Change map'){
        for(const p of flags){
          ctx.fillStyle=p.score>.78?'#ff4821ca':'#ffc13bbb';
          ctx.fillRect(p.x-r.stride/2,p.y-r.stride/2,r.stride,r.stride);
        }
      }
    }
  },[mode,split,early,late,flags,w,h]);
  function point(e){
    const rect=overlay.current.getBoundingClientRect();
    pick([(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height]);
  }
  return <>
    <div className="cd-controls">
      <div className="feature-toggle" aria-label="Display mode">
        {['Swipe','Change map','Earlier','Later'].map(label=><button key={label} aria-pressed={label===mode} onClick={()=>setMode(label)}>{label}</button>)}
      </div>
      <span className="cd-status" role="status">Aligned · {r.matched} landmarks · {r.coverage}% of first frame</span>
    </div>
    <div className="cd-work">
      <div className="cd-frame">
        <div className="cd-viewport">
          <div className="cd-photo" style={{aspectRatio:w+'/'+h,'--print-width':w/h*440+'px',width:'min(100%, '+(w/h*560)+'px)'}}>
            <canvas ref={overlay} width={w} height={h} aria-label={mode+' view. Select a spot to magnify.'}
              tabIndex={0} onKeyDown={e=>{
                const delta={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
                if(delta){e.preventDefault();pick([(x+delta[0]*8)/w,(y+delta[1]*8)/h]);}
              }} onClick={point}/>
            <span className="cd-focus" style={{left:x/w*100+'%',top:y/h*100+'%',width:side/w*100+'%',height:side/h*100+'%'}}/>
            {mode==='Swipe' && <div className="cd-seam" style={{left:split+'%'}}
              onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)}
              onPointerMove={e=>{
                if(!e.currentTarget.hasPointerCapture(e.pointerId))return;
                const bounds=overlay.current.getBoundingClientRect();
                move(Math.round(100*Math.max(0,Math.min(1,(e.clientX-bounds.left)/bounds.width))));
              }}><span>↔</span></div>}
          </div>
        </div>
        {mode==='Swipe' && <label className="cd-range"><span>{formatDate(a.date)}</span><input aria-label="Reveal earlier photograph" type="range" value={split} onChange={e=>move(+e.target.value)}/><span>{formatDate(b.date)}</span></label>}
        {mode==='Change map' && <div className="cd-legend"><span><i/>Difference</span><span><i/>Stronger</span><span>{percent}% of sample points flagged</span></div>}
        {['Earlier','Later'].includes(mode) && <p className="cd-legend">{formatDate(mode==='Earlier'?a.date:b.date)} · Aligned crop</p>}
      </div>
      <aside className="cd-lens">
        <div className="cd-between"><h3>Detail lens</h3><div>{[2,4,8].map(n=><button key={n} onClick={()=>setZoom(n)} aria-pressed={zoom===n}>{n}×</button>)}</div></div>
        <p>Select a spot on the photograph or use the arrow keys to move the lens.</p>
        <div className="cd-loupes">
          <Loupe canvas={early} x={x} y={y} side={side} label={formatDate(a.date)}/>
          <Loupe canvas={late} x={x} y={y} side={side} label={formatDate(b.date)}/>
        </div>
        <p>Centre colour · 13 × 13 pixel average. Lighting and white balance can shift these values.</p>
        <div className="cd-between cd-regions"><strong>Inspect flagged areas</strong>
          <div>{zones.map((pt,i)=><button key={i} onClick={()=>{pick([pt.x/w,pt.y/h]);setMode('Change map');}}>{i+1}</button>)}
          {!zones.length && <small>No flags</small>}</div>
        </div>
        <label className="cd-range">Sensitivity<input type="range" aria-label="Detection sensitivity" min="15" max="80" value={Math.round(100-100*threshold)} onChange={e=>{setThreshold(1-e.target.value/100);setMode('Change map');}}/>{Math.round(100-100*threshold)}%</label>
        <p className="cd-hint">{study.photos.includes(a)&&study.photos.includes(b)?study.prompt:'Look for a fixed joint or carving. Check the same spot in both frames before drawing a conclusion.'}</p>
      </aside>
    </div>
    <p className="cd-caption">{r.matched} of {r.candidates} candidate matches agreed · Median alignment error {r.error} px · {percent}% of {r.samples.length} sampled locations flagged at threshold {threshold.toFixed(2)}. <strong>Flags indicate visual differences, not a damage percentage.</strong></p>
    <div className="cd-print-summary">View · {mode} · Shared rectangle {w} × {h} px · Lens centre ({x}, {y}) at {zoom}×</div>
  </>;
}
