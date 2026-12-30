import cv from '@techstark/opencv-js';
import {comparePhotos} from './vision.mjs';

self.onmessage=({data})=>{
  cv.then(()=>{
    try {
      const result=comparePhotos(cv,data.early,data.late);
      self.postMessage({result},[result.before.buffer,result.after.buffer]);
    } catch (e) {
      self.postMessage({error:e.message?.startsWith('Too few')?e.message:'Comparison failed. Try smaller, clear views of the same building.'});
    }
  });
};
