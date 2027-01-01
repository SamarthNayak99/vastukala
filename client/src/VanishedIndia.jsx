import DemoButton from './DemoButton';
import React,{useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {FeaturePage,Citation} from './ArchiveFeatures';
import {lostPlaces,archiveUrl} from './vanished.mjs';
import LostElevations from './LostElevations';
import './vanished.css';

const views={photo:'Photograph',map:'1914 map',drawing:'Reconstruction'};
function Plan({place}) {
 const [overview,setOverview]=useState(false);
 const [x,y]=place.centre;
 const [width,height]=place.dimensions;
 const src='/vanished/'+place.map+'.jpg';
 return <>
  <div className="lost-plate">
   <svg className="lost-plan" role="img" aria-label={place.landmark} viewBox={overview?'0 0 '+width+' '+height:[x-235,y-155,470,310].join(' ')}>
    <image href={src} width={width} height={height}/>
    <circle cx={x} cy={y} r={overview?height/30:45} fill="none" stroke="#fff7ec" strokeWidth="5" vectorEffect="non-scaling-stroke"/>
    <circle cx={x} cy={y} r={overview?height/30:45} fill="none" stroke="#9d4027" strokeWidth="2.5" vectorEffect="non-scaling-stroke"/>
   </svg>
  </div>
  <div className="lost-tools"><button type="button" onClick={()=>setOverview(!overview)}>{overview?'Zoom to landmark':'See full sheet'}</button>
   <Citation href={src}>Open original scan</Citation>
  </div>
  <figcaption>{place.landmark}<br/>
   <Citation href={archiveUrl(place,true)}>{place.sheet} · Wagner &amp; Debes for Baedeker, 1914</Citation> · Public domain
  </figcaption>
 </>;
}

function Plate({place,view}) {
 const [show,setShow]=useState(true);
 if(view==='map')return <Plan place={place}/>;
 if(view==='drawing')return <>
  <div className="lost-plate"><LostElevations place={place} show={show}/></div>
  <div className="lost-tools">
   <label><input type="checkbox" checked={show} onChange={e=>setShow(e.target.checked)}/> Show inferred lines</label>
   <span>Interpretive drawing · Not to scale</span>
  </div>
  <figcaption><strong>Solid lines</strong> · {place.visible} {show && <><br/><strong>Dashed lines</strong> · {place.inferred}</>}</figcaption>
 </>;
 return <>
  <div className="lost-plate"><img src={'/vanished/'+place.photo+'.jpg'} alt={place.alt}/></div>
  <figcaption>{place.credit} · Public domain · <Citation href={archiveUrl(place)}>Photograph and provenance</Citation></figcaption>
 </>;
}

export default function VanishedIndia(){
 const [params,setParams]=useSearchParams();
 const place=lostPlaces.find(p=>p.id===params.get('place'))||lostPlaces[0];
 const mode=params.get('view');
 const view=Object.hasOwn(views,mode)?mode:'photo';
 const [demoRun,replay]=useState(0);
 const change=(id,next)=>setParams({place:id,view:next});
 return <FeaturePage title="Vanished" accent="India" summary="Three landmarks that once shaped city life. Find each one on a period map and compare the surviving photograph with a reconstruction.">
  <DemoButton onDemo={()=>{change('clock-tower','map');replay(n=>n+1);}}>Find Delhi’s clock tower on the 1914 map, then compare the photograph</DemoButton>
  <div className="lost-selector" role="group" aria-label="Choose a lost landmark">
   {lostPlaces.map(p=><button key={p.id} type="button" aria-pressed={p===place} onClick={()=>change(p.id,view)}>
    <img alt="" src={'/vanished/'+p.photo+'.jpg'}/><span>{p.city}<small>{p.years}</small></span>
   </button>)}
  </div>
  <div className="lost-spread">
   <figure>
    <div className="feature-toggle" role="group" aria-label="View evidence">
     {Object.entries(views).map(([key,label])=><button type="button" key={key} aria-pressed={key===view} onClick={()=>change(place.id,key)}>{label}</button>)}
    </div>
    <Plate key={place.id+demoRun} place={place} view={view}/>
   </figure>
   <section className="lost-copy" aria-live="polite">
    <p className="eyebrow">{place.city} &nbsp; / &nbsp; {place.years}</p>
    <h2>{place.name}</h2>
    <p>{place.story}</p>
    <ol>{place.events.map(([date,event])=><li key={date}><strong>{date}</strong><span>{event}</span></li>)}</ol>
    <div className="lost-sources">
     <p className="eyebrow">Historical references</p>
     {place.sources.map(([title,url])=><Citation key={url} href={url}>{title}</Citation>)}
     <Citation href={archiveUrl(place)}>Photograph · Wikimedia Commons</Citation>
     <Citation href={archiveUrl(place,true)}>City plan · Wikimedia Commons</Citation>
    </div>
   </section>
  </div>
 </FeaturePage>;
}
