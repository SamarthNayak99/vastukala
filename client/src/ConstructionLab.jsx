import DemoButton from './DemoButton';
import {experimentInputs} from './demo-examples.mjs';
import React,{useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {FeaturePage,Citation} from './ArchiveFeatures';
import {experiments} from './construction.mjs';
import LabFigures from './LabFigures';
import './construction.css';

function Experiment({experiment}) {
 const defaults=experiment.controls.map(control=>control[4]);
 const [inputs,setInputs]=useState(defaults);
 const [baseline,setBaseline]=useState(null);
 const result=experiment.run(...inputs);
 const format=value=>Number(value.toFixed(2)).toLocaleString('en-IN')+' '+experiment.unit;
 const delta=baseline && result.value-experiment.run(...baseline).value;
 return <>
  <DemoButton onDemo={()=>{setBaseline(defaults);setInputs(experimentInputs[experiment.id]);}}>
   {experiment.name} · compare two settings
  </DemoButton>
  <section className="construction-grid">
   <div>
    <p className="eyebrow">{experiment.location}</p>
    <h2>{experiment.place}</h2>
    <p>{experiment.history}</p>
    <div className="construction-plate">
     <LabFigures experiment={experiment} result={result} inputs={inputs}/>
     <span>Illustrative model · Not to scale</span>
    </div>
    <div className="construction-links">
     <Citation href={experiment.source[1]}>{experiment.source[0]}</Citation>
     {experiment.slug&&<Link to={'/buildings/'+experiment.slug}>View monument →</Link>}
    </div>
   </div>
   <div className="construction-panel">
    <h3>{experiment.question}</h3>
    {experiment.controls.map(([label,min,max,step,,unit],index)=><label key={label}>
     <span>{label}<strong>{inputs[index]} {unit}</strong></span>
     <input type="range" min={min} max={max} step={step} value={inputs[index]} aria-label={label}
      aria-valuetext={inputs[index]+' '+unit}
      onChange={event=>setInputs(inputs.map((n,i)=>i===index?event.target.valueAsNumber:n))}/>
    </label>)}
    <div className="construction-readout" aria-live="polite" aria-atomic="true">
     <span>{experiment.metric}</span>
     <output>{format(result.value)}</output>
     <p>{result.note}</p>
     {baseline && <div className="construction-baseline">
      Saved at {baseline.map((value,i)=>value+' '+experiment.controls[i][5]).join(' and ')}
      <br/>{format(experiment.run(...baseline).value)} → {format(result.value)} ({delta>0?'+':''}{format(delta)})
     </div>}
    </div>
    <div className="construction-buttons">
     <button type="button" className="button" onClick={()=>setBaseline(inputs)}>{baseline?'Update comparison':'Save for comparison'}</button>
     <button type="button" onClick={()=>{setInputs(defaults);setBaseline(null);}}>Reset</button>
    </div>
    <p className="construction-tip">{experiment.try}</p>
   </div>
  </section>
  <details className="construction-notes">
   <summary>How this model works</summary>
   <p>{experiment.formula}</p>
   <p>{experiment.limits}</p>
  </details>
 </>;
}

export default function ConstructionLab(){
 const [params,setParams]=useSearchParams();
 const selected=experiments.find(item=>item.id===params.get('experiment'))||experiments[0];
 return <FeaturePage title="Traditional" accent="Construction Lab" summary="Change one variable and watch a building respond. The experiments use hypothetical dimensions to explain principles. They cannot assess the safety or performance of a real structure.">
  <div className="feature-toggle" role="group" aria-label="Choose an experiment">
   {experiments.map((e,i)=><button key={e.id} type="button" aria-pressed={selected===e} onClick={()=>setParams({experiment:e.id})}>
    0{i+1} &nbsp; {e.name}
   </button>)}
  </div>
  <Experiment key={selected.id} experiment={selected}/>
 </FeaturePage>;
}
