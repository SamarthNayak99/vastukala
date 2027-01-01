import DemoButton from './DemoButton';
import React,{lazy,Suspense,useEffect,useMemo,useState,useRef} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {MapContainer,useMap} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import 'leaflet/dist/leaflet.css';
import {api} from './api';
import {mapLocations} from './map-locations.mjs';
import HistoricalRelationshipFilter from './HistoricalRelationshipFilter';

function useLoad(path){const[data,set]=useState(null),[error,fail]=useState('');useEffect(()=>{let live=true;set(null);fail('');api(path).then(x=>live&&set(x)).catch(e=>live&&fail(e.message));return()=>{live=false;};},[path]);return {data,error};}
function Bounds({groups}){const map=useMap();useEffect(()=>{if(groups.length)map.fitBounds(groups.map(g=>g.point),{padding:[45,45],maxZoom:14});},[groups,map]);return null;}
const HeritageBasemap=lazy(()=>import('./HeritageBasemap'));

export function HeritageMap(){
 const [params,setParams]=useSearchParams();
 const {data:tax}=useLoad('/taxonomy');
 const q=new URLSearchParams(params);
 q.set('limit','200');
 q.delete('page');
 q.delete('location');
 const {data,error}=useLoad('/buildings?'+q);
 const [selected,setSelected]=useState([]);
 const selectionNames=useRef(new Map());
 const [inside,setInside]=useState(null);
 const {records,groups}=useMemo(()=>mapLocations(data?.items||[]),[data]);
 for(const b of records) selectionNames.current.set(b.id,`${b.name} · ${b.site}`);
 const hampi=tax?.sites.find(place=>place.slug==='hampi');
 const visible=inside?records.filter(b=>b.position && inside.contains(b.position)):records;
 const update=(k,v)=>{
  const p=new URLSearchParams(params);
  v?p.set(k,v):p.delete(k);
  p.delete('page');
  setParams(p);
  setInside(null);
 };
 return <div className="page heritage-map">
  <p className="eyebrow">INDIA / THE CONNECTED LANDSCAPE</p>
  <h1>Find your place in history.</h1>
  <p>Some monuments share an approximate site pin. Use the list below the map to find a specific monument or compare two records.</p>
  <DemoButton disabled={!hampi} onDemo={()=>{setInside(null);setParams({states:hampi.state,sites:hampi.id});}}>Karnataka · locate Hampi’s monuments</DemoButton>
  <div className="map-filters">
   <label>Search<input value={params.get('q')||''} onChange={e=>update('q',e.target.value)}/></label>
   {[['states','State / UT','states'],['sites','Location','sites'],['types','Type','building_types'],['materials','Material','materials'],['elements','Element','elements'],['empires','Empire / context','empires']].map(([key,label,table])=>
    <label key={key}>{label}<select value={params.get(key)||''} onChange={e=>update(key,e.target.value)}><option value="">All</option>{params.get(key)?.includes(',')&&<option value={params.get(key)}>Multiple catalogue selections</option>}{tax?.[table].map(t=><option value={t.id} key={t.id}>{t.name}</option>)}</select></label>)}
   <HistoricalRelationshipFilter value={params.get('relationship')||''} onChange={value=>update('relationship',value)}/>
   <Link to={'/catalogue?'+params}>Open these filters in catalogue ↗</Link>
  </div>
  {error&&<p role="alert">{error}</p>}
  {data&&!records.length&&<p className="notice">No published monuments match this selection. Try another state or clear a filter.</p>}
  <div className="map-key">
   <span><i aria-hidden="true">3</i> Select a cluster to zoom in</span>
   <span><i aria-hidden="true">↗</i> Select a pin to open Google Maps in a new tab</span>
  </div>
  <MapContainer center={[22.5,79]} zoom={5} minZoom={4} maxZoom={18} maxBounds={[[2,62],[39,102]]} scrollWheelZoom={false} className="heritage-map-canvas">
   <Suspense fallback={null}><HeritageBasemap/></Suspense>
   <Bounds groups={groups}/>
   <MapTools onBounds={setInside}/>
   <Clusters groups={groups} selected={selected} select={setSelected}/>
  </MapContainer>
  <p>{visible.length} matching records{inside?' within this map view':''} · {records.filter(b=>!b.position).length} without coordinates. <button onClick={()=>{setInside(null);setSelected([]);}}>Clear map selection</button></p>
  {selected.length>0&&<div className="map-selection" role="status">
   <strong>{selected.length} / 2 selected</strong>
   {selected.map(id=><button key={id} onClick={()=>toggleComparison(setSelected,id)}>{selectionNames.current.get(id)} ×</button>)}
   {selected.length===1&&<span>Select one more monument to compare.</span>}
  </div>}
  {selected.length===2&&<Link className="button" to={'/compare?ids='+selected.join(',')}>Compare selected monuments ↗</Link>}
  <div className="map-records">
   {visible.map(b=><div className="map-record" key={b.id}>
    <Link to={'/buildings/'+b.slug}>{b.name} · {b.site}</Link>
    <div className="map-record-actions">
      <Link to={'/travel?from='+b.slug}>Plan a visit</Link>
     <a href={b.mapsUrl} target="_blank" rel="noopener noreferrer"
      aria-label={`${b.siteOnly?'Search for':'Open'} ${b.name}, ${b.site} on Google Maps (new tab)`}>
      {b.siteOnly?'Search Google Maps':'Google Maps'} ↗
     </a>
     <button type="button" aria-pressed={selected.includes(b.id)} aria-label={`Compare ${b.name}, ${b.site}`}
      disabled={selected.length===2&&!selected.includes(b.id)}
      onClick={()=>toggleComparison(setSelected,b.id)}>{selected.includes(b.id)?'Selected':'+ Compare'}</button>
    </div>
   </div>)}
  </div>
 </div>;
}

function toggleComparison(select,id){
 select(ids=>ids.includes(id)?ids.filter(x=>x!==id):ids.length<2?[...ids,id]:ids);
}

function MapTools({onBounds}){const map=useMap();return <div className="leaflet-top leaflet-right"><div className="leaflet-control"><button onClick={()=>onBounds(map.getBounds())}>Search this map area</button></div></div>;}

function markerLink(group){
 const first=group.items[0];
 const place=group.items.length>1 || first.siteOnly ? first.site+' (site)' : first.name;
 const link=document.createElement('a');
 link.href=group.mapsUrl;
 link.target='_blank';
 link.rel='noopener noreferrer';
 link.className='map-pin-link';
 link.title=`Open ${place}, ${first.state} in Google Maps (new tab)`;
 link.setAttribute('aria-label',link.title);
 const count=document.createElement('span');
 count.textContent=group.items.length;
 link.append(count);
 return link;
}

function markerPopup(group,selected,select){
 const first=group.items[0];
 const box=document.createElement('div');
 const title=document.createElement('strong');
 title.textContent=first.site+' · '+first.state;
 box.append(title);
 if(group.items.some(b=>b.siteOnly)){
  const note=document.createElement('p');
  note.textContent='Approximate site reference point. Use the monument list below the map to search by name.';
  box.append(note);
 }
 if(first.map_source_url){
  const source=document.createElement('a');
  source.href=first.map_source_url;
  source.textContent='Site reference ↗';
  source.target='_blank';
  source.rel='noopener noreferrer';
  box.append(document.createElement('br'),source);
 }
 for(const b of group.items){
  const row=document.createElement('p');
  const link=document.createElement('a');
  link.href='/buildings/'+b.slug;
  link.textContent=b.name;
  const button=document.createElement('button');
  button.textContent=selected.includes(b.id)?'Selected':'+ Compare';
  button.disabled=selected.length===2&&!selected.includes(b.id);
  button.onclick=()=>toggleComparison(select,b.id);
  row.append(link,button);
  box.append(row);
 }
 return box;
}

function Clusters({groups,selected,select}){
 const map=useMap();
 const openPoint=useRef(null);
 useEffect(()=>{
  const cluster=L.markerClusterGroup({
   maxClusterRadius:60,
   iconCreateFunction:c=>{
    const count=c.getAllChildMarkers().reduce((n,m)=>n+m.options.recordCount,0);
    return L.divIcon({className:'heritage-pin',html:`<span aria-label="Zoom in to ${count} monuments">${count}</span>`,iconSize:[36,36]});
   }
  });
  for(const group of groups){
   // The link itself owns keyboard focus. The Leaflet wrapper must not add a second tab stop.
   const marker=L.marker(group.point,{
    keyboard:false, recordCount:group.items.length,
    icon:L.divIcon({className:'heritage-pin',html:markerLink(group),iconSize:[36,36]})
   });
   cluster.addLayer(marker.bindPopup(markerPopup(group,selected,select)));
  }
  map.addLayer(cluster);
  if(openPoint.current){
   const marker=cluster.getLayers().find(m=>m.getLatLng().equals(openPoint.current));
   marker?.openPopup();
  }
  return ()=>{
   openPoint.current=cluster.getLayers().find(m=>m.isPopupOpen())?.getLatLng();
   map.removeLayer(cluster);
  };
 },[groups,selected,map,select]);
 return null;
}

export default HeritageMap;
