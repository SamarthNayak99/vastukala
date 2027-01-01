import {travelRecords} from './travel.mjs';
import {accountRoutes,initializeAccounts} from './accounts.mjs';
import {conditionRoutes} from './condition-photos.mjs';
import {memoryRoutes} from './memories.mjs';
import {claimMonuments,checkHeritageClaim} from './heritage-claims.mjs';
import {listEmpires,getEmpire,saveEmpire,saveAssociation} from './empires.mjs';
import {events,saveEvent} from './life-events.mjs';
import {answerQuestion} from './chat.mjs';
import {labSchema,labSample,labQuery,labPractice,labPerformance} from './lab.mjs';
import express from 'express';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { randomBytes,timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { pool } from './db.mjs';
import {compareBuildings,anatomy,acrossTime,detailFinder} from './explore.mjs';
import { taxonomy,listBuildings,getBuilding,saveBuilding,statistics } from './catalogue.mjs';
export async function createApp({googleKeys}={}) {
 const app=express(),production=process.env.NODE_ENV==='production';
 let secret=process.env.SESSION_SECRET;
 if(!secret&&!production){try{secret=JSON.parse(await readFile('.local/runtime.json','utf8')).sessionSecret;}catch{}}
 if(!secret||secret.length<32)throw new Error('Set SESSION_SECRET to at least 32 characters.');
 if(production)app.set('trust proxy',1);
 const google=Boolean(process.env.GOOGLE_CLIENT_ID?.trim());
 const googleOrigin=google?['https://accounts.google.com/gsi/']:[];
 app.use(helmet({crossOriginOpenerPolicy:{policy:google?'same-origin-allow-popups':'same-origin'},contentSecurityPolicy:{directives:{mediaSrc:["'self'","blob:"],imgSrc:["'self'","data:","https://*.tile.openstreetmap.org"],scriptSrc:["'self'",...googleOrigin],frameSrc:["'self'",...googleOrigin],connectSrc:["'self'",...googleOrigin],styleSrc:["'self'","'unsafe-inline'","https://fonts.googleapis.com",...googleOrigin],fontSrc:["'self'","https://fonts.gstatic.com"],upgradeInsecureRequests:production?[]:null}}}));
 app.use(express.json({limit:'2mb'}));
 const Store=connectPgSimple(session);
 const store=new Store({pool,tableName:'sessions'});app.locals.sessionStore=store;
 app.use(session({store,name:'vastukala.sid',secret,resave:false,saveUninitialized:false,cookie:{httpOnly:true,secure:production,sameSite:'lax',maxAge:8*60*60*1000}}));
 app.get('/api/health',async(req,res)=>{await pool.query('SELECT 1');res.json({status:'ok',database:'PostgreSQL'});});
 app.use('/api',async(req,res,next)=>{
  res.set('Cache-Control','private, no-store');
  if(/^\/(auth|account|admin)(\/|$)/i.test(req.path)||req.session.adminId)return next();
  const {visitorId,visitorVersion}=req.session;
  if(visitorId&&(await pool.query('SELECT 1 FROM visitor_accounts WHERE id=$1 AND session_version=$2',
    [visitorId,visitorVersion])).rowCount)return next();
  res.status(401).json({error:'Please sign in again.'});
 });
 app.use('/api/chat',(req,res,next)=>{res.set('Cache-Control','no-store');if(req.get('Sec-Fetch-Site')==='cross-site')return res.status(403).json({error:'Open the guide on the Vastukala website.'});next();});
 app.get('/api/chat/status',(req,res)=>res.json({available:Boolean(process.env.GROQ_API_KEY),provider:'Groq'}));
 app.post('/api/chat',rateLimit({windowMs:60*1000,limit:8,standardHeaders:'draft-8',legacyHeaders:false,message:{error:'Please wait a minute before asking more questions.'}}),async(req,res)=>res.json(await answerQuestion(req.body,{db:pool})));
 app.use('/api/lab',rateLimit({windowMs:60*1000,limit:90,standardHeaders:'draft-8',legacyHeaders:false,message:{error:'Take a moment before running more lab exercises.'}}),(req,res,next)=>{res.set('Cache-Control','no-store');next();});
 app.get('/api/lab/schema',async(req,res)=>res.json(await labSchema()));
 app.get('/api/lab/tables/:name',async(req,res)=>res.json(await labSample(req.params.name)));
 app.post('/api/lab/query',async(req,res)=>res.json(await labQuery(req.body)));
 const practiceLimit=rateLimit({windowMs:60*1000,limit:15,standardHeaders:'draft-8',legacyHeaders:false,message:{error:'Practice limit reached. Try again in a minute.'}});
 app.post('/api/lab/practice',practiceLimit,async(req,res)=>res.json(await labPractice(req.body)));
 app.post('/api/lab/performance',practiceLimit,async(req,res)=>{z.object({}).strict().parse(req.body);res.json(await labPerformance());});
 app.get('/api/empires',async(req,res)=>res.json(await listEmpires()));
 app.get('/api/empires/:slug',async(req,res)=>{const e=await getEmpire(z.string().regex(/^[a-z0-9-]+$/).parse(req.params.slug));if(!e)return res.status(404).json({error:'Empire profile not found'});res.json(e);});
 app.get('/api/heritage-claims/monuments',async(req,res)=>res.json(await claimMonuments()));
 app.post('/api/heritage-claims',rateLimit({windowMs:60*1000,limit:30,standardHeaders:'draft-8',legacyHeaders:false,message:{error:'Claim check limit reached. Try again in a minute.'}}),async(req,res)=>{
  res.set('Cache-Control','no-store');
  if(req.get('Sec-Fetch-Site')==='cross-site')return res.status(403).json({error:'Open the claim checker on Vastukala.'});
  res.json(await checkHeritageClaim(req.body));
 });
 app.get('/api/taxonomy',async(req,res)=>res.json(await taxonomy()));
 app.get('/api/travel',async(req,res)=>res.json(await travelRecords(pool)));
 app.get('/api/sites',async(req,res)=>res.json((await taxonomy()).sites));
 app.get('/api/buildings',async(req,res)=>res.json(await listBuildings(req.query)));
 app.get('/api/buildings/:slug/events',async(req,res)=>{const b=(await pool.query("SELECT id FROM buildings WHERE slug=$1 AND status='published'",[req.params.slug])).rows[0];if(!b)return res.status(404).json({error:'Building not found'});res.json(await events(b.id));});
 app.get('/api/buildings/:slug',async(req,res)=>{const b=await getBuilding(req.params.slug);if(!b)return res.status(404).json({error:'Building not found.'});res.json(b);});
 app.get('/api/statistics',async(req,res)=>res.json(await statistics()));
 app.get('/api/compare',async(req,res)=>res.json(await compareBuildings(req.query.ids)));
 app.get('/api/explore/anatomy',async(req,res)=>res.json(await anatomy(req.query.building?z.string().regex(/^[a-z0-9-]+$/).parse(req.query.building):undefined)));
 app.get('/api/explore/detail-finder',async(req,res)=>res.json(await detailFinder()));
 app.get('/api/explore/time',async(req,res)=>res.json(await acrossTime(req.query)));
 app.get('/api/auth/session',(req,res)=>{req.session.csrf ||= randomBytes(24).toString('hex');res.set('Cache-Control','no-store').json({authenticated:Boolean(req.session.adminId),csrf:req.session.csrf});});
 const csrf=(req,res,next)=>{const token=Buffer.from(req.get('X-CSRF-Token')||''),expected=Buffer.from(req.session.csrf||'');if(!token.length||token.length!==expected.length||!timingSafeEqual(token,expected))return res.status(403).json({error:'Session expired. Refresh the page and try again.'});next();};
 const admin=(req,res,next)=>req.session.adminId?next():res.status(401).json({error:'Administrator login required.'});
 app.use('/api/account',accountRoutes(csrf,googleKeys));
 app.use('/api/condition-photos',conditionRoutes(csrf));
 app.use('/api/memories',memoryRoutes(csrf));
 app.post('/api/auth/login',rateLimit({windowMs:15*60*1000,limit:10,standardHeaders:'draft-8',legacyHeaders:false}),csrf,async(req,res)=>{const input=z.object({email:z.email().max(254),password:z.string().min(1).max(200)}).parse(req.body);const account=(await pool.query('SELECT * FROM admins WHERE email=$1',[input.email.toLowerCase()])).rows[0];if(!account||!await bcrypt.compare(input.password,account.password_hash))return res.status(401).json({error:'Email or password is incorrect.'});await new Promise((resolve,reject)=>req.session.regenerate(error=>error?reject(error):resolve()));req.session.adminId=account.id;req.session.csrf=randomBytes(24).toString('hex');res.json({authenticated:true,csrf:req.session.csrf});});
 app.post('/api/auth/logout',admin,csrf,async(req,res)=>{await new Promise((resolve,reject)=>req.session.destroy(error=>error?reject(error):resolve()));res.clearCookie('vastukala.sid');res.json({ok:true});});
 app.use('/api/admin',admin,(req,res,next)=>{res.set('Cache-Control','no-store');next();});
 app.get('/api/admin/visitors',async(req,res)=>{
  const {rows}=await pool.query(`SELECT id, left(email,1)||'***@'||split_part(email,'@',2) AS masked_email,
   CASE WHEN google_subject IS NULL THEN 'Email' ELSE 'Google' END AS provider,
   password_hash IS NOT NULL AS has_password,created_at,last_login_at,login_count
   FROM visitor_accounts ORDER BY last_login_at DESC NULLS LAST,id DESC`);
  res.json(rows);
 });
 app.post('/api/admin/accounts/initialize',csrf,initializeAccounts);
 app.use('/api/admin/condition-photos',conditionRoutes(csrf,true));
 app.use('/api/admin/memories',memoryRoutes(csrf,{admin:true}));
 app.post('/api/admin/empires',csrf,async(req,res)=>res.status(201).json(await saveEmpire(req.body)));
 app.put('/api/admin/empires/:id',csrf,async(req,res)=>res.json(await saveEmpire(req.body,z.coerce.number().int().positive().parse(req.params.id))));
 app.post('/api/admin/empire-associations',csrf,async(req,res)=>res.status(201).json(await saveAssociation(req.body)));
 app.put('/api/admin/empire-associations/:id',csrf,async(req,res)=>res.json(await saveAssociation(req.body,z.coerce.number().int().positive().parse(req.params.id))));
 app.delete('/api/admin/empire-associations/:id',csrf,async(req,res)=>{const r=await pool.query('DELETE FROM building_empires WHERE id=$1 RETURNING id',[z.coerce.number().int().positive().parse(req.params.id)]);res.status(r.rowCount?200:404).json(r.rowCount?{ok:true}:{error:'Association not found'});});
 app.get('/api/admin/buildings',async(req,res)=>res.json(await listBuildings(req.query,{admin:true})));
 app.get('/api/admin/buildings/:id',async(req,res)=>{const b=await getBuilding(z.coerce.number().int().positive().parse(req.params.id),{byId:true,admin:true});if(!b)return res.status(404).json({error:'Building not found.'});res.json(b);});
 app.get('/api/admin/buildings/:id/events',async(req,res)=>res.json(await events(z.coerce.number().int().positive().parse(req.params.id))));
 app.post('/api/admin/buildings/:id/events',csrf,async(req,res)=>res.status(201).json(await saveEvent(z.coerce.number().int().positive().parse(req.params.id),req.body)));
 app.put('/api/admin/buildings/:id/events/:eventId',csrf,async(req,res)=>res.json(await saveEvent(z.coerce.number().int().positive().parse(req.params.id),req.body,z.coerce.number().int().positive().parse(req.params.eventId))));
 app.delete('/api/admin/buildings/:id/events/:eventId',csrf,async(req,res)=>{const r=await pool.query('DELETE FROM building_events WHERE building_id=$1 AND id=$2 RETURNING id',[z.coerce.number().int().positive().parse(req.params.id),z.coerce.number().int().positive().parse(req.params.eventId)]);res.status(r.rowCount?200:404).json(r.rowCount?{ok:true}:{error:'Event not found'});});
 app.post('/api/admin/buildings',csrf,async(req,res)=>res.status(201).json({id:await saveBuilding(req.body)}));
 app.put('/api/admin/buildings/:id',csrf,async(req,res)=>res.json({id:await saveBuilding(req.body,z.coerce.number().int().positive().parse(req.params.id))}));
 app.post('/api/admin/taxonomy/:kind',csrf,async(req,res)=>{const kind=req.params.kind;if(!['styles','materials','elements','building_types'].includes(kind))return res.status(400).json({error:'Unsupported category.'});const body=z.object({name:z.string().trim().min(1).max(200),description:z.string().max(3000).default('')}).parse(req.body);res.status(201).json((await pool.query(`INSERT INTO ${kind}(name,description) VALUES($1,$2) RETURNING *`,[body.name,body.description])).rows[0]);});
 app.post('/api/admin/sources',csrf,async(req,res)=>{const b=z.object({title:z.string().min(1).max(500),author_or_publisher:z.string().min(1).max(500),url:z.url().refine(x=>/^https?:/.test(x)),accessed_on:z.iso.date()}).parse(req.body);res.status(201).json((await pool.query('INSERT INTO sources(title,author_or_publisher,url,accessed_on) VALUES($1,$2,$3,$4) RETURNING *',[b.title,b.author_or_publisher,b.url,b.accessed_on])).rows[0]);});
 app.use('/api',(req,res)=>res.status(404).json({error:'Endpoint not found.'}));
 app.use('/media',express.static(path.resolve('media/display'),{maxAge:'1d',dotfiles:'deny'}));
 // The self-contained OpenCV worker generates bindings at runtime. Only
 // this worker may compile code. It cannot fetch scripts or make requests.
 app.use(express.static(path.resolve('client/dist'),{setHeaders(res,file){
  if(/^change\.worker-[\w-]+\.js$/.test(path.basename(file)))
   res.set('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-eval'");
 }}));
 app.get('/{*splat}',(req,res)=>res.sendFile(path.resolve('client/dist/index.html')));
 app.use((error,req,res,next)=>{if(error instanceof z.ZodError)return res.status(400).json({error:error.issues.map(x=>x.message).join(' ')});if(error.code==='23505')return res.status(409).json({error:'That record or relationship already exists.'});if(['23503','23514','22P02','22003'].includes(error.code))return res.status(400).json({error:'Invalid value or relationship. Check the selected records.'});if(error.type==='entity.parse.failed')return res.status(400).json({error:'Invalid JSON.'});if(error.type==='entity.too.large')return res.status(413).json({error:'Record is too large.'});if(!error.status)console.error(error);res.status(error.status||500).json({error:error.status?error.message:'Unable to complete the request.'});});
 return app;
}
