// Call from a tap. The only data returned is a local image File.
// The level estimates orientation relative to gravity, never distance or length.
function liveCamera(onPhoto) {
  if (document.querySelector('dialog.rbCamera')) return;
  const ui = document.createElement('dialog');
  ui.className = 'rbCamera';
  ui.setAttribute('aria-label', 'Photograph catch');
  ui.innerHTML = `
  <style>
  dialog.rbCamera {background:#081c1b;color:white;border:none;width:100vw;max-width:none;height:100vh;height:100dvh;max-height:none;margin:0;padding:0;overflow:hidden;overscroll-behavior:contain;color-scheme:dark}
  .rbCamera[open]{display:grid;grid-template-rows:auto minmax(0,1fr) auto}
  .rbCamera header,.rbCamera section,.rbCamera footer{display:flex;align-items:center;gap:12px;justify-content:space-between;background:transparent;color:white;border:0;margin:0;padding:10px 16px}
  .rbCamera header{padding-top:max(10px,env(safe-area-inset-top))}
  .rbCamera footer{padding-bottom:max(14px,env(safe-area-inset-bottom));font-size:14px}
  .rbCamera button{color:white;background:#22433f;border:1px solid #6a8381;min-width:52px;min-height:52px;padding:8px 12px;font-weight:700;font-size:15px;line-height:1.2;touch-action:manipulation;white-space:normal;justify-content:center}
  .rbCamera button:focus-visible{outline:3px solid #fff}
  .rbCamera button:active{background:#486a66}
  .rbCamera .rbView{display:grid;place-items:center;position:relative;overflow:hidden;background:#021211}
  .rbCamera video{display:block;width:100%;height:100%;object-fit:contain;position:absolute;inset:0}
  .rbCamera .rbMsg{position:relative;margin:12px;max-width:32em;text-align:center;line-height:1.45;font-size:16px;padding:8px;color:white;background:#021211e6;border-radius:12px;max-height:95%;overflow:auto}
  .rbCamera .rbHint{font-size:14px;line-height:1.35;text-align:center;margin:auto;padding:8px 16px 0;max-width:36em;color:#e7f4ef}
  .rbCamera .rbTilt{position:absolute;top:8px;left:50%;transform:translateX(-50%);font-size:15px;border-radius:32px;background:#001817ea;color:white;border:1px solid #a7bab5;padding:7px 14px;white-space:nowrap;font-variant-numeric:tabular-nums}
  .rbCamera .rbTilt.good{background:#adf5c7;color:#092b25}
  .rbCamera .rbSnap{padding:0;border:4px solid #fff;border-radius:50%;width:76px;height:76px;background:#ffb357;box-shadow:inset 0 0 0 5px #081c1b;flex:none;color:#102d29}
  .rbCamera .rbSnap:active{background:white}
  .rbCamera footer button:not(.rbSnap){flex:1;max-width:165px}
  .rbCamera [hidden]{display:none!important}
  @media(orientation:landscape) and (max-height:560px){
    .rbCamera[open]{grid-template-columns:minmax(0,1fr) 190px;grid-template-rows:auto 1fr}
    .rbCamera .rbView{grid-column:1;grid-row:1/-1}
    .rbCamera header{grid-column:2;padding:4px 8px}
    .rbCamera section{padding:0}
    .rbCamera .rbPanel{overflow:auto;display:flex;flex-direction:column;justify-content:safe center}
    .rbCamera .rbHint{font-size:13px;padding:4px 6px}
    .rbCamera footer{display:grid;grid-template-columns:1fr 1fr;padding:4px;gap:5px}
    .rbCamera .rbSnap{grid-column:1/-1;grid-row:1;justify-self:center;width:64px;height:64px}
    .rbCamera footer button{font-size:14px;padding:4px}
  }
  </style>
  <header><strong>Catch camera</strong><button type="button" autofocus data-cancel>Close</button></header>
  <div class="rbView">
    <video autoplay playsinline muted aria-label="Live camera preview"></video>
    <div class="rbMsg" role="status">Allow camera access or choose an existing photo.</div>
    <div class="rbTilt" hidden></div>
  </div>
  <div class="rbPanel">
    <div class="rbHint">Shoot straight down. Fit the whole fish and a known length side by side on a flat surface. Level checks tilt only.</div>
    <footer>
      <button type="button" data-pick>Photos</button>
      <button type="button" class="rbSnap" aria-label="Take photo" disabled><svg viewBox="0 0 24 24" width="30" height="30" style="width:30px;height:30px" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 7h5l2-3h6l2 3h5v13H2z"/><circle cx="12" cy="13" r="4"/></svg></button>
      <button type="button" data-level>Level</button>
    </footer>
  </div>
  <input hidden type="file" accept="image/*">`;
  document.body.append(ui);
  const get = s => ui.querySelector(s);
  const video = get('video'), msg = get('.rbMsg'), snap = get('.rbSnap');
  const picker = get('input'), tilt = get('.rbTilt'), level = get('[data-level]');
  let stream, closed = false, turn = 0, levelTurn = 0, timer, waiting, busy = false;
  function pauseLevel(){
    levelTurn++;
    clearTimeout(timer);
    window.removeEventListener('deviceorientation', orientation);
    tilt.hidden = true;
    level.textContent = 'Level';
    level.disabled = false;
    level.setAttribute('aria-pressed','false');
  }
  function stop(){
    turn++;
    clearTimeout(waiting);
    pauseLevel();
    snap.disabled = true;
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = undefined;
    video.srcObject = null;
  }
  function finish(file){
    if(closed) return;
    closed = true;
    stop();
    document.removeEventListener('visibilitychange', hide);
    window.removeEventListener('pagehide', finishPage);
    if(ui.open) ui.close();
    ui.remove();
    if(file) onPhoto(file);
  }
  function finishPage(){ finish(); }
  function hide(){
    if(document.hidden && !busy) fail('Camera paused while away.');
  }
  function fail(message){
    if(closed) return;
    stop();
    msg.textContent = message + ' Choose Photos or try again.';
    const native=document.createElement('button');
    native.type='button';native.textContent='Use phone camera';native.style.cssText='margin:14px auto 0;width:100%';
    native.onclick=()=>{picker.setAttribute('capture','environment');picker.value='';picker.click()};
    msg.append(native);
    msg.hidden = false;
    level.removeAttribute('aria-pressed');
    level.textContent = 'Retry';
    level.onclick = start;
  }
  function showTilt(value, good = false){
    tilt.hidden = false;
    tilt.textContent = value;
    tilt.classList.toggle('good',good);
  }
  function orientation(e){
    if(!Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return;
    // Dot product of screen normal and up axis in the device orientation model.
    const r = Math.PI/180;
    const angle = Math.round(Math.acos(Math.cos(e.beta*r)*Math.cos(e.gamma*r))/r);
    showTilt(angle <= 4 ? 'Level · '+angle+'°' : 'Tilt '+angle+'° · flatten phone', angle <= 4);
    clearTimeout(timer);
    timer = setTimeout(()=>showTilt('Waiting for motion data'),3500);
  }
  async function enableLevel(){
    if(!tilt.hidden){ pauseLevel(); return; }
    const serial = ++levelTurn;
    level.disabled = true;
    try {
      const D = window.DeviceOrientationEvent;
      if(!D) throw Error();
      if(typeof D.requestPermission === 'function' && await D.requestPermission() !== 'granted') throw Error();
      if(closed || serial!==levelTurn) return;
      showTilt('Checking tilt…');
      window.addEventListener('deviceorientation',orientation);
      timer=setTimeout(()=>showTilt('No tilt data · align by eye'),3000);
    } catch {
      if(closed || serial!==levelTurn) return;
      showTilt('Level unavailable · align by eye');
    }
    level.disabled = false;
    level.setAttribute('aria-pressed','true');
    level.textContent = 'Hide level';
  }
  async function start(){
    stop();
    busy = false;
    level.onclick = enableLevel;
    level.disabled = true;
    msg.hidden = false;
    msg.textContent = 'Allow camera access or choose an existing photo.';
    const id = turn;
    if(!navigator.mediaDevices?.getUserMedia) return fail('Live camera unavailable here. Open in a browser over HTTPS.');
    try{
      const media = await navigator.mediaDevices.getUserMedia({
        audio:false, video:{facingMode:{ideal:'environment'},width:{ideal:2560},height:{ideal:1440}}
      });
      if(closed || id!==turn){ media.getTracks().forEach(t=>t.stop()); return; }
      stream = media;
      const track = media.getVideoTracks()[0];
      track.onended = ()=>{ if(id===turn && !busy) fail('Camera disconnected.'); };
      video.srcObject = media;
      video.muted = true;
      waiting = setTimeout(()=>{ if(id===turn) fail('No preview received.'); },10000);
      await video.play();
      if(closed || id!==turn) return;
      clearTimeout(waiting);
      msg.hidden = true;
      level.disabled = track.getSettings?.().facingMode==='user';
      if(level.disabled) showTilt('Front camera · align by eye');
      snap.disabled = false;
    }catch(e){
      if(id===turn) fail(e.name==='NotAllowedError' ? 'Camera blocked. Check browser permissions.' : 'Cannot open the camera. Close other camera apps.');
    }
  }
  snap.onclick = ()=>{
    if(busy || !stream || snap.disabled) return;
    if(!video.videoWidth || !video.videoHeight) return fail('Image is not ready.');
    busy = true;
    snap.disabled = true;
    try{
      const image = document.createElement('canvas');
      image.width = video.videoWidth;
      image.height = video.videoHeight;
      image.getContext('2d').drawImage(video,0,0);
      stop();
      msg.hidden = false;
      msg.textContent = 'Preparing photo…';
      image.toBlob(blob=>{
        if(closed) return;
        if(!blob) return fail('Photo could not be processed.');
        finish(new File([blob],'catch-'+Date.now()+'.jpg',{type:'image/jpeg'}));
      },'image/jpeg',.94);
    }catch{ fail('Unable to capture this frame.'); }
  };
  get('[data-pick]').onclick=()=>{
    fail('Choose an image when ready.');
    picker.removeAttribute('capture');picker.value='';picker.click();
  };
  picker.oncancel=()=>fail('No image selected.');
  picker.onchange=()=>{ if(picker.files[0]) finish(picker.files[0]); };
  get('[data-cancel]').onclick=finishPage;
  ui.onclose=finishPage;
  ui.showModal();
  window.addEventListener('pagehide',finishPage);
  document.addEventListener('visibilitychange',hide);
  start();
  return finishPage;
}
