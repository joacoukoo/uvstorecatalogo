import { describe, it, expect, vi, afterEach } from 'vitest';
import { onRequestPost } from '../functions/api/consulta-ia.js';

const ENV = { ANTHROPIC_API_KEY: 'k' };

function pedido(body, token = 'tok-usuario') {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  return new Request('https://uvstore.shop/api/consulta-ia', { method: 'POST', headers, body: JSON.stringify(body) });
}

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });

const toolUse = (id, sql) => ({
  stop_reason: 'tool_use',
  content: [{ type: 'thinking', thinking: '', signature: 'sig' }, { type: 'tool_use', id, name: 'consultar_bd', input: { sql } }]
});
const final = texto => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: texto }] });

// fetch simulado: respuestas de Anthropic en orden y de Supabase en orden
function simular(anthropic, supabase = [], sesionOk = true) {
  const f = vi.fn(async (url) => {
    if (String(url).startsWith('https://api.anthropic.com')) return json(anthropic.shift());
    if (String(url).endsWith('/auth/v1/user')) return sesionOk ? json({ id: 'u1' }) : json({ msg: 'invalid JWT' }, 401);
    const r = supabase.shift();
    return r instanceof Response ? r : json(r);
  });
  vi.stubGlobal('fetch', f);
  return f;
}
const llamadasAnthropic = f => f.mock.calls.filter(c => String(c[0]).startsWith('https://api.anthropic.com'));
const llamadasSupabase = f => f.mock.calls.filter(c => String(c[0]).includes('/rest/v1/rpc/'));

describe('/api/consulta-ia', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sin sesión responde 401', async () => {
    simular([]);
    const res = await onRequestPost({ env: ENV, request: pedido({ mensajes: [{ role: 'user', content: 'hola' }] }, null) });
    expect(res.status).toBe(401);
    expect((await res.json()).error).toMatch(/iniciar sesión/);
  });

  it('token falso responde 401 sin llamar a la IA', async () => {
    const f = simular([final('no debería')], [], false);
    const res = await onRequestPost({ env: ENV, request: pedido({ mensajes: [{ role: 'user', content: 'hola' }] }, 'falso') });
    expect(res.status).toBe(401);
    expect(llamadasAnthropic(f).length).toBe(0);
  });

  it('sin mensajes responde 400', async () => {
    simular([]);
    const res = await onRequestPost({ env: ENV, request: pedido({ mensajes: [] }) });
    expect(res.status).toBe(400);
  });

  it('ejecuta la consulta con el token del usuario y devuelve la respuesta final', async () => {
    const sql = 'select count(*) n from ordenes';
    const f = simular([toolUse('t1', sql), final('Hay 3032 órdenes.')], [[{ n: 3032 }]]);
    const res = await onRequestPost({ env: ENV, request: pedido({ mensajes: [{ role: 'user', content: '¿cuántas órdenes hay?' }] }) });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ texto: 'Hay 3032 órdenes.', consultas: [sql] });

    const [url, init] = llamadasSupabase(f)[0];
    expect(url).toContain('/rest/v1/rpc/ia_consulta?sql=' + encodeURIComponent(sql));
    expect(init.method || 'GET').toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer tok-usuario');
    expect(init.headers.apikey).toBeTruthy();

    const segundo = JSON.parse(llamadasAnthropic(f)[1][1].body);
    const msgs = segundo.messages;
    expect(msgs[1]).toEqual({ role: 'assistant', content: toolUse('t1', sql).content });
    expect(msgs[2].content[0]).toMatchObject({ type: 'tool_result', tool_use_id: 't1' });
    expect(msgs[2].content[0].content).toContain('3032');
  });

  it('pedido a Anthropic: modelo, versión, fallbacks y prompt cacheado', async () => {
    const f = simular([final('ok')]);
    await onRequestPost({ env: ENV, request: pedido({ mensajes: [{ role: 'user', content: 'hola' }] }) });
    const [, init] = llamadasAnthropic(f)[0];
    expect(init.headers['anthropic-version']).toBe('2026-10-21');
    expect(init.headers['anthropic-beta']).toBe('server-side-fallback-2026-07-01');
    const body = JSON.parse(init.body);
    expect(body.model).toBe('claude-sonnet-5-5');
    expect(body.fallbacks).toBe('default');
    expect(body.tool_choice).toBeUndefined();
    expect(body.tools[0].name).toBe('consultar_bd');
    expect(body.system[0].cache_control).toEqual({ type: 'ephemeral' });
  });

  it('un error de SQL vuelve a la IA como tool_result con is_error', async () => {
    const f = simular(
      [toolUse('t1', 'select x from nada'), final('Corregido.')],
      [json({ message: 'relation "nada" does not exist' }, 400)]
    );
    const res = await onRequestPost({ env: ENV, request: pedido({ mensajes: [{ role: 'user', content: 'x' }] }) });
    expect(res.status).toBe(200);
    const tr = JSON.parse(llamadasAnthropic(f)[1][1].body).messages[2].content[0];
    expect(tr.is_error).toBe(true);
    expect(tr.content).toContain('does not exist');
  });

  it('sesión vencida en Supabase responde 401', async () => {
    simular([toolUse('t1', 'select 1')], [json({ message: 'JWT expired' }, 401)]);
    const res = await onRequestPost({ env: ENV, request: pedido({ mensajes: [{ role: 'user', content: 'x' }] }) });
    expect(res.status).toBe(401);
    expect((await res.json()).error).toMatch(/Volvé a iniciar sesión/);
  });

  it('corta después de 6 consultas', async () => {
    const f = simular(Array.from({ length: 10 }, (_, i) => toolUse('t' + i, 'select ' + i)), Array.from({ length: 10 }, () => []));
    const res = await onRequestPost({ env: ENV, request: pedido({ mensajes: [{ role: 'user', content: 'x' }] }) });
    expect(res.status).toBe(500);
    expect(llamadasSupabase(f).length).toBe(6);
  });

  it('si la IA rechaza la pregunta, responde un texto en español', async () => {
    simular([{ stop_reason: 'refusal', content: [] }]);
    const res = await onRequestPost({ env: ENV, request: pedido({ mensajes: [{ role: 'user', content: 'x' }] }) });
    expect(res.status).toBe(200);
    expect((await res.json()).texto).toMatch(/No pude responder/);
  });
});
