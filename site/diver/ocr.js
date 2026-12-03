(()=>{'use strict';
let libraryPromise=null,workerPromise=null;
function loadLibrary(){
 if(window.Tesseract)return Promise.resolve(window.Tesseract);
 if(libraryPromise)return libraryPromise;
 libraryPromise=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src='https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js';
  script.async=true;
  script.onload=()=>window.Tesseract?resolve(window.Tesseract):reject(Error('OCR library loaded without its API.'));
  script.onerror=()=>reject(Error('Could not load the OCR library. Check your internet connection and try again.'));
  document.head.appendChild(script);
 });
 return libraryPromise;
}
async function worker(){
 const api=await loadLibrary();
 if(!workerPromise)workerPromise=api.createWorker('eng');
 return workerPromise;
}
async function recognize(imageUrl,onProgress){
 const w=await worker();
 const result=await w.recognize(imageUrl,{});
 return {text:result?.data?.text||'',confidence:result?.data?.confidence??null};
}
window.PWC_OCR={recognize};
})();