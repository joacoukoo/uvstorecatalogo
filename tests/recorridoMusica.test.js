import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import '../recorrido-musica.js';

// Contexto de audio de mentira: alcanza para contar cuántos hay sonando y qué se le pide al volumen.
let creados, bloqueado;
class Audio {
  constructor() { this.state = 'suspended'; this.currentTime = 0; this.sampleRate = 44100; this.destination = {}; this.notas = 0; creados.push(this); }
  resume() { if (!bloqueado && this.state !== 'closed') this.state = 'running'; return bloqueado ? Promise.reject(new Error('NotAllowed')) : Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
  nodo() {
    const p = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime(v) { this.meta = v; }, cancelScheduledValues() {} });
    return { gain: p(), frequency: p(), detune: p(), Q: p(), pan: p(), delayTime: p(), threshold: p(), ratio: p(), connect: x => x, disconnect() {}, start: () => { this.notas++; }, stop() {} };
  }
}
for (const m of ['Gain', 'Oscillator', 'BiquadFilter', 'StereoPanner', 'Delay', 'DynamicsCompressor']) Audio.prototype['create' + m] = function () { return this.nodo(); };

const vivos = () => creados.filter(a => a.state !== 'closed');
let doc, win, guardado, musica;
const objetivo = () => { const l = {}; return { hidden: false, addEventListener: (e, f) => (l[e] ||= []).push(f), emitir: e => (l[e] || []).forEach(f => f()) }; };
beforeEach(() => {
  vi.useFakeTimers(); creados = []; bloqueado = false; doc = objetivo(); win = objetivo(); guardado = {};
  Object.assign(win, { AudioContext: Audio, document: doc, navigator: {}, localStorage: { getItem: k => guardado[k] ?? null, setItem: (k, v) => { guardado[k] = v; } } });
  musica = globalThis.uvMusica.crear(win);
});
afterEach(() => vi.useRealTimers());

describe('música del recorrido', () => {
  it('no crea audio hasta que se abre', () => {
    expect(creados.length).toBe(0);
    musica.abrir();
    expect(vivos().length).toBe(1); expect(creados[0].state).toBe('running'); expect(creados[0].notas).toBeGreaterThan(0);
  });
  it('al cerrar baja el volumen y después suelta el audio', () => {
    musica.abrir(); musica.cerrar();
    expect(vivos().length).toBe(1);
    vi.advanceTimersByTime(3000);
    expect(vivos().length).toBe(0);
    const n = creados[0].notas; vi.advanceTimersByTime(20000); expect(creados[0].notas).toBe(n);
  });
  it('reabrir nunca deja dos músicas a la vez', () => {
    musica.abrir(); musica.abrir(); musica.cerrar(); vi.advanceTimersByTime(300); musica.abrir();
    vi.advanceTimersByTime(5000);
    expect(vivos().length).toBe(1);
    musica.cerrar(); vi.advanceTimersByTime(5000); musica.abrir();
    expect(vivos().length).toBe(1);
  });
  it('silenciar se recuerda y se puede volver a activar', () => {
    musica.abrir();
    expect(musica.alternar()).toBe(false);
    vi.advanceTimersByTime(3000); expect(vivos().length).toBe(0);
    musica.cerrar(); musica.abrir(); expect(vivos().length).toBe(0); expect(musica.activa()).toBe(false);
    expect(musica.alternar()).toBe(true); expect(vivos().length).toBe(1);
  });
  it('se calla al dejar la página y sigue al volver, solo si estaba abierta', () => {
    musica.abrir();
    doc.hidden = true; doc.emitir('visibilitychange'); expect(creados[0].state).toBe('suspended');
    doc.hidden = false; doc.emitir('visibilitychange'); expect(creados[0].state).toBe('running');
    win.emitir('pagehide'); expect(creados[0].state).toBe('suspended');
    win.emitir('pageshow'); expect(creados[0].state).toBe('running');
    musica.cerrar(); vi.advanceTimersByTime(3000); win.emitir('pageshow'); expect(vivos().length).toBe(0);
  });
  it('si el teléfono la interrumpe o la bloquea, el próximo toque la retoma', () => {
    bloqueado = true; musica.abrir(); expect(creados[0].state).toBe('suspended');
    bloqueado = false; doc.emitir('click'); expect(creados[0].state).toBe('running');
    creados[0].state = 'interrupted'; doc.emitir('click'); expect(creados[0].state).toBe('running');
  });
  it('sin soporte de audio o sin almacenamiento no rompe nada', () => {
    const m = globalThis.uvMusica.crear({ ...win, AudioContext: undefined, get localStorage() { throw new Error('bloqueado'); } });
    expect(() => { m.abrir(); m.alternar(); m.cerrar(); }).not.toThrow();
    expect(m.disponible).toBe(false);
  });
  it('no usa archivos ni direcciones externas, y la página la carga antes del recorrido', () => {
    expect(readFileSync('recorrido-musica.js', 'utf8')).not.toMatch(/https?:|fetch\(|\.(mp3|ogg|wav|m4a)/);
    const h = readFileSync('mis-pedidos.html', 'utf8');
    expect(h.indexOf('/recorrido-musica.js')).toBeGreaterThan(0);
    expect(h.indexOf('/recorrido-musica.js')).toBeLessThan(h.indexOf('/recorrido.js'));
    expect(existsSync('recorrido-musica.js')).toBe(true);
  });
});
