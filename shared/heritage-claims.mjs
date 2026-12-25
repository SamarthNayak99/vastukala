export function normalizeName(value) {
 return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

// Prefer the longest name at each overlapping mention. Keep distinct mentions
// and genuinely shared names so the reader can choose the subject.
export function mentionedMonuments(caption, records) {
 const text = ` ${normalizeName(caption)} `;
 const mentions = records.flatMap(record => [...new Set([record.name, ...record.aliases].map(normalizeName))]
  .filter(name => name.length >= 4)
  .flatMap(name => {
   const hits = [];
   for(let at = text.indexOf(` ${name} `); at !== -1; at = text.indexOf(` ${name} `, at + 1)) {
    hits.push({record, start: at, end: at + name.length + 1});
   }
   return hits;
  }));
 const specific = mentions.filter(hit => !mentions.some(other =>
  other.start <= hit.start && other.end >= hit.end
   && (other.start < hit.start || other.end > hit.end)
 ));
 const slugs = new Set(specific.map(hit => hit.record.slug));
 return records.filter(record => slugs.has(record.slug));
}

const era = '(BCE|BC|CE|AD)';
const range = new RegExp(`^(\\d{1,4})\\s*${era}?\\s*(?:-|to)\\s*(\\d{1,4})\\s*${era}?$`, 'i');
const century = new RegExp(`^(\\d{1,2})(?:st|nd|rd|th) century\\s*${era}?$`, 'i');
const year = new RegExp(`^(\\d{1,4})\\s*${era}?$`, 'i');
const prefixedYear = new RegExp(`^${era}\\s+(\\d{1,4})$`, 'i');
const age = /^(\d{1,5}) years? (?:ago|old)$/i;
const bce = suffix => /^(bce|bc)$/i.test(suffix || '');
const signedYear = (value, suffix) => Number(value) * (bce(suffix) ? -1 : 1);

export function parsePeriod(input, referenceYear) {
 const text = input.trim().replace(/[–—−]/g, '-').replace(/(?<=\d),(?=\d{3}\b)/g, '').replace(/\s+/g, ' ');
 const approximate = /^(?:c\.|circa|around|about|approximately|roughly)\s*/i;
 const plain = text.replace(approximate, '');
 const matchAge = plain.match(age);
 if(matchAge && referenceYear && Number(matchAge[1]) > 0) {
  const years = Number(matchAge[1]);
  const elapsed = referenceYear - years;
  const center = elapsed <= 0 ? elapsed - 1 : elapsed;
  return {from: center, to: center, approximate: true, referenceYear};
 }
 const matchCentury = plain.match(century);
 if(matchCentury && Number(matchCentury[1]) > 0) {
  const last = Number(matchCentury[1]) * 100;
  return bce(matchCentury[2])
   ? {from: -last, to: 99 - last, approximate: approximate.test(text)}
   : {from: last - 99, to: last, approximate: approximate.test(text)};
 }
 const matchRange = plain.match(range);
 if(matchRange) {
  const [, first, firstEra, last, lastEra] = matchRange;
  const from = signedYear(first, firstEra || lastEra);
  const to = signedYear(last, lastEra || firstEra);
  if(from && to && from <= to) return {from, to, approximate: approximate.test(text)};
  return null;
 }
 const matchYear = plain.match(year);
 const prefix = plain.match(prefixedYear);
 const number = matchYear?.[1] || prefix?.[2];
 if(!Number(number)) return null;
 const point = signedYear(number,matchYear?.[2] || prefix?.[1]);
 return {from: point, to: point, approximate: approximate.test(text)};
}

// These suggestions are editable. Leave complex or negated wording for a
// human to interpret, and never grade the unparsed caption.
export function captionSuggestions(caption) {
 const clean = caption.trim().replace(/[“”]/g, '').replace(/^[\s"']+|[\s"'!?]+$/g, '');
 if(/\b(?:not|never|neither|incorrect|wrong|false)\b|n['’]t\b|\?\s*$/i.test(caption)) return {};
 const placeMatches = [...clean.matchAll(/\b(?:is located|was located|is situated|stands|is|located|situated) (?:in|at) ([^.!?;]+?)(?=,?\s+(?:and (?:was |is |dates? )?|was |is )?(?:built|constructed|founded|dates? back|dates? to)\b|[.!?;]|$)/gi)];
 const dateMatches = [...clean.matchAll(/\b(?:built|constructed|founded|dates? (?:back )?to)\s+(?:in\s+|the\s+|in the\s+)?([^!?;]+?)(?=(?<!\bc)\.\s|[!?;]|$)/gi)];
 const location = placeMatches.length === 1 ? placeMatches[0][1].trim() : '';
 const date = dateMatches.length === 1 ? dateMatches[0][1].trim().replace(/\.$/, '') : '';
 return {
  ...(location && location.length <= 150 && !/\b(?:or|and|near|formerly)\b/i.test(location) ? {location} : {}),
  ...(date.length <= 80 && parsePeriod(date, new Date().getUTCFullYear()) ? {date} : {})
 };
}
