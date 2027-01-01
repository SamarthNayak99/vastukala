import {mkdir,writeFile,readFile,readdir} from 'node:fs/promises';
import pg from 'pg';
import assert from 'node:assert/strict';
import {pool,databaseUrl} from '../server/db.mjs';
const tables=['states','sites','building_types','buildings','building_aliases','styles','materials','elements','building_styles','building_materials','building_elements','sources','citations','images','admins','hotspots','seed_tasks','building_events','empires','empire_sources','building_empires','oral_histories','condition_photos','visitor_accounts','visitor_bookmarks'];
const order=table=>table==='visitor_bookmarks'?'visitor_id,building_id':['states','seed_tasks'].includes(table)?'name':table==='empire_sources'?'empire_id,source_id':'id';
const client=await pool.connect();const snapshot={format:'vastukala-logical-v2',dateEncoding:'iso-calendar-date',created_at:new Date().toISOString(),tables:{}};
try{await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');for(const table of tables){
 const rows=(await client.query(`SELECT * FROM ${table} ORDER BY ${order(table)}`)).rows;
 // Encode binary samples as PostgreSQL bytea text for compact JSON and round trips.
 if(table==='condition_photos')for(const row of rows)row.photo='\\x'+row.photo.toString('hex');
  if(table==='oral_histories')for(const row of rows)if(row.voice)row.voice='\\x'+row.voice.toString('hex');
 snapshot.tables[table]=rows;
}await client.query('COMMIT');}catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
await mkdir('.local/backups',{recursive:true,mode:0o700});const file=`.local/backups/catalogue-${Date.now()}.json`;await writeFile(file,JSON.stringify(snapshot,null,2),{mode:0o600});
console.log(`Logical backup saved: ${file} (includes private visitor profiles, bookmarks, admin and visitor credential hashes and private oral histories; includes private condition photographs, excludes sessions and catalogue photo files)`);
if(process.argv.includes('--verify')){
 const controlUrl=new URL(databaseUrl);controlUrl.pathname='/postgres';const control=new pg.Client({connectionString:controlUrl.toString()});await control.connect();const name=`vastukala_restore_${Date.now()}`;let restore;
 try{await control.query(`CREATE DATABASE ${name}`);controlUrl.pathname=`/${name}`;restore=new pg.Client({connectionString:controlUrl.toString()});await restore.connect();await restore.query('BEGIN');
 await restore.query('CREATE TABLE schema_migrations(name text PRIMARY KEY,applied_at timestamptz NOT NULL DEFAULT now())');
 for(const migration of(await readdir('database/migrations')).filter(x=>x.endsWith('.sql')).sort()){await restore.query(await readFile(`database/migrations/${migration}`,'utf8'));await restore.query('INSERT INTO schema_migrations(name) VALUES($1)',[migration]);}
 await restore.query('DELETE FROM states');
 for(const table of tables){for(const row of snapshot.tables[table]){const keys=Object.keys(row);await restore.query(`INSERT INTO ${table}(${keys.join(',')}) OVERRIDING SYSTEM VALUE VALUES(${keys.map((_,i)=>`$${i+1}`).join(',')})`,keys.map(x=>row[x]));}if(!['states','seed_tasks','empire_sources','visitor_bookmarks'].includes(table))await restore.query(`SELECT setval(pg_get_serial_sequence('${table}','id'),GREATEST(COALESCE((SELECT max(id) FROM ${table}),1),1),(SELECT count(*)>0 FROM ${table}))`);}
 await restore.query('COMMIT');
 for(const table of tables){
  const rows=(await restore.query(`SELECT * FROM ${table} ORDER BY ${order(table)}`)).rows;
  if(table==='condition_photos')for(const row of rows)row.photo='\\x'+row.photo.toString('hex');
  if(table==='oral_histories')for(const row of rows)if(row.voice)row.voice='\\x'+row.voice.toString('hex');
  assert.equal(JSON.stringify(rows),JSON.stringify(snapshot.tables[table]),`Restore differs for ${table}`);
 }
 console.log(`Restore verified: all rows in ${tables.length} tables match the original snapshot.`);
 }finally{if(restore)await restore.end();await control.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);await control.end();}
}
await pool.end();
