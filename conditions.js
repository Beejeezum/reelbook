// Public park coordinates only. No GPS, logs, catch information or uploads.
// NOAA equations https://gml.noaa.gov/grad/solcalc/solareqns.PDF
// https://api.tidesandcurrents.noaa.gov/api/prod/
// https://www.weather.gov/documentation/services-web-api
const fieldWeather = (() => {
  const et = 'America/New_York', dayMs=86400000
  const stamp=(value,style)=>new Intl.DateTimeFormat('en-US',{timeZone:et,...style}).format(value)
  const hm=d=>stamp(d,{hour:'numeric',minute:'2-digit'}).toLowerCase()
  const day=d=>stamp(d,{month:'short',day:'numeric'})
  const midnight=d=>{const [m,day,y]=stamp(d,{year:'numeric',month:'numeric',day:'numeric'}).split('/').map(Number);return Date.UTC(y,m-1,day)}
  const dateCode=ms=>new Date(ms).toISOString().slice(0,10).replaceAll('-','')
  const solar=(lat,lng,time)=>{
    const {PI,cos,sin,tan,acos}=Math, rad=PI/180
    const base=midnight(time),year=new Date(base).getUTCFullYear(),jan=Date.UTC(year,0,1)
    const g=2*PI*(base-jan)/(Date.UTC(year+1,0,1)-jan)
    const eq=229.18*(0.000075+0.001868*cos(g)-0.032077*sin(g)-0.014615*cos(2*g)-0.040849*sin(2*g))
    const dec=0.006918-0.399912*cos(g)+0.070257*sin(g)-0.006758*cos(2*g)+0.000907*sin(2*g)-0.002697*cos(3*g)+0.00148*sin(3*g)
    const angle=acos(cos(90.833*rad)/(cos(lat*rad)*cos(dec))-tan(lat*rad)*tan(dec))/rad
    return [angle,-angle].map(a=>base+60000*Math.round(720-4*(lng+a)-eq))
  }
  function station(spot){
    if(spot.water!=='Saltwater')return null
    if(/Red Reef|Rutherford/i.test(spot.name))return ['8722816','Lake Boca Raton']
    if(/South Inlet|Deerfield/i.test(spot.name))return ['8722862','Hillsboro Inlet ocean']
    if(/Ocean Ridge|Gulfstream/i.test(spot.name))return ['8722670','Lake Worth Pier ocean']
    return null
  }
  const anchor=(url,text)=>'<a target="_blank" rel="noreferrer" href="'+url+'">'+text+' ↗</a>'
  const safe=s=>String(s??'').slice(0,100).replace(/[<>&]/g,'')
  async function get(url){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5200)
    try{
      const r=await fetch(url,{referrerPolicy:'no-referrer',credentials:'omit',signal:controller.signal})
      if(!r.ok)throw Error('HTTP')
      return await r.json()
    }finally{clearTimeout(timer)}
  }
  function phase(data,now){
    const a=(data.predictions||[]).filter(p=>['H','L'].includes(p.type)&&/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(p.t)).map(p=>({time:Date.parse(p.t.replace(' ','T')+':00Z'),hi:p.type==='H'})).filter(p=>Number.isFinite(p.time)).sort((a,b)=>a.time-b.time)
    const n=a.findIndex(p=>p.time>now),last=a[n-1],next=a[n]
    if(!last||!next||next.hi===last.hi||next.time-last.time>14*3600000)throw Error('tide gap')
    return {rising:next.hi,events:a.slice(n,n+2)}
  }
  async function tide(st,now){
    const params=new URLSearchParams({station:st[0],product:'predictions',datum:'MLLW',interval:'hilo',time_zone:'gmt',units:'english',format:'json',application:'Reelbook',begin_date:dateCode(now-dayMs),end_date:dateCode(now+dayMs)})
    const a=phase(await get('https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?'+params),now)
    return '<div class="eyebrow">NOAA · '+st[1]+'</div><strong>'+(a.rising?'Rising':'Falling')+'</strong> · '+a.events.map(p=>(p.hi?'High ':'Low ')+(day(now)!==day(p.time)?day(p.time)+' ':'')+hm(p.time)).join(' · ')+'<br><small>Predicted height trend at a nearby station. Timing can shift here. Watch the actual drift before adding weight. Tide height alone cannot tell you current speed or direction.</small>'
  }
  function weatherCard(data,now){
    const issued=Date.parse(data.properties.updateTime);
    if(!Number.isFinite(issued)||issued>now+300000||now-issued>12*3600000)throw Error('forecast source stale or unknown');
    const p=data.properties.periods.filter(x=>Date.parse(x.endTime)>now&&Date.parse(x.startTime)<now+3*3600000)
    if(!p.length||Date.parse(p[0].startTime)>now||!p[0].windSpeed||!p[0].shortForecast)throw Error('forecast gap')
    const current=p[0],rain=p.find(x=>/thunder|lightning/i.test(x.shortForecast))
    const mph=Number.parseInt(current.windSpeed,10)
    const tip=rain?'Thunderstorms in the outlook. Postpone exposed fishing. If you hear thunder, immediately shelter in a building with plumbing or power, or an enclosed metal-roof vehicle with windows up.':mph>=12?'Wind may bow the line. Try a sheltered bank and short, low casts.':'Check the wind at the bank. Start with short casts to see how fast the bait drifts.'
    return '<div class="eyebrow">NWS · hourly forecast</div><strong>'+(Number.isFinite(current.temperature)?current.temperature+'°'+safe(current.temperatureUnit)+' air · ':'')+safe(current.windDirection)+' '+safe(current.windSpeed)+'</strong> · '+safe(current.shortForecast)+'<div class="'+(rain?'notice':'sub')+'">'+tip+'</div><small>Source updated '+day(issued)+' '+hm(issued)+' ET · Valid '+hm(Date.parse(current.startTime))+'–'+hm(Date.parse(current.endTime))+' ET. Air forecast, not measured water temperature.</small>'
  }
  async function weather(coords,now){
    const url=(await get('https://api.weather.gov/points/'+coords)).properties.forecastHourly
    if(!/^https:\/\/api\.weather\.gov\/gridpoints\/[A-Za-z]{3}\/\d+,\d+\/forecast\/hourly$/.test(url))throw Error('forecast url')
    return weatherCard(await get(url),now)
  }
  return {solar,station,phase,weatherCard,weather,tide,hm,day,anchor}
})()
function conditions(container,spot){
  const {solar,station,weather,tide,hm,day,anchor}=fieldWeather
  const st=station(spot),lat=Number(spot.lat).toFixed(4),lng=Number(spot.lng).toFixed(4)
  const wxLink=anchor('https://forecast.weather.gov/MapClick.php?lat='+lat+'&lon='+lng,'NWS forecast')
  const tideLink=st?anchor('https://tidesandcurrents.noaa.gov/noaatidepredictions.html?id='+st[0],'NOAA tides'):''
  const buttonText=st?'Check wind & tides':'Check local forecast'
  container.innerHTML='<div class="soft"><div data-light></div><div aria-live="polite"><div data-wx></div><div data-tide></div></div><button type="button" class="outline" style="margin-top:12px;width:100%">'+buttonText+'</button><div class="row wrap between" style="margin-top:9px;font-size:14px">'+wxLink+tideLink+'</div></div>'
  const q=s=>container.querySelector(s),button=q('button')
  function light(now){
    let [rise,set]=solar(+lat,+lng,now)
    const tomorrow=now>=set
    if(tomorrow)[rise,set]=solar(+lat,+lng,set+12*3600000)
    q('[data-light]').innerHTML='<div class="eyebrow" style="margin-top:0">'+(tomorrow?'Tomorrow':'Today')+' · '+day(rise)+' · Eastern</div><strong>Sunrise '+hm(rise)+' · Sunset '+hm(set)+'</strong><br><small>Approximate light times. Follow posted park hours.</small>'
  }
  light(Date.now())
  let lastChecked=0
  container.checkAge=()=>{
    let now=Date.now()
    light(now)
    if(!lastChecked||now-lastChecked<15*60000)return
    q('[data-wx]').textContent='Conditions are more than 15 minutes old. Tap to refresh.'
    q('[data-tide]').textContent=''
    button.textContent=buttonText
    lastChecked=0
  }
  button.onclick=async()=>{
    const now=Date.now(),wx=q('[data-wx]'),t=q('[data-tide]')
    light(now)
    button.disabled=true
    button.textContent='Checking…'
    wx.textContent='Loading hourly forecast…'
    t.textContent=st?'Loading tide predictions…':''
    const jobs=[weather(lat+','+lng,now).then(html=>wx.innerHTML=html).catch(()=>wx.textContent='No hourly data. Open the NWS forecast below.')]
    if(st)jobs.push(tide(st,now).then(html=>t.innerHTML=html).catch(()=>t.textContent='No tide data. Check '+st[1]+' at NOAA below.'))
    await Promise.all(jobs)
    lastChecked=now
    button.disabled=false
    button.textContent='Refresh · '+day(now)+' '+hm(now)+' ET'
  }
}

if(typeof document!=='undefined'&&typeof setInterval==='function'){
 const verify=()=>document.querySelectorAll('#conditions,#quickWeather').forEach(c=>c.checkAge?.())
 setInterval(verify,60000)
 document.addEventListener('visibilitychange',verify)
}
