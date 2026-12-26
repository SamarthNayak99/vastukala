import React from 'react';

const repeat=(count,draw)=>Array.from({length:count},(_,i)=>draw(i));

function Tower() {
 return <g transform="translate(270 0)">
  <path d="M-57 334V260H-42V164H-36V113L-25 90L-18 92L0 40L18 92L25 90L36 113V164H42V260H57V334M0 40V18M-4 29H4"/>
  {[-1,1].map(side=><g key={side} transform={'scale('+side+' 1)'}>
   <path d="M30 101V66L35 48L40 66V165M35 48V39M5 122V108L16 90L26 108V122ZM23 258V218Q24 211 31 206Q38 211 39 218V258M42 259V202H49V259Z"/>
   <path d="M3 196V179L10 170L17 179V196ZM22 196V179L29 170L36 179V196ZM48 325V282L38 272L28 282V325"/>
   <path d="M8 72L22 103M18 119V108M32 256V216M34 70H40"/>
  </g>)}
  {[122,126,161,165,200,204,260,266].map(y=>{
   const width=y>250?60:y>199?50:44;
   return <line key={y} x1={-width} x2={width} y1={y} y2={y}/>;
  })}
  <circle cx="0" cy="144" r="15"/><circle cx="0" cy="144" r="12"/>
  {repeat(12,i=><path key={i} transform={'rotate('+i*30+' 0 144)'} d="M0 132v3"/>)}
  <path d="M-23 333V300Q-21 282 0 272Q21 282 23 300V333M-16 253V238L0 216L16 238V253ZM-55 318H-29M29 318H55"/>
  <path className="inferred" d="M-77 337H77M-55 327V337M55 327V337"/>
 </g>;
}

function Market() {
 return <g>
  {[24,384].map(x=><g key={x} transform={'translate('+x+' 0)'}>
   <path d="M0 281V119H109V281M0 125H109M0 144H109M0 151H109M20 281V208Q20 178 54 163Q89 178 89 208V281M27 281V210Q27 182 54 170Q82 182 82 210V281"/>
   {[0,109].map(px=><g key={px} transform={'translate('+px+' 0)'}>
    <path d="M-10 281V103H10V281ZM-12 103V95H12V103ZM-9 95Q-15 83 0 72Q15 83 9 95ZM0 72V61M-10 157H10M-10 247H10M-4 226V179H4V226Z"/>
   </g>)}
   {repeat(6,i=><path key={i} transform={'translate('+(17+i*14)+' 0)'} d="M0 119V106L5 101L10 106V119"/>)}
  </g>)}
  <path d="M143 146H374M143 154H374M143 162H374M143 205H374L366 230H151ZM14 282H503"/>
  {repeat(8,i=><g key={i} transform={'translate('+(148+i*28)+' 0)'}>
   <path d="M0 204V182L11 170L22 182V204M6 204V184L11 178L16 184V204M0 205L5 230"/>
   <path className="inferred" d="M0 232V280M5 279V240H22V279"/>
  </g>)}
 </g>;
}

function Bridge() {
 return <g>
  {repeat(4,i=><g key={i} transform={'translate('+(16+i*127)+' 0)'}>
   <path d="M0 192V139Q63 124 127 139V192H0ZM0 199H127M0 205H127"/>
   {repeat(6,j=><path key={j} transform={'translate('+j*21+' 0)'} d="M0 191V140L21 191V140L0 191"/>)}
   <path d="M39 205L24 223H102L88 205M23 223L30 238M103 223L96 238M46 205L63 223L80 205"/>
   <path className="inferred" d="M30 239L43 258H83L96 239"/>
  </g>)}
  {repeat(3,i=><path key={i} d={'M12 '+(238+i*7)+'h514'} opacity={1-i*.3} strokeDasharray="41 7 16 9"/>)}
 </g>;
}

export default function LostElevations({place,show}) {
 const Drawing={'clock-tower':Tower,'moore-market':Market,'pontoon-bridge':Bridge}[place.id];
 return <svg className={'lost-drawing'+(show?' with-inference':'')} viewBox="0 0 540 360" role="img" aria-label={'Interpretive reconstruction of '+place.name+'. '+place.visible+(show?' '+place.inferred:'')}>
  <g stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" fill="none"><Drawing/></g>
 </svg>;
}
