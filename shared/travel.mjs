// Great-circle estimates, never road distances.
export function distanceKm([a,b],[c,d]){
 const rad=Math.PI/180;
 const h=Math.sin((a-c)*rad/2)**2+Math.cos(a*rad)*Math.cos(c*rad)*Math.sin((b-d)*rad/2)**2;
 return 12742*Math.asin(Math.sqrt(Math.min(1,h)));
}

export function nearbyAttractions(anchor,places){
 if(!anchor.position)return [];
 const seen=new Set();
 return places.map(({name,kind,ref,lat,lon})=>{
  const position=[lat,lon],slug='osm-'+ref.replace('/','-');
  return {name,kind,ref,position,id:slug,slug,km:distanceKm(anchor.position,position)};
 }).filter(p=>p.km<=60&&p.km>.15).sort((a,b)=>a.km-b.km)
 .filter(p=>{
  const key=p.name.toLowerCase().trim();
  if(seen.has(key)||key===anchor.name.toLowerCase())return false;
  seen.add(key);
  return true;
 }).slice(0,8);
}

export function itinerary(records,anchor,selection,attractions=[]){
 const local=records.filter(b=>b.site_id===anchor.site_id);
 const nearby=anchor.position?records.filter(b=>b.position&&b.site_id!==anchor.site_id)
  .map(b=>({...b,km:distanceKm(anchor.position,b.position)}))
  .filter(b=>b.km<=60).sort((a,b)=>a.km-b.km):[];
 const options=[...local,...nearby,...attractions];
 const ids=selection===null?[anchor.slug,...local.map(b=>b.slug)]:selection.split(',');
 const bySlug=new Map(options.map(b=>[b.slug,b]));
 const stops=[...new Set(ids)].map(id=>bySlug.get(id)).filter(Boolean);
 return {local,nearby,stops:stops.length?stops:[anchor]};
}

export function searchLink(item,term){
 const near=item.position?.join(',')||[item.name,item.site,item.state,'India'].join(', ');
 return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(term+' near '+near);
}
export function directions(item){
 return 'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(
  !item.siteOnly&&item.position?item.position.join(','):[item.name,item.site,item.state,'India'].join(', '));
}
