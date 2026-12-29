import { describe,it,expect } from 'vitest';
import { routeType,safeLocation,safeReferrer,sessionVisit,markArrival,progressMilestones,classifyClick,VISIT_TTL } from '../uv-analytics.js';
describe('UV analytics routes and privacy',()=>{
 it('only classifies production public routes',()=>{
  expect(routeType('https://uvstore.shop/experiencia/')).toBe('experience');
  expect(routeType('https://uvstore.shop/#franquicia/DC')).toBe('catalog');
  expect(routeType('https://uvstore.shop/#figura/test')).toBe('product');
  expect(routeType('https://uvstore.shop/p/test')).toBe('product');
  for(const p of ['/admin','/sistema.html','/mis-pedidos.html','/importar.html','/privacidad-analitica.html'])expect(routeType('https://uvstore.shop'+p)).toBeNull();
  expect(routeType('http://localhost/experiencia/')).toBeNull();
 });
 it('strips query and hash and product IDs from all telemetry',()=>{
  expect(safeLocation('https://uvstore.shop/?email=test@example.com#figura/id')).toBe('https://uvstore.shop/');
  expect(safeLocation('https://uvstore.shop/p/id?x=secret')).toBe('https://uvstore.shop/');
  expect(safeLocation('https://uvstore.shop/experiencia/?secret=x')).toBe('https://uvstore.shop/experiencia/');
  expect(safeReferrer('https://another.example/private?email=a#x')).toBe('https://another.example/');
 });
 it('deduplicates real arrival and rejects missing, stale or invalid entry',()=>{
  const p={...sessionVisit(null,1000),entered:true};
  expect(markArrival(p,'product',5000)).toMatchObject({arrived:true,arrivalType:'product'});
  expect(markArrival(markArrival(p,'catalog',5000),'product',6000)).toBeNull();
  expect(markArrival(p,'catalog',1000+VISIT_TTL)).toBeNull();
  expect(markArrival({...p,entered:false},'catalog',5000)).toBeNull();
  expect(markArrival(null,'catalog',5000)).toBeNull();
  expect(markArrival(p,'experience',5000)).toBeNull();
 });
 it('progress thresholds and links cover experience routes without capturing labels or personal info',()=>{
  expect(progressMilestones(78,[25])).toEqual([50,75]);
  expect(progressMilestones(103,[25,50,75])).toEqual([100]);
  expect(classifyClick('/#catalogo')).toBe('experience_catalog_click');
  expect(classifyClick('/#franquicia/DC')).toBe('experience_catalog_click');
  expect(classifyClick('https://uvstore.shop/p/id')).toBe('experience_product_click');
  expect(classifyClick('https://wa.me/50230261622')).toBe('experience_whatsapp_click');
  expect(classifyClick('https://example.com')).toBeNull();
 });
});