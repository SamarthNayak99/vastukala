export async function travelRecords(pool){
 const {rows}=await pool.query(`
  SELECT b.id,b.name,b.slug,b.site_id,b.summary,b.layout_notes,b.latitude,b.longitude,
   s.name AS site,s.state,s.district,s.map_latitude,s.map_longitude,
   (SELECT json_build_object('storage_key',i.storage_key,'alt_text',i.alt_text,'width',i.width,
    'author',i.author,'licence_code',i.licence_code,'licence_url',i.licence_url,'source_page_url',i.source_page_url)
    FROM images i WHERE i.building_id=b.id AND i.approved AND i.is_cover LIMIT 1) AS image,
   ARRAY(SELECT e.name FROM building_elements be JOIN elements e ON e.id=be.element_id
    WHERE be.building_id=b.id ORDER BY e.name) AS details
  FROM buildings b JOIN sites s ON s.id=b.site_id WHERE b.status='published'
  ORDER BY s.name,b.name`);
 return rows;
}
