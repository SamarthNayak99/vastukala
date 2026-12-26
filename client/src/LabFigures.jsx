import React from 'react';

const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i));

function Air({inputs:[open,speed],result}){
 return <>
  <path className="lab-fill" d="M110 272V85H465V272H441V109H134V272ZM90 86H485V71H90Z"/>
  {repeat(9,i=><path key={i} d={'M'+(114+i*40)+' 71v-9q12-26 24 0v9'} className="lab-fill"/>)}
  {repeat(5,i=><g key={i} transform={'translate(0 '+(129+29*i)+')'}>
   {[109,440].map((x,j)=><rect key={x} x={x} y={-10*(j?1:open/100)} width="27" height={20*(j?1:open/100)} fill="var(--lab-paper)" stroke="none"/>)}
   {result.value>0&&<path className="lab-flow" strokeWidth={1+open/34} opacity={0.4+speed/5} d={'M32 0C190 0 226 -19 341 -6S458 0 '+(480+speed*24)+' 0'} markerEnd="url(#lab-flow-head)"/>}
  </g>)}
  <path d="M60 273H522"/>
  <text x="120" y="301">Screen</text><text x="450" y="301">Outlet</text>
 </>;
}

function Seismic({result}){
 const offset=result.value*0.92;
 return <>
  <path className="lab-ghost" d="M128 265V96L268 39L408 96V265M268 34V270"/>
  <g transform={'translate(0 265) skewX('+(-Math.atan(offset/169)*180/Math.PI)+') translate(0 -265)'}>
   <path className="lab-fill" d="M128 265V96H408V265Z"/>
   {repeat(5,i=><g key={i} transform={'translate(0 '+(106+32*i)+')'}>
    {repeat(6,j=><path key={j} d={'M'+(140+44*j+i%2*14)+' 0v22'}/>)}
    <path d="M117 22H418V31H117Z" fill="var(--lab-timber)"/>
   </g>)}
   <path d="M104 101L268 33L432 101Z" fill="var(--lab-timber)"/>
   <path className="lab-fill" d="M228 265v-87h80v87M238 265v-77h60v77"/>
  </g>
  <path d="M70 265H475M70 270H475"/>
  <path className="lab-force" d={'M268 22h'+offset} markerEnd="url(#lab-head)"/>
  <text x="274" y="305">Peak shift from the dashed outline</text>
 </>;
}

function Water({inputs:[rain,capacity],result}){
 const top=112;
 const level=265-(265-top)*result.value/capacity;
 return <>
  <path className="lab-fill" d="M17 54L180 98L224 112V265H463V112H543V280H17Z"/>
  <path d="M224 112v-8h-24v-8h-24M224 265h28v-16h28v-16h28v-16h28v-16h28"/>
  {repeat(Math.ceil(rain*.25),i=><path className="lab-flow" key={i} d={'M'+(34+i*83%146)+' '+(10+i*17%38)+'l-5 13'}/>)}
  {rain>0&&<path className="lab-flow" d={'M36 52L205 91Q245 94 249 '+(level-7)} markerEnd="url(#lab-flow-head)"/>}
  <rect x="224" y={level} width="239" height={265-level} fill="var(--lab-water)" stroke="none" opacity=".56"/>
  <path className="lab-ghost" d={'M219 '+top+'h244'}/>
  <path className="lab-flow" d={'M224 '+level+'h239'} opacity={rain?1:0}/>
  {result.spill>0&&<path className="lab-flow" d="M456 112Q485 71 528 106" markerEnd="url(#lab-flow-head)"/>}
  <text x="108" y="302">Catchment</text><text x="346" y="302">Reservoir</text>
  <text x="350" y={top-10}>{capacity} kL capacity</text>
 </>;
}

function Arch({inputs:[rise,load],result}){
 const h=rise*32;
 const length=10+result.value*.28;
 const y=t=>230-4*h*t*(1-t);
 return <>
  <path className="lab-fill" d={`M120 230Q280 `+ (230-2*h)+' 440 230V250Q280 '+(250-2*h)+' 120 250Z'}/>
  {repeat(15,i=><path key={i} d={'M'+(120+i*320/14)+' '+y(i/14)+'v20'}/>)}
  <path className="lab-fill" d="M90 230h36v47H90ZM434 230h36v47H434Z"/>
  {repeat(9,i=><path key={i} className="lab-force" d={'M'+(120+40*i)+' '+(y(i/8)-16-load*1.6)+'v'+(10+load*1.6)} markerEnd="url(#lab-head)"/>)}
  <path d="M42 277H518"/>
  <path className="lab-force" strokeWidth="3" d={'M90 249h-'+length+'M470 249h'+length} markerEnd="url(#lab-head)"/>
  <text x="280" y="305">10 m span</text>
 </>;
}

export default function LabFigures({experiment,inputs,result}){
 const Figure={cooling:Air,seismic:Seismic,water:Water,arch:Arch}[experiment.id];
 return <svg className="lab-figure" viewBox="0 0 560 325" role="img" aria-label={experiment.name+' · '+experiment.metric+' '+result.value.toFixed(2)+' '+experiment.unit}>
  <defs>
   {['lab-head','lab-flow-head'].map((id,i)=><marker key={id} id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto">
    <path d="M0 0L10 5L0 10Z" fill={i?'var(--lab-water)':'var(--rust)'}/>
   </marker>)}
  </defs>
  <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
   <Figure inputs={inputs} result={result}/>
  </g>
 </svg>;
}
