// IDs may differ across databases. Look up current records by their public slugs or taxonomy names.
export function badamiFilters(tax){
 if(!tax) return null;
 const site=tax.sites.find(x=>x.slug==='badami');
 const id=(table,name)=>tax[table].find(x=>x.name===name)?.id;
 const type=id('building_types','Cave temple'),material=id('materials','Sandstone');
 const elements=['Carved pillar','Sculptural relief'].map(name=>id('elements',name));
 if(!site || !type || !material || !elements.every(Boolean)) return null;
 return {states:site.state,sites:site.id,types:type,materials:material,elements:elements.join(',')};
}

export function comparisonIds(records){
 const ids=['taj-mahal-agra','humayuns-tomb-delhi'].map(slug=>records.find(b=>b.slug===slug)?.id);
 return ids.every(Boolean)?ids.join(','):null;
}

export function tajPair(images){
 const indices=['india-taj-mahal-agra-overview','india-taj-mahal-agra-detail']
  .map(key=>images.findIndex(image=>image.storage_key===key));
 return indices.includes(-1)?null:indices;
}

export const chariotClues={site:'Hampi',form:'Wheeled form',placement:'Courtyard'};
export const domeRange={from:'1500',to:'1700'};
export const experimentInputs={cooling:[70,0.8],seismic:[2,30],water:[40,30],arch:[4,8]};
