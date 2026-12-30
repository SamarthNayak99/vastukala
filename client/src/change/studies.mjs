// Source dates are from the linked file descriptions / date-taken fields.
// Keep viewpoints separate: the same building can have many repeating motifs.
const commons='https://commons.wikimedia.org/wiki/File:';
export function photo(id,date,author,license,file,note) {
  const zero=license==='CC0';
  return {id,date,author,note,src:'/changes/'+id+'.webp',
    source:file.startsWith('https:')?file:commons+file,
    license:zero?'CC0 1.0':'CC BY-SA '+license,
    terms:'https://creativecommons.org/'+(zero?'publicdomain/zero/1.0/':'licenses/by-sa/'+license+'/')};
}

export const studies=[
  {slug:'taj-mahal-agra',viewpoint:'relief',name:'Taj Mahal',place:'Agra',subject:'Marble relief',
    prompt:'Follow the top flower from its stem to the lip of the carved petal. Compare the dark outlines and the shadows. A warmer tone in the first photograph alone cannot establish surface damage.',
    target:[.5,.326],photos:[
      photo('taj-relief-2011','2011-08-15','Vetra','3.0','Taj_Mahal_2011_04.JPG','A tall carved flower sits inside the corner of a dark inlaid border. Look at the shadow under the top petal.'),
      photo('taj-relief-2012','2012-03-01','Yann','4.0','Flowers_in_marble,_right_part_2,_Taj_Mahal,_Agra,_India.jpg','Right-hand crop of the panel. The outlines remain visible in cooler light. Date from the file’s camera metadata.')
    ]},
  {slug:'taj-mahal-agra',viewpoint:'minarets',name:'Taj Mahal',place:'Agra',subject:'Minaret scaffolding',
    prompt:'Look at the lattice around the right-hand minaret. Its position changes between visits. The frames show access equipment, but do not identify the work being done.',
    target:[.89,.43],photos:[
      photo('taj-feb','2016-02-17','Tamjeed Ahmed','4.0','Taj_Mahal_in_2016.jpg','Scaffolding surrounds the outer right minaret. There is also a partial frame on the left.'),
      photo('taj-apr','2016-04-06','Erdeepakjangra','CC0','Taj_Mahal_India_4.jpg','The outer right shaft is clear. A lattice is visible at the smaller minaret behind it.'),
      photo('taj-oct','2016-10-10','Kiran Guha','4.0','TAJMAHAL_02.jpg','A framework surrounds the tall shaft at the right edge. Compare its silhouette with the left.'),
      photo('taj-sep','2017-09-07','Krnikhilreddy3010','4.0','The_Beautiful_Taj_with_my_Eyes!.jpg','The outer right minaret has a clear outline. Check the smaller towers separately.')
    ]},
  {slug:'bhutanatha-temple-badami',viewpoint:'exterior',name:'Bhutanatha Temple',place:'Badami',subject:'Steps at the waterline',
    prompt:'Count the visible courses of steps below the shrine. Water obscures some stone in one view. The images cannot tell us whether any stone was replaced.',
    target:[.5,.85],photos:[
      photo('badami-2012','2012-01-22','Gs9here','3.0','Bhutanatha_temple_in_Badami,_Karnataka,_India.jpg','Water covers much of the lower flight at the corner of the platform.'),
      photo('badami-2013','2013-08-08','Alende devasia','3.0','Bhutanatha_group_of_temples_on_the_east_margin_of_the_tank,_Badami_(1).JPG','More of the stepped base is visible above the water.')
    ]},
  {slug:'gol-gumbaz-vijayapura',viewpoint:'exterior',name:'Gol Gumbaz',place:'Vijayapura',subject:'The entrance threshold',
    prompt:'Compare the central door and the approach. The arch aligns more closely than the foreground. Perspective and people can both produce strong signals.',
    target:[.5,.84],photos:[
      photo('gol-2010','2010-03-11','Mukul Banerjee','3.0','Gol_Gumbaz_-4,_Bijapur,_Karnataka.jpg','The steps lead up to an unobstructed view of the central façade.'),
      photo('gol-2015','2015-07-19','Ashwin Kumar','2.0','https://www.flickr.com/photos/ashwinkumar/20187757902/','Green railings and visitors occupy the approach to the doorway.')
    ]},
  {slug:'sher-shah-suri-tomb',viewpoint:'exterior',name:'Tomb of Sher Shah Suri',place:'Sasaram',subject:'The causeway',
    prompt:'Use the stair opening as a fixed landmark. Look for visitors along the causeway. Moving objects help explain why a flagged region needs a second look.',
    target:[.5,.84],photos:[
      photo('tomb-2012','2012-06-10','Nandanupadhyay','3.0','Sher_Shah_Suri_Tomb.jpg','The path across the water is largely clear.'),
      photo('tomb-2018','2018-09-02','Abhishek.yadav1227','4.0','%22_Tomb_of_Sher_Shah_Suri_%22.jpg','A group of people fills the path near the central steps.')
    ]}
];

export function chronology(photos) {
  return [...photos].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
}
