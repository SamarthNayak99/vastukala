import React,{useState} from 'react';

export function Credit({image}) {
 return image && <span className="credit">
  <a href={image.source_page_url} target="_blank" rel="noreferrer">Photograph: {image.author}</a>
  {' · '}
  <a href={image.licence_url} target="_blank" rel="noreferrer">{image.licence_code}</a>
 </span>;
}

export function Photo({image,className='',sizes='(max-width: 700px) 100vw, 50vw',eager=false}) {
 const [failed,setFailed]=useState(false);
 if(!image || failed) return <div className={'photo-empty '+className}>Photograph being prepared</div>;
 const srcSet=[480,960,1600,2400]
  .filter((width,index,widths)=>index===0 || widths[index-1]<image.width)
  .map(width=>`/media/${image.storage_key}-${width}.webp ${Math.min(width,image.width)}w`)
  .join(', ');
 return <img className={className} src={image.display_url || `/media/${image.storage_key}-1600.webp`}
  srcSet={srcSet} sizes={sizes} alt={image.alt_text} loading={eager?'eager':'lazy'} onError={()=>setFailed(true)}/>;
}
