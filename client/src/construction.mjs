// The experiments use hypothetical dimensions, not survey data.
export const experiments=[
 {
  id:'cooling',name:'Natural cooling',place:'Hawa Mahal',location:'Jaipur, Rajasthan',slug:'hawa-mahal-jaipur',
  history:'Rows of small jharokhas perforate the façade. Moving air can carry heat away from the body. Shading, humidity and outdoor temperature also affect comfort.',
  source:['Incredible India · Hawa Mahal','https://www.incredibleindia.gov.in/en/rajasthan/jaipur/hawa-mahal'],
  question:'How much air can pass through a screen?',
  controls:[['Open area',0,100,5,35,'%'],['Air speed through openings',0,3,0.1,0.8,'m/s']],
  metric:'Airflow',unit:'m³/s',
  formula:'Flow = 2 m² × open fraction × air speed. Air changes per hour = flow × 3,600 ÷ 120 m³.',
  limits:'A 2 m² screen feeds a 120 m³ room with an unobstructed outlet. Speed is prescribed at the holes. This estimates ventilation only, without predicting room temperature.',
  try:'Halve the open area and hold the air speed steady. What happens to the flow?',
  run(open,speed){
   const value=2*open/100*speed;
   return {value,note:(value*30).toFixed(1)+' air changes per hour with perfect mixing.'};
  }
 },
 {
  id:'seismic',name:'Earthquake response',place:'Kath-khuni houses',location:'Himachal Pradesh',
  history:'Builders interlock timber beams at the corners and alternate them with stone courses. The joints hold the walls together while allowing some movement. Explore how energy loss can limit oscillation.',
  source:['Mansi Shah · Sahapedia, figures 12–13','https://www.sahapedia.org/the-himalayan-vernacular-kath-khuni-architecture'],
  question:'What happens when the ground shakes in rhythm with a building?',
  controls:[['Shaking frequency',0.5,4,0.1,2,'Hz'],['Damping ratio',5,35,1,15,'%']],
  metric:'Peak relative displacement',unit:'mm',
  formula:'r = shaking frequency ÷ 2 Hz. ζ = damping percentage ÷ 100. Peak relative motion = 10 mm × r² ÷ √((1 − r²)² + (2ζr)²).',
  limits:'A linear single-mass model with a 2 Hz natural frequency and a sinusoidal 10 mm ground displacement. The sketch exaggerates motion. Damping is hypothetical. Real walls can slip, crack or fail.',
  try:'Set the shaking to 2 Hz, then increase damping. Compare the sideways movement at the roof.',
  run(frequency,damping){
   const r=frequency/2;
   const value=10*r*r/Math.hypot(1-r*r,2*damping/100*r);
   return {value,note:frequency===2?'The two frequencies coincide. More damping reduces this peak.':'The model’s natural frequency is 2 Hz.'};
  }
 },
 {
  id:'water',name:'Water harvesting',place:'Dholavira',location:'Kutch, Gujarat',slug:'dholavira-harappan-city',
  history:'The Harappan city used drains and a series of reservoirs to manage water. Some reservoirs lay east and south of the citadel. See how runoff and storage capacity work together.',
  source:['UNESCO World Heritage Centre · Dholavira','https://whc.unesco.org/en/list/1645/'],
  question:'How much of a storm can a reservoir save?',
  controls:[['Rainfall',0,100,1,40,'mm'],['Reservoir capacity',5,80,5,25,'kL']],
  metric:'Water stored',unit:'kL',
  formula:'Inflow in litres = rain in mm × 1,000 m² × 0.75. Storage is the smaller of inflow and capacity. 1 kilolitre (kL) = 1,000 litres.',
  limits:'One storm, an empty tank and a hypothetical 1,000 m² catchment. We assume 75% of rain reaches storage. Later evaporation and use are excluded.',
  try:'Increase the rain until the tank spills. How much capacity would capture the whole storm?',
  run(rain,capacity){
   const inflow=rain*.75,value=Math.min(inflow,capacity),spill=inflow-value;
   return {value,spill,note:inflow.toFixed(2)+' kL collected · '+spill.toFixed(2)+' kL overflow.'};
  }
 },
 {
  id:'arch',name:'Structural stability',place:'Gol Gumbaz',location:'Vijayapura, Karnataka',slug:'gol-gumbaz-vijayapura',
  history:'A large central arch dominates each façade. An arch can carry load in compression, but it also pushes sideways. The surrounding masonry must resist this horizontal thrust.',
  source:['Archaeological Survey of India · Gol Gumbaz','https://www.asidharwadcircle.in/monument/the-gol-gumbaz/'],
  question:'Why does a flatter arch push harder on its supports?',
  controls:[['Rise of arch',1,5,0.25,3,'m'],['Distributed load',1,20,1,8,'kN/m']],
  metric:'Thrust at each support',unit:'kN',
  formula:'Horizontal thrust = load × span² ÷ (8 × rise). Each vertical reaction = load × span ÷ 2.',
  limits:'An ideal three-hinged parabolic arch spanning 10 m with uniform vertical load per horizontal metre. The actual monument has different geometry. Material failure and soil movement are excluded.',
  try:'Double the rise from 2 m to 4 m. Watch the horizontal arrows shorten for the same load.',
  run(rise,load){
   return {value:load*100/(8*rise),note:(load*5).toFixed(1)+' kN vertical reaction at each support.'};
  }
 }
];
