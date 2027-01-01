import {pool,transaction} from '../server/db.mjs';
import {writeFile} from 'node:fs/promises';
try{
 const inventory=await transaction(async db=>{
  await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const rows=async sql=>(await db.query(sql)).rows;
  const tables=await rows("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY 1");
  const columns=await rows("SELECT table_name,column_name,data_type,is_nullable,column_default,is_identity FROM information_schema.columns WHERE table_schema='public' ORDER BY table_name,ordinal_position");
  const constraints=await rows("SELECT conrelid::regclass::text AS relation,conname,pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE connamespace='public'::regnamespace ORDER BY 1,2");
  const indexes=await rows("SELECT tablename,indexname,indexdef FROM pg_indexes WHERE schemaname='public' ORDER BY 1,2");
  const views=await rows("SELECT viewname,definition FROM pg_views WHERE schemaname='public'");
  const data={};
  for(const {tablename:t} of tables){
   if(!/^[a-z_]+$/.test(t))throw Error('Unexpected table');
   const special={
    admins:"id, password_hash IS NOT NULL AS bcrypt_present",
    sessions:"row_number() over(order by expire) AS entry,expire",
    visitor_accounts:"id, CASE WHEN google_subject IS NULL THEN 'Email' ELSE 'Google' END AS provider, password_hash IS NOT NULL AS bcrypt_present,recovery_hash IS NOT NULL AS recovery_set,session_version,created_at,last_login_at,login_count",
    oral_histories:'id,site_id,octet_length(voice) as recording_bytes',
    condition_photos:'id,building_id,octet_length(photo) as photo_bytes'
   };
   const safe='building_aliases building_elements building_empires building_events building_materials building_styles building_types buildings citations elements empire_sources empires hotspots images materials schema_migrations seed_tasks sites sources states styles visitor_bookmarks'.split(' ');
   if(!special[t]&&!safe.includes(t))throw Error('Review '+t);
   data[t]=await rows('SELECT '+(special[t]||'*')+' FROM "'+t+'" ORDER BY 1');
  }
  return {time:new Date(),data,columns,constraints,indexes,views};
 });
 console.log(Object.entries(inventory.data).map(([t,r])=>t+' '+r.length));
 await writeFile('.local/inventory.json',JSON.stringify(inventory));
}finally{await pool.end()}

