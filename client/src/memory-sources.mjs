// The interviews stay with their publisher. Slugs identify the places discussed.
export const interviews=[
 ['india-shahjahanabad','Narayani Gupta','Inside the havelis of Shahjahanabad','shahjahanabad-and-its-havelis-conversation-narayani-gupta'],
 ['india100-mumbai','Varsha Shirgaonkar','Reading Mumbai’s history through its drinking fountains','documenting-mumbais-pyaavs-conversation-dr-varsha-shirgaonkar'],
 ['india-kolkata','Ritajyoti Bandyopadhyay','How Partition shaped Calcutta','conversation-dr-ritajyoti-bandyopadhyay-how-three-post-partition-decades-shaped-calcutta'],
 ['india-hyderabad','Syed Raziullah Hussaini and M.A. Moid','Remembering Hyderabad’s Urdu libraries','conversation-syed-raziullah-hussaini-despite-abundance-urdu-speakers-hyderabads-urdu-libraries'],
 ['india-ellora','Yatin Pandya','Moving through the Kailash temple at Ellora','conversation-yatin-pandya-concepts-and-elements-space-kailash-temple-ellora']
].map(([site,speaker,title,path])=>({site,speaker,title,url:'https://www.sahapedia.org/'+path}));
