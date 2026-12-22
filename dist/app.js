'use strict';
const $ = id => document.getElementById(id);
const films = [
  {name:'Daylight 100', note:'Clean · neutral', gains:[1,1,1], contrast:1.02, thumb:'contrast(1.02)'},
  {name:'Honey 200', note:'Warm · mellow', gains:[1.1,1.015,.88], contrast:.95, thumb:'sepia(.3) saturate(1.2)'},
  {name:'Tide 400', note:'Cool · crisp', gains:[.91,1.025,1.09], contrast:1.11, thumb:'saturate(.85) hue-rotate(9deg)'},
  {name:'Silver 800', note:'Mono · bold', gains:[1,1,1], contrast:1.22, mono:true, thumb:'grayscale(1) contrast(1.22)'}
];
const video=$('video'), view=$('view'), sample=new Image();
const preview=view.getContext('2d',{willReadFrequently:true});
let film=1, source=null, stream=null, request=0, previousTime=-1, exportFile=null, exportURL=null;
let tables, contrast, lift, frameRequest=0;
function configure(){
  const stock=films[film], matte=$('body').value==='1';
  contrast=stock.contrast*(matte?.86:1);
  lift=matte?9:0;
  const exposure=2**Number($('exposure').value);
  tables=stock.gains.map(gain=>Uint8ClampedArray.from({length:256},(_,v)=>((v*gain*exposure-128)*contrast+128+lift)));
  $('ev').textContent=Number($('exposure').value)+' EV';
  $('size').textContent='1080 × '+$('ratio').value;
  $('readout').textContent=stock.name+' / '+$('zoom').value+'×';
  const height=Number($('ratio').value);
  view.width=Math.round(480*1080/height);view.height=480;
  if(source) draw(preview);
}
function draw(ctx){
  const w=ctx.canvas.width,h=ctx.canvas.height;
  const iw=source.videoWidth||source.naturalWidth,ih=source.videoHeight||source.naturalHeight;
  if(!iw||!ih)return false;
  const scale=Math.max(w/iw,h/ih)*Number($('zoom').value);
  ctx.drawImage(source,(iw-w/scale)/2,(ih-h/scale)/2,w/scale,h/scale,0,0,w,h);
  const frame=ctx.getImageData(0,0,w,h), pixels=frame.data;
  const [red,green,blue]=tables, mono=films[film].mono;
  for(let i=0;i<pixels.length;i+=4){
    if(mono){
      const gray=red[Math.round(.299*pixels[i]+.587*pixels[i+1]+.114*pixels[i+2])];
      pixels[i]=pixels[i+1]=pixels[i+2]=gray;
    }else{
      pixels[i]=red[pixels[i]];pixels[i+1]=green[pixels[i+1]];pixels[i+2]=blue[pixels[i+2]];
    }
  }
  ctx.putImageData(frame,0,0);return true;
}
function loop(){
  if(source!==video)return;
  if(video.readyState>=2 && previousTime!==video.currentTime){draw(preview);previousTime=video.currentTime}
  frameRequest=requestAnimationFrame(loop);
}
function stopCamera(){
  cancelAnimationFrame(frameRequest);
  if(stream)stream.getTracks().forEach(track=>track.stop());
  stream=null;video.srcObject=null;$('camera').textContent='Start camera';
}
function selectSource(item,label){
  source=item;$('mode').textContent=label;$('shoot').disabled=false;configure();
}
films.forEach((stock,index)=>{
  const button=document.createElement('button');button.className='stock';
  button.innerHTML='<img src="sample.jpg" alt=""><b></b><small></small>';
  button.firstChild.style.filter=stock.thumb;button.querySelector('b').textContent=stock.name;button.querySelector('small').textContent=stock.note;
  button.setAttribute('aria-pressed',String(index===film));
  button.onclick=()=>{film=index;[...$('films').children].forEach((el,i)=>el.setAttribute('aria-pressed',String(i===film)));configure()};
  $('films').append(button);
});
for(const id of ['body','zoom','ratio','exposure'])$(id).oninput=configure;
sample.onload=()=>{if(!source)selectSource(sample,'Sample frame')};sample.src='sample.jpg';configure();
$('status').textContent='Choose a film, start the live camera, or import a photo.';
$('camera').onclick=async()=>{
  const id=++request;
  if(stream){stopCamera();selectSource(sample,'Sample frame');$('status').textContent='Camera stopped.';return}
  if(!window.isSecureContext || !navigator.mediaDevices?.getUserMedia){
    $('status').textContent='Live camera is unavailable in this browser. Open Halation directly in Chrome or Safari over HTTPS, or use Take photo with device camera.';
    return;
  }
  let opened;
  $('camera').disabled=true;
  $('status').textContent='Waiting for camera permission. Choose Allow if prompted.';
  try{
    opened=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1440}},audio:false});
    if(id!==request){opened.getTracks().forEach(t=>t.stop());return}
    stream=opened;video.srcObject=opened;await video.play();
    if(id!==request)return;
    $('camera').textContent='Stop camera';selectSource(video,'Live camera');previousTime=-1;loop();
    $('status').textContent='Camera ready. Frame your shot.';
  }catch(e){
    if(id!==request)return;
    stopCamera();
    const reason=e.name==='NotAllowedError'?'Camera access was denied or restricted.':e.name==='NotFoundError'?'No camera was detected.':'Could not start the live camera.';
    $('status').textContent=reason+' Allow camera access in Chrome or Safari, or use Take photo with device camera.';
  }finally{
    if(id===request)$('camera').disabled=false;
  }
};
async function importPhoto(e){
  const file=e.target.files[0];if(!file)return;
  const photo=new Image(),url=URL.createObjectURL(file);
  try{
    $('status').textContent='Opening your photo…';
    await new Promise((resolve,reject)=>{photo.onload=resolve;photo.onerror=reject;photo.src=url});
    ++request;stopCamera();$('camera').disabled=false;selectSource(photo,'Imported photo');$('status').textContent='Photo loaded. Choose a frame and film.';
  }catch{$('status').textContent='Could not read that image. Try a JPEG or PNG.'}
  finally{URL.revokeObjectURL(url);e.target.value=''}
}
$('file').onchange=importPhoto;
$('native-camera').onchange=importPhoto;
$('shoot').onclick=async()=>{
  const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=Number($('ratio').value);
  const name='halation-'+films[film].name.toLowerCase().replace(' ','-')+'-'+Date.now()+'.jpg';
  $('shoot').disabled=true;
  try{
    if(!draw(canvas.getContext('2d')))throw Error();
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.94));if(!blob)throw Error();
    if(exportURL)URL.revokeObjectURL(exportURL);
    exportURL=URL.createObjectURL(blob);exportFile=new File([blob],name,{type:'image/jpeg'});
    $('save').href=exportURL;$('save').download=name;$('result').hidden=false;
    $('share').hidden=!navigator.canShare?.({files:[exportFile]});
    $('status').textContent='Frame captured. Save or share your JPEG.';
  }catch{$('status').textContent='Capture failed. Please try again.'}
  finally{$('shoot').disabled=false}
};
$('share').onclick=async()=>{
  try{await navigator.share({files:[exportFile]})}
  catch(e){if(e.name!=='AbortError')$('status').textContent='Sharing unavailable. Use Save JPEG.'}
};
window.addEventListener('pagehide',()=>{++request;stopCamera();$('camera').disabled=false;if(source===video)selectSource(sample,'Sample frame')});
