import { afterEach, describe, expect, it, vi } from 'vitest';
class El {
  constructor(tag){this.tag=tag;this.children=[];this.events={};this.hidden=false;}
  append(...nodes){this.children.push(...nodes);}
  appendChild(n){this.append(n);return n}
  setAttribute(){}
  addEventListener(event,fn){this.events[event]=fn}
}
const storage=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}};
async function setup(url,localStorage=storage(),sessionStorage=storage()){
  const doc={readyState:'complete',referrer:'https://example.com/?secret=yes',cookie:'',head:new El('head'),body:new El('body'),createElement:t=>new El(t),querySelector:()=>null,addEventListener(){}};
  const w={location:new URL(url),localStorage,sessionStorage,addEventListener(){}};
  vi.stubGlobal('window',w);vi.stubGlobal('document',doc);
  vi.resetModules(); await import('../uv-analytics.js');
  const banner=doc.body.children.find(n=>n.id==='uv-ga-banner');
  const choice=banner?.children[1]?.children;
  return {w,doc,banner,choice};
}
const cmds=w=>(w.dataLayer||[]).map(a=>Array.from(a));
const events=w=>cmds(w).filter(a=>a[0]==='event').map(a=>a[1]);
afterEach(()=>vi.unstubAllGlobals());
describe('consent and arrival flow',()=>{
 it('sends no data and loads no Google code before opt-in or on rejection',async()=>{
  const {w,doc,choice}=await setup('https://uvstore.shop/experiencia/?private=1');
  expect(doc.head.children.filter(n=>n.tag==='script')).toHaveLength(0);
  expect(events(w)).toEqual([]);
  choice[1].events.click();
  expect(w['ga-disable-G-491J14BXTS']).toBe(true);
  expect(doc.head.children.filter(n=>n.tag==='script')).toHaveLength(0);
  expect(events(w)).toEqual([]);
 });
 it('sends only consented entry and an actual arrival after navigating',async()=>{
  const local=storage(),session=storage();
  const first=await setup('https://uvstore.shop/experiencia/?private=1',local,session);
  first.choice[0].events.click();
  expect(first.doc.head.children.filter(n=>n.tag==='script')).toHaveLength(1);
  expect(events(first.w)).toEqual(['page_view','experience_entry']);
  expect(cmds(first.w).find(a=>a[0]==='event')[2].page_location).toBe('https://uvstore.shop/experiencia/');
  expect(cmds(first.w).find(a=>a[0]==='config')[2].allow_google_signals).toBe(false);
  const second=await setup('https://uvstore.shop/#figura/some-id',local,session);
  expect(events(second.w)).toEqual(['page_view','catalog_arrived_from_experience','product_arrived_from_experience']);
  const third=await setup('https://uvstore.shop/#catalogo',local,session);
  expect(events(third.w)).toEqual(['page_view']);
  third.choice[1].events.click();expect(third.w['ga-disable-G-491J14BXTS']).toBe(true);
 });
 it('never boots on the order/admin/private pages or preview domains',async()=>{
  for(const url of ['https://uvstore.shop/sistema.html','https://uvstore.shop/mis-pedidos.html','http://localhost:8000/experiencia/']){
   const {w,doc,banner}=await setup(url);expect(banner).toBeUndefined();expect(doc.head.children).toHaveLength(0);expect(events(w)).toEqual([]);
  }
 });
});