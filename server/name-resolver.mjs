import {pool} from './db.mjs';
import {kannadaNames} from '../research/kannada-names.mjs';

// Keep one row per published monument, even when several aliases match.
// Only the cover and its attribution are needed here, not the full gallery.
export async function nameDirectory() {
 const {rows} = await pool.query(`
  SELECT b.slug,b.name,b.date_label,t.name AS type,
   s.id AS site_id,s.slug AS site_slug,s.name AS site,s.district,s.state,
   ARRAY(SELECT a.alias FROM building_aliases a WHERE a.building_id=b.id ORDER BY a.alias) AS aliases,
   CASE WHEN b.latitude IS NOT NULL AND b.longitude IS NOT NULL THEN 'monument'
        WHEN s.map_latitude IS NOT NULL AND s.map_longitude IS NOT NULL THEN 'site' END AS map_level,
   (SELECT json_build_object('storage_key',i.storage_key,'width',i.width,'alt_text',i.alt_text,
     'author',i.author,'source_page_url',i.source_page_url,'licence_code',i.licence_code,'licence_url',i.licence_url)
    FROM images i WHERE i.building_id=b.id AND i.is_cover AND i.approved) AS photo
  FROM buildings b JOIN sites s ON s.id=b.site_id JOIN building_types t ON t.id=b.type_id
  WHERE b.status='published' ORDER BY b.name,s.name,b.slug`);
 return rows.map(row => ({
  ...row,
  kannada:Object.hasOwn(kannadaNames.monument,row.slug) ? kannadaNames.monument[row.slug] : [],
  siteKannada:Object.hasOwn(kannadaNames.site,row.site_slug) ? kannadaNames.site[row.site_slug] : []
 }));
}
