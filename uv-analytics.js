/* Medición GA4 de UV Store: únicamente después de consentimiento explícito. */
export const MEASUREMENT_ID = 'G-491J14BXTS';
export const VISIT_TTL = 30 * 60 * 1000;
const CONSENT = 'uv-ga-consent-v1';
const JOURNEY = 'uv-ga-journey-v1';
export function routeType(raw) {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' || u.hostname !== 'uvstore.shop') return null;
    if (/^\/experiencia\/?(?:index\.html)?$/.test(u.pathname)) return 'experience';
    if (/^\/p\/[^/]+\/?$/.test(u.pathname)) return 'product';
    if (u.pathname !== '/' && u.pathname !== '/index.html') return null;
    if (/^#figura(?:\/|$)/.test(u.hash)) return 'product';
    return 'catalog';
  } catch { return null; }
}
export function safeLocation(raw) {
  const type = routeType(raw);
  if (!type) return '';
  return 'https://uvstore.shop' + (type === 'experience' ? '/experiencia/' : '/');
}
export function safeReferrer(raw) {
  try { const u = new URL(raw); return /^https?:$/.test(u.protocol) ? u.origin + '/' : ''; } catch { return ''; }
}
export function sessionVisit(previous, now) {
  if (previous && Number.isFinite(previous.started) && now >= previous.started && now - previous.started < VISIT_TTL && Array.isArray(previous.milestones) && Array.isArray(previous.clicks)) return {...previous};
  return {started:now, entered:false, arrived:false, milestones:[], clicks:[]};
}
export function markArrival(previous, route, now) {
  if (!previous || !previous.entered || previous.arrived || !['catalog','product'].includes(route) || !Number.isFinite(previous.started) || now < previous.started || now - previous.started >= VISIT_TTL) return null;
  return {...previous, arrived:true, arrivalType:route};
}
export function progressMilestones(value, seen=[]) {
  const p=Math.max(0,Math.min(100,Math.round(value)));
  return [25,50,75,100].filter(n=>p>=n&&!seen.includes(n));
}
export function classifyClick(raw) {
  try { const url=new URL(raw,'https://uvstore.shop/');
    if (url.protocol==='https:' && url.hostname==='wa.me') return 'experience_whatsapp_click';
    const route=routeType(url.href);
    return route==='product'?'experience_product_click':route==='catalog'?'experience_catalog_click':null;
  } catch { return null; }
}
function boot() {
  const W=window,D=document,loc=W.location,initial=routeType(loc.href);
  // El entorno de desarrollo, otras páginas, el sistema y las cuentas privadas no envían eventos.
  if (!initial || initial==='product' && loc.pathname.startsWith('/p/')) return;
  const read=(storage,key)=>{try{return W[storage].getItem(key)}catch{return null}};
  const save=(storage,key,value)=>{try{W[storage].setItem(key,value)}catch{}};
  const remove=(storage,key)=>{try{W[storage].removeItem(key)}catch{}};
  let consent=read('localStorage',CONSENT),active=false,loaded=false,lastPage='',progressQueued=false;
  let journey=null;
  const disabledKey='ga-disable-'+MEASUREMENT_ID;
  W[disabledKey]=true;
  function consentCommand(){W.dataLayer=W.dataLayer||[];W.dataLayer.push(arguments);}
  function emit(name, params={}) {
    if (!active||consent!=='yes'||!routeType(loc.href)) return;
    // Sólo rutas genéricas; jamás enviamos consultas, fragmentos, URLs de producto, nombres o formularios.
    const route=routeType(loc.href);
    consentCommand('event',name,{page_location:safeLocation(loc.href),page_referrer:safeReferrer(D.referrer),page_title:route==='experience'?'Experiencia UV Store':route==='product'?'Figura UV Store':'Catálogo UV Store',route_type:route,...params,send_to:MEASUREMENT_ID});
  }
  function readJourney(){try{return JSON.parse(read('sessionStorage',JOURNEY)||'null')}catch{return null}}
  function writeJourney(){if(journey)save('sessionStorage',JOURNEY,JSON.stringify(journey));}
  function trackPage(){
    if(!active)return;
    const route=routeType(loc.href);
    if(!route)return;
    const page=route+'|'+safeLocation(loc.href);
    if(page!==lastPage){lastPage=page;emit('page_view');}
    if(route==='experience'){
      journey=sessionVisit(readJourney(),Date.now());
      if(!journey.entered){journey.entered=true;writeJourney();emit('experience_entry');}
      else writeJourney();
      trackProgress();
    } else {
      journey=markArrival(readJourney(),route,Date.now());
      if(journey){
        writeJourney();
        const elapsed=Math.max(0,Math.round((Date.now()-journey.started)/1000));
        emit('catalog_arrived_from_experience',{destination_type:route,elapsed_seconds:elapsed});
        if(route==='product')emit('product_arrived_from_experience',{elapsed_seconds:elapsed});
      }
    }
  }
  function trackProgress(){
    if(!active||routeType(loc.href)!=='experience'||!journey)return;
    const j=D.querySelector('.experience'),stage=D.querySelector('#stage');
    if(!j||!stage)return;
    const max=Math.max(1,j.offsetHeight-stage.offsetHeight);
    const p=(-j.getBoundingClientRect().top/max)*100;
    const milestones=progressMilestones(p,journey.milestones);
    if(!milestones.length)return;
    for(const n of milestones){journey.milestones.push(n);emit('experience_progress',{progress_percent:n});}
    writeJourney();
  }
  function enable(){
    if(active||consent!=='yes')return;
    W[disabledKey]=false;
    active=true;
    if(!loaded){
      // Consent Mode básico: no cargamos la biblioteca ni emitimos pings sin permiso.
      consentCommand('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
      consentCommand('consent','update',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
      consentCommand('js',new Date());
      consentCommand('config',MEASUREMENT_ID,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:safeLocation(loc.href),page_referrer:safeReferrer(D.referrer)});
      const script=D.createElement('script');script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id='+MEASUREMENT_ID;D.head.appendChild(script);loaded=true;
    }else{consentCommand('consent','update',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});}
    lastPage='';trackPage();
  }
  function eraseGaCookies(){
    for(const c of D.cookie.split(';')){const name=c.split('=')[0].trim();if(name==='_ga'||name==='_ga_'+MEASUREMENT_ID.substring(2)){D.cookie=name+'=; Max-Age=0; Path=/; SameSite=Lax';D.cookie=name+'=; Max-Age=0; Path=/; Domain=uvstore.shop; SameSite=Lax';}}
  }
  function choose(value){
    if(value==='yes'){consent='yes';save('localStorage',CONSENT,value);enable();}
    else{consent='no';save('localStorage',CONSENT,value);active=false;W[disabledKey]=true;remove('sessionStorage',JOURNEY);eraseGaCookies();journey=null;}
    banner.hidden=true;
  }
  const style=D.createElement('style');
  style.textContent=' #uv-ga-banner{position:fixed;z-index:2147483647;bottom:16px;right:16px;max-width:370px;width:calc(100% - 32px);padding:14px 16px;border:1px solid #7d758d;border-radius:10px;background:#15131b;color:#fff;box-shadow:0 4px 20px #0007;font:14px/1.45 system-ui,sans-serif;}#uv-ga-banner[hidden]{display:none!important}#uv-ga-banner p{margin:0 0 10px;}#uv-ga-banner a{color:#e2d4ff;text-decoration:underline}#uv-ga-banner .uv-ga-actions{display:flex;gap:8px;flex-wrap:wrap}#uv-ga-banner button{font:600 14px system-ui,sans-serif;min-height:38px;flex:1;padding:9px 12px;background:#25212e;color:#fff;border:1px solid #a8a0b6;border-radius:5px;cursor:pointer}#uv-ga-privacy{position:fixed;z-index:2147483000;bottom:6px;left:8px;border:0;border-radius:4px;background:#15131b;color:#fff;font:11px system-ui,sans-serif;padding:7px 9px;cursor:pointer;opacity:.9;}#uv-ga-privacy:focus-visible,#uv-ga-banner button:focus-visible{outline:2px solid #d7c4ff;outline-offset:2px;}';
  D.head.appendChild(style);
  const banner=D.createElement('aside');banner.id='uv-ga-banner';banner.setAttribute('role','region');banner.setAttribute('aria-label','Medición opcional de visitas');banner.hidden=consent==='yes'||consent==='no';
  const p=D.createElement('p');p.textContent='¿Nos permitís usar Google Analytics para mejorar tu experiencia? Es opcional. ';
  const link=D.createElement('a');link.href='/privacidad-analitica.html';link.target='_blank';link.rel='noopener';link.textContent='Más información';p.append(link);
  const actions=D.createElement('div');actions.className='uv-ga-actions';const accept=D.createElement('button'),reject=D.createElement('button');
  accept.type=reject.type='button';accept.textContent='Aceptar';reject.textContent='Rechazar';accept.addEventListener('click',()=>choose('yes'));reject.addEventListener('click',()=>choose('no'));actions.append(accept,reject);banner.append(p,actions);
  const privacy=D.createElement('button');privacy.id='uv-ga-privacy';privacy.type='button';privacy.textContent='Privacidad';privacy.addEventListener('click',()=>{banner.hidden=!banner.hidden;});D.body.append(privacy,banner);
  W.addEventListener('hashchange',trackPage);
  W.addEventListener('scroll',()=>{if(progressQueued||!active||routeType(loc.href)!=='experience')return;progressQueued=true;requestAnimationFrame(()=>{progressQueued=false;trackProgress()});},{passive:true});
  D.addEventListener('click',e=>{
    if(!active||routeType(loc.href)!=='experience'||!journey)return;
    const a=e.target.closest?.('a[href]');if(!a)return;
    const event=classifyClick(a.href);
    if(event&&!journey.clicks.includes(event)){journey.clicks.push(event);writeJourney();emit(event);}
  },{capture:true});
  if(consent==='yes')enable();
}
if(typeof window!=='undefined'&&typeof document!=='undefined'){
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
}