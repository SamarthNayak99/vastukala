// Map centres are in scan pixels. They identify the printed feature, not a modern GPS fix.
export const lostPlaces = [
 {
  id:'clock-tower', name:'Chandni Chowk Clock Tower', city:'Delhi', years:'1870–1950s',
  photo:'delhi', credit:'Jadu Kissen · print collected in 1910', file:'Kissen1910.jpg',
  alt:'A clock tower rises above a crowded Chandni Chowk, framed by shop roofs.',
  map:'delhi-plan', sheet:'Delhi', dimensions:[1126,1511], centre:[420,790],
  landmark:'Find “Clock Tower” on Chandni Chowk, just south of Town Hall.',
  story:'For decades, a clock marked the centre of a shopping street. The tower is gone, but the name Ghantaghar still locates the spot.',
  events:[
   ['1870','Delhi’s municipal clock tower rises in Chandni Chowk.'],
   ['1910','A visitor acquires Jadu Kissen’s street photograph. The date of the exposure is uncertain.'],
   ['1950s','The upper section collapses in 1950. The remaining tower is subsequently dismantled.']
  ],
  visible:'The clock face, paired pointed openings, projecting ledges and arched passage follow the street photograph.',
  inferred:'The edges of the base disappear behind people and shopfronts. The dashed line suggests the ground level.',
  sources:[['Columbia University · Clock Tower photographs','https://www.columbia.edu/itc/mealac/pritchett/00routesdata/1600_1699/shahjahanabad/clocktower/clocktower.html'],
   ['Ghantaghar, Delhi · history and dismantling','https://en.wikipedia.org/wiki/Ghantaghar,_Delhi']]
 },
 {
  id:'moore-market', name:'Moore Market', city:'Chennai', years:'1900–1985',
  photo:'madras', credit:'India Illustrated · 1905. Courtesy of Special Collections, University of Houston Libraries.', file:'The_Moore_Market.jpg',
  alt:'Long awnings shade shops between tall arched gateways at Moore Market.',
  map:'madras-plan', sheet:'Madras', dimensions:[1721,2847], centre:[1083,1005],
  landmark:'Look for “Moore Mkt.” beside Central Station, below People’s Park.',
  story:'A market built to house street traders became a place to hunt for second-hand goods. Its name survived at the railway complex built on the site.',
  events:[
   ['1900','The market opens with shops arranged around a central square.'],
   ['1905','India Illustrated records a street of awnings and a long run of arches.'],
   ['1985','Fire destroys the market on 30 May. The site passes to the railways.']
  ],
  visible:'Gate piers, awnings and a row of small arches are visible. This elevation straightens the oblique view and repeats a representative bay.',
  inferred:'Awnings hide most of the storefronts. Dashed divisions illustrate possible shop widths. The true spacing is unknown.',
  sources:[['Moore Market Complex · history of the market','https://en.wikipedia.org/wiki/Moore_Market_Complex_railway_station#History']]
 },
 {
  id:'pontoon-bridge', name:'The old pontoon bridge', city:'Kolkata', years:'1874–1943',
  photo:'howrah', credit:'Photographer unknown · original exposure undated', file:'Old_Pontoon_Bridge.jpg',
  alt:'Traffic crosses the Hooghly on a low deck with truss spans and floating pontoons alongside.',
  map:'calcutta-plan', sheet:'Calcutta', dimensions:[1565,1801], centre:[975,695],
  landmark:'Follow the crossing marked “Howrah Bridge” east from Howrah Station. The map predates the steel cantilever bridge.',
  story:'Before today’s Howrah Bridge, traffic crossed the Hooghly on a floating roadway. Sections could be opened for passing vessels.',
  events:[
   ['1874','The pontoon crossing opens to traffic on 17 October.'],
   ['1914','The city plan shows the bridge near Howrah Station.'],
   ['1943','The new Howrah Bridge takes over the crossing.']
  ],
  visible:'The photograph shows a low roadway, repeating trusses and rows of floating supports. This side view isolates a few spans.',
  inferred:'The depth and shape below the waterline are unknown. Dashed outlines illustrate how the pontoons extended below the surface.',
  sources:[['Howrah Bridge · history of the pontoon crossing','https://en.wikipedia.org/wiki/Howrah_Bridge#Pontoon_bridge'],
   ['Howrah District · the later bridge','https://howrah.gov.in/tourist-place/howrah-bridge/']]
 }
];

export function archiveUrl(place,map=false) {
 const file=map?place.sheet+'_(Baedeker,_1914).jpg':place.file;
 return 'https://commons.wikimedia.org/wiki/File:'+file;
}
