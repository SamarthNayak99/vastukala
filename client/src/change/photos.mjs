import {api} from '../api.js';

export function formatDate(date) {
  return new Date(date+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
}

async function store(mode,action){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('vastukala-condition-photos',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('photos',{keyPath:'id'});
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
      const db=open.result, transaction=db.transaction('photos',mode);
      const request=action(transaction.objectStore('photos'));
      transaction.oncomplete=()=>{db.close(); resolve(request.result);};
      transaction.onabort=()=>{db.close(); reject(new Error('Unable to save. Check free space and browser privacy settings.'));};
    };
  });
}

export const personalPhotos=()=>store('readonly',photos=>photos.getAll());
export const savePhoto=photo=>store('readwrite',photos=>photos.put(photo));
export const forgetPhoto=id=>store('readwrite',photos=>photos.delete(id));

export async function community(path,body) {
  const {csrf}=await api('/auth/session');
  return api('/condition-photos'+path,{method:'POST',headers:{'X-CSRF-Token':csrf},body:JSON.stringify(body)});
}

function toCanvas(image,limit) {
  const scale=Math.min(1,limit/Math.max(image.width,image.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.round(image.width*scale);
  canvas.height=Math.round(image.height*scale);
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  return ctx;
}

export async function readPhoto(file) {
  if (!file || !['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>12*1024*1024)
    throw new Error('Choose a JPEG, PNG or WebP up to 12 MB.');
  const header=new Uint8Array(await file.slice(0,12).arrayBuffer());
  const sig=String.fromCharCode(...header);
  if (!sig.startsWith('\xff\xd8\xff') && !sig.startsWith('\x89PNG\r\n\x1a\n') && !(sig.startsWith('RIFF') && sig.endsWith('WEBP')))
    throw new Error('This file is not a supported photograph.');
  let bitmap;
  try {
    bitmap=await createImageBitmap(file);
  } catch {throw new Error('Could not read this photograph. Try another file.');}
  try {
    if(Math.min(bitmap.width,bitmap.height)<180 || bitmap.width*bitmap.height>48000000)
      throw new Error('Choose a photograph at least 180 pixels on each side and up to 48 megapixels.');
    // Drawing flattens transparency and drops EXIF data (including GPS).
    const canvas=toCanvas(bitmap,1200).canvas;
    return canvas.toDataURL('image/jpeg',.92);
  } finally {bitmap.close();}
}

export async function pixels(src) {
  const image=new Image();
  image.src=src;
  await image.decode();
  const ctx=toCanvas(image,900);
  return ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height);
}

// Recognise an unmodified practice download by its bytes, never its filename.
// Only the local browser sees the digest. No image search service is called.
export async function knownPhoto(file) {
  if(!crypto.subtle)return null;
  const [{default:hashes},{studies}]=await Promise.all([import('./known-photos.json'),import('./studies.mjs')]);
  const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
  const hex=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  return studies.flatMap(s=>s.photos).find(p=>hashes[p.id]===hex);
}
