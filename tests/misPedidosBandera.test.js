import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { onRequestGet, ordenPrecioHabilitado } from '../functions/api/mis-pedidos.js';

// Todo inventado. La huella habilitada se simula en el cifrado, así ningún id real aparece acá.
const HABILITADO = 'aaaaaaaa-0000-4000-8000-000000000001', OTRO = 'bbbbbbbb-0000-4000-8000-000000000002', TOKEN = 'token-inventado';
const fuente = readFileSync(new URL('../functions/api/mis-pedidos.js', import.meta.url), 'utf-8');
const huella = fuente.match(/'([0-9a-f]{64})'/)[1];
const orden = { id: 1, producto: 'Figura', precio_venta_gtq: 100, pagos: [] };

afterEach(() => vi.unstubAllGlobals());
async function pedir(cliente, extra = '') {
  const real = crypto.subtle.digest.bind(crypto.subtle);
  vi.stubGlobal('crypto', { subtle: { digest: (a, b) => new TextDecoder().decode(b) === 'uv-orden-precio:' + HABILITADO
    ? Promise.resolve(Uint8Array.from(huella.match(/../g), h => parseInt(h, 16)).buffer) : real(a, b) } });
  const f = vi.fn(async url => new Response(JSON.stringify(String(url).includes('/clientes?') ? (cliente ? [cliente] : []) : [orden])));
  vi.stubGlobal('fetch', f);
  const r = await onRequestGet({ env: { SUPABASE_SERVICE_KEY: 'x' }, request: new Request('https://uvstore.shop/api/mis-pedidos?t=' + TOKEN + extra) });
  const texto = await r.text();
  return { status: r.status, texto, json: JSON.parse(texto), llamadas: f.mock.calls.length };
}

describe('bandera de orden por precio', () => {
  it('sale solo para el cliente habilitado, sin revelar id, token ni huella', async () => {
    const r = await pedir({ id: HABILITADO, nombre: 'Prueba Uno', fundador: false });
    expect(r.json.cliente).toEqual({ nombre: 'Prueba Uno', fundador: false, orden_precio: true });
    for (const secreto of [HABILITADO, TOKEN, huella]) expect(r.texto).not.toContain(secreto);
  });
  it('para otro cliente la respuesta es idéntica a la de siempre, aunque se llame igual', async () => {
    const r = await pedir({ id: OTRO, nombre: 'Prueba Uno', fundador: true });
    expect(r.json).toEqual({ cliente: { nombre: 'Prueba Uno', fundador: true }, ordenes: [orden] });
  });
  it('no se puede activar desde la dirección', async () => {
    const r = await pedir({ id: OTRO, nombre: 'Otro' }, '&orden_precio=true&id=' + HABILITADO);
    expect('orden_precio' in r.json.cliente).toBe(false);
  });
  it('con un link inválido no se evalúa nada', async () => {
    const r = await pedir(null);
    expect([r.status, r.llamadas]).toEqual([404, 1]);
    expect(r.json).toEqual({ error: 'No encontrado' });
  });
  it('sin id, o si falla el cifrado, queda deshabilitado', async () => {
    expect(await ordenPrecioHabilitado(undefined)).toBe(false);
    vi.stubGlobal('crypto', {});
    expect(await ordenPrecioHabilitado(OTRO)).toBe(false);
  });
});
