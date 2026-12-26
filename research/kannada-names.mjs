// Names transcribed from the Kannada text at the linked headings or passages.
// The subject slugs identify existing records. Names belong to their exact
// site or monument, including names shared by monuments at different sites.
const sources = {
 hampi: {
  title:'Hampi', publisher:'Karnataka Tourism',
  url:'https://karnatakatourism.org/kn/destinations/hampi/'
 },
 hampe: {
  title:'ಹಂಪೆ', publisher:'Kannada Wikipedia',
  url:'https://kn.wikipedia.org/w/index.php?title=%E0%B2%B9%E0%B2%82%E0%B2%AA%E0%B3%86&oldid=1377303'
 },
 badami: {
  title:'Badami', publisher:'Karnataka Tourism',
  url:'https://karnatakatourism.org/kn/destinations/badami/'
 },
 pattadakal: {
  title:'Pattadakal', publisher:'Karnataka Tourism',
  url:'https://karnatakatourism.org/kn/destinations/pattadakal/'
 },
 pattadakalDistrict: {
  title:'Pattadakal', publisher:'Bagalkote District, Government of Karnataka',
  url:'https://bagalkot.nic.in/tourist-place/%e0%b2%aa%e0%b2%9f%e0%b3%8d%e0%b2%9f%e0%b2%a6%e0%b2%95%e0%b2%b2%e0%b3%8d/'
 }
};

const siteNames = {
 hampi: [['ಹಂಪಿ','hampi'],['ಹಂಪೆ','hampe']],
 badami: [['ಬಾದಾಮಿ','badami']],
 pattadakal: [['ಪಟ್ಟದಕಲ್ಲು','pattadakal'],['ಪಟ್ಟದಕಲ್','pattadakalDistrict']]
};

const monumentNames = {
 'virupaksha-temple-hampi': [['ವಿರೂಪಾಕ್ಷ ದೇವಾಲಯ','hampi'],['ಶ್ರೀ ವಿರೂಪಾಕ್ಷ ದೇವಾಲಯ','hampi']],
 'vitthala-temple-hampi': [['ವಿಜಯ ವಿಠ್ಠಲ ದೇವಾಲಯ','hampi']],
 'lotus-mahal-hampi': [['ಲೋಟಸ್ ಮಹಲ್','hampi']],
 'elephant-stables-hampi': [['ಆನೆ ಲಾಯಗಳು','hampi']],
 'achyutaraya-temple-hampi': [['ಅಚ್ಯುತರಾಯ ದೇವಾಲಯ','hampi']],
 'queens-bath-hampi': [['ರಾಣಿಯ ಸ್ನಾನಗೃಹ','hampi']],
 'hazara-rama-temple-hampi': [['ಹಜಾರ ರಾಮ ದೇವಸ್ಥಾನ','hampe']],
 // The pushkarini photograph caption identifies the temple as ಕೃಷ್ಣ ದೇವಾಲಯದ…
 'krishna-temple-hampi': [['ಕೃಷ್ಣ ದೇವಾಲಯ','hampe']],
 'badami-cave-1': [['ಗುಹೆ ೧','badami']],
 'badami-cave-2': [['ಗುಹೆ ೨','badami']],
 'badami-cave-3': [['ಗುಹೆ ೩','badami']],
 'badami-cave-4': [['ಗುಹೆ ೪','badami']],
 'bhutanatha-temple-badami': [['ಭೂತನಾಥ ದೇವಾಲಯ','badami']],
 'malegitti-shivalaya-badami': [['ಮಲೆಗಿತ್ತಿ ಶಿವಾಲಯ','badami']],
 'virupaksha-temple-pattadakal': [['ವಿರೂಪಾಕ್ಷ ದೇವಾಲಯ','pattadakalDistrict'],['ಲೋಕೇಶ್ವರ','pattadakalDistrict']],
 'mallikarjuna-temple-pattadakal': [['ಮಲ್ಲಿಕಾರ್ಜುನ ದೇವಾಲಯ','pattadakalDistrict'],['ಟ್ರೈಲೋಕೆಶ್ವರ ದೇವಸ್ಥಾನ','pattadakalDistrict']],
 'sangameshvara-temple-pattadakal': [['ಸಂಗಮೇಶ್ವರ ದೇವಾಲಯ','pattadakal']],
 'galaganatha-temple-pattadakal': [['ಗಲಗನಾಥ ದೇವಸ್ಥಾನ','pattadakalDistrict'],['ಗಲಗನಾಥ ದೇವಾಲಯ','pattadakal']],
 'papanatha-temple-pattadakal': [['ಪಾಪನಾಥ ದೇವಾಲಯ','pattadakalDistrict']],
 'kadasiddheshvara-temple-pattadakal': [['ಕಾದಾ ಸಿದ್ಧೇಶ್ವರ ದೇವಾಲಯ','pattadakalDistrict']],
 'jambulinga-temple-pattadakal': [['ಜಂಬುಲಿಂಗ ದೇವಾಲಯ','pattadakalDistrict']]
};

function withSources(names) {
 return Object.fromEntries(Object.entries(names).map(([slug, entries]) => [
  slug, entries.map(([text, source]) => ({text, source:sources[source]}))
 ]));
}

export const kannadaNames = {site:withSources(siteNames),monument:withSources(monumentNames)};
