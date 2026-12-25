import {z} from 'zod';
import {pool} from './db.mjs';
import {getBuilding} from './catalogue.mjs';
import {normalizeName,parsePeriod} from '../shared/heritage-claims.mjs';

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(200);
const checkInput = z.object({
 monument: slug.optional(),
 location: z.string().trim().max(150).default(''),
 date: z.string().trim().max(80).default(''),
 photoKeys: z.array(slug).max(6).default([])
}).strict().refine(input => input.monument || input.photoKeys.length, 'Choose a monument or compare a photograph.')
 .refine(input => input.monument || (!input.location && !input.date), 'Choose the monument named in the claim.');

export async function claimMonuments(){
 const {rows} = await pool.query(`SELECT b.name,b.slug,s.name AS site,s.state,
  ARRAY(SELECT a.alias FROM building_aliases a WHERE a.building_id=b.id ORDER BY a.alias) AS aliases
  FROM buildings b JOIN sites s ON s.id=b.site_id WHERE b.status='published' ORDER BY b.name,s.name`);
 return {items: rows};
}

const placeNames = site => [site.name,site.locality,site.district,site.state,'India'].filter(Boolean).map(normalizeName);
const dateSource = /\b(?:chronology|chronological|dates?|dating|period|foundation|inception|attribution|inscription|consecration|construction)\b/i;

function checkLocation(input, site, sites, building){
 const place = [site.name,site.district,site.state].filter(Boolean);
 const recorded = [...new Set(place)].join(', ');
 const parts = input.split(/[,/]/).map(normalizeName).filter(Boolean);
 const local = new Set(placeNames(site));
 const known = new Set(sites.flatMap(placeNames));
 const result = {kind:'location', claimed:input, recorded, sourceUrl:building.map_source_url};
 if(parts.length && parts.every(part => local.has(part))) return {
  ...result, status:'compatible', explanation:'This wording matches the location recorded in the archive.'
 };
 if(parts.some(part => known.has(part) && !local.has(part))) return {
  ...result, status:'differs', explanation:'The archive records a different location for this monument.'
 };
 return {...result, status:'unresolved', explanation:'The wording could not be matched to a documented place. Try the site, district or state name.'};
}

function checkDate(input, building, referenceYear){
 const period = parsePeriod(input,referenceYear);
 const sources = building.citations.filter(citation => !citation.target_kind && dateSource.test(citation.claim_topic))
  .map(({id,title,url,author_or_publisher,claim_topic,locator,note}) => ({id,title,url,author_or_publisher,claim_topic,locator,note}));
 const result = {kind:'date', claimed:input, recorded:building.date_label, sources, period};
 if(!period) return {...result, status:'unresolved', explanation:'Use a year, year range, century, or a number of years ago.'};
 const from = building.year_from;
 const to = building.year_to;
 if(from === null || to === null || building.date_precision === 'unknown' || !sources.length) return {
  ...result, status:'unresolved', explanation:'The archive does not have a complete, cited date range for a comparison.'
 };
 if(period.to < from || period.from > to) {
  const approximate = period.approximate || building.date_precision === 'approximate';
  return {...result, status:approximate ? 'partial' : 'differs',
   explanation: approximate
    ? 'The comparison falls outside the listed dates. Approximate dates need context from the sources.'
    : 'The claim falls outside the documented period. Check which building phase the record dates.'};
 }
 if(period.from < from || period.to > to) return {
  ...result, status:'partial', explanation:'Only part of the claimed period overlaps the dates in the archive.'
 };
 return {
  ...result, status:'compatible',
  explanation:'The claim fits the recorded period. This comparison does not establish an exact construction or completion date.'
 };
}

async function approvedPhotoCandidates(keys){
 if(!keys.length) return [];
 const {rows} = await pool.query(`SELECT i.storage_key,i.caption,i.alt_text,i.author,i.source_page_url,i.licence_code,i.licence_url,
  b.name,b.slug,s.name AS site FROM images i
  JOIN buildings b ON b.id=i.building_id JOIN sites s ON s.id=b.site_id
  WHERE i.approved AND b.status='published' AND i.storage_key=ANY($1::text[])
  ORDER BY array_position($1::text[],i.storage_key),b.name`, [keys]);
 return rows.map(photo => ({...photo, thumbnail_url:`/media/${photo.storage_key}-480.webp`}));
}

export async function checkHeritageClaim(raw){
 const input = checkInput.parse(raw);
 const [building, photos] = await Promise.all([
  input.monument ? getBuilding(input.monument) : null,
  approvedPhotoCandidates(input.photoKeys)
 ]);
 if(input.monument && !building) throw Object.assign(new Error('This monument is not available in the public archive.'),{status:404});
 const checks = [];
 if(building && input.location){
  const {rows:sites} = await pool.query(`SELECT s.id,s.name,s.locality,s.district,s.state FROM sites s
   WHERE EXISTS(SELECT 1 FROM buildings b WHERE b.site_id=s.id AND b.status='published')`);
  const site = sites.find(row => row.id === building.site_id);
  if(site) checks.push(checkLocation(input.location,site,sites,building));
 }
 if(building && input.date) checks.push(checkDate(input.date,building,new Date().getUTCFullYear()));
 return {
  monument: building && {name:building.name,slug:building.slug,site:building.site,state:building.state,date_label:building.date_label},
  checks, photos
 };
}
