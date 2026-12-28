import { describe, it, expect } from 'vitest';
import { onRequestGet } from '../functions/experiencia/piezas.js';

const catalogo = { A: { products: [
  { id: 'goku', precio: '4400', reserva: '880', disp: 'Pre-Orden', n: 'Goku', fotos: ['x'] },
  { id: 'bat', precio: '16500', disp: 'Entrega Inmediata', agotado: true },
  { id: 'otra', precio: '1' },
] }, B: { products: [{ id: 'vendida', precio: '9', estado: 'Vendido' }] } };
const pedir = (q, resp = Response.json(catalogo)) => onRequestGet({
  request: new Request('https://uvstore.shop/experiencia/piezas' + q), env: { ASSETS: { fetch: async () => resp } } });

describe('/experiencia/piezas', () => {
  it('devuelve solo las figuras pedidas y los campos necesarios', async () => {
    expect(await (await pedir('?ids=goku')).json()).toEqual({ goku: { agotada: false, precio: '4400', reserva: '880', disp: 'Pre-Orden' } });
  });
  it('marca las agotadas y vendidas', async () => {
    const r = await (await pedir('?ids=bat,vendida')).json();
    expect([r.bat.agotada, r.vendida.agotada]).toEqual([true, true]);
  });
  it('sin ids o con ids que no existen devuelve vacío', async () => {
    expect(await (await pedir('')).json()).toEqual({});
    expect(await (await pedir('?ids=nada')).json()).toEqual({});
  });
  it('si el catálogo falla responde 502', async () => {
    expect((await pedir('?ids=goku', new Response('', { status: 500 }))).status).toBe(502);
  });
});
