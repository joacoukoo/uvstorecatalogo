import { describe, it, expect } from 'vitest';
import '../recorrido-personajes.js';
import '../recorrido.js';
const { claveHero, heroPendiente } = globalThis.uvRecorrido;
const T1 = '3f0c1a52-1111-4aaa-8bbb-000000000001', T2 = '3f0c1a52-1111-4aaa-8bbb-000000000002';
const caja = (ini = {}) => { const d = { ...ini }; return { d, getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = String(v); }, removeItem: k => { delete d[k]; } }; };

describe('tarjeta de primera visita del Rewind', () => {
  it('la huella separa clientes, es estable y no deja ver el link', async () => {
    const a = await claveHero(T1);
    expect(a).toMatch(/^uv-rewind-hero-[0-9a-f]{20}$/);
    expect(await claveHero(T1)).toBe(a);
    expect(await claveHero(T2)).not.toBe(a);
    for (const parte of T1.split('-').slice(0, 4)) expect(a.slice(15)).not.toContain(parte + '-');
    expect(a).not.toContain(T1);
  });
  it('sin link o sin cifrado disponible no falla', async () => {
    expect(await claveHero(null)).toBeNull();
    expect(await claveHero(T1, {})).toBeNull();
  });
  it('sale solo si ese cliente no la vio en este navegador', () => {
    const s = caja({ 'uv-rewind-hero-a': '1' });
    expect(heroPendiente('uv-rewind-hero-a', s)).toBe(false);
    expect(heroPendiente('uv-rewind-hero-b', s)).toBe(true);
    // Preguntar no la da por vista: eso pasa recién cuando aparece en pantalla.
    expect(s.d).toEqual({ 'uv-rewind-hero-a': '1' });
  });
  it('si no se puede recordar, queda el botón de siempre', () => {
    const roto = () => { throw new Error('bloqueado'); };
    expect(heroPendiente('x', { ...caja(), setItem: roto })).toBe(false);
    expect(heroPendiente('x', { ...caja(), getItem: roto })).toBe(false);
    expect(heroPendiente('x', undefined)).toBe(false);
    expect(heroPendiente(null, caja())).toBe(false);
  });
});
