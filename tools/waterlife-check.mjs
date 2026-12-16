import assert from 'node:assert/strict'
import {openBrowser} from './local-browser.mjs'
for(const {width,height} of [{width:360,height:640},{width:393,height:852},{width:1000,height:900}]){
 const b=await openBrowser({width,height,reduced:true,rootDir:'dist'});
 try{
  await b.evaluate('go(1)');await b.until("!!document.querySelector('.bankBar button')");
  if(width<720)await b.until("document.querySelector('.bankBar button').getBoundingClientRect().bottom<=document.querySelector('nav').getBoundingClientRect().top+1");
  const mapHit=await b.evaluate("(()=>{const button=document.querySelector('.bankBar button'),r=button.getBoundingClientRect();return {bottom:r.bottom,nav:document.querySelector('nav').getBoundingClientRect().top,x:r.x+r.width/2,y:r.y+r.height/2,hit:button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}})()");
  if(width<720)assert.ok(mapHit.bottom<=mapHit.nav+1,'Entire map zoom control must clear navigation');
  assert.equal(mapHit.hit,true,'Map zoom control must be above navigation and receive pointer input');
  await b.send('Input.dispatchMouseEvent',{type:'mousePressed',x:mapHit.x,y:mapHit.y,button:'left',clickCount:1});
  await b.send('Input.dispatchMouseEvent',{type:'mouseReleased',x:mapHit.x,y:mapHit.y,button:'left',clickCount:1});
  assert.equal(await b.evaluate("!!Array.from(document.querySelectorAll('.atlasTools button')).find(b=>b.textContent==='Shore insights')"),true);
  await b.evaluate('go(0)');await b.evaluate("Array.from(document.querySelectorAll('button')).find(x=>x.textContent==='Explore all waterlife').click()");
  assert.match(await b.evaluate("document.querySelector('dialog').innerText"),/620 fish checklist entries and 15 wildlife groups/);
  await b.evaluate("const input=document.querySelector('#waterlifeSearch');input.value='lionfish';input.dispatchEvent(new Event('input',{bubbles:true}))");
  assert.equal(await b.evaluate("document.querySelectorAll('.waterlifeRow').length"),1);
  await b.evaluate("document.querySelector('.waterlifeRow').click()");
  assert.match(await b.evaluate("document.querySelector('dialog').innerText"),/Possible venomous spines/);
  await b.evaluate("document.querySelector('dialog button:last-child').click();setWaterlifeFilter('fresh');document.querySelector('#waterlifeSearch').value='';waterlifeQuery='';renderWaterlife()");
  assert.ok(await b.evaluate('waterlifeResults().some(f=>f.name.includes("Clown Knifefish"))'));
  await b.evaluate("setWaterlifeFilter('wildlife');waterlifeQuery='';renderWaterlife()");
  assert.equal(await b.evaluate("document.querySelectorAll('.waterlifeRow').length"),15);
  await b.evaluate("document.querySelector('#waterlifeSearch').value='<script>';document.querySelector('#waterlifeSearch').dispatchEvent(new Event('input'))");
  assert.match(await b.evaluate("document.querySelector('#waterlifeResults').innerText"),/No checklist match/);
  assert.equal(await b.evaluate("document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth+1"),true);
  await b.evaluate("modal.close();go(2);go(0);openWaterlife();waterlifeQuery='';waterlifeFilter='all';waterlifeLimit=40;renderWaterlife();document.querySelector('#waterlifeResults button:last-child').click()");
  assert.equal(await b.evaluate("document.querySelectorAll('.waterlifeRow').length"),80);
  await b.evaluate("logWaterlife(waterlife.find(f=>f.name==='Lionfish').id);document.querySelector('#record').requestSubmit()");
  await b.until('logs.length===1');
  assert.equal(await b.evaluate('logs[0].species'),-1);
  assert.equal(await b.evaluate('logs[0].speciesLabel'),'Lionfish');
  await b.evaluate("entry(false,logs[0]);document.querySelector('[name=speciesLabel]').value='<img src=x onerror=alert(1)>';document.querySelector('#record').requestSubmit()");
  await b.until("document.querySelector('main h3')?.textContent==='<img src=x onerror=alert(1)>'");
  assert.equal(await b.evaluate("document.querySelector('main h3 img')"),null);
  const origin=await b.evaluate('location.origin');await b.send('Page.navigate',{url:origin+'/'});
  await b.until("typeof go==='function' && document.readyState==='complete' && logs.length===1 && typeof openWaterlife==='function'");
  assert.equal(await b.evaluate('logs[0].speciesLabel'),'<img src=x onerror=alert(1)>');
  assert.deepEqual(b.errors,[]);
  console.log('PASS built waterlife discovery',width,'search, lionfish warning, freshwater, wildlife, safe input, paging, viewport');
 }finally{await b.close()}
}
