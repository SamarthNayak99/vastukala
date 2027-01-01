// OpenCV.js runs in a dedicated worker. Coordinates throughout refer to the
// earlier photograph, except for "crop", which is the shared rectangular view.
const reject = () => { throw new Error('Too few reliable landmarks in common. Use the same structure and viewpoint, with more detail in daylight.'); };

export function sharedFrame(mask, width, height) {
  // Largest rectangle of valid pixels. A bounding box would include empty
  // corners after a perspective warp and count them as dramatic changes.
  const heights = new Int32Array(width + 1);
  let best = {area:0};
  for (let y=0; y<height; y++) {
    const stack = [];
    for (let x=0; x<=width; x++) {
      heights[x] = x<width && mask[y*width+x] === 255 ? heights[x]+1 : 0;
      while (stack.length && heights[stack.at(-1)] > heights[x]) {
        const h=heights[stack.pop()], left=(stack.at(-1) ?? -1)+1, area=h*(x-left);
        if (area>best.area) best={x:left,y:y-h+1,w:x-left,h,area};
      }
      stack.push(x);
    }
  }
  return best;
}

function fit(cv, before, after, keep) {
  const detector=keep(new cv.AKAZE());
  const contrast=keep(new cv.CLAHE(3,new cv.Size(8,8)));
  detector.setThreshold(.0008);
  function describe(image) {
    const gray=keep(new cv.Mat()), keys=keep(new cv.KeyPointVector()), desc=keep(new cv.Mat());
    cv.cvtColor(image,gray,cv.COLOR_RGBA2GRAY);
    contrast.apply(gray,gray);
    detector.detectAndCompute(gray,keep(new cv.Mat()),keys,desc);
    if (keys.size()<14) reject();
    return {keys,desc};
  }
  const a=describe(before), b=describe(after);
  const matcher=keep(new cv.BFMatcher(cv.NORM_HAMMING,false));
  const pairs=keep(new cv.DMatchVectorVector());
  matcher.knnMatch(b.desc,a.desc,pairs,2);
  const unique=new Map();
  for (let i=0; i<pairs.size(); i++) {
    const pair=pairs.get(i);
    if (pair.size()===2) {
      const m=pair.get(0);
      if (m.distance < .78*pair.get(1).distance && m.distance < (unique.get(m.trainIdx)?.distance ?? Infinity))
        unique.set(m.trainIdx,m);
    }
    pair.delete();
  }
  const hits=[...unique.values()];
  if (hits.length<14) reject();
  const points=(keys,index)=>keep(cv.matFromArray(hits.length,1,cv.CV_32FC2,hits.flatMap(hit=>{
    const {x,y}=keys.get(hit[index]).pt;
    return [x,y];
  })));
  const src=points(b.keys,'queryIdx'), dst=points(a.keys,'trainIdx'), good=keep(new cv.Mat());
  const matrix=keep(cv.findHomography(src,dst,cv.RANSAC,3.5,good,3000,.995));
  if (matrix.empty()) reject();
  const h=matrix.data64F;
  const project=(x,y)=>{
    const z=h[6]*x+h[7]*y+h[8];
    if (!Number.isFinite(z) || z<=0) reject();
    return [(h[0]*x+h[1]*y+h[2])/z,(h[3]*x+h[4]*y+h[5])/z];
  };
  const corners=[[0,0],[after.cols,0],[after.cols,after.rows],[0,after.rows]].map(p=>project(...p));
  for (let i=0;i<4;i++) {
    const [x,y]=corners[i], [u,v]=corners[(i+1)%4], [r,s]=corners[(i+2)%4];
    // Reject flipped, degenerate and extreme extrapolations.
    if ((u-x)*(s-y)-(v-y)*(r-x) <= 0 || Math.hypot(u-x,v-y)>5*Math.max(before.cols,before.rows)) reject();
  }
  const inliers=hits.map((_,i)=>i).filter(i=>good.data[i]);
  if (inliers.length<14 || inliers.length/hits.length<.2) reject();
  const spread=(mat,image)=>{
    const hull=keep(new cv.Mat());
    const pts=keep(cv.matFromArray(inliers.length,1,cv.CV_32FC2,inliers.flatMap(i=>[mat.data32F[i*2],mat.data32F[i*2+1]])));
    cv.convexHull(pts,hull);
    return cv.contourArea(hull)/(image.rows*image.cols);
  };
  if (Math.min(spread(src,after),spread(dst,before))<.035) reject();
  const errors=inliers.map(i=>{
    const [x,y]=project(src.data32F[2*i],src.data32F[2*i+1]);
    return Math.hypot(x-dst.data32F[2*i],y-dst.data32F[2*i+1]);
  }).sort((x,y)=>x-y);
  return {matrix,matched:inliers.length,candidates:hits.length,error:+errors[Math.floor(errors.length/2)].toFixed(2)};
}

// Compare local structure, allowing small residual registration errors.
// A normalized correlation suppresses exposure shifts. Regularization keeps
// flat sky and low contrast sensor noise from dominating the response.
export function differences(a,b,width,height) {
  const stride=Math.max(5,Math.round(Math.max(width,height)/105));
  const radius=stride, pad=radius+3, samples=[];
  for (let y=pad; y<height-pad; y+=stride) {
    for (let x=pad; x<width-pad; x+=stride) {
      let best=1;
      for (let dy=-2; dy<=2; dy+=2) for (let dx=-2; dx<=2; dx+=2) {
        let sumA=0,sumB=0,aa=0,bb=0,ab=0,n=0;
        for (let j=-radius;j<=radius;j+=2) for (let i=-radius;i<=radius;i+=2) {
          const pos=(y+j)*width+x+i, u=a[pos], v=b[pos+dy*width+dx];
          sumA+=u; sumB+=v; aa+=u*u; bb+=v*v; ab+=u*v; n++;
        }
        const va=aa/n-(sumA/n)**2, vb=bb/n-(sumB/n)**2, cov=ab/n-sumA*sumB/(n*n);
        best=Math.min(best,1-(cov+100)/Math.sqrt((va+100)*(vb+100)));
      }
      samples.push({x,y,score:Math.max(0,best)});
    }
  }
  return {samples,stride};
}

export function summarize({samples,width,height},threshold) {
  const flags=samples.filter(p=>p.score>=threshold);
  // Rank neighbourhoods instead of selecting single, noisy peak pixels.
  const cols=Math.ceil(width/36), regions=new Map();
  for (const p of flags) {
    const key=Math.floor(p.y/36)*cols+Math.floor(p.x/36);
    const cell=regions.get(key) ?? {x:0,y:0,value:0};
    cell.x+=p.x*p.score; cell.y+=p.y*p.score; cell.value+=p.score;
    regions.set(key,cell);
  }
  const focus=[];
  for (const r of [...regions.values()].sort((a,b)=>b.value-a.value)) {
    const x=Math.round(r.x/r.value), y=Math.round(r.y/r.value);
    if (focus.every(p=>Math.hypot(p.x-x,p.y-y)>Math.max(width,height)*.16)) focus.push({x,y});
    if (focus.length===3) break;
  }
  return {flags,focus,percent:(100*flags.length/samples.length).toFixed(1)};
}

export function comparePhotos(cv,early,late) {
  const owned=[], keep=obj=>{owned.push(obj);return obj;};
  try {
    const a=keep(cv.matFromImageData(early)), b=keep(cv.matFromImageData(late));
    const {matrix,...stats}=fit(cv,a,b,keep);
    const aligned=keep(new cv.Mat());
    cv.warpPerspective(b,aligned,matrix,a.size());
    const mask=new Uint8Array(a.rows*a.cols), pixels=aligned.data;
    for(let i=0;i<mask.length;i++) mask[i]=pixels[4*i+3];
    const crop=sharedFrame(mask,a.cols,a.rows);
    if (crop.area<a.rows*a.cols*.25 || Math.min(crop.w,crop.h)<100) reject();
    function extract(image) {
      const view=keep(image.roi(new cv.Rect(crop.x,crop.y,crop.w,crop.h)));
      const rgba=keep(new cv.Mat()), gray=keep(new cv.Mat());
      // A ROI can have a larger row stride than width × 4. Materialize a packed copy.
      view.copyTo(rgba);
      cv.cvtColor(rgba,gray,cv.COLOR_RGBA2GRAY);
      cv.GaussianBlur(gray,gray,new cv.Size(5,5),1.2);
      return {data:rgba.data.slice(),gray:gray.data.slice()};
    }
    const first=extract(a), last=extract(aligned);
    const diff=differences(first.gray,last.gray,crop.w,crop.h);
    if (diff.samples.filter(p=>p.score>.48).length>diff.samples.length*.55) reject();
    return {...stats,...diff,crop,width:crop.w,height:crop.h,coverage:Math.round(100*crop.area/(a.rows*a.cols)),
      before:first.data,after:last.data};
  } finally {
    for (const obj of owned.reverse()) obj.delete();
  }
}
