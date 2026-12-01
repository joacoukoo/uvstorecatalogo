# Asistente IA de consultas (solo lectura) — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chat "Preguntale a la IA" en `sistema.html` que responde preguntas libres leyendo Supabase, sin poder modificar nada.

**Architecture:** Función SQL `ia_consulta` (rol `ia_lectura` solo SELECT, transacción READ ONLY vía GET) + Pages Function `/api/consulta-ia` que corre un bucle de tool use con Claude (`consultar_bd`) usando el token de Supabase del usuario + vista Alpine en `sistema.html`.

**Tech Stack:** Supabase Postgres/PostgREST, Cloudflare Pages Functions (fetch directo, igual que `functions/api/ai.js`), Alpine.js, vitest.

**Spec:** `docs/superpowers/specs/2026-11-30-asistente-ia-sistema-design.md`

## Global Constraints

- Solo lectura en todas las capas; nunca INSERT/UPDATE/DELETE/DDL.
- `clientes.token` fuera del alcance de la IA.
- Tope 500 filas por consulta, `statement_timeout` 5s, máximo 6 consultas por pregunta.
- Modelo `claude-sonnet-5-5`, `anthropic-version: 2026-10-21`, `output_config.effort: "medium"`, `fallbacks: "default"` con beta `server-side-fallback-2026-07-01`; nunca `tool_choice` forzado.
- Textos de la UI y del asistente en español (voseo, como el resto del sistema).
- Supabase: proyecto `rpaiizqttenkfbiqulng`, URL `https://rpaiizqttenkfbiqulng.supabase.co`, anon key la de `sistema-db.js`.

## Review Focus

- Pregunta con nombre escrito sin tildes/mayúsculas ("maria lopez") → debe encontrar "María López" (instrucción de `translate(lower())` en el prompt; prueba manual en Task 4).
- SQL inválido generado por la IA → el error vuelve a la IA como `tool_result` con `is_error: true` y reintenta (test en Task 2).
- Sesión de Supabase vencida → 401 claro "Volvé a iniciar sesión" (test en Task 2).
- `stop_reason: "refusal"` o `max_tokens` → mensaje en español, no texto vacío (test en Task 2).
- Respuesta con `<script>` en datos de clientes → la UI escapa HTML antes de renderizar markdown (Task 3).

---

### Task 1: Base de datos — rol y función de solo lectura

**Files:**
- Create: `docs/sql/ia_consulta.sql` (copia de la migración aplicada)

**Interfaces:**
- Produces: RPC `GET /rest/v1/rpc/ia_consulta?sql=<texto>` → `jsonb` (array de filas). Errores como respuesta PostgREST 4xx con `message`.

- [ ] Aplicar migración `ia_consulta_solo_lectura`: rol `ia_lectura` NOLOGIN; `GRANT USAGE ON SCHEMA public`; `GRANT SELECT` en `ordenes, pagos, lotes_pedido, documentos_proveedor`; en `clientes` columnas `(id, nombre, whatsapp, notas, created_at, fundador)`. Función `public.ia_consulta(sql text) returns jsonb` `LANGUAGE plpgsql SECURITY DEFINER SET search_path = public` con dueño `ia_lectura`; valida `^\s*(select|with)\s` (case-insensitive) y sin `;` salvo uno final; `SET LOCAL statement_timeout = '5s'`; `EXECUTE format('select coalesce(jsonb_agg(t), ''[]''::jsonb) from (select * from (%s) q limit 500) t', sql)`. `REVOKE ALL ... FROM public, anon`; `GRANT EXECUTE ... TO authenticated`.
- [ ] Verificar con SQL (como `authenticated` vía `set local role`): `select ia_consulta('select count(*) from ordenes')` devuelve `[{"count":3032}]`-ish; `ia_consulta('delete from pagos')` → error "Solo se permiten consultas"; `ia_consulta('select 1; delete from pagos')` → error; `ia_consulta('select token from clientes')` → permission denied; `ia_consulta('with x as (delete from pagos returning *) select * from x')` → error (permiso denegado). Como `anon`: permiso denegado para ejecutar.
- [ ] Commit `docs/sql/ia_consulta.sql`.

### Task 2: Servidor `/api/consulta-ia`

**Files:**
- Create: `functions/api/consulta-ia.js`
- Modify: `functions/api/_middleware.js` (agregar `'/api/consulta-ia'` a `RUTAS_SIN_ADMIN_SECRET`)
- Test: `tests/consultaIA.test.js`

**Interfaces:**
- Consumes: RPC de Task 1.
- Produces: `POST /api/consulta-ia`, header `Authorization: Bearer <supabase access_token>`, body `{ mensajes: [{role:'user'|'assistant', content:string}] }` → `200 { texto: string, consultas: string[] }` | `401 { error }` | `400 { error }` | `500 { error }`.
- Exports: `onRequestPost({ env, request })`, `SYSTEM_PROMPT` (string), `ejecutarConsulta(sql, token, env) -> Promise<{ok:true, filas:any[]} | {ok:false, error:string}>`.
- `env.SUPABASE_URL`/`env.SUPABASE_ANON_KEY` opcionales con valores por defecto de `sistema-db.js`.

- [ ] Tests (fetch simulado, URL de Anthropic vs Supabase distinguidas por URL):
  - `sin Authorization → 401` con error que contiene "iniciar sesión".
  - `mensajes vacío → 400`.
  - `bucle: tool_use → ejecuta GET rpc/ia_consulta con Bearer del usuario y apikey anon → devuelve texto final y consultas=[sql]`; verificar que el 2º pedido a Anthropic contiene el `content` completo del asistente y un `tool_result` con el mismo `tool_use_id`.
  - `error de SQL (Supabase 400 {message}) → tool_result con is_error:true y el mensaje`.
  - `Supabase 401 → respuesta 401 "Volvé a iniciar sesión"`.
  - `más de 6 tool_use seguidos → corta y responde 500 con mensaje en español`.
  - `stop_reason refusal → 200 con texto "No pude responder esa pregunta…"`.
  - `cuerpo del pedido a Anthropic: model claude-sonnet-5-5, header anthropic-version 2026-10-21, anthropic-beta server-side-fallback-2026-07-01, fallbacks "default", sin tool_choice, system con cache_control`.
- [ ] Correr `npx vitest run tests/consultaIA.test.js` → FAIL.
- [ ] Implementar. Tool `consultar_bd` `{sql: string}` con `strict: true`, `additionalProperties:false`. System prompt: rol, esquema y significado (montos USD: `precio_original, envio, envio_mbe, impuesto, aduana, arancel, precio_venta_usd`; GTQ: `precio_venta_gtq`, `pagos.monto`, `lotes_pedido.costo_gtq`; costo = suma de los USD; saldo = `precio_venta_gtq - sum(pagos.monto)`, 0 si `estado='cancelada'`; estados `en_proceso, pagada, finalizada, cancelada`; pagos `tipo` reserva/abono, `metodo` transferencia/tarjeta), búsqueda de nombres con `translate(lower(x),'áéíóúüñ','aeiouun') like '%…%'`, zona `America/Guatemala`, reglas (no inventar, decir si no hay datos, tablas markdown, Q con separador de miles). Fecha de hoy va en un bloque aparte del system después del bloque cacheado. Bucle: mientras `stop_reason==='tool_use'`, anexar `{role:'assistant', content: data.content}` y un único mensaje user con todos los `tool_result`.
- [ ] Correr tests → PASS. Correr suite completa `npx vitest run` → PASS.
- [ ] Commit.

### Task 3: Vista en `sistema.html`

**Files:**
- Modify: `sistema.html` (ítem en sidebar después de "Lotes de Pedido" y en mobile nav; vista `view==='ia'`; componente `uvAsistente()`; CSS mínimo)

**Interfaces:**
- Consumes: `POST /api/consulta-ia` (Task 2), `db.auth.getSession()`.
- Produces: `uvAsistente()` con estado `{ mensajes:[{role, content, consultas?}], pregunta, cargando, error }` y métodos `enviar()`, `nueva()`, `render(md)`.

- [ ] Implementar: historial (burbujas), textarea + Enviar (Enter envía, Shift+Enter salto), chips de ejemplo ("Órdenes de…", "¿Quién me debe plata?", "Ventas de este mes"), "Pensando…", `<details>` "ver consulta" con los SQL, botón "Nueva conversación". `render(md)`: escapar HTML primero, luego tablas `|…|`, `**negrita**`, listas `- `, saltos de línea.
- [ ] Verificar en navegador local (abrir `sistema.html` con servidor estático) que la vista aparece y el render escapa `<script>`.
- [ ] Commit.

### Task 4: Publicar y probar en real

- [ ] `git push`; esperar despliegue de Cloudflare Pages.
- [ ] Probar en https://uvstore.shop/sistema.html con sesión: 5–6 preguntas reales (órdenes de un cliente, nombre sin tildes, costo de una figura para un cliente, quién debe, ventas del mes) y contrastar con las vistas existentes.
