import {createHash,randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {Router} from 'express';
import {rateLimit} from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import {createRemoteJWKSet,jwtVerify} from 'jose';
import {z} from 'zod';
import {pool,transaction} from './db.mjs';

const email=z.string().trim().toLowerCase().pipe(z.email().max(254));
const displayName=z.string().trim().min(1,'Enter a display name.').max(70);
const password=z.string().min(10,'Use at least 10 characters.').max(72)
  .refine(value=>!bcrypt.truncates(value),'Use a password of at most 72 UTF-8 bytes.');
const credentials=z.strictObject({email,password});
const profile=z.strictObject({displayName,bio:z.string().trim().max(280)});
const randomToken=()=>randomBytes(24).toString('hex');
const digest=code=>createHash('sha256').update(code).digest('hex');
const publicFields='id,email,display_name,bio,google_subject IS NOT NULL AS google,session_version';
const googleKeys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const rounds=12;
const invalidLogin='Email or password is incorrect.';
const emailConflict='This email is already registered. Use your original sign-in method.';

async function accountsReady(){
  const {rows:[{ready}]}=await pool.query(`SELECT to_regclass('public.visitor_accounts') IS NOT NULL
       AND to_regclass('public.visitor_bookmarks') IS NOT NULL AS ready`);
  return ready;
}

export async function initializeAccounts(req,res){
  const sql=await readFile(new URL('../database/migrations/011_visitor_accounts.sql',import.meta.url),'utf8');
  const activity=await readFile(new URL('../database/migrations/012_login_activity.sql',import.meta.url),'utf8');
  await transaction(async client=>{
    await client.query('LOCK TABLE schema_migrations IN SHARE ROW EXCLUSIVE MODE');
    await client.query(sql);
    await client.query(activity);
    await client.query("INSERT INTO schema_migrations(name) VALUES ('012_login_activity.sql') ON CONFLICT DO NOTHING");
    await client.query("INSERT INTO schema_migrations(name) VALUES ('011_visitor_accounts.sql') ON CONFLICT DO NOTHING");
  });
  res.json({ok:true});
}

async function sendAccount(req,res,account){
  const {rows:saved}=await pool.query(`SELECT b.slug,b.name,s.state,
    json_build_object('storage_key',i.storage_key,'width',i.width,'alt_text',i.alt_text,
      'source_page_url',i.source_page_url,'licence_url',i.licence_url,'licence_code',i.licence_code,'author',i.author) AS image
    FROM visitor_bookmarks m JOIN buildings b ON b.id=m.building_id
    JOIN sites s ON s.id=b.site_id
    JOIN images i ON i.building_id=b.id AND i.approved AND i.is_cover
    WHERE m.visitor_id=$1 AND b.status='published' ORDER BY m.saved_at DESC,b.id`,[account.id]);
  res.json({ready:true,csrf:req.session.csrf,user:{
    email:account.email,displayName:account.display_name,bio:account.bio,google:account.google,saved
  }});
}

async function signIn(req,res,account){
  if(['/register','/login','/recover','/google'].includes(req.path.toLowerCase().replace(/\/$/,''))){
    const result=await pool.query('UPDATE visitor_accounts SET login_count=login_count+1,last_login_at=now() WHERE id=$1 AND session_version=$2',[account.id,account.session_version]);
    if(!result.rowCount)return res.status(401).json({error:'Please sign in again.'});
  }
  await new Promise((resolve,reject)=>req.session.regenerate(err=>err?reject(err):resolve()));
  req.session.visitorId=account.id;
  req.session.visitorVersion=account.session_version;
  req.session.csrf=randomToken();
  return sendAccount(req,res,account);
}

export function accountRoutes(csrf,keys=googleKeys){
  const router=Router();
  const clientId=process.env.GOOGLE_CLIENT_ID?.trim();
  const throttle=limit=>rateLimit({windowMs:15*60*1000,limit,standardHeaders:'draft-8',legacyHeaders:false,
    message:{error:'Too many attempts. Please try again in 15 minutes.'}});
  const limit=throttle(15);
  router.use((req,res,next)=>{
    res.set('Cache-Control','private, no-store');
    if(req.method==='GET')return next();
    return csrf(req,res,next);
  });
  router.use(async(req,res,next)=>{
    if(req.session.visitorId){
      req.visitor=(await pool.query(`SELECT ${publicFields} FROM visitor_accounts
        WHERE id=$1 AND session_version=$2`,[req.session.visitorId,req.session.visitorVersion])).rows[0];
    }
    next();
  });
  router.get('/session',async(req,res)=>{
    if(req.visitor)return sendAccount(req,res,req.visitor);
    // Passive header checks must not allocate anonymous sessions on public pages.
    if(req.query.start!=='1')return res.json({user:null});
    const ready=await accountsReady();
    if(!ready||req.session.adminId)return res.json({ready,admin:Boolean(req.session.adminId),user:null});
    req.session.csrf ||= randomToken();
    if(clientId)req.session.googleNonce ||= randomToken();
    res.json({ready,user:null,csrf:req.session.csrf,clientId,nonce:req.session.googleNonce});
  });

  async function guest(req,res,next){
    if(req.session.adminId||req.visitor)return res.status(409).json({error:'Sign out before using a different account.'});
    if(!await accountsReady())return res.status(503).json({error:'Visitor accounts need administrator activation.'});
    next();
  }
  router.post('/register',guest,throttle(8),async(req,res)=>{
    const data=credentials.extend({displayName}).parse(req.body);
    const hash=await bcrypt.hash(data.password,rounds);
    const {rows:[account]}=await pool.query(`INSERT INTO visitor_accounts(email,display_name,password_hash)
      VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING ${publicFields}`,[data.email,data.displayName,hash]);
    if(!account)return res.status(409).json({error:emailConflict});
    await signIn(req,res,account);
  });
  router.post('/login',guest,limit,async(req,res)=>{
    const data=credentials.parse(req.body);
    const {rows:[account]}=await pool.query(`SELECT ${publicFields},password_hash FROM visitor_accounts WHERE email=$1`,[data.email]);
    // Perform the same cost of bcrypt work for unknown and Google-only accounts.
    const matches=account?.password_hash ? await bcrypt.compare(data.password,account.password_hash)
      : await bcrypt.hash(data.password,rounds).then(()=>false);
    if(!matches||!account?.password_hash)return res.status(401).json({error:invalidLogin});
    await signIn(req,res,account);
  });
  router.post('/google',guest,limit,async(req,res)=>{
    if(!clientId||!req.session.googleNonce)return res.status(400).json({error:'Google sign-in is unavailable. Reload and try again.'});
    const {credential}=z.strictObject({credential:z.string().min(1).max(8192)}).parse(req.body);
    let identity;
    try{
      const {payload}=await jwtVerify(credential,keys,{algorithms:['RS256'],audience:clientId,
        issuer:['https://accounts.google.com','accounts.google.com'],requiredClaims:['exp','iat','sub','nonce']});
      identity=z.object({sub:z.string().min(1).max(255),email,email_verified:z.literal(true),
        name:z.string().optional(),nonce:z.literal(req.session.googleNonce)}).parse(payload);
    }catch{
      return res.status(401).json({error:'Google could not verify this sign-in. Please try again.'});
    }
    // Only the signed Google subject can reopen an account. Never link by email.
    let {rows:[account]}=await pool.query(`SELECT ${publicFields} FROM visitor_accounts WHERE google_subject=$1`,[identity.sub]);
    if(!account){
      const name=displayName.safeParse(identity.name);
      const result=await pool.query(`INSERT INTO visitor_accounts(email,display_name,google_subject)
        VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING ${publicFields}`,
        [identity.email,name.success?name.data:identity.email.split('@')[0].slice(0,70),identity.sub]);
      account=result.rows[0];
      if(!account)return res.status(409).json({error:emailConflict});
    }
    await signIn(req,res,account);
  });
  router.post('/recover',guest,limit,async(req,res)=>{
    const data=credentials.extend({code:z.string().trim().regex(/^[0-9a-f]{48}$/,'Enter your 48-character recovery code.')}).parse(req.body);
    const hash=await bcrypt.hash(data.password,rounds);
    const {rows:[account]}=await pool.query(`UPDATE visitor_accounts SET password_hash=$1,recovery_hash=NULL,
      session_version=session_version+1 WHERE email=$2 AND recovery_hash=$3 RETURNING ${publicFields}`,
      [hash,data.email,digest(data.code)]);
    if(!account)return res.status(401).json({error:'Email or recovery code is incorrect.'});
    await signIn(req,res,account);
  });

  router.use((req,res,next)=>req.visitor?next():res.status(401).json({error:'Please sign in again.'}));
  router.post('/logout',async(req,res)=>{
    await new Promise((resolve,reject)=>req.session.destroy(err=>err?reject(err):resolve()));
    res.clearCookie('vastukala.sid').json({user:null});
  });
  router.put('/profile',async(req,res)=>{
    const data=profile.parse(req.body);
    const {rows:[account]}=await pool.query(`UPDATE visitor_accounts SET display_name=$1,bio=$2
      WHERE id=$3 AND session_version=$4 RETURNING ${publicFields}`,
      [data.displayName,data.bio,req.visitor.id,req.visitor.session_version]);
    if(!account)return res.status(401).json({error:'Please sign in again.'});
    await sendAccount(req,res,account);
  });
  router.route('/saved/:slug').put(bookmark).delete(bookmark);
  async function bookmark(req,res){
    const slug=z.string().min(1).max(200).parse(req.params.slug);
    const {rows:[building]}=await pool.query("SELECT id FROM buildings WHERE slug=$1 AND status='published'",[slug]);
    if(!building)return res.status(404).json({error:'Monument unavailable.'});
    const query=req.method==='PUT'
      ?'INSERT INTO visitor_bookmarks(visitor_id,building_id) VALUES ($1,$2) ON CONFLICT DO NOTHING'
      :'DELETE FROM visitor_bookmarks WHERE visitor_id=$1 AND building_id=$2';
    await pool.query(query,[req.visitor.id,building.id]);
    await sendAccount(req,res,req.visitor);
  }

  router.post(['/password','/recovery-code'],limit,async(req,res)=>{
    const issueCode=req.path==='/recovery-code';
    const schema=z.strictObject({current:password});
    const data=(issueCode?schema:schema.extend({password})).parse(req.body);
    const visitor=req.visitor;
    const {rows:[row]}=await pool.query('SELECT password_hash FROM visitor_accounts WHERE id=$1',[visitor.id]);
    if(!row?.password_hash||!await bcrypt.compare(data.current,row.password_hash)){
      return res.status(401).json({error:'Current password is incorrect.'});
    }
    const value=issueCode?randomToken():await bcrypt.hash(data.password,rounds);
    const update=issueCode?'recovery_hash=$1':'password_hash=$1,recovery_hash=NULL,session_version=session_version+1';
    const {rows:[account]}=await pool.query(`UPDATE visitor_accounts SET ${update}
      WHERE id=$2 AND session_version=$3 RETURNING ${publicFields}`,
      [issueCode?digest(value):value,visitor.id,visitor.session_version]);
    if(!account)return res.status(401).json({error:'Please sign in again.'});
    if(issueCode)return res.json({code:value});
    await signIn(req,res,account);
  });
  return router;
}
