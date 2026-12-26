import {createHash,randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {Router} from 'express';
import {rateLimit} from 'express-rate-limit';
import {z} from 'zod';
import {pool,transaction} from './db.mjs';
import {languages,roles,maxVoiceBytes,waveHeader} from '../shared/memory.mjs';

const language=z.enum(Object.keys(languages));
const text=(min,max)=>z.string().trim().min(min).max(max).refine(value=>!value.includes('\0'),'Invalid text.');
const translations=z.partialRecord(language,text(1,6000))
 .refine(values=>Object.keys(values).length<=3 && !('und' in values),'Choose up to three translation languages.');
const site=z.string().max(200).regex(/^[a-z0-9-]+$/);
const submission=z.object({
 site,title:text(3,140),speaker:text(1,80),role:z.enum(roles),language,
 transcript:text(20,6000),translations,consent:z.literal(true),
 voice:z.base64().max(Math.ceil(maxVoiceBytes/3)*4).optional(),voiceConsent:z.boolean()
}).strict();
const review=z.object({publish:z.boolean(),translations,revision:z.int().positive()}).strict();
const id=z.coerce.number().int().positive().max(2147483647);
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const hash=secret=>createHash('sha256').update(secret).digest('hex');
const publicSite="EXISTS (SELECT 1 FROM buildings b WHERE b.site_id=s.id AND b.status='published')";
const pageSize=12;

async function submit(raw){
 const input=submission.parse(raw);
 if(input.language in input.translations)fail(400,'Choose a different language for the translation.');
 const voice=input.voice===undefined?null:Buffer.from(input.voice,'base64');
 if(Boolean(voice)!==input.voiceConsent || (voice && (!voice.length || voice.length%2 || voice.length>maxVoiceBytes)))
  fail(400,'Provide a valid recording and explicit permission to share it.');
 const secret=randomBytes(24).toString('hex');
 const result=await pool.query(`INSERT INTO oral_histories
  (site_id,title,speaker,role,language,transcript,translations,voice,voice_consent,withdrawal_hash)
  SELECT s.id,$2,$3,$4,$5,$6,$7,$8,$9,$10 FROM sites s WHERE s.slug=$1 AND ${publicSite}`,
  [input.site,input.title,input.speaker,input.role,input.language,input.transcript,input.translations,voice,input.voiceConsent,hash(secret)]);
 if(!result.rowCount)fail(400,'Select a location from the public archive.');
 return {receipt:secret};
}

async function list(query,admin){
 const input=z.object({site:site.optional(),language:language.optional(),page:id.default(1),
  status:z.enum(['pending','published']).optional()}).strict().parse(query);
 const pending=admin && input.status!=='published';
 const {rows}=await pool.query(`SELECT m.id,s.name AS site,s.slug AS site_slug,s.id AS site_id,s.state,
  m.title,m.speaker,m.role,m.language,m.transcript,m.translations,m.voice IS NOT NULL AS recorded,
  m.published_at${admin?',m.revision,m.consent_at':''}
  FROM oral_histories m JOIN sites s ON s.id=m.site_id
  WHERE m.published_at IS ${pending?'NULL':'NOT NULL'} ${admin?'':'AND '+publicSite}
   AND ($1::text IS NULL OR s.slug=$1)
   AND ($2::text IS NULL OR m.language=$2 OR m.translations ? $2)
  ORDER BY m.id DESC LIMIT $3 OFFSET $4`,
  [input.site,input.language,pageSize+1,(input.page-1)*pageSize]);
 return {items:rows.slice(0,pageSize),more:rows.length>pageSize};
}

async function moderate(key,raw){
 const {revision,translations,publish}=review.parse(raw);
 const result=await pool.query(`UPDATE oral_histories m SET
  published_at=CASE WHEN $1 THEN COALESCE(m.published_at,now()) ELSE NULL END,
  translations=$2,revision=revision+1 FROM sites s WHERE s.id=m.site_id
  AND m.id=$3 AND m.revision=$4 AND NOT ($2::jsonb ? m.language)
  AND (NOT $1 OR ${publicSite})`,[publish,translations,key,revision]);
 if(!result.rowCount) fail(409,'Check the translation languages and site, then refresh. This submission may have changed.');
}

async function audio(req,res,admin){
 const {rows}=await pool.query(`SELECT m.voice FROM oral_histories m JOIN sites s ON s.id=m.site_id
  WHERE m.id=$1 AND m.voice_consent ${admin?'':'AND m.published_at IS NOT NULL AND '+publicSite}`,[id.parse(req.params.id)]);
 const pcm=rows[0]?.voice;
 if(!pcm)return res.sendStatus(404);
 const data=Buffer.concat([Buffer.from(waveHeader(pcm.length)),pcm]);
 res.set({'Content-Type':'audio/wav','Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff'});
 const range=req.range(data.length);
 if(range===-1)return res.set('Content-Range','bytes */'+data.length).sendStatus(416);
 if(range?.type==='bytes' && range.length===1){
  const {start,end}=range[0];
  return res.status(206).set('Content-Range',`bytes ${start}-${end}/${data.length}`).send(data.subarray(start,end+1));
 }
 res.send(data);
}

// On an existing hosted database the administrator can apply just this
// additive migration. Public reads never execute DDL.
async function ready(){
 return (await pool.query("SELECT to_regclass('public.oral_histories') IS NOT NULL AS ready")).rows[0].ready;
}
async function places(){
 const enabled=await ready();
 const {rows}=await pool.query(`SELECT s.id,s.slug,s.name,s.state,s.district,s.map_latitude,s.map_longitude,
  ${enabled?'count(m.id)::int':'0'} AS count FROM sites s
  ${enabled?'LEFT JOIN oral_histories m ON m.site_id=s.id AND m.published_at IS NOT NULL':''}
  WHERE ${publicSite} GROUP BY s.id ORDER BY s.name`);
 return {items:rows};
}
async function initialize(){
 const name='009_oral_histories.sql';
 const sql=await readFile(new URL('../database/migrations/009_oral_histories.sql',import.meta.url),'utf8');
 await transaction(async c=>{
  await c.query('LOCK TABLE schema_migrations IN SHARE ROW EXCLUSIVE MODE');
  await c.query(sql);
  await c.query('INSERT INTO schema_migrations(name) VALUES($1) ON CONFLICT DO NOTHING',[name]);
 });
}

export function memoryRoutes(csrf,{admin=false}={}){
 const router=Router();
 router.use((req,res,next)=>{res.set('Cache-Control','private, no-store');next();});
 if(admin)router.post('/initialize',csrf,async(req,res)=>{await initialize();res.json({ok:true});});
 else router.get('/places',async(req,res)=>res.json(await places()));
 router.use(async(req,res,next)=>{
  if(await ready())return next();
  if(req.method==='GET' && req.path==='/')return res.json({ready:false,items:[],more:false});
  return res.status(503).json({error:'An administrator needs to activate the oral history archive.'});
 });
 router.get('/',async(req,res)=>res.json({ready:true,...await list(req.query,admin)}));
 router.get('/:id/audio',(req,res)=>audio(req,res,admin));
 if(admin){
  router.put('/:id',csrf,async(req,res)=>{
   await moderate(id.parse(req.params.id),req.body);
   res.json({ok:true});
  });
  router.delete('/:id',csrf,async(req,res)=>{
   const {revision}=z.object({revision:z.int().positive()}).strict().parse(req.body);
   const r=await pool.query('DELETE FROM oral_histories WHERE id=$1 AND revision=$2',[id.parse(req.params.id),revision]);
   if(!r.rowCount)fail(409,'The story changed or was withdrawn. Refresh to check.');
   res.json({ok:true});
  });
 }else{
  const limit=rateLimit({windowMs:15*60*1000,limit:20,standardHeaders:'draft-8',legacyHeaders:false,message:{error:'Please try again in 15 minutes.'}});
  router.post('/',limit,csrf,async(req,res)=>res.status(201).json(await submit(req.body)));
  router.post('/withdraw',limit,csrf,async(req,res)=>{
   const {receipt}=z.object({receipt:z.string().trim().regex(/^[a-f0-9]{48}$/)}).strict().parse(req.body);
   const r=await pool.query('DELETE FROM oral_histories WHERE withdrawal_hash=$1',[hash(receipt)]);
   if(!r.rowCount)fail(404,'No story found for this code. It may already have been removed.');
   res.json({ok:true});
  });
 }
 return router;
}
