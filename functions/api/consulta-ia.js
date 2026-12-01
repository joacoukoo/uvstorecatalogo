// Asistente IA del Sistema de Órdenes: responde preguntas leyendo Supabase.
// SOLO LECTURA: la IA arma un SELECT y se ejecuta con public.ia_consulta (rol sin
// permisos de escritura, llamada por GET = transacción READ ONLY) usando la sesión
// de Supabase del usuario. Ver docs/sql/ia_consulta.sql.
import { explicarErrorIA } from '../_lib/errorIA.js';

const SUPABASE_URL = 'https://rpaiizqttenkfbiqulng.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJwYWlpenF0dGVua2ZiaXF1bG5nIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc5MzA4ODksImV4cCI6MjA5MzUwNjg4OX0.bqITcQIRVLxfqTSmrwdWCo9k8l1FdJpBmT-eLmcPovw';
const MODELO = 'claude-sonnet-5-5';
const MAX_CONSULTAS = 6;

export const SYSTEM_PROMPT = `Sos el asistente del Sistema de Gestión de UV Store GT, una tienda de figuras coleccionables en Guatemala. Respondés preguntas del dueño sobre clientes, órdenes, pagos y lotes consultando la base de datos con la herramienta consultar_bd. Solo podés leer: no existe forma de modificar datos, y si te piden cambiar algo explicá que solo podés consultar.

## Tablas (PostgreSQL)

clientes: id uuid, nombre text, whatsapp text, notas text, created_at timestamptz, fundador boolean.

ordenes: una figura vendida a un cliente.
- id, cliente_id → clientes.id, producto text, codigo text, marca text, escala text, pedido text (proveedor/tienda donde se pidió), notas text, created_at, fecha_venta date, entregado boolean, pedida_proveedor boolean, lote_id → lotes_pedido.id
- estado text: 'en_proceso', 'pagada', 'finalizada', 'cancelada'
- Costos en DÓLARES (USD): precio_original (precio de la figura en la tienda), envio, envio_mbe, impuesto, aduana, arancel. Costo total de una orden = suma de esas seis columnas (null cuenta como 0).
- Precio de venta: precio_venta_gtq (QUETZALES, lo que paga el cliente) y precio_venta_usd (referencia en USD).

pagos: pagos del cliente a una orden. id, orden_id → ordenes.id, monto numeric (QUETZALES), tipo ('reserva' o 'abono'), metodo ('transferencia' o 'tarjeta'), fecha date, notas, created_at.

lotes_pedido: compras al proveedor. id, producto, marca, escala, cantidad int, recibidas int, codigo, proveedor, fecha_pedido date, notas, created_at, catalogo_id, catalogo_variante, costo_gtq numeric (QUETZALES).

documentos_proveedor: id, tipo, numero, fecha date, resumen jsonb, created_at.

## Cálculos del sistema
- Abonado de una orden = sum(pagos.monto) de esa orden.
- Saldo pendiente = precio_venta_gtq - abonado; las órdenes 'cancelada' tienen saldo 0. "Quién me debe" = clientes con saldo > 0.
- "Cuánto le costó X a un cliente" normalmente es el precio de venta (precio_venta_gtq) y lo que lleva pagado; si preguntan por el costo para la tienda, usá la suma de costos en USD. Si es ambiguo, mostrá ambos.
- Ganancia aproximada no se puede calcular exacta (venta en Q, costo en USD): si la piden, aclaralo y usá el tipo de cambio que indique el usuario.

## Cómo consultar
- Una sola sentencia SELECT (o WITH ... SELECT) por llamada, sin punto y coma. Máximo 500 filas.
- En clientes nunca uses select * (hay columnas sin permiso): nombrá las columnas.
- Al hacer joins poné alias a columnas repetidas (ej. c.nombre as cliente, o.id as orden_id).
- Nombres de personas y productos: buscá sin importar mayúsculas ni tildes, por partes, ej.
  translate(lower(c.nombre),'áéíóúüñ','aeiouun') like '%maria%' and translate(lower(c.nombre),'áéíóúüñ','aeiouun') like '%lopez%'
  Si hay varias coincidencias, mostralas y preguntá a cuál se refiere.
- Fechas en zona America/Guatemala.
- Si una consulta da error, leé el mensaje y corregila.

## Cómo responder
- En español de Guatemala (voseo), breve y directo.
- Nunca inventes datos: todo número sale de una consulta. Si no hay resultados, decilo.
- Listas de varias filas en tabla markdown. Montos en quetzales como Q1,250.00 y en dólares como $125.00.
- No muestres el SQL en la respuesta (el sistema ya lo muestra aparte).`;

const HERRAMIENTA = {
  name: 'consultar_bd',
  description: 'Ejecuta una consulta SELECT de solo lectura en la base de datos del sistema y devuelve las filas en JSON (máximo 500).',
  strict: true,
  input_schema: {
    type: 'object',
    properties: { sql: { type: 'string', description: 'Una sola sentencia SELECT o WITH ... SELECT, sin punto y coma.' } },
    required: ['sql'],
    additionalProperties: false
  }
};

const responder = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });

class SesionVencida extends Error {}

// Ejecuta el SELECT con la sesión del usuario. GET → PostgREST lo corre en transacción READ ONLY.
export async function ejecutarConsulta(sql, token, env = {}) {
  const base = env.SUPABASE_URL || SUPABASE_URL;
  const key = env.SUPABASE_ANON_KEY || SUPABASE_ANON_KEY;
  const res = await fetch(`${base}/rest/v1/rpc/ia_consulta?sql=${encodeURIComponent(sql)}`, {
    method: 'GET',
    headers: { apikey: key, Authorization: 'Bearer ' + token, Accept: 'application/json' }
  });
  if (res.status === 401) throw new SesionVencida();
  const cuerpo = await res.json().catch(() => null);
  if (!res.ok) return { ok: false, error: (cuerpo && (cuerpo.message || cuerpo.hint)) || 'Error ' + res.status };
  return { ok: true, filas: cuerpo };
}

// Valida la sesión con Supabase ANTES de llamar a la IA (evita gastar créditos con tokens falsos).
export async function sesionValida(token, env = {}) {
  const base = env.SUPABASE_URL || SUPABASE_URL;
  const key = env.SUPABASE_ANON_KEY || SUPABASE_ANON_KEY;
  const res = await fetch(`${base}/auth/v1/user`, { headers: { apikey: key, Authorization: 'Bearer ' + token } });
  return res.ok;
}

function hoyGuatemala() {
  return new Intl.DateTimeFormat('es-GT', { timeZone: 'America/Guatemala', dateStyle: 'full' }).format(new Date());
}

export async function onRequestPost({ env, request }) {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return responder({ error: 'Tenés que iniciar sesión en el sistema.' }, 401);

  let body;
  try { body = await request.json(); } catch { return responder({ error: 'JSON inválido' }, 400); }
  const historial = Array.isArray(body?.mensajes)
    ? body.mensajes.filter(m => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    : [];
  if (!historial.length || historial[historial.length - 1].role !== 'user') {
    return responder({ error: 'Falta la pregunta' }, 400);
  }

  if (!(await sesionValida(token, env))) return responder({ error: 'Tu sesión venció. Volvé a iniciar sesión.' }, 401);

  const messages = historial.map(m => ({ role: m.role, content: m.content }));
  const system = [
    { type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: 'Hoy es ' + hoyGuatemala() + ' (hora de Guatemala).' }
  ];
  const consultas = [];

  const pedirIA = () => fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': env.ANTHROPIC_API_KEY,
      'anthropic-version': '2026-10-21',
      'anthropic-beta': 'server-side-fallback-2026-07-01',
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      model: MODELO,
      max_tokens: 16000,
      output_config: { effort: 'medium' },
      fallbacks: 'default',
      system,
      tools: [HERRAMIENTA],
      messages
    })
  });

  try {
    for (;;) {
      const res = await pedirIA();
      if (!res.ok) throw new Error(explicarErrorIA(res.status, await res.text()));
      const data = await res.json();

      if (data.stop_reason === 'refusal') {
        return responder({ texto: 'No pude responder esa pregunta. Probá formularla de otra manera.', consultas });
      }
      if (data.stop_reason !== 'tool_use') {
        let texto = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
        if (data.stop_reason === 'max_tokens') texto += '\n\n_(La respuesta quedó cortada por ser muy larga. Pedí algo más específico.)_';
        return responder({ texto: texto || 'No encontré una respuesta.', consultas });
      }

      const usos = data.content.filter(b => b.type === 'tool_use');
      if (consultas.length + usos.length > MAX_CONSULTAS) {
        return responder({ error: 'La pregunta necesitó demasiadas consultas. Probá con algo más específico.' }, 500);
      }
      messages.push({ role: 'assistant', content: data.content });
      const resultados = [];
      for (const u of usos) {
        const sql = String(u.input?.sql || '');
        consultas.push(sql);
        const r = await ejecutarConsulta(sql, token, env);
        resultados.push(r.ok
          ? { type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(r.filas) }
          : { type: 'tool_result', tool_use_id: u.id, content: 'Error de la base de datos: ' + r.error, is_error: true });
      }
      messages.push({ role: 'user', content: resultados });
    }
  } catch (e) {
    if (e instanceof SesionVencida) return responder({ error: 'Tu sesión venció. Volvé a iniciar sesión.' }, 401);
    return responder({ error: e.message }, 500);
  }
}
