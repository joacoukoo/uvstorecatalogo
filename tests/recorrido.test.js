import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import '../recorrido-personajes.js';
import '../recorrido.js';
const { marcaDe, fechaDe, resumen, saludo } = globalThis.uvRecorrido;
const o = (x = {}) => ({ producto: 'Figura', marca: 'Hot Toys', created_at: '2026-10-01T10:00:00Z', estado: 'activa', entregado: false, precio_venta_gtq: 100, ...x });
const cli = { nombre: 'Ana Pérez' };

describe('recorrido', () => {
  it('une las variantes de una marca y no confunde parecidas', () => {
    expect(marcaDe('Inart').nombre).toBe(marcaDe('INART').nombre);
    expect(marcaDe('Prime1Studio').nombre).toBe('Prime 1 Studio');
    expect(marcaDe('Pin Jiang Iron Studio').logo).toBeNull();
    expect(marcaDe('Genérico')).toBeNull();
    expect(marcaDe(null)).toBeNull();
  });
  it('todos los logos existen', () => {
    const rutas = [...readFileSync('recorrido.js', 'utf8').matchAll(/L \+ '([^']+)'/g)].map(m => m[1]);
    expect(rutas.length).toBe(20);
    for (const r of rutas) expect(existsSync('assets/logos/' + r), r).toBe(true);
  });
  it('no toma como compra el día en que se cargó el Excel', () => {
    expect(fechaDe(o({ created_at: '2026-05-06T15:00:00Z' }))).toBeNull();
    expect(fechaDe(o({ created_at: '2026-05-06T15:00:00Z', fecha_venta: '2023-04-01' }))).toBe('2023-04-01');
    expect(fechaDe(o())).toBe('2026-10-01');
  });
  it('muestra cada fecha con la precisión que tenemos', () => {
    const t = globalThis.uvRecorrido.textoFecha, x = '2026-05-06T15:00:00Z';
    expect(t(o({ created_at: x, fecha_venta: '2024-08-01' }))).toBe('agosto 2024');
    expect(t(o({ created_at: x, fecha_venta: '2022-02-01' }))).toBe('2022');
    expect(t(o({ created_at: x, fecha_venta: '2023-03-01' }))).toBe('2023');
    expect(t(o({ created_at: x, fecha_venta: '2021-12-01' }))).toBe('Antes de 2022');
    expect(t(o({ created_at: '2022-01-01T00:00:00Z' }))).toBe('Antes de 2022');
    expect(t(o({ created_at: x }))).toBe('');
    expect(t(o({ created_at: '2026-10-23T18:00:00Z' }))).toMatch(/23.*oct.*2026/);
  });
  it('ordena de lo más nuevo a lo más viejo, sin fecha al final', () => {
    const l = globalThis.uvRecorrido.porFecha([o({ producto: 's', created_at: '2026-05-06' }), o({ producto: 'v', fecha_venta: '2021-12-01' }), o({ producto: 'n' })]);
    expect(l.map(x => x.producto)).toEqual(['n', 'v', 's']);
  });
  it('no cuenta canceladas y sin pedidos no hay recorrido', () => {
    expect(resumen(cli, [o({ estado: 'cancelada' })])).toBeNull();
    const r = resumen(cli, [o(), o({ entregado: true }), o({ estado: 'cancelada' })]);
    expect([r.total, r.entregadas, r.porVenir, r.monto]).toEqual([2, 1, 1, 200]);
  });
  it('elige la marca favorita y reconoce empates', () => {
    const r = resumen(cli, [o(), o(), o({ marca: 'Mondo' })]);
    expect([r.favoritas[0].nombre, r.favoritas[0].n, r.empate]).toEqual(['Hot Toys', 2, false]);
    expect(resumen(cli, [o(), o({ marca: 'Mondo' })]).empate).toBe(true);
    expect(resumen(cli, [o({ marca: '' }), o({ marca: null })]).favoritas).toEqual([]);
  });
  it('solo afirma cuál fue la primera cuando es seguro', () => {
    const a = o({ fecha_venta: '2023-01-01', producto: 'A' }), b = o({ fecha_venta: '2024-01-01' });
    expect(resumen(cli, [b, a]).primera).toMatchObject({ producto: 'A', anio: '2023', segura: true });
    expect(resumen(cli, [a, { ...a }]).primera.segura).toBe(false);
    expect(resumen(cli, [a, b, o({ created_at: '2026-05-06' })]).primera.segura).toBe(false);
    expect(resumen({ ...cli, fundador: true }, [a, b]).primera).toMatchObject({ anio: null, segura: false });
  });
  it('reconoce personaje y universo sin confundirse', () => {
    const q = t => { const x = globalThis.uvPersonaje(t); return x && [x.personaje, x.universo]; };
    expect(q('Batman & Joker 1989')).toEqual(['Joker', 'DC']);
    expect(q('Mark LXXXV Endgame')).toEqual(['Iron Man', 'Marvel']);
    expect(q('Kyojuro Rengoku')).toBeNull();
    expect(q('Kid Buu')).toEqual([null, 'Dragon Ball']);
    expect(q(null)).toBeNull();
  });
  it('muebles y abonos no son figuras, pero sí cuentan para el rango', () => {
    for (const t of ['Detolf 4', 'Mueble UV1', '2 UV 1 + 1 UV 2', 'ABONO GUARDADO A FUTURO', 'Envío Megatron']) expect(globalThis.uvNoEsFigura(t), t).toBe(true);
    expect(globalThis.uvNoEsFigura('Batman Deluxe')).toBe(false);
    const r = resumen(cli, [o(), o({ producto: 'Detolf 4', precio_venta_gtq: 900 })]);
    expect([r.total, r.monto]).toEqual([1, 1000]);
    expect(resumen(cli, [o({ producto: 'Detolf 4' })])).toBeNull();
  });
  it('no proclama favoritos cuando hay empate', () => {
    const p = (...n) => resumen(cli, n.map(producto => o({ producto })));
    expect(p('Batman', 'Batman 2', 'Thor').personaje).toEqual({ nombre: 'Batman', n: 2 });
    expect(p('Batman', 'Batman 2', 'Thor', 'Thor 2').personaje).toBeNull();
    expect(p('Batman', 'Batman 2', 'Thor', 'Thor 2').universo).toBeNull();
  });
  it('años y torre solo salen con datos suficientes', () => {
    const f = (fecha_venta, x) => o({ fecha_venta, created_at: '2026-05-06', escala: '1:6', ...x });
    expect(resumen(cli, [f('2023-01-01'), f('2024-01-01'), f('2024-02-01')]).anios.mejor).toEqual({ nombre: '2024', n: 2 });
    expect(resumen(cli, [f('2023-01-01'), f('2024-01-01'), f(null)]).anios).toBeNull();
    expect(resumen(cli, [f('2023-01-01')]).torre).toBeNull();
    expect(resumen(cli, Array(12).fill(f('2023-01-01'))).torre.nombre).toBe('un aro de básquet');
  });
  it('las preguntas siempre incluyen la respuesta correcta una sola vez', () => {
    globalThis.rangoPorMonto = () => ({ c1: '#fff', c2: '#000', nombre: 'Oro' }); globalThis.insigniaRango = globalThis.insigniaFundador = () => '<svg></svg>';
    for (let n = 4; n < 60; n++) {
      const q = globalThis.uvRecorrido.pantallas(resumen(cli, Array(n).fill(o())), new Date()).find(x => x.quiz).html;
      const ops = [...q.matchAll(/data-opcion="(\d)">(\d+)</g)];
      expect(ops.length).toBe(3); expect(new Set(ops.map(x => x[2])).size).toBe(3);
      expect(ops.filter(x => x[1] === '1').map(x => +x[2])).toEqual([n]);
    }
  });
  it('no promete un regalo en ningún texto', () => {
    expect(readFileSync('recorrido.js', 'utf8')).not.toMatch(/regal/i);
  });
  it('saluda por el año nuevo solo en esas fechas', () => {
    expect(saludo(new Date(2026, 11, 31))).toMatch(/año nuevo/);
    expect(saludo(new Date(2027, 0, 16))).toBe('¡Gracias!');
  });
});
