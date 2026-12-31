import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Saca la función suelta del script de la página, igual que versionesWeb.test.js.
const html = readFileSync(new URL('../mis-pedidos.html', import.meta.url), 'utf-8');
function fn(nombre) {
  const i = html.indexOf('function ' + nombre + '(');
  if (i < 0) throw new Error('no está ' + nombre);
  let d = 0;
  for (let k = html.indexOf('{', i); k < html.length; k++) {
    if (html[k] === '{') d++;
    else if (html[k] === '}' && --d === 0) return html.slice(i, k + 1);
  }
}
const ordenar = (l, o) => new Function(fn('ordenarPorPrecio') + '; return ordenarPorPrecio;')()(l, o);
const o = (id, precio, x = {}) => ({ id, precio_venta_gtq: precio, pagos: [], ...x });
const ids = l => l.map(x => x.id).join('');

describe('orden por precio en Mis Pedidos', () => {
  const lista = [o('a', 3000), o('b', 900), o('c', 12000), o('d', 900)];
  it('ordena en los dos sentidos y los empates siguen como venían', () => {
    expect(ids(ordenar(lista, 'menor'))).toBe('bdac');
    expect(ids(ordenar(lista, 'mayor'))).toBe('cabd');
  });
  it('sin elegir precio deja el orden de siempre, y nunca altera la lista original', () => {
    expect(ids(ordenar(lista, ''))).toBe('abcd');
    ordenar(lista, 'menor'); expect(ids(lista)).toBe('abcd');
  });
  it('usa el precio total, no el saldo', () => {
    const l = [o('a', 5000, { pagos: [{ monto: 4900 }] }), o('b', 1000)];
    expect(ids(ordenar(l, 'menor'))).toBe('ba');
  });
  it('los que no tienen precio cargado van al final en los dos sentidos', () => {
    const l = [o('x', null), o('a', 500), o('y', undefined), o('z', 0), o('w', 'consultar'), o('v', ''), o('b', '1500.50')];
    expect(ids(ordenar(l, 'menor'))).toBe('abxyzwv');
    expect(ids(ordenar(l, 'mayor'))).toBe('baxyzwv');
  });
});
