import {createHash,randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {Router} from 'express';
import {rateLimit} from 'express-rate-limit';
import sharp from 'sharp';
import {z} from 'zod';
import {pool,transaction} from './db.mjs';

const text=(min,max)=>z.string().trim().min(min).max(max).refine(v=>!v.includes('\0'));
const key=z.string().max(120).regex(/^[a-z0-9-]+$/);
const id=z.coerce.number().int().positive().max(2147483647);
const submission=z.object({
  slug:key, viewpoint:key, date:z.iso.date().refine(d=>d>='1826-01-01' && d<=new Date().toISOString().slice(0,10),'Check the photograph date.'),
  author:text(1,80), note:text(3,500), image:z.base64().max(1400000), consent:z.literal(true)
}).strict();
const hash=value=>createHash('sha256').update(value).digest('hex');
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};

async function prepare(image) {
  const input=Buffer.from(image,'base64');
  // Browser submissions are reduced JPEGs. Decode again to bound dimensions
  // and remove metadata even if a caller bypasses the browser controls.
  if (input[0]!==255 || input[1]!==216 || input[2]!==255) fail(400,'Upload a JPEG photograph.');
  try {
    const decoder=sharp(input,{limitInputPixels:4000000,failOn:'warning'});
    const {width,height,format}=await decoder.metadata();
    if(format!=='jpeg' || Math.min(width,height)<180) throw new Error();
    const output=await decoder.rotate().resize(1200,1200,{fit:'inside',withoutEnlargement:true}).jpeg({quality:90}).toBuffer();
    if(output.length>1000000) throw new Error();
    return output;
  } catch {fail(400,'Choose a clear, smaller photograph with both sides at least 180 pixels.');}
}

const migration='010_condition_photos.sql';
async function initialize(){
  const sql=await readFile(new URL('../database/migrations/010_condition_photos.sql',import.meta.url),'utf8');
  await transaction(async client=>{
    await client.query('LOCK TABLE schema_migrations IN SHARE ROW EXCLUSIVE MODE');
    await client.query(sql);
    await client.query('INSERT INTO schema_migrations(name) VALUES ($1) ON CONFLICT DO NOTHING',[migration]);
  });
}

export function conditionRoutes(csrf,admin=false){
  const router=Router();
  router.use((req,res,next)=>{res.set('Cache-Control','private, no-store'); next();});
  if(admin) router.post('/initialize',csrf,async(req,res)=>{await initialize();res.json({ok:true});});
  router.use(async(req,res,next)=>{
    const {rows}=await pool.query("SELECT to_regclass('public.condition_photos') IS NOT NULL AS ready");
    if(rows[0].ready) return next();
    if(req.method==='GET' && req.path==='/') return res.json({ready:false,items:[]});
    res.status(503).json({error:'Community submissions need administrator activation.'});
  });
  router.get('/',async(req,res)=>{
    const {page,slug,viewpoint,published}=z.object({
      page:id.default(1),slug:key.optional(),viewpoint:key.optional(),published:z.enum(['yes','no']).optional()
    }).strict().parse(req.query);
    const size=admin?8:40;
    const {rows}=await pool.query(`SELECT p.id,b.slug,b.name,p.viewpoint,p.taken_on AS date,
      p.credit AS author,p.observation AS note,p.review,p.published_at ${admin?',p.revision,p.consent_at':''}
      FROM condition_photos p JOIN buildings b ON p.building_id=b.id
      WHERE p.published_at IS ${admin && published!=='yes'?'NULL':'NOT NULL'}
      ${admin?'':"AND b.status='published'"}
      AND ($1::text IS NULL OR b.slug=$1) AND ($2::text IS NULL OR p.viewpoint=$2)
      ORDER BY p.taken_on DESC,p.id DESC LIMIT $3 OFFSET $4`,[slug,viewpoint,size+1,(page-1)*size]);
    res.json({ready:true,items:rows.slice(0,size),more:rows.length>size});
  });
  router.get('/:id/image',async(req,res)=>{
    const {rows}=await pool.query(`SELECT photo FROM condition_photos p JOIN buildings b ON b.id=p.building_id
      WHERE p.id=$1 ${admin?'':"AND p.published_at IS NOT NULL AND b.status='published'"}`,[id.parse(req.params.id)]);
    if(!rows[0])return res.sendStatus(404);
    res.type('image/jpeg').send(rows[0].photo);
  });
  if(admin){
    router.put('/:id',csrf,async(req,res)=>{
      const {revision,publish,review}=z.object({revision:id,publish:z.boolean(),review:text(3,500)}).strict().parse(req.body);
      const r=await pool.query(`UPDATE condition_photos p SET revision=revision+1,review=$3,
        published_at=CASE WHEN $4 THEN COALESCE(p.published_at,now()) ELSE NULL END
        FROM buildings b WHERE p.id=$1 AND p.revision=$2 AND p.building_id=b.id
        AND (NOT $4 OR b.status='published')`,[id.parse(req.params.id),revision,review,publish]);
      if(!r.rowCount)fail(409,'Check the building and refresh the review queue.');
      res.json({ok:true});
    });
    router.delete('/:id',csrf,async(req,res)=>{
      const {revision}=z.object({revision:id}).strict().parse(req.body);
      const r=await pool.query('DELETE FROM condition_photos WHERE id=$1 AND revision=$2',[id.parse(req.params.id),revision]);
      if(!r.rowCount)fail(409,'Refresh the review queue.');
      res.json({ok:true});
    });
  } else {
    const limit=rateLimit({windowMs:15*60*1000,limit:15,message:{error:'Please try again in 15 minutes.'}});
    router.post('/',limit,csrf,async(req,res)=>{
      const input=submission.parse(req.body);
      const jpeg=await prepare(input.image);
      const receipt=randomBytes(24).toString('hex');
      const r=await pool.query(`INSERT INTO condition_photos
        (building_id,viewpoint,taken_on,credit,observation,photo,withdrawal_hash)
        SELECT id,$2,$3,$4,$5,$6,$7 FROM buildings WHERE slug=$1 AND status='published'`,
        [input.slug,input.viewpoint,input.date,input.author,input.note,jpeg,hash(receipt)]);
      if(!r.rowCount)fail(400,'Choose a published monument.');
      res.status(201).json({receipt});
    });
    router.post('/withdraw',limit,csrf,async(req,res)=>{
      const {receipt}=z.object({receipt:z.string().trim().regex(/^[a-f0-9]{48}$/)}).strict().parse(req.body);
      const r=await pool.query('DELETE FROM condition_photos WHERE withdrawal_hash=$1',[hash(receipt)]);
      if(!r.rowCount) fail(404,'Unknown code or photograph already removed.');
      res.json({ok:true});
    });
  }
  return router;
}
