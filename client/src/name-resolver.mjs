// Fold Latin transliteration marks, but preserve Kannada vowel signs and viramas.
export function normalizeHeritageName(value) {
 // IAST ṣ is commonly written sh in the archive (Virūpākṣa → Virupaksha).
 return value.normalize('NFC').toLowerCase().replace(/ṣ/g,'sh')
  .normalize('NFKD').replace(/(\p{Script=Latin})\p{M}+/gu,'$1').normalize('NFC')
  .replace(/[’'\u200c\u200d]/g,'')
  .replace(/[೦-೯]/g,digit=>String(digit.charCodeAt(0)-0x0CE6))
  .replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
}

function withoutPlace(query,place) {
 if(query.startsWith(place+' ')) return query.slice(place.length+1);
 if(query.endsWith(' '+place)) return query.slice(0,-place.length-1);
 return '';
}

function partialMatch(label,term) {
 // A numbered cave needs a complete number, even in a partial name.
 const suffix = /[0-9]$/.test(term) ? ' ' : '';
 return (' '+label+' ').includes(' '+term+suffix);
}

function matchRecord(record,query) {
 const names = [
  {kind:'name',text:record.name},
  ...record.aliases.map(text=>({kind:'alias',text})),
  ...record.kannada.map(entry=>({kind:'kannada',...entry}))
 ];
 const places = [record.site,...record.siteKannada.map(entry=>entry.text)];
 const qualifiers = [...places,record.district,record.state].filter(Boolean).map(normalizeHeritageName);
 const terms = [query,...qualifiers.map(place=>withoutPlace(query,place)).filter(Boolean)];
 const labels = names.map(entry=>normalizeHeritageName(entry.text));

 // Check every spelling before considering partial matches. A location may
 // qualify a name in either script, before or after the name.
 for(const term of terms) {
  const index = labels.indexOf(term);
  if(index!==-1) return {...names[index],strength:'exact'};
 }
 const site = places.find(text=>normalizeHeritageName(text)===query);
 if(site) return {kind:'site',text:site,strength:'site'};

 const index = labels.findIndex(label=>terms.some(term=>partialMatch(label,term)));
 if(index!==-1) return {...names[index],strength:'partial'};
 const partialSite = places.find(text=>partialMatch(normalizeHeritageName(text),query));
 if(partialSite) return {kind:'site',text:partialSite,strength:'partial'};
}

const rank = {exact:0,site:1,partial:2};

export function resolveHeritageName(records,query) {
 const normalized = normalizeHeritageName(query);
 if(!/[\p{L}\p{N}]/u.test(normalized)) return [];
 const results = [];
 for(const record of records) {
  const match = matchRecord(record,normalized);
  if(match) results.push({record,match});
 }
 // Keep every tied record in catalogue order, including shared aliases.
 return results.sort((a,b)=>rank[a.match.strength]-rank[b.match.strength]);
}

export function filterByPlace(results,{site,district}) {
 return results.filter(({record})=>
  (!site || record.site_slug===site) && (!district || record.district===district));
}
