# Asistente IA de consultas en el Sistema de Órdenes — Diseño

Fecha: 2026-11-30

## Intención

Joaquín quiere poder preguntarle cualquier cosa al sistema en lenguaje natural y que
le responda con los datos reales: "mostrame las órdenes de tal persona", "¿cuánto le
costó X figura a X persona?", o cualquier otra consulta que se le ocurra, sin tener que
navegar pantallas ni armar filtros.

## Objetivos

- Chat dentro de `sistema.html` (Sistema de Gestión) que responde preguntas libres sobre
  clientes, órdenes, pagos, lotes y documentos de proveedor.
- Respuestas en español, con tablas cuando hay listas, y montos en Q / USD según la columna.
- Preguntas de seguimiento en la misma conversación ("¿y cuánto me debe?").
- Poder ver de dónde salió el dato (la consulta usada), para verificar.

## No-objetivos

- **No modifica nada.** Ni crear, ni editar, ni borrar, ni marcar pagos. Decisión explícita
  de Joaquín: "solo quiero que lea, no que haga por mí".
- No va en el admin del catálogo (por ahora). No consulta `productos.json`.
- No guarda historial de conversaciones entre sesiones.

## Anti-objetivos (sería un fracaso aunque "funcione")

- Que la IA pueda cambiar datos por error o por una pregunta mal interpretada.
- Que alguien sin sesión iniciada pueda consultar datos de clientes.
- Que invente cifras: si la consulta no trae datos, debe decirlo.

## Estado actual (lo que hay)

- `sistema.html` (Alpine.js) + `sistema-db.js`: usa Supabase (proyecto `rpaiizqttenkfbiqulng`)
  con login email/contraseña (Supabase Auth). Vistas por `view===...`.
- Tablas `public`: `clientes` (436), `ordenes` (3032), `pagos` (3178), `lotes_pedido` (217),
  `documentos_proveedor` (3), `figuras_pendientes` (0). RLS: rol `authenticated` tiene ALL.
- `clientes.token` es el token privado del enlace "mis pedidos" del cliente.
- Cloudflare Pages Functions en `functions/api/*`, protegidas por `functions/api/_middleware.js`
  con la cookie del admin (`ADMIN_SECRET`), salvo `RUTAS_SIN_ADMIN_SECRET`.
- Ya existe `ANTHROPIC_API_KEY` en Cloudflare y `functions/api/ai.js` llama a la API de Anthropic.

## Enfoques considerados

- **A. La IA escribe su propia consulta SQL de solo lectura (ELEGIDO).** Claude recibe el
  esquema, genera un `SELECT`, el servidor lo ejecuta en modo solo lectura y Claude redacta
  la respuesta con el resultado. Responde cualquier pregunta. Riesgo: interpretar mal una
  pregunta ambigua → se mitiga mostrando la consulta usada.
- **B. Herramientas fijas** (órdenes de un cliente, pagos, deudas, ventas por mes). Más
  predecible pero solo responde lo programado; no cumple "cualquier cosa".
- **C. Mandar todos los datos en cada pregunta.** Lento, caro y menos preciso con ~6000 filas.
  Descartado.

Joaquín eligió A.

## Diseño

### 1. Base de datos: ejecución de solo lectura (4 capas)

Migración nueva en Supabase:

1. **Rol `ia_lectura`** (NOLOGIN) con solo `SELECT` sobre `clientes`, `ordenes`, `pagos`,
   `lotes_pedido`, `documentos_proveedor`. En `clientes` se otorgan columnas, **sin `token`**.
   Sin permisos sobre `auth`, `storage` ni otros esquemas.
2. **Función `public.ia_consulta(sql text) returns jsonb`**, `SECURITY DEFINER`, dueña
   `ia_lectura`, `search_path = public`. Dentro:
   - rechaza si no empieza con `select`/`with` o si contiene `;` (una sola sentencia);
   - tiempo máximo: el `statement_timeout` del rol `authenticated` de Supabase (8 s);
   - ejecuta `select coalesce(jsonb_agg(t), '[]') from (<sql> limit 500) t` y devuelve el JSON.
   `EXECUTE` solo para `authenticated` (revocado de `anon` y `public`).
3. **Transacción de solo lectura:** se llama por `GET /rest/v1/rpc/ia_consulta`; PostgREST
   ejecuta los GET en transacción `READ ONLY`, así que cualquier escritura falla igual.
4. Requiere el token de sesión de Supabase del usuario (rol `authenticated`).

Aunque la IA generara un `DELETE`, lo frenan la validación, el rol sin permisos de escritura
y la transacción de solo lectura.

### 2. Servidor: `functions/api/consulta-ia.js`

- `POST { mensajes: [...] }` con header `Authorization: Bearer <access_token de Supabase>`.
- Se agrega a `RUTAS_SIN_ADMIN_SECRET` (el sistema no usa la cookie del admin); la
  autorización es el token de Supabase: si falta, 401. Si es inválido, Supabase rechaza la RPC.
- Llama a la API de Anthropic con `ANTHROPIC_API_KEY`, modelo Claude Sonnet actual, con una
  herramienta `consultar_bd(sql)`. Bucle: mientras Claude pida la herramienta, se ejecuta
  `ia_consulta` vía Supabase REST con el token del usuario y se le devuelve el resultado
  (o el error, para que corrija). Máximo ~6 consultas por pregunta.
- Prompt de sistema con: esquema de tablas y columnas, significado de cada una (moneda de
  cada monto, `estado`, `tipo` de pago, relación orden→cliente→pagos, lote), valores reales
  de `estado`/`tipo`/`metodo`, fecha de hoy y zona horaria Guatemala, búsqueda de nombres
  sin distinguir mayúsculas/tildes (`ilike` + `unaccent` si está disponible), y reglas:
  responder en español, no inventar, decir si no hay datos, usar tablas markdown para listas.
- Respuesta: `{ texto, consultas: [sql...] }`.

### 3. Pantalla: vista "Preguntale a la IA" en `sistema.html`

Nuevo ítem en el menú lateral y vista `view==='ia'` (`x-data="uvAsistente()"`):

```
┌─ 🤖 Preguntale a la IA ─────────────────────────────┐
│  Tú: ¿cuánto le costó el Voltron a María López?      │
│  IA: María López compró Voltron Reissue el 24/11…    │
│      | Concepto | Monto |  …                         │
│      ▸ ver consulta                                  │
│                                                      │
│ [ Escribí tu pregunta…                      ] [Enviar]│
│  Ejemplos: Órdenes de… · ¿Quién me debe? · Ventas…   │
└──────────────────────────────────────────────────────┘
```

- La conversación vive en memoria (se borra al recargar). Botón "Nueva conversación".
- Markdown simple (tablas, negritas, listas), escapando HTML.
- "Pensando…" mientras espera. Si hay error, muestra el mensaje en español.
- Toma el `access_token` con `db.auth.getSession()`.

## Costos

Cada pregunta = 1 a 3 llamadas a la API (centavos de dólar con Sonnet). Sin costos fijos nuevos.

## Pruebas

- Unitarias (vitest, como el resto de `tests/`): bucle de herramienta con fetch simulado,
  401 sin token, tope de consultas, error de SQL devuelto a la IA.
- En la base: verificar que `ia_consulta` rechaza `insert/update/delete/drop`, múltiples
  sentencias y lectura de `clientes.token`, y que `anon` no puede ejecutarla.
- Manual: 5–6 preguntas reales comparando con lo que muestra el sistema.

## Decisiones del constructor (mis llamadas, corregibles)

- Va en el sistema de órdenes, no en el admin.
- Modelo: Claude Sonnet actual (mejor precisión con SQL que Haiku; costo bajo igual).
- Tope de 500 filas por consulta y 8 s de tiempo (límite de Supabase).
- `clientes.token` queda fuera del alcance de la IA.
- Sin historial persistente.
