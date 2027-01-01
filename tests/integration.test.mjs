import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import hotspotSeeds from '../research/hotspots.mjs';
import {historicalQuery} from '../client/src/heritage-filters.mjs';
import {badamiFilters,chariotClues,comparisonIds,domeRange,tajPair} from '../client/src/demo-examples.mjs';
import {mapLocations} from '../client/src/map-locations.mjs';
import {interviews} from '../client/src/memory-sources.mjs';
import {maxVoiceBytes} from '../shared/memory.mjs';

test('DBMS Lab exposes actual public schema and bounded samples, excluding infrastructure',async()=>{
 const schema=(await reader.get('/api/lab/schema').expect(200)).body;
 assert.equal(schema.tables.length,19);assert.ok(!schema.tables.some(t=>['admins','sessions','schema_migrations','seed_tasks'].includes(t.name)));
 const hotspots=schema.tables.find(t=>t.name==='hotspots');assert.ok(hotspots.constraints.some(c=>c.kind==='f'&&c.referenced_table==='images'));
 for(const table of schema.tables){const r=(await reader.get(`/api/lab/tables/${table.name}`).expect(200)).body;assert.ok(r.rows.length<=8);assert.ok(r.sql.includes('LIMIT 8'));}
 await reader.get('/api/lab/tables/admins').expect(400);await reader.get('/api/lab/tables/sessions').expect(400);
});
test('DBMS guided queries execute joins, division, set operations, aggregates and plans',async()=>{
 const taj=records.find(b=>b.slug==='taj-mahal-agra'),humayun=records.find(b=>b.slug==='humayuns-tomb-delhi');
 const run=async(template,params={})=>(await reader.post('/api/lab/query').send({template,params}).expect(200)).body;
 const relation=await run('relationships',{building:taj.id});assert.equal(relation.relatedTables.length,3);assert.ok(relation.rows.some(r=>r.material==='Marble'));
 const left=await run('joins',{join:'left'}),inner=await run('joins',{join:'inner'});assert.ok(left.rows.some(r=>r.monument===null));assert.ok(inner.rows.every(r=>r.monument!==null));
 assert.ok((await run('division',{elements:['Dome','Garden']})).rows.some(r=>r.name==='Taj Mahal'));
 assert.ok((await run('sets',{building:taj.id,other:humayun.id,operation:'shared'})).rows.some(r=>r.element==='Dome'));
 const counts=await run('aggregation',{distinct:true}),trap=await run('aggregation',{distinct:false});assert.equal(counts.rows.reduce((a,r)=>a+r.monuments,0),150);assert.ok(trap.rows.reduce((a,r)=>a+r.joined_rows,0)>150);
 assert.equal((await run('state',{state:'Rajasthan'})).rows.length,11);
 assert.ok((await run('filters',{state:'Uttar Pradesh',material:'Marble',element:'Dome'})).rows.some(r=>r.name==='Taj Mahal'));
 assert.ok((await run('filters',{state:'Gujarat',material:'Sandstone',element:'Curvilinear shikhara'})).rows.some(r=>r.name==='Somnath Temple'));
 const gol=records.find(b=>b.slug==='gol-gumbaz-vijayapura'),qutb=records.find(b=>b.slug==='qutb-shahi-tombs');
 assert.ok((await run('sets',{building:gol.id,other:qutb.id,operation:'shared'})).rows.some(r=>r.element==='Dome'));
 assert.ok((await run('temporal',{from:-3000,to:-1500})).rows.some(r=>r.name==='Dholavira Harappan City'));
 assert.ok((await run('temporal',{from:-500,to:-1})).rows.some(r=>r.name==='Great Stupa at Sanchi'));
 assert.equal((await run('views')).rows.length,150);assert.equal((await run('ranking')).rows.length,150);
 assert.ok((await run('indexes',{building:tax.sites[0].id})).plan[0].Plan);
});
test('DBMS Lab rejects arbitrary SQL and hides unpublished records from samples and templates',async()=>{
 const draft=(await pool.query("INSERT INTO buildings(site_id,type_id,name,slug,status) VALUES($1,$2,'Hidden lab draft','hidden-lab-draft','draft') RETURNING id",[tax.sites[0].id,tax.building_types[0].id])).rows[0];
 try{
  const sample=(await reader.get('/api/lab/tables/buildings').expect(200)).body;assert.ok(sample.rows.every(r=>r.status==='published'));
  const result=(await reader.post('/api/lab/query').send({template:'relationships',params:{building:draft.id}}).expect(200)).body;assert.equal(result.rows.length,0);assert.ok(result.relatedTables.every(t=>!t.rows.length));
  await reader.post('/api/lab/query').send({template:'views',sql:'SELECT * FROM admins'}).expect(400);
  await reader.post('/api/lab/query').send({template:'SELECT * FROM admins'}).expect(400);
  await reader.post('/api/lab/query').send({template:'views',params:{sql:'DELETE FROM buildings'}}).expect(400);
  const injection=(await reader.post('/api/lab/query').send({template:'state',params:{state:"' OR 1=1 --"}}).expect(200)).body;assert.equal(injection.rows.length,0);
  await reader.post('/api/lab/query').send({template:'temporal',params:{from:1500,to:1000}}).expect(400);
  await reader.post('/api/lab/query').send({template:'division',params:{elements:[]}}).expect(400);
 }finally{await pool.query('DELETE FROM buildings WHERE id=$1',[draft.id]);}
});
test('DBMS practice exercises isolate real constraints and commit/rollback from the catalogue',async()=>{
 const snapshot=async()=>JSON.stringify((await pool.query('SELECT id,name,status FROM buildings ORDER BY id')).rows);const before=await snapshot();
 const expected={duplicate:'23505',foreign:'23503',dates:'23514','transaction-failure':'23505'};
 for(const [scenario,code] of Object.entries(expected)){const r=(await reader.post('/api/lab/practice').send({scenario}).expect(200)).body;assert.equal(r.error.code,code);assert.equal(r.committed,false);assert.deepEqual(r.before,r.after);}
 const success=(await reader.post('/api/lab/practice').send({scenario:'transaction-success'}).expect(200)).body;assert.equal(success.committed,true);assert.equal(success.error,null);assert.equal(success.after.links.length,2);assert.equal(success.after.buildings[0].name,'Edited practice monument');
 const again=(await reader.post('/api/lab/practice').send({scenario:'duplicate'}).expect(200)).body;assert.equal(again.before.buildings[0].name,'Practice monument');assert.equal(again.before.links.length,1);
 await reader.post('/api/lab/practice').send({scenario:'DELETE FROM buildings'}).expect(400);
 assert.equal(await snapshot(),before);assert.equal((await pool.query("SELECT to_regclass('public.lab_buildings') AS relation")).rows[0].relation,null);
});
test('DBMS index experiment returns measured plans from synthetic temporary data only',async()=>{
 const before=(await pool.query('SELECT count(*) FROM buildings')).rows[0].count;
 const r=(await reader.post('/api/lab/performance').send({}).expect(200)).body;assert.ok(r.before[0].Plan);assert.ok(r.after[0].Plan);assert.ok(r.setup.includes('40000'));assert.ok(JSON.stringify(r.after).includes('lab_scale_site_idx'));
 assert.equal((await pool.query('SELECT count(*) FROM buildings')).rows[0].count,before);assert.equal((await pool.query("SELECT to_regclass('public.lab_scale') AS relation")).rows[0].relation,null);
 await reader.post('/api/lab/performance').send({sql:'SELECT * FROM admins'}).expect(400);
});
let reader,pool,app,saveBuilding,tax,records,control,testName;
before(async()=>{
 const config=process.env.TEST_DATABASE_BASE_URL?{}:JSON.parse(await readFile('.local/runtime.json','utf8'));
 const base=new URL(process.env.TEST_DATABASE_BASE_URL||config.databaseUrl);base.pathname='/postgres';
 control=new pg.Client({connectionString:base.toString()});await control.connect();
 testName=`vastukala_test_${Date.now()}`;
 await control.query(`CREATE DATABASE ${testName} ENCODING 'UTF8' TEMPLATE template0`);
 base.pathname=`/${testName}`;process.env.DATABASE_URL=base.toString();process.env.SESSION_SECRET='integration-test-secret-with-more-than-thirty-two-characters';
 ({pool}=await import('../server/db.mjs'));
 const {migrate}=await import('../scripts/migrate.mjs');await migrate();
 const {seed}=await import('../scripts/seed.mjs');await seed();
 const catalogue=await import('../server/catalogue.mjs');saveBuilding=catalogue.saveBuilding;tax=await catalogue.taxonomy();records=(await catalogue.listBuildings({limit:200},{admin:true})).items;
 await pool.query('INSERT INTO admins(email,password_hash) VALUES($1,$2)',['tester@vastukala.local',await bcrypt.hash('test-password-1234',4)]);
 app=await(await import('../server/app.mjs')).createApp();
 reader=request.agent(app);
 const {body:{csrf}}=await reader.get('/api/account/session?start=1');
 await reader.post('/api/account/register').set('X-CSRF-Token',csrf)
  .send({displayName:'Reader',email:'archive-reader@example.org',password:'archive-test-only'}).expect(200);
});
after(async()=>{
 await app?.locals.sessionStore?.close();
 if(pool)await pool.end();
 if(control){
  try{
   // Let PostgreSQL wait for the pool's closing sockets to disconnect.
   if(testName)await control.query(`DROP DATABASE ${testName}`);
  }finally{await control.end();}
 }
});
test('original Karnataka records remain across seven locations with prepared photographs',async()=>{
 const res=await reader.get('/api/buildings?limit=200&states=Karnataka').expect(200);assert.equal(res.body.total,32);const originals=res.body.items.filter(b=>!['mysore-palace','gol-gumbaz-vijayapura'].includes(b.slug));assert.equal(new Set(originals.map(x=>x.site)).size,7);assert.ok(originals.every(x=>x.images.some(i=>i.is_cover)&&x.citations.length&&x.elements.length));
 const counts=Object.fromEntries([...new Set(originals.map(x=>x.site))].map(site=>[site,originals.filter(x=>x.site===site).length]));
 assert.deepEqual(counts,{Aihole:6,Badami:6,Belur:1,Halebidu:1,Hampi:8,Pattadakal:7,Somanathapura:1});
});
test('Show demo finds the same published examples without assuming numeric IDs',async()=>{
 const get=async path=>(await reader.get('/api/'+path).expect(200)).body;
 const filters=badamiFilters(tax);
 const collection=await get('buildings?'+new URLSearchParams(filters));
 assert.deepEqual(collection.items.map(b=>b.slug),['badami-cave-3']);
 assert.ok(collection.items[0].citations.some(c=>c.url==='https://bagalkot.nic.in/en/tourist-place/badami-caves/'));
 assert.equal(badamiFilters({...tax,elements:[]}),null);

 const {items}=await get('buildings?limit=200');
 const pair=await get('compare?ids='+comparisonIds(items));
 assert.deepEqual(pair.buildings.map(b=>b.slug),['taj-mahal-agra','humayuns-tomb-delhi']);
 assert.ok(pair.shared.elements.some(e=>e.name==='Dome'));
 assert.equal(comparisonIds([]),null);
 const images=items.flatMap(b=>b.images).reverse();
 const views=tajPair(images).map(i=>images[i]);
 assert.ok(views.every(im=>im.author&&im.source_page_url));
 assert.equal(tajPair(views.slice(1)),null);
 const agra=items.filter(b=>b.site_slug==='india-agra');
 assert.ok(['taj-mahal-agra','agra-fort'].every(slug=>agra.some(b=>b.slug===slug&&b.latitude&&b.longitude)));

 const {site,form,placement}=chariotClues;
 const matches=(await get('explore/detail-finder')).items.filter(item=>
  item.monument.site===site && item.form===form && item.placement===placement);
 assert.deepEqual(matches.map(item=>item.element.name),['Stone chariot shrine']);
 assert.equal(matches[0].image.storage_key,'hampi-exterior');
 const element=tax.elements.find(e=>e.name==='Dome').id;
 const time=await get('explore/time?'+new URLSearchParams({element,...domeRange}));
 assert.equal(time.dated.length,11);
 assert.ok(time.dated.some(b=>b.slug==='taj-mahal-agra'));
});

test('Detail Finder resolves ten distinct approved and cited markers with documented examples',async()=>{
 const {items}=(await reader.get('/api/explore/detail-finder').expect(200)).body;
 assert.equal(items.length,10);
 assert.equal(new Set(items.map(item=>`${item.monument.slug}/${item.image.storage_key}/${item.element.id}`)).size,10);
 assert.deepEqual(Object.fromEntries(['Hampi','Belur','Halebidu'].map(site=>[
  site,items.filter(item=>item.monument.site===site).length
 ])),{Hampi:6,Belur:2,Halebidu:2});
 for(const {monument,image,hotspot,element,evidence,related,form,placement,clue} of items){
  assert.ok(form&&placement&&clue&&element.description);
  const seed=hotspotSeeds.find(point=>point.building===monument.slug&&point.storage_key===image.storage_key&&point.element===element.name);
  assert.ok(seed);
  assert.deepEqual([hotspot.label,hotspot.x,hotspot.y],[seed.label,seed.x,seed.y]);
  const {building}=(await reader.get('/api/explore/anatomy').query({building:monument.slug}).expect(200)).body;
  const photo=building.images.find(candidate=>candidate.storage_key===image.storage_key);
  assert.ok(photo?.approved);
  const point=photo.hotspots.find(candidate=>candidate.element_id===element.id);
  assert.ok(evidence.length);
  assert.deepEqual(evidence,point.evidence);
  assert.deepEqual([image.author,image.source_page_url,image.licence_url],[photo.author,photo.source_page_url,photo.licence_url]);
  for(const example of related){
   assert.notEqual(example.monument.slug,monument.slug);
   const relatedRecord=records.find(candidate=>candidate.slug===example.monument.slug);
   const relatedPhoto=relatedRecord.images.find(candidate=>candidate.storage_key===example.asset);
   assert.equal(relatedRecord.status,'published');
   assert.ok(relatedPhoto?.approved);
   assert.ok(relatedPhoto.hotspots.some(candidate=>candidate.element_id===element.id&&candidate.label===example.label));
   assert.ok(relatedRecord.citations.some(citation=>citation.target_kind==='element'&&citation.taxonomy_id===element.id));
  }
 }
 assert.ok(items.filter(item=>item.monument.site!=='Hampi').every(item=>item.related.some(example=>
  ['Belur','Halebidu'].includes(example.monument.site)&&example.monument.site!==item.monument.site
 )));
});
test('retiring the separate directory preserves ordinary catalogue alias search',async()=>{
 await reader.get('/api/name-resolver').expect(404);
 const search=async q=>(await reader.get('/api/buildings').query({q}).expect(200)).body.items;
 assert.ok((await search('Vittala Temple')).some(b=>b.slug==='vitthala-temple-hampi'));
 assert.deepEqual((await search('Virupaksha Temple')).map(b=>b.site).sort(),['Hampi','Pattadakal']);
});

test('heritage claim checker separates location and chronology and includes the supporting references',async()=>{
 const directory=(await reader.get('/api/heritage-claims/monuments').expect(200)).body.items;
 assert.equal(directory.length,150);
 assert.ok(directory.find(b=>b.slug==='vitthala-temple-hampi').aliases.includes('Vittala Temple'));
 const run=async input=>(await reader.post('/api/heritage-claims').send(input).expect(200).expect('Cache-Control','no-store')).body;
 const {checks,photos}=await run({monument:'vitthala-temple-hampi',location:'Belur, Karnataka',date:'around 1500 CE',photoKeys:['hampi-exterior','belur-exterior']});
 assert.deepEqual(checks.map(check=>[check.kind,check.status]),[['location','differs'],['date','compatible']]);
 assert.ok(checks[0].recorded.includes('Hampi'));
 assert.ok(checks[1].sources.some(citation=>citation.url.startsWith('https://')));
 assert.equal(photos[0].slug,'vitthala-temple-hampi');
 assert.ok(photos[0].author&&photos[0].licence_url);
 assert.deepEqual(photos.map(photo=>photo.storage_key),['hampi-exterior','belur-exterior']);
 const overlap=await run({monument:'dholavira-harappan-city',date:'1600–1400 BCE'});
 assert.equal(overlap.checks[0].status,'partial');
 const unclear=await run({monument:'vitthala-temple-hampi',location:'Somewhere else',date:'very old'});
 assert.deepEqual(unclear.checks.map(check=>check.status),['unresolved','unresolved']);
 const difference=await run({monument:'vitthala-temple-hampi',location:'Hampi, Karnataka',date:'900 CE'});
 assert.deepEqual(difference.checks.map(check=>check.status),['compatible','differs']);
 const unknownRecord=records.find(b=>b.status==='published'&&b.date_precision==='unknown');
 const unknownDate=await run({monument:unknownRecord.slug,date:'1200 CE'});
 assert.equal(unknownDate.checks[0].status,'unresolved');
 await reader.post('/api/heritage-claims').send({caption:'No supported fields'}).expect(400);
 await reader.post('/api/heritage-claims').send({photoKeys:['hampi-exterior'],location:'Hampi'}).expect(400);
 await reader.post('/api/heritage-claims').send({monument:'missing-monument',date:'1200 CE'}).expect(404);
 await reader.post('/api/heritage-claims').set('Sec-Fetch-Site','cross-site').send({photoKeys:['hampi-exterior']}).expect(403);
});

test('heritage claim checker only resolves public monuments and approved photographs',async()=>{
 const building=records.find(b=>b.slug==='vitthala-temple-hampi');
 const uri='/api/heritage-claims';
 await pool.query("UPDATE images SET approved=false WHERE building_id=$1 AND storage_key='hampi-exterior'",[building.id]);
 try{
  const photo=(await reader.post(uri).send({photoKeys:['hampi-exterior']}).expect(200)).body;
  assert.deepEqual(photo.photos,[]);
 } finally {
  await pool.query("UPDATE images SET approved=true WHERE building_id=$1 AND storage_key='hampi-exterior'",[building.id]);
 }
 await pool.query("UPDATE buildings SET status='archived' WHERE id=$1",[building.id]);
 try{
  const directory=(await reader.get('/api/heritage-claims/monuments').expect(200)).body.items;
  assert.ok(!directory.some(item=>item.slug===building.slug));
  await reader.post(uri).send({monument:building.slug}).expect(404);
  const photo=(await reader.post(uri).send({photoKeys:['hampi-exterior']}).expect(200)).body;
  assert.deepEqual(photo.photos,[]);
 } finally {
  await pool.query("UPDATE buildings SET status='published' WHERE id=$1",[building.id]);
 }
});
test('combined location, type, material and all-elements filters return the known match',async()=>{
 const b=records.find(x=>x.slug==='badami-cave-3');
 const query={sites:b.site_id,types:b.type_id,materials:b.materials.map(x=>x.id).join(','),elements:b.elements.map(x=>x.id).join(',')};
 const res=await reader.get('/api/buildings').query(query).expect(200);assert.deepEqual(res.body.items.map(x=>x.id),[b.id]);
 const missing=tax.materials.find(x=>!b.materials.some(y=>y.id===x.id));
 const negative=await reader.get('/api/buildings').query({...query,materials:[...b.materials.map(x=>x.id),missing.id].join(',')}).expect(200);assert.equal(negative.body.total,0);
});
test('alternate names, literal SQL-like input, pagination and invalid IDs',async()=>{
 const alias=await reader.get('/api/buildings').query({q:'Lokeshwara'}).expect(200);assert.ok(alias.body.items.some(x=>x.slug==='virupaksha-temple-pattadakal'));
 const injection=await reader.get('/api/buildings').query({q:"' OR 1=1 --"}).expect(200);assert.equal(injection.body.total,0);
 const page=await reader.get('/api/buildings?limit=2&page=2').expect(200);assert.equal(page.body.items.length,2);assert.equal(page.body.total,150);
 await reader.get('/api/buildings?materials=oops').expect(400);
});
test('comparison validates distinct published buildings and identifies intersections',async()=>{
 const a=records.find(x=>x.slug==='badami-cave-3'),b=records.find(x=>x.slug==='virupaksha-temple-pattadakal');
 const res=await reader.get(`/api/compare?ids=${a.id},${b.id}`).expect(200);assert.ok(res.body.shared.elements.some(x=>x.name==='Sculptural relief'));
 await reader.get(`/api/compare?ids=${a.id},${a.id}`).expect(400);
});
test('statistics count buildings rather than joined citation/media rows',async()=>{
 const res=await reader.get('/api/statistics').expect(200);assert.equal(res.body.buildings,150);assert.equal(res.body.site_count,123);assert.equal(res.body.types.reduce((a,x)=>a+x.count,0),150);
 assert.equal(res.body.elements.find(x=>x.name==='Mandapa').count,records.filter(b=>b.elements.some(e=>e.name==='Mandapa')).length);
});
test('foreign keys and date constraints reject bad data',async()=>{
 await assert.rejects(pool.query('INSERT INTO building_materials(building_id,material_id) VALUES($1,$2)',[records[0].id,999999]),e=>e.code==='23503');
 await assert.rejects(pool.query('UPDATE buildings SET year_from=2000,year_to=1000 WHERE id=$1',[records[0].id]),e=>e.code==='23514');
});
test('failed relationship update rolls back the building and all its associations',async()=>{
 const original=records.find(x=>x.slug==='badami-cave-3');const invalid={...original,name:'Should roll back',materials:[...original.materials,{id:999999,notes:''}]};
 await assert.rejects(saveBuilding(invalid,original.id),e=>e.code==='23503');
 const result=(await pool.query('SELECT name FROM buildings WHERE id=$1',[original.id])).rows[0];assert.equal(result.name,original.name);
 assert.equal((await pool.query('SELECT count(*)::int AS n FROM building_elements WHERE building_id=$1',[original.id])).rows[0].n,original.elements.length);
});
test('administrator login, CSRF, transactional editing, drafts and logout',async()=>{
 await reader.post('/api/admin/buildings').send({}).expect(401);
 const agent=request.agent(app);let session=(await agent.get('/api/auth/session').expect(200)).body;
 await agent.post('/api/auth/login').send({email:'tester@vastukala.local',password:'test-password-1234'}).expect(403);
 session=(await agent.post('/api/auth/login').set('X-CSRF-Token',session.csrf).send({email:'tester@vastukala.local',password:'test-password-1234'}).expect(200)).body;
 const copy={...records[0],name:'Test draft',slug:'test-draft',status:'draft'};
 const created=(await agent.post('/api/admin/buildings').set('X-CSRF-Token',session.csrf).send(copy).expect(201)).body;
 await reader.get('/api/buildings/test-draft').expect(404);
 copy.name='Updated draft';await agent.put(`/api/admin/buildings/${created.id}`).set('X-CSRF-Token',session.csrf).send(copy).expect(200);
 const updated=(await agent.get(`/api/admin/buildings/${created.id}`).expect(200)).body;assert.equal(updated.name,'Updated draft');
 const invalid={...copy,status:'published',images:[]};await agent.put(`/api/admin/buildings/${created.id}`).set('X-CSRF-Token',session.csrf).send(invalid).expect(400);
 await agent.put(`/api/admin/buildings/${created.id}`).set('X-CSRF-Token',session.csrf).send({...copy,status:'published'}).expect(200);
 await reader.get('/api/buildings/test-draft').expect(200);
 await agent.put(`/api/admin/buildings/${created.id}`).set('X-CSRF-Token',session.csrf).send({...copy,status:'archived'}).expect(200);
 await reader.get('/api/buildings/test-draft').expect(404);
 const visible=await reader.get('/api/buildings?q=Updated%20draft').expect(200);assert.equal(visible.body.total,0);
 await reader.get(`/api/compare?ids=${created.id},${records[1].id}`).expect(404);
 await agent.post('/api/auth/logout').set('X-CSRF-Token',session.csrf).send({}).expect(200);await agent.get('/api/admin/buildings').expect(401);
});
test('composite foreign key rejects an image targeting another building element',async()=>{
 const a=records.find(x=>x.slug==='badami-cave-3'),b=records.find(x=>x.slug==='durga-temple-aihole');
 const element=(await pool.query('SELECT id FROM building_elements WHERE building_id=$1 LIMIT 1',[b.id])).rows[0].id;
 await assert.rejects(pool.query('UPDATE images SET building_element_id=$1 WHERE building_id=$2',[element,a.id]),e=>e.code==='23503');
});
test('same-named monuments remain distinct by location and slug',async()=>{
 const res=await reader.get('/api/buildings?q=Virupaksha&limit=48').expect(200);
 const temples=res.body.items.filter(x=>x.name==='Virupaksha Temple');
 assert.deepEqual(temples.map(x=>x.site).sort(),['Hampi','Pattadakal']);
 assert.equal(new Set(temples.map(x=>x.slug)).size,2);
 const comparison=await reader.get(`/api/compare?ids=${temples.map(x=>x.id).join(',')}`).expect(200);
 assert.equal(comparison.body.buildings.length,2);
});

test('new monument associations support combined filters and cross-site comparison',async()=>{
 const sample=records.find(x=>x.slug==='mallikarjuna-temple-pattadakal');
 const res=await reader.get('/api/buildings').query({sites:sample.site_id,types:sample.type_id,materials:tax.materials.find(x=>x.name==='Sandstone').id,elements:tax.elements.find(x=>x.name==='Mandapa').id}).expect(200);
 assert.deepEqual(res.body.items.map(x=>x.slug).sort(),['jambulinga-temple-pattadakal','kadasiddheshvara-temple-pattadakal','mallikarjuna-temple-pattadakal','papanatha-temple-pattadakal']);
 const pair=['hoysaleswara-temple-halebidu','keshava-temple-somanathapura'].map(slug=>records.find(x=>x.slug===slug).id);
 const comparison=await reader.get(`/api/compare?ids=${pair.join(',')}`).expect(200);
 assert.ok(comparison.body.shared.materials.some(x=>x.name==='Chloritic schist'));
 assert.ok(comparison.body.shared.elements.some(x=>x.name==='Sculptural frieze'));
});

test('database rejects duplicate relationships, multiple covers and cross-building citations',async()=>{
 const a=records.find(x=>x.slug==='badami-cave-3'),b=records.find(x=>x.slug==='durga-temple-aihole');
 await assert.rejects(pool.query('INSERT INTO building_materials(building_id,material_id) VALUES($1,$2)',[a.id,a.materials[0].id]),e=>e.code==='23505');
 await assert.rejects(pool.query('UPDATE images SET is_cover=true WHERE building_id=$1',[a.id]),e=>e.code==='23505');
 const target=(await pool.query('SELECT id FROM building_elements WHERE building_id=$1 LIMIT 1',[b.id])).rows[0].id;
 await assert.rejects(pool.query('INSERT INTO citations(building_id,source_id,claim_topic,building_element_id) VALUES($1,$2,$3,$4)',[a.id,a.citations[0].source_id,'Invalid cross-building claim',target]),e=>e.code==='23503');
 assert.equal((await pool.query('SELECT count(*)::int AS n FROM images WHERE building_id=$1 AND is_cover',[a.id])).rows[0].n,1);
});

test('comparison explains shared spatial features and differences with per-building evidence',async()=>{
 const pair=['hoysaleswara-temple-halebidu','keshava-temple-somanathapura'].map(slug=>records.find(b=>b.slug===slug).id);
 const{body}=await reader.get(`/api/compare?ids=${pair.join(',')}`).expect(200);
 assert.ok(body.groups.find(g=>g.key==='layouts').items.some(x=>x.name==='Circumambulatory platform'));
 assert.ok(body.groups.every(g=>g.items.every(x=>x.sides.every(s=>s.evidence.length))));
 assert.ok(body.differences.elements[0].some(x=>x.name==='Twin-shrine plan'));
 assert.ok(body.differences.elements[1].some(x=>x.name==='Triple-shrine plan'));
 assert.match(body.caution,/does not mean absent/);assert.equal(body.chronology.overlap,false);
});

test('anatomy joins visible photographs, cited elements and other published monuments',async()=>{
 const{body}=await reader.get('/api/explore/anatomy?building=elephant-stables-hampi').expect(200);
 assert.equal(body.catalogue.length,150);
 const image=body.building.images.find(x=>x.hotspots.length);assert.equal(image.hotspots.length,2);
 for(const h of image.hotspots){assert.ok(h.element.name);assert.ok(h.evidence.length);assert.ok(h.related.every(x=>x.id!==body.building.id));assert.ok(h.x>=0&&h.x<=100);}
 assert.ok(image.hotspots.find(x=>x.element.name==='Arch').related.length);
 const cave=await reader.get('/api/explore/anatomy?building=badami-cave-2').expect(200);assert.ok(cave.body.building.images.some(x=>!x.hotspots.length));
 await reader.get('/api/explore/anatomy?building=not-a-monument').expect(404);
});

test('timeline uses overlapping building-date ranges and keeps undated records separate',async()=>{
 const all=(await reader.get('/api/explore/time').expect(200)).body;assert.equal(all.dated.length,142);assert.equal(all.undated.length,8);
 assert.ok(all.undated.every(x=>x.year_from===null||x.year_to===null));assert.match(all.note,/do not establish/);
 const feature=tax.elements.find(x=>x.name==='Sculptural frieze');
 const window=(await reader.get('/api/explore/time').query({element:feature.id,from:1200,to:1300}).expect(200)).body;
 assert.deepEqual(window.dated.map(x=>x.slug),['keshava-temple-somanathapura']);assert.ok(window.dated[0].feature_evidence.length);assert.ok(window.dated[0].date_evidence.length);
 await reader.get('/api/explore/time?from=1500&to=1000').expect(400);
 await reader.get('/api/explore/time?element=oops').expect(400);
 await reader.get('/api/explore/time?element=999999').expect(404);
});

test('hotspot edits require valid coordinates, building elements and specific evidence',async()=>{
 const original=records.find(x=>x.slug==='badami-cave-2');
 const invalid=structuredClone(original);invalid.images.find(x=>x.hotspots.length).hotspots[0].x=101;
 await assert.rejects(saveBuilding(invalid,original.id),/100/);
 const wrong=structuredClone(original);wrong.images.find(x=>x.hotspots.length).hotspots[0].element_id=tax.elements.find(x=>x.name==='Inscription').id;
 await assert.rejects(saveBuilding(wrong,original.id),/Hotspot element/);
 const uncited=structuredClone(original);uncited.citations=uncited.citations.filter(c=>c.target_kind!=='element');
 await assert.rejects(saveBuilding(uncited,original.id),/citation/);
});

test('ordinary saves preserve hotspots, explicit removal persists across reseeding',async()=>{
 const {getBuilding}=await import('../server/catalogue.mjs');const original=await getBuilding('badami-cave-2',{admin:true});
 const previous=original.images.flatMap(x=>x.hotspots);assert.equal(previous.length,1);
 const legacy={...original,images:original.images.map(({hotspots,...im})=>im)};
 await saveBuilding(legacy,original.id);
 const saved=await getBuilding(original.slug,{admin:true});assert.deepEqual(saved.images.flatMap(x=>x.hotspots),previous);
 await saveBuilding({...saved,images:saved.images.map(im=>({...im,hotspots:[]}))},original.id);
 await(await import('../scripts/seed.mjs')).seed();
 assert.equal((await getBuilding(original.slug,{admin:true})).images.flatMap(x=>x.hotspots).length,0);
 await saveBuilding(original,original.id);
});

test('hotspot foreign keys and public visibility hold for unapproved photos and archived buildings',async()=>{
 const a=records.find(x=>x.slug==='badami-cave-2'),b=records.find(x=>x.slug==='queens-bath-hampi');
 await assert.rejects(pool.query('INSERT INTO hotspots(building_id,storage_key,element_id,label,x,y) VALUES($1,$2,$3,$4,50,50)',[a.id,b.images[0].storage_key,a.elements[0].id,'Wrong image']),e=>e.code==='23503');
 await pool.query("UPDATE images SET approved=false WHERE building_id=$1 AND storage_key='badami-cave-2-relief'",[a.id]);
 let res=(await reader.get('/api/explore/anatomy?building=badami-cave-2').expect(200)).body;
 assert.equal(res.building.images.flatMap(x=>x.hotspots).length,0);assert.ok(!res.catalogue.some(x=>x.id===a.id));
 await pool.query('UPDATE images SET approved=true WHERE building_id=$1',[a.id]);
 await pool.query("UPDATE buildings SET status='archived' WHERE id=$1",[a.id]);
 await reader.get('/api/explore/anatomy?building=badami-cave-2').expect(404);
 res=(await reader.get('/api/explore/time').expect(200)).body;assert.ok(!res.dated.some(x=>x.id===a.id));
 await pool.query("UPDATE buildings SET status='published' WHERE id=$1",[a.id]);
});

test('SQL calendar dates survive JSON backup round trips without timezone shifts',async()=>{
 const source=(await pool.query('SELECT id,accessed_on FROM sources ORDER BY id LIMIT 1')).rows[0];
 assert.match(source.accessed_on,/^\d{4}-\d{2}-\d{2}$/);
 const json=JSON.parse(JSON.stringify(source));
 const restored=(await pool.query('SELECT $1::date AS accessed_on',[json.accessed_on])).rows[0];
 assert.equal(restored.accessed_on,source.accessed_on);
});
test('a visitor can plan from every published place and monument',async()=>{
 const {itinerary,distanceKm,nearbyAttractions}=await import('../shared/travel.mjs');
 const sights=JSON.parse(await readFile('client/src/nearby-attractions.json','utf8'));
 const hotels=JSON.parse(await readFile('client/src/nearby-stays.json','utf8'));
 await request(app).get('/api/travel').expect(401);
 const {body}=await reader.get('/api/travel').expect(200).expect('Cache-Control',/no-store/);
 const {records:places}=mapLocations(body);
 assert.equal(places.length,150);
 assert.equal(new Set(places.map(b=>b.site_id)).size,123);
 for(const b of places){
  assert.ok(b.position&&b.details.length&&b.image&&b.summary,b.slug);
  const extras=nearbyAttractions(b,sights);
  assert.ok(extras.length,b.slug);
  assert.ok(extras.every(p=>p.km<=60&&p.name&&p.kind&&/^(node|way|relation)\/\d+$/.test(p.ref)),b.slug);
  const shared=itinerary(places,b,[extras[0].slug,b.slug].join(','),extras);
  assert.deepEqual(shared.stops.map(p=>p.id),[extras[0].id,b.id]);
  const plan=itinerary(places,b,null);
  assert.equal(plan.stops[0].id,b.id);
  assert.equal(plan.stops.length,places.filter(p=>p.site_id===b.site_id).length);
  assert.ok(plan.nearby.every(p=>p.km<=60&&p.site_id!==b.site_id));
  assert.ok(hotels[b.slug]?.length,b.slug);
  for(const h of hotels[b.slug]){
   assert.ok(h.name&&h.ref&&distanceKm(b.position,[h.lat,h.lon])<=55,b.slug);
  }
 }
});

test('every published monument has a Google Maps destination and belongs to its recorded pin',async()=>{
 const {items}=(await reader.get('/api/buildings?limit=200').expect(200)).body;
 const {groups}=mapLocations(items);
 assert.equal(items.length,150);
 assert.deepEqual(new Set(groups.flatMap(group=>group.items.map(b=>b.id))), new Set(items.map(b=>b.id)));
 for(const group of groups){
  const url=new URL(group.mapsUrl);
  assert.equal(url.origin+url.pathname,'https://www.google.com/maps/search/');
  assert.equal(url.searchParams.get('api'),'1');
  for(const b of group.items){
   const hasPoint=b.latitude!=null && b.longitude!=null;
   const expected=hasPoint?[+b.latitude,+b.longitude]:[+b.map_latitude,+b.map_longitude];
   assert.deepEqual(group.point,expected,b.slug);
   assert.equal(url.searchParams.get('query'),expected.join(','),b.slug);
   assert.equal(new URL(b.mapsUrl).searchParams.get('query'),hasPoint?expected.join(','):[b.name,b.site,b.state,'India'].join(', '),b.slug);
  }
 }
});

test('map coverage and sourced life events preserve the catalogue',async()=>{const res=await reader.get('/api/buildings?limit=200').expect(200);assert.equal(res.body.total,150);assert.ok(res.body.items.every(b=>b.map_latitude!==null&&b.map_longitude!==null&&b.map_source_url));const b=res.body.items.find(b=>b.slug==='chennakeshava-temple-belur');const events=await reader.get(`/api/buildings/${b.slug}/events`).expect(200);assert.ok(events.body.some(e=>e.kind==='restoration'&&e.year_from===2023&&e.url));assert.ok(events.body.every(e=>e.year_from<=e.year_to&&e.source_title));await reader.get('/api/buildings/no-such-building/events').expect(404);});
test('life events require authentication, CSRF, valid sources and ordered dates',async()=>{const b=records[0];const event={kind:'addition',title:'Temporary test event',year_from:1200,year_to:1210,precision:'range',source_id:tax.sources[0].id,description:'Test only',locator:'test'};await reader.post(`/api/admin/buildings/${b.id}/events`).send(event).expect(401);const agent=request.agent(app);let s=(await agent.get('/api/auth/session')).body;s=(await agent.post('/api/auth/login').set('X-CSRF-Token',s.csrf).send({email:'tester@vastukala.local',password:'test-password-1234'}).expect(200)).body;const path=`/api/admin/buildings/${b.id}/events`;await agent.post(path).send(event).expect(403);await agent.post(path).set('X-CSRF-Token',s.csrf).send({...event,year_to:1100}).expect(400);await agent.post(path).set('X-CSRF-Token',s.csrf).send({...event,source_id:2147483647}).expect(400);const r=await agent.post(path).set('X-CSRF-Token',s.csrf).send(event).expect(201);await agent.put(`${path}/${r.body.id}`).set('X-CSRF-Token',s.csrf).send({...event,title:'Edited event'}).expect(200);await agent.delete(`/api/admin/buildings/${records[1].id}/events/${r.body.id}`).set('X-CSRF-Token',s.csrf).expect(404);await agent.delete(`${path}/${r.body.id}`).set('X-CSRF-Token',s.csrf).expect(200);});

test('India expansion publishes 150 monuments in 35 states/UTs with reusable images',async()=>{
 const res=await reader.get('/api/buildings?limit=200').expect(200);assert.equal(res.body.total,150);assert.equal(res.body.items.length,150);assert.equal(new Set(res.body.items.map(b=>b.slug)).size,150);assert.equal(new Set(res.body.items.map(b=>b.state)).size,35);
 const india=JSON.parse(await readFile('research/india.json','utf8'));const slugs=new Set(india.buildings.map(b=>b.slug));const added=res.body.items.filter(b=>slugs.has(b.slug));assert.equal(added.length,30);assert.ok(added.every(b=>b.images.length>=1&&b.images.some(i=>i.is_cover&&i.approved)&&b.citations.length>=3));
 assert.ok(added.every(b=>b.images.every(i=>i.author&&i.licence_url&&i.source_page_url&&i.width>=1500)));
 const states=(await reader.get('/api/taxonomy').expect(200)).body.states;assert.equal(states.length,36);assert.equal(states.reduce((sum,s)=>sum+s.count,0),150);assert.equal(states.find(s=>s.name==='Delhi').kind,'union territory');assert.equal(states.find(s=>s.name==='Karnataka').count,32);
});
test('state filters combine with location, type and aliases across the expanded catalogue',async()=>{
 const k=await reader.get('/api/buildings?states=Karnataka&limit=200').expect(200);assert.equal(k.body.total,32);assert.ok(k.body.items.every(b=>b.state==='Karnataka'));
 const up=await reader.get('/api/buildings').query({states:'Uttar Pradesh',q:'Taj Mahal'}).expect(200);assert.equal(up.body.total,1);assert.equal(up.body.items[0].slug,'taj-mahal-agra');
 const two=await reader.get('/api/buildings').query({states:'Delhi,Tamil Nadu',limit:200}).expect(200);assert.equal(two.body.total,15);assert.ok(two.body.items.every(b=>['Delhi','Tamil Nadu'].includes(b.state)));
 assert.equal((await reader.get('/api/buildings?states=Karnataka&q=Taj').expect(200)).body.total,0);
 assert.equal((await reader.get('/api/buildings?states=Punjab&q=Golden').expect(200)).body.items[0].slug,'harmandir-sahib-amritsar');
 await reader.get('/api/buildings').query({states:"Delhi' OR 1=1"}).expect(400);
 await assert.rejects(pool.query("INSERT INTO sites(name,slug,locality,district,state) VALUES('Invalid state test','invalid-state-test','Test','Test','Atlantis')"),e=>e.code==='23503');
});
test('every monument participates in catalogue, map, gallery, anatomy, life stories and comparison',async()=>{
 const catalogue=(await reader.get('/api/buildings?limit=200').expect(200)).body.items;
 const timeline=(await reader.get('/api/explore/time').expect(200)).body;
 assert.deepEqual(new Set([...timeline.dated,...timeline.undated].map(b=>b.slug)),new Set(catalogue.map(b=>b.slug)));
 const {buildings}=JSON.parse(await readFile('research/india-100.json','utf8'));
 const newSlugs=new Set(buildings.map(b=>b.slug));
 const photos=new Set();
 for(const [index,record] of catalogue.entries()){
  const {slug,id}=record;
  assert.ok(record.latitude!=null||record.map_latitude!=null,slug);
  assert.ok(record.longitude!=null||record.map_longitude!=null,slug);
  assert.ok(record.map_source_url,slug);
  const detail=(await reader.get(`/api/buildings/${slug}`).expect(200)).body;
  assert.equal(detail.id,id,slug);
  assert.ok(detail.citations.length&&detail.images.some(i=>i.is_cover&&i.approved),slug);
  for(const image of detail.images){
   assert.ok(image.approved&&image.author&&image.licence_url&&image.source_page_url,slug);
   photos.add(image.storage_key);
  }
  const anatomy=(await reader.get('/api/explore/anatomy').query({building:slug}).expect(200)).body;
  assert.equal(anatomy.catalogue.length,catalogue.length,slug);
  assert.ok(anatomy.building.images.some(i=>i.hotspots.some(h=>h.element&&h.evidence.length)),slug);
  const events=(await reader.get(`/api/buildings/${slug}/events`).expect(200)).body;
  assert.ok(events.every(e=>e.url&&e.source_title&&e.year_from<=e.year_to),slug);
  if(newSlugs.has(slug)){
   assert.ok(events.length>0&&detail.images.find(i=>i.is_cover).width>=1500,slug);
  }
  const peer=catalogue[(index+1)%catalogue.length];
  const pair=(await reader.get('/api/compare').query({ids:`${id},${peer.id}`}).expect(200)).body;
  assert.deepEqual(pair.buildings.map(b=>b.slug),[slug,peer.slug]);
 }
 assert.ok(photos.size>=catalogue.length);
 const manifest=JSON.parse(await readFile('research/media-manifest.json','utf8'));
 for(const image of manifest.filter(item=>item.approved&&item.key.startsWith('gallery-'))){
  assert.ok(photos.has(image.storage_key),`Supplemental photograph missing from public gallery: ${image.key}`);
 }
 for(const key of photos){
  await Promise.all([480,960,1600,2400].map(width=>
   reader.head(`/media/${key}-${width}.webp`).expect(200).expect('Content-Type',/image\/webp/)
  ));
 }
 const gol=records.find(b=>b.slug==='gol-gumbaz-vijayapura');
 const qutb=records.find(b=>b.slug==='qutb-shahi-tombs');
 const comparison=(await reader.get('/api/compare').query({ids:`${gol.id},${qutb.id}`}).expect(200)).body;
 assert.ok(comparison.shared.elements.some(e=>e.name==='Dome'));
 const harappan=(await reader.get('/api/explore/time?from=-3000&to=-1500').expect(200)).body;
 assert.ok(harappan.dated.some(b=>b.slug==='dholavira-harappan-city'));
});
test('new monuments participate in cited comparison, anatomy, events and BCE chronology',async()=>{
 const taj=records.find(b=>b.slug==='taj-mahal-agra'),humayun=records.find(b=>b.slug==='humayuns-tomb-delhi');
 const c=(await reader.get(`/api/compare?ids=${taj.id},${humayun.id}`).expect(200)).body;assert.ok(c.shared.elements.some(e=>e.name==='Dome'));assert.ok(c.groups.some(g=>g.items.some(e=>e.sides.every(side=>side.evidence.length))));
 const anatomy=(await reader.get('/api/explore/anatomy?building=taj-mahal-agra').expect(200)).body;const newSlugs=new Set(JSON.parse(await readFile('research/india.json','utf8')).buildings.map(b=>b.slug));assert.equal(anatomy.catalogue.filter(b=>newSlugs.has(b.slug)).length,30);assert.ok(anatomy.building.images.some(im=>im.hotspots.some(h=>h.evidence.length&&h.element.name)));
 for(const b of JSON.parse(await readFile('research/india.json','utf8')).buildings){const ev=(await reader.get(`/api/buildings/${b.slug}/events`).expect(200)).body;assert.ok(ev.length>0,`No sourced event: ${b.slug}`);assert.ok(ev.every(e=>e.url&&e.source_title));}
 const ancient=(await reader.get('/api/explore/time?from=-500&to=-1').expect(200)).body;assert.ok(ancient.dated.some(b=>b.slug==='great-stupa-sanchi'));assert.equal(ancient.dated.some(b=>b.slug==='taj-mahal-agra'),false);
 await reader.get('/api/explore/time?from=0&to=100').expect(400);
 await assert.rejects(pool.query('UPDATE buildings SET year_from=0 WHERE id=$1',[taj.id]),e=>e.code==='23514');
});

test('empire profiles expose sourced relationships, accurate distinct counts and synchronized catalogue filters',async()=>{
 const directory=(await reader.get('/api/empires').expect(200)).body;
 assert.equal(directory.length,57);
 const taxonomy=(await reader.get('/api/taxonomy').expect(200)).body;
 assert.equal(taxonomy.empires.length,57);
 for(const e of directory){
  const detail=(await reader.get('/api/empires/'+e.slug).expect(200)).body;
  assert.ok(detail.sources.length&&detail.history&&detail.monuments.length,e.slug);
  assert.equal(new Set(detail.monuments.map(r=>r.building_id)).size,e.monument_count);
  assert.ok(detail.monuments.every(r=>r.evidence&&r.url&&r.source_title&&r.cover_key));
  const filtered=(await reader.get('/api/buildings').query({empires:e.id,limit:200}).expect(200)).body;
  assert.equal(filtered.total,e.monument_count,e.slug);
  assert.deepEqual(new Set(filtered.items.map(b=>b.id)),new Set(detail.monuments.map(r=>r.building_id)));
 }
 const maratha=directory.find(e=>e.slug==='maratha');
 const tn=(await reader.get('/api/buildings').query({empires:maratha.id,states:'Tamil Nadu',limit:200}).expect(200)).body;
 assert.deepEqual(tn.items.map(b=>b.slug),['gingee-fort']);
 await reader.get('/api/buildings?empires=1%20OR%201=1').expect(400);
 await reader.get('/api/empires/nonexistent').expect(404);
 const unakoti=(await reader.get('/api/buildings/unakoti-reliefs').expect(200)).body;
 assert.equal(unakoti.empires.length,0,'Pre-Manikya reliefs must not be assigned Manikya construction');
});

test('historical association editing enforces authentication, CSRF, source references, unique claims and ordered dates',async()=>{
 const profile=(await reader.get('/api/empires/mughal').expect(200)).body;
 const b=records.find(b=>b.slug==='taj-mahal-agra');
 const input={building_id:b.id,empire_id:profile.id,relationship:'restoration',evidence:'Temporary regression claim, not historical content',source_id:tax.sources[0].id,locator:'test only',year_from:1700,year_to:1701};
 await reader.post('/api/admin/empire-associations').send(input).expect(401);
 const agent=request.agent(app);let session=(await agent.get('/api/auth/session')).body;
 session=(await agent.post('/api/auth/login').set('X-CSRF-Token',session.csrf).send({email:'tester@vastukala.local',password:'test-password-1234'}).expect(200)).body;
 const auth=()=>agent.post('/api/admin/empire-associations').set('X-CSRF-Token',session.csrf);
 await agent.post('/api/admin/empire-associations').send(input).expect(403);
 await auth().send({...input,year_from:0}).expect(400);
 await auth().send({...input,year_to:1500}).expect(400);
 await auth().send({...input,source_id:2147483647}).expect(400);
 const made=(await auth().send(input).expect(201)).body;
 try{
  await auth().send(input).expect(409);
  await agent.put('/api/admin/empire-associations/'+made.id).set('X-CSRF-Token',session.csrf).send({...input,evidence:'Updated regression claim'}).expect(200);
  const detail=(await reader.get('/api/buildings/'+b.slug).expect(200)).body;
  assert.ok(detail.empires.some(e=>e.id===made.id&&e.evidence==='Updated regression claim'));
 }finally{await agent.delete('/api/admin/empire-associations/'+made.id).set('X-CSRF-Token',session.csrf).expect(200);}
 const payload=Object.fromEntries(['slug','name','kind','region','year_from','year_to','date_label','summary','history','architectural_notes'].map(k=>[k,profile[k]]));
 payload.sources=profile.sources.map(s=>({source_id:s.source_id,topic:s.topic,locator:s.locator}));
 await agent.put('/api/admin/empires/'+profile.id).set('X-CSRF-Token',session.csrf).send({...payload,sources:[]}).expect(400);
 const before=JSON.stringify((await reader.get('/api/empires/mughal').expect(200)).body);
 await agent.put('/api/admin/empires/'+profile.id).set('X-CSRF-Token',session.csrf).send({...payload,name:'Must roll back',sources:[{source_id:2147483647,topic:'Invalid source',locator:''}]}).expect(400);
 assert.equal(JSON.stringify((await reader.get('/api/empires/mughal').expect(200)).body),before);
});

test('new fifty-monument batch retains unknown chronology and links every reviewed photograph and hotspot',async()=>{
 const batch=JSON.parse(await readFile('research/india-150.json','utf8'));
 assert.equal(batch.buildings.length,50);
 for(const b of batch.buildings){
  const actual=(await reader.get('/api/buildings/'+b.slug).expect(200)).body;
  assert.equal(actual.name,b.name);assert.equal(actual.year_from,b.year_from);assert.equal(actual.year_to,b.year_to);
  assert.ok(actual.citations.length&&actual.materials.length&&actual.elements.length&&actual.styles.length);
  assert.ok(actual.images.some(i=>i.hotspots.length),b.slug);
  const events=(await reader.get('/api/buildings/'+b.slug+'/events').expect(200)).body;
  if(b.year_from===null)assert.ok(events.every(e=>e.kind!=='construction'),b.slug);
  else assert.ok(events.length,b.slug);
 }
 const schema=(await reader.get('/api/lab/schema').expect(200)).body;
 assert.ok(['empires','building_empires','empire_sources'].every(name=>schema.tables.some(t=>t.name===name)));
 const lab=(await reader.post('/api/lab/query').send({template:'empires',params:{state:'Tripura'}}).expect(200)).body;
 assert.equal(lab.rows.length,2);assert.ok(lab.rows.every(r=>r.source&&r.url&&r.relationship==='construction'));
});

test('historical discovery links preserve state and relationship on the same cited connection',async()=>{
 const maratha=(await reader.get('/api/empires/maratha').expect(200)).body;
 const cases=[['Maharashtra','addition','raigad-fort'],['Maharashtra','construction','sindhudurg-fort'],['Tamil Nadu','historical_context','gingee-fort']];
 for(const [state,relationship,slug] of cases){
  const query=historicalQuery(maratha.id,state,relationship);
  const response=(await reader.get('/api/buildings?limit=200&'+query).expect(200)).body;
  assert.deepEqual(response.items.map(b=>b.slug),[slug]);assert.equal(response.total,1);
 }
 const mughal=(await reader.get('/api/empires/mughal').expect(200)).body;
 const taj=records.find(b=>b.slug==='taj-mahal-agra');
 const temporary=(await pool.query("INSERT INTO building_empires(building_id,empire_id,relationship,evidence,source_id) VALUES($1,$2,'addition','Disposable regression claim',$3) RETURNING id",[taj.id,maratha.id,tax.sources[0].id])).rows[0];
 try{
  const response=(await reader.get('/api/buildings').query({empires:mughal.id,relationship:'addition',limit:200}).expect(200)).body;
  assert.ok(!response.items.some(b=>b.id===taj.id),'A claim for another polity must not satisfy this relationship filter');
 }finally{await pool.query('DELETE FROM building_empires WHERE id=$1',[temporary.id]);}
 await reader.get('/api/buildings?relationship=not-a-relationship').expect(400);
});

test('timeline and event endpoints use bounded query counts while preserving public visibility',async()=>{
 const originalQuery=pool.query;let calls=0;
 pool.query=function(...args){if(!/\b(sessions|visitor_accounts)\b/i.test(args[0]?.text??args[0]))calls++;return originalQuery.apply(this,args);};
 try{
  const timeline=(await reader.get('/api/explore/time').expect(200)).body;
  assert.equal(timeline.dated.length+timeline.undated.length,150);
  assert.ok(calls<=12,`Timeline must batch its records; observed ${calls} queries`);
  calls=0;
  const events=(await reader.get('/api/buildings/raigad-fort/events').expect(200)).body;
  assert.ok(events.length);assert.ok(calls<=2,`Events must not hydrate an entire monument; observed ${calls} queries`);
 }finally{pool.query=originalQuery;}
 const hidden=(await pool.query("INSERT INTO buildings(site_id,type_id,name,slug,status) VALUES($1,$2,'Hidden events test','hidden-events-test','draft') RETURNING id",[tax.sites[0].id,tax.building_types[0].id])).rows[0];
 try{await reader.get('/api/buildings/hidden-events-test/events').expect(404);}
 finally{await pool.query('DELETE FROM buildings WHERE id=$1',[hidden.id]);}
});

test('linked interviews have mapped sites even before Living Memory is activated',async()=>{
 await pool.query('ALTER TABLE oral_histories RENAME TO inactive_histories');
 try{
  const {body}=await reader.get('/api/memories').expect(200);
  assert.equal(body.ready,false);
  await reader.post('/api/memories').send({}).expect(503);
  const {items}=(await reader.get('/api/memories/places').expect(200)).body;
  assert.ok(items.every(place=>place.count===0));
  assert.equal(new Set(interviews.map(item=>item.url)).size,5);
  for(const item of interviews){
   const place=items.find(place=>place.slug===item.site);
   assert.ok(place?.map_latitude && place?.map_longitude,item.site);
   assert.equal(new URL(item.url).origin,'https://www.sahapedia.org');
   assert.ok(item.title && item.speaker);
  }
  assert.equal((await reader.get('/api/memories')).body.ready,false);
 }finally{
  await pool.query('ALTER TABLE inactive_histories RENAME TO oral_histories');
 }
});

test('oral histories require consent, a valid public place and separate recording permission',async()=>{
 const agent=await signedReader();
 const {csrf}=(await agent.get('/api/auth/session')).body;
 const story={title:'Test interview',site:'hampi',language:'en',speaker:'Anonymous',role:'Resident',
  transcript:'Temporary transcript for the isolated test database.',consent:true,translations:{},voiceConsent:false};
 const post=patch=>agent.post('/api/memories').set('X-CSRF-Token',csrf).send({...story,...patch});
 await agent.post('/api/memories').send(story).expect(403);
 for(const patch of [{site:'unknown'},{consent:false},{speaker:''},{language:'xyz'},{translations:{en:'Overwrite'}},
  {published:true},{voice:'AAE='},{voiceConsent:true},{voiceConsent:true,voice:'AA=='}])await post(patch).expect(400);
 await agent.get('/api/admin/memories').expect(401);
 await agent.post('/api/admin/memories/initialize').expect(401);
 await agent.get('/api/lab/tables/oral_histories').expect(400);
 await agent.get('/api/memories?status=pending').expect(200).expect(({body})=>assert.deepEqual(body.items,[]));
 const {receipt}=(await post({}).expect(201)).body;
 await agent.post('/api/memories/withdraw').set('X-CSRF-Token',csrf).send({receipt}).expect(200);
});

test('the full 40-second recording fits the API and an extra sample is rejected',async()=>{
 const agent=await signedReader();
 const {csrf}=(await agent.get('/api/auth/session')).body;
 const post=bytes=>agent.post('/api/memories').set('X-CSRF-Token',csrf).send({
  site:'hampi',title:'Temporary test',role:'Historian',speaker:'Anonymous',language:'kn',
  transcript:'Temporary text for an audio duration test.',translations:{},
  voice:Buffer.alloc(bytes).toString('base64'),consent:true,voiceConsent:true
 });
 await post(maxVoiceBytes+2).expect(400);
 const {receipt}=(await post(maxVoiceBytes).expect(201)).body;
 await agent.post('/api/memories/withdraw').set('X-CSRF-Token',csrf).send({receipt}).expect(200);
});

test('moderation protects recordings, preserves original text and allows complete withdrawal',async()=>{
 const agent=await signedReader();
 let {csrf}=(await agent.get('/api/auth/session')).body;
 const sample=Buffer.alloc(32000,2);
 const transcript='Test only. This recording and text should remain private until review.';
 const {receipt}=(await agent.post('/api/memories').set('X-CSRF-Token',csrf).send({
  site:'badami',title:'Temporary test',role:'Artisan',speaker:'Anonymous',transcript,language:'en',
  translations:{},voice:sample.toString('base64'),consent:true,voiceConsent:true
 }).expect(201)).body;
 assert.match(receipt,/^[a-f0-9]{48}$/);
 const place=async()=> (await agent.get('/api/memories/places')).body.items.find(row=>row.slug==='badami');
 assert.equal((await place()).count,0);
 assert.deepEqual((await agent.get('/api/memories')).body.items,[]);
 const auth=await agent.post('/api/auth/login').set('X-CSRF-Token',csrf).send({email:'tester@vastukala.local',password:'test-password-1234'}).expect(200);
 csrf=auth.body.csrf;
 await agent.post('/api/admin/memories/initialize').expect(403);
 await agent.post('/api/admin/memories/initialize').set('X-CSRF-Token',csrf).expect(200);
 const [memory]=(await agent.get('/api/admin/memories').expect(200)).body.items;
 assert.equal(memory.transcript,transcript);
 assert.ok(memory.recorded && !memory.withdrawal_hash);
 const url='/api/memories/'+memory.id+'/audio',manage='/api/admin/memories/'+memory.id;
 await reader.get(url).expect(404);
 await reader.get(manage+'/audio').expect(401);
 await agent.get(manage+'/audio').expect(200).expect('Content-Type',/audio\/wav/);
 const moderation={publish:true,translations:{kn:'ಪರೀಕ್ಷೆ'},revision:1};
 await agent.put(manage).send(moderation).expect(403);
 const moderate=patch=>agent.put(manage).set('X-CSRF-Token',csrf).send({...moderation,...patch});
 await moderate({transcript:'Changed'}).expect(400);
 await moderate({translations:{en:'Overwrite original'}}).expect(409);
 await moderate({translations:{kn:'1',ta:'2',hi:'3',bho:'4'}}).expect(400);
 await moderate({}).expect(200);
 await moderate({}).expect(409);
 assert.equal((await place()).count,1);
 const [entry]=(await reader.get('/api/memories?site=badami&language=kn').expect(200)).body.items;
 assert.equal(entry.transcript,transcript);
 assert.equal(entry.translations.kn,'ಪರೀಕ್ಷೆ');
 for(const key of ['voice','consent_at','revision','withdrawal_hash'])assert.ok(!(key in entry));
 assert.deepEqual((await agent.get('/api/memories?site=hampi')).body.items,[]);
 const wav=await reader.get(url).set('Range','bytes=0-43').buffer(true)
  .parse((res,cb)=>{const chunks=[];res.on('data',chunk=>chunks.push(chunk));res.on('end',()=>cb(null,Buffer.concat(chunks)));})
  .expect(206).expect('Cache-Control',/no-store/).expect('Content-Range','bytes 0-43/32044');
 assert.equal(wav.body.toString('ascii',0,4),'RIFF');
 assert.equal(wav.body.readUInt32LE(40),32000);
 await moderate({revision:2,publish:false}).expect(200);
 await reader.get(url).expect(404);
 await moderate({revision:3}).expect(200);
 await agent.post('/api/memories/withdraw').set('X-CSRF-Token',csrf).send({receipt:'0'.repeat(48)}).expect(404);
 await agent.post('/api/memories/withdraw').set('X-CSRF-Token',csrf).send({receipt}).expect(200);
 await reader.get(url).expect(404);
 assert.equal((await place()).count,0);
 assert.deepEqual((await agent.get('/api/admin/memories?status=published')).body.items,[]);
});

test('condition photographs require consent, safe decoding, CSRF and moderation before publication',async()=>{
 const sharp=(await import('sharp')).default;
 const original=await sharp('client/public/changes/taj-feb.webp').withMetadata().jpeg().toBuffer();
 const body={slug:'taj-mahal-agra',viewpoint:'minarets',date:'2016-02-17',author:'Test photographer',
   note:'Test observation of scaffolding',image:original.toString('base64'),consent:true};
 const visitor=await signedReader(), staff=await signedReader();
 const url='/api/condition-photos', adminUrl='/api/admin/condition-photos';
 const userToken=(await visitor.get('/api/auth/session')).body.csrf;
 const submit=diff=>visitor.post(url).set('X-CSRF-Token',userToken).send({...body,...diff});
 await visitor.post(url).send(body).expect(403);
 await visitor.get(adminUrl).expect(401);
 await visitor.post(adminUrl+'/initialize').set('X-CSRF-Token',userToken).expect(401);
 for(const diff of [{consent:false},{image:'AAAA'},{image:'/9j/AAAA'},{date:'2099-01-01'},{slug:'unknown-monument'}])
   await submit(diff).expect(400);
 const token=(await staff.get('/api/auth/session')).body.csrf;
 const {csrf}=(await staff.post('/api/auth/login').set('X-CSRF-Token',token)
   .send({email:'tester@vastukala.local',password:'test-password-1234'}).expect(200)).body;
 await staff.post(adminUrl+'/initialize').set('X-CSRF-Token',csrf).send({}).expect(200);
 const {receipt}=(await submit({}).expect(201)).body;
 const pending=(await staff.get(adminUrl).expect(200)).body.items[0];
 const item='/'+pending.id;
 const edit=payload=>staff.put(adminUrl+item).set('X-CSRF-Token',csrf).send(payload);
 assert.equal((await visitor.get(url)).body.items.length,0);
 await visitor.get(url+item+'/image').expect(404);
 const clean=(await staff.get(adminUrl+item+'/image').expect(200)).body;
 assert.equal((await sharp(clean).metadata()).exif,undefined);
 const approval={revision:1,publish:true,review:'Source checked for this test.'};
 await edit({...approval,review:''}).expect(400);
 await edit(approval).expect(200);
 await edit(approval).expect(409);
 assert.equal((await visitor.get(url+'?slug=agra-fort')).body.items.length,0);
 const listing=(await visitor.get(url+'?slug=taj-mahal-agra&viewpoint=minarets')).body.items;
 assert.equal(listing[0].date,body.date);
 assert.equal(listing[0].withdrawal_hash,undefined);
 await visitor.get(url+item+'/image').expect(200).expect('Content-Type',/image\/jpeg/);
 await edit({...approval,publish:false,revision:2}).expect(200);
 await visitor.get(url+item+'/image').expect(404);
 await edit({...approval,revision:3}).expect(200);
 const withdraw=()=>visitor.post(url+'/withdraw').set('X-CSRF-Token',userToken).send({receipt});
 await withdraw().expect(200);
 await withdraw().expect(404);
 await staff.get(adminUrl+item+'/image').expect(404);
});

async function startVisitor(instance=app){
 const agent=request.agent(instance);
 const passive=await agent.get('/api/account/session').expect(200).expect('Cache-Control',/no-store/);
 assert.equal(passive.headers['set-cookie'],undefined);
 const {body:initial}=await agent.get('/api/account/session?start=1').expect(200);
 assert.ok(initial.ready && initial.csrf);
 let csrf=initial.csrf;
 async function send(method,path,body,status=200){
  const result=await agent[method]('/api/account/'+path).set('X-CSRF-Token',csrf).send(body).expect(status);
  if(result.body.csrf)csrf=result.body.csrf;
  return result.body;
 }
 return {agent,initial,send};
}

test('visitor profiles and published bookmarks are private and cannot grant staff access',async()=>{
 const {agent,initial,send}=await startVisitor();
 const signup={email:'Reader@example.org',displayName:'  Reader  ',password:'viewer test passphrase'};
 await agent.post('/api/account/register').send(signup).expect(403);
 await send('post','register',{...signup,password:'short'},400);
 await send('post','register',{...signup,password:'界'.repeat(30)},400);
 await send('post','register',{...signup,adminId:1},400);
 const registered=await send('post','register',signup);
 assert.notEqual(initial.csrf,registered.csrf);
 assert.deepEqual(registered.user,{email:'reader@example.org',displayName:'Reader',google:false,bio:'',saved:[]});
 const row=(await pool.query('SELECT password_hash FROM visitor_accounts WHERE email=$1',[registered.user.email])).rows[0];
 assert.ok(await bcrypt.compare(signup.password,row.password_hash));
 assert.equal((await agent.get('/api/auth/session')).body.authenticated,false);
 await agent.get('/api/admin/buildings').expect(401);
 await agent.post('/api/admin/accounts/initialize').set('X-CSRF-Token',registered.csrf).expect(401);
 for(const table of ['visitor_accounts','visitor_bookmarks'])await agent.get('/api/lab/tables/'+table).expect(400);
 await agent.put('/api/account/profile').set('X-CSRF-Token',initial.csrf).send({}).expect(403);
 const profile={displayName:'Maya',bio:'I study stone carving.'};
 await send('put','profile',{...profile,visitorId:2},400);
 await send('put','profile',{...profile,bio:'a'.repeat(281)},400);
 const updated=await send('put','profile',profile);
 assert.equal(updated.user.displayName,profile.displayName);
 await send('put','saved/not-in-the-catalogue',{},404);
 const path='saved/badami-cave-3';
 await send('put',path,{});
 const saved=(await send('put',path,{})).user.saved;
 assert.equal(saved.length,1);
 assert.ok(saved[0].image.author && saved[0].image.licence_url);
 const other=await startVisitor();
 await other.send('put',path,{},401);
 await other.send('post','register',{...signup,email:'reader@example.org'},409);
 const another=await other.send('post','register',{...signup,email:'someone@example.org'});
 assert.deepEqual(another.user.saved,[]);
 await other.send('delete',path,{});
 assert.deepEqual((await agent.get('/api/account/session')).body.user.saved,saved);
 await send('post','logout',{});
 assert.deepEqual((await agent.get('/api/account/session')).body,{user:null});
 const returning=await startVisitor();
 const auth={email:signup.email,password:signup.password};
 await returning.send('post','login',{...auth,password:'this is wrong'},401);
 const result=await returning.send('post','login',auth);
 assert.deepEqual(result.user,{...updated.user,saved});
 assert.deepEqual((await returning.send('delete',path,{})).user.saved,[]);
});

test('password changes and single-use recovery revoke older visitor sessions',async()=>{
 const primary=await startVisitor(),second=await startVisitor(),third=await startVisitor();
 const auth={email:'security@example.org',password:'initial long password'};
 await primary.send('post','register',{...auth,displayName:'A'});
 await second.send('post','login',auth);
 await primary.send('post','password',{current:'incorrect password',password:'new secure passphrase'},401);
 const next=await primary.send('post','password',{current:auth.password,password:'new secure passphrase'});
 assert.ok(next.user);
 assert.equal((await second.agent.get('/api/account/session')).body.user,null);
 await second.send('put','profile',{displayName:'A',bio:''},401);
 await second.send('post','login',auth,401);
 const {code}=await primary.send('post','recovery-code',{current:'new secure passphrase'});
 assert.equal(code.length,48);
 const recovery={email:auth.email,code,password:'another long password'};
 assert.notEqual((await pool.query('SELECT recovery_hash FROM visitor_accounts WHERE email=$1',[auth.email])).rows[0].recovery_hash,code);
 assert.equal((await second.send('post','recover',recovery)).user.email,auth.email);
 assert.equal((await primary.agent.get('/api/account/session')).body.user,null);
 await third.send('post','recover',recovery,401);
 await third.send('post','login',{email:auth.email,password:recovery.password});
});

test('administrator can activate visitor accounts on older deployments exactly once',async()=>{
 const agent=request.agent(app);
 const {csrf}=(await agent.get('/api/auth/session')).body;
 const staff=(await agent.post('/api/auth/login').set('X-CSRF-Token',csrf)
  .send({email:'tester@vastukala.local',password:'test-password-1234'}).expect(200)).body;
 const path='/api/admin/accounts/initialize';
 await agent.post(path).expect(403);
 await agent.post('/api/account/register').set('X-CSRF-Token',staff.csrf).send({}).expect(409);
 for(let i=0;i<2;i++)await agent.post(path).set('X-CSRF-Token',staff.csrf).expect(200);
 assert.equal((await pool.query("SELECT * FROM schema_migrations WHERE name='011_visitor_accounts.sql'")).rowCount,1);
});

test('Google requires signature, issuer, audience, expiry, nonce and verified email, with no email-based linking',async()=>{
 const {generateKeyPair,SignJWT}=await import('jose');
 const {publicKey,privateKey}=await generateKeyPair('RS256');
 const old=process.env.GOOGLE_CLIENT_ID;
 process.env.GOOGLE_CLIENT_ID='test-web-client.apps.googleusercontent.com';
 const instance=await (await import('../server/app.mjs')).createApp({googleKeys:publicKey});
 try{
  const visitor=await startVisitor(instance);
  const {clientId,nonce}=visitor.initial;
  assert.ok(nonce && clientId);
  const claims={email:'google@example.org',email_verified:true,sub:'123456',name:'Asha',iss:'https://accounts.google.com',aud:clientId,nonce};
  const token=(change={},key=privateKey)=>new SignJWT({...claims,...change}).setProtectedHeader({alg:'RS256'})
   .setIssuedAt().setExpirationTime(change.exp??'5m').sign(key);
  await visitor.send('post','google',{credential:await token({},(await generateKeyPair('RS256')).privateKey)},401);
  for(const invalid of [{iss:'invalid'},{aud:'other-client'},{exp:1},{nonce:'wrong'},{email_verified:false}]){
   await visitor.send('post','google',{credential:await token(invalid)},401);
  }
  const existing=await startVisitor(instance);
  await existing.send('post','register',{email:'other@example.org',displayName:'Other',password:'test account password'});
  await visitor.send('post','google',{credential:await token({email:'other@example.org'})},409);
  const response=await visitor.send('post','google',{credential:await token()});
  assert.deepEqual(response.user,{email:claims.email,displayName:'Asha',google:true,bio:'',saved:[]});
  await visitor.send('put','profile',{displayName:'New name',bio:''});
  await visitor.send('post','logout',{});
  const fresh=await startVisitor(instance);
  await fresh.send('post','google',{credential:await token()},401);
  await fresh.send('post','google',{credential:await token({sub:'another',nonce:fresh.initial.nonce})},409);
  const restored=await fresh.send('post','google',{credential:await token({nonce:fresh.initial.nonce})});
  assert.equal(restored.user.displayName,'New name');
 }finally{
  await instance.locals.sessionStore.close();
  if(old===undefined)delete process.env.GOOGLE_CLIENT_ID;
  else process.env.GOOGLE_CLIENT_ID=old;
 }
});

test('archive requires a current visitor session',async()=>{
 for(const path of ['buildings','taxonomy','lab/schema','statistics','chat/status','explore/time'])
  await request(app).get('/api/'+path).expect(401);
 await request(app).post('/api/lab/query').send({}).expect(401);
 await reader.get('/api/statistics').expect(200);
 await reader.get('/api/admin/visitors').expect(401);
 const staff=request.agent(app);
 const {body:{csrf}}=await staff.get('/api/auth/session');
 await staff.post('/api/auth/login').set('X-CSRF-Token',csrf).send({email:'tester@vastukala.local',password:'test-password-1234'}).expect(200);
 const {body:rows}=await staff.get('/api/admin/visitors').expect(200);
 assert.ok(rows.some(r=>r.has_password&&r.login_count>0&&r.last_login_at));
 assert.ok(rows.some(r=>r.provider==='Google'&&!r.has_password&&r.login_count>=1));
 assert.ok(rows.every(r=>!('password_hash' in r)&&!('google_subject' in r)&&!('email' in r)));
 await pool.query("UPDATE visitor_accounts SET session_version=session_version+1 WHERE email='archive-reader@example.org'");
 await reader.get('/api/statistics').expect(401);
});
async function signedReader(){
 const {agent,send}=await startVisitor();
 await send('post','login',{email:'archive-reader@example.org',password:'archive-test-only'});
 return agent;
}
