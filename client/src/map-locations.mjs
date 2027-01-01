function coordinate(value, limit) {
 if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
 const n = Number(value);
 return Number.isFinite(n) && Math.abs(n) <= limit ? n : null;
}

function point(lat, lng) {
 const latitude = coordinate(lat, 90);
 const longitude = coordinate(lng, 180);
 return latitude == null || longitude == null ? null : [latitude, longitude];
}

function googleMaps(query) {
 return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query);
}

export function mapLocations(buildings) {
 const groups = new Map();
 const records = buildings.map(building => {
  // Keep coordinate pairs together. A missing longitude must never mix two locations.
  const monument = point(building.latitude, building.longitude);
  const position = monument ?? point(building.map_latitude, building.map_longitude);
  const place = [building.name, building.site, building.state, 'India'].filter(Boolean).join(', ');
  // For a site-only record, let the visitor search for the specific monument by name.
  const record = {...building, position, siteOnly: !monument, mapsUrl: googleMaps(monument?.join(',') ?? place)};
  if (position) {
   // Leaflet handles nearby points. Only identical coordinates share a destination.
   const key = position.join(',');
   if (!groups.has(key)) groups.set(key, {key, point: position, mapsUrl: googleMaps(key), items: []});
   groups.get(key).items.push(record);
  }
  return record;
 });
 return {records, groups: [...groups.values()]};
}
