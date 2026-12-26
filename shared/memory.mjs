export const languages={
 en:'English',kn:'Kannada',hi:'Hindi',ta:'Tamil',te:'Telugu',ml:'Malayalam',mr:'Marathi',bn:'Bengali',
 ur:'Urdu',gu:'Gujarati',pa:'Punjabi',or:'Odia',as:'Assamese',bho:'Bhojpuri',bo:'Tibetan',
 brx:'Bodo',doi:'Dogri',kok:'Konkani',ks:'Kashmiri',mai:'Maithili',mni:'Manipuri',ne:'Nepali',
 sa:'Sanskrit',sat:'Santali',sd:'Sindhi',tcy:'Tulu',und:'Other language'
};
export const roles=['Resident','Artisan','Historian','Other'];
export const sampleRate=16000;
export const maxSeconds=40;
export const maxVoiceBytes=sampleRate*maxSeconds*2; // signed 16-bit mono PCM

// Only the samples enter the archive. File metadata and arbitrary container
// headers are discarded. Both the local preview and the server use this header.
export function waveHeader(bytes){
 const buffer=new ArrayBuffer(44);
 const view=new DataView(buffer);
 const label=(offset,text)=>[...text].forEach((c,i)=>view.setUint8(offset+i,c.charCodeAt(0)));
 label(0,'RIFF');view.setUint32(4,36+bytes,true);
 label(8,'WAVEfmt ');view.setUint32(16,16,true);
 view.setUint16(20,1,true);view.setUint16(22,1,true);
 view.setUint32(24,sampleRate,true);view.setUint32(28,sampleRate*2,true);
 view.setUint16(32,2,true);view.setUint16(34,16,true);
 label(36,'data');view.setUint32(40,bytes,true);
 return buffer;
}
