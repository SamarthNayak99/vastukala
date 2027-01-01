import React,{lazy} from 'react';
import {Link,NavLink} from 'react-router-dom';
import './archive-features.css';

const VisitPlanners=lazy(()=>import('./VisitPlanners'));

export const features=[
 {path:'/heritage-planner',label:'Heritage Planner',intro:'Prepare an access question for a monument in English or Kannada.',Page:VisitPlanners},
 {path:'/city-planner',label:'City Planner',intro:'Choose two stops in one place and check the route.',Page:VisitPlanners},
 {path:'/change-detection',label:'Heritage Change Detection',intro:'Align dated photographs, magnify the same detail and check what changed.',Page:lazy(()=>import('./change/ChangeDetection'))},
 {path:'/vanished-india',label:'Vanished India',intro:'Revisit lost landmarks through photographs, maps and drawings.',Page:lazy(()=>import('./VanishedIndia'))},
 {path:'/living-memory',label:'Living Memory',intro:'Find interviews on the map and preserve a story in its original language.',Page:lazy(()=>import('./LivingMemory'))},
 {path:'/construction-lab',label:'Construction lab',intro:'Experiment with flowing air, water storage, earthquakes and arches.',Page:lazy(()=>import('./ConstructionLab'))},
];

export function FeatureLinks(){
 return <>{features.map(({path,label})=><NavLink key={path} to={path}>{label}</NavLink>)}</>;
}

export function FeatureIndex(){
 return <section aria-label="Explore the archive" className="feature-index">
  {features.map(({path,label,intro})=><Link to={path} key={path}>
   <h3>{label}<span aria-hidden="true">→</span></h3><p>{intro}</p>
  </Link>)}
 </section>;
}

export function FeaturePage({title,accent,children,summary}) {
 return <div className="explore-page feature-page">
  <div className="feature-head">
   <h1>{title} <em>{accent}</em></h1>
   <p>{summary}</p>
  </div>
  {children}
 </div>;
}

export function Citation({href,children}) {
 return <a className="archive-ref" href={href} target="_blank" rel="noreferrer">{children}</a>;
}
