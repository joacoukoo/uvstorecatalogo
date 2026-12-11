// sistema-db.js
const { createClient } = supabase;

const SUPABASE_URL = 'https://rpaiizqttenkfbiqulng.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJwYWlpenF0dGVua2ZiaXF1bG5nIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc5MzA4ODksImV4cCI6MjA5MzUwNjg4OX0.bqITcQIRVLxfqTSmrwdWCo9k8l1FdJpBmT-eLmcPovw';

const db = createClient(SUPABASE_URL, SUPABASE_KEY);

db.auth.onAuthStateChange((event, session) => {
  if (event === 'SIGNED_OUT' || event === 'TOKEN_REFRESHED') {
    document.dispatchEvent(new CustomEvent('session-changed', { detail: session }));
  }
});

// ── AUTH ──────────────────────────────────────────────────────────────
async function dbSignIn(email, password) {
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.session;
}

async function dbSignOut() {
  await db.auth.signOut();
}

async function dbGetSession() {
  const { data } = await db.auth.getSession();
  return data.session;
}

// ── CLIENTES ──────────────────────────────────────────────────────────
async function dbGetClientes() {
  const { data, error } = await db.from('clientes').select('*').order('nombre');
  if (error) throw error;
  return data;
}

async function dbGetCliente(id) {
  const { data, error } = await db.from('clientes').select('*').eq('id', id).single();
  if (error) throw error;
  return data;
}

async function dbSaveCliente(cliente) {
  if (cliente.id) {
    const { id, created_at, ...fields } = cliente;
    const { data, error } = await db.from('clientes').update(fields).eq('id', id).select().single();
    if (error) throw error;
    return data;
  } else {
    const { id, created_at, ...fields } = cliente;
    const { data, error } = await db.from('clientes').insert(fields).select().single();
    if (error) throw error;
    return data;
  }
}

async function dbDeleteCliente(id) {
  const { error } = await db.from('clientes').delete().eq('id', id);
  if (error) throw error;
}

async function dbMergeClientes(primaryId, duplicateIds) {
  for (const dupId of duplicateIds) {
    const { error: e1 } = await db.from('ordenes').update({ cliente_id: primaryId }).eq('cliente_id', dupId);
    if (e1) throw e1;
    const { error: e2 } = await db.from('clientes').delete().eq('id', dupId);
    if (e2) throw e2;
  }
}

async function dbGetOrCreateClienteToken(clienteId) {
  const token = crypto.randomUUID();
  // Update only if token is currently null (atomic check-and-set)
  const { data: updated } = await db
    .from('clientes')
    .update({ token })
    .eq('id', clienteId)
    .is('token', null)
    .select('token')
    .single();
  if (updated?.token) return updated.token;
  // Token was already set by another request — fetch it
  const { data, error } = await db.from('clientes').select('token').eq('id', clienteId).single();
  if (error) throw error;
  return data.token;
}

// ── ORDENES ───────────────────────────────────────────────────────────
async function dbGetOrdenes() {
  const PAGE = 1000;
  let all = [], from = 0;
  while (true) {
    const { data, error } = await db
      .from('ordenes')
      .select('*, clientes(nombre), pagos(monto)')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    all = all.concat(data);
    if (data.length < PAGE) break;
    from += PAGE;
  }
  await _aplicarEstadoAuto(all);
  return all;
}

async function dbGetOrden(id) {
  const { data, error } = await db
    .from('ordenes')
    .select('*, clientes(nombre, whatsapp)')
    .eq('id', id)
    .single();
  if (error) throw error;
  return data;
}

function _cleanOrdenFields(fields) {
  if (fields.fecha_venta === '') fields.fecha_venta = null;
  if (fields.cliente_id === '') fields.cliente_id = null;
  if (fields.lote_id === '') fields.lote_id = null;
  delete fields.sort_index;
  delete fields._abonado;
  delete fields._saldo;
  delete fields.pagos;
  return fields;
}

async function dbSaveOrden(orden) {
  if (orden.id) {
    const { id, created_at, clientes, ...fields } = orden;
    const { data: previa } = await db.from('ordenes').select('lote_id').eq('id', id).single();
    _cleanOrdenFields(fields);
    const { data, error } = await db.from('ordenes').update(fields).eq('id', id).select().single();
    if (error) throw error;
    const loteAnterior = previa ? previa.lote_id : null;
    if (loteAnterior && loteAnterior !== data.lote_id) await _syncStockSiCorresponde(loteAnterior);
    await _syncStockSiCorresponde(data.lote_id);
    data.estado = await dbSyncEstadoOrden(data.id);
    return data;
  } else {
    const { id, created_at, clientes, ...fields } = orden;
    _cleanOrdenFields(fields);
    const { data, error } = await db.from('ordenes').insert(fields).select().single();
    if (error) throw error;
    await _syncStockSiCorresponde(data.lote_id);
    return data;
  }
}

async function dbDeleteOrden(id) {
  const { data: previa } = await db.from('ordenes').select('lote_id').eq('id', id).single();
  const { error } = await db.from('ordenes').delete().eq('id', id);
  if (error) throw error;
  if (previa) await _syncStockSiCorresponde(previa.lote_id);
}

async function dbGetOrdenesByCliente(clienteId) {
  const { data, error } = await db
    .from('ordenes')
    .select('*, pagos(monto)')
    .eq('cliente_id', clienteId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  await _aplicarEstadoAuto(data);
  return data;
}

// ── PAGOS ─────────────────────────────────────────────────────────────
async function dbGetPagosByOrden(ordenId) {
  const { data, error } = await db
    .from('pagos')
    .select('*')
    .eq('orden_id', ordenId)
    .order('fecha', { ascending: false });
  if (error) throw error;
  return data;
}

async function dbSavePago(pago) {
  const { id, created_at, ...fields } = pago;
  const { data, error } = await db.from('pagos').insert(fields).select().single();
  if (error) throw error;
  await dbSyncEstadoOrden(data.orden_id);
  return data;
}

async function dbDeletePago(id) {
  const { data, error } = await db.from('pagos').delete().eq('id', id).select('orden_id');
  if (error) throw error;
  for (const p of data || []) await dbSyncEstadoOrden(p.orden_id);
}

async function dbGetUltimosPagos(limit = 10) {
  const { data, error } = await db
    .from('pagos')
    .select('*, ordenes(producto, clientes(nombre))')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data;
}

// ── HELPERS ───────────────────────────────────────────────────────────
function calcCostoEstimado(orden) {
  return (
    (orden.precio_original || 0) +
    (orden.envio || 0) +
    (orden.envio_mbe || 0) +
    (orden.impuesto || 0) +
    (orden.aduana || 0) +
    (orden.arancel || 0)
  );
}

function calcAbonado(pagos) {
  return pagos.reduce((sum, p) => sum + (p.monto || 0), 0);
}

function calcSaldo(orden, pagos) {
  return (orden.precio_venta_gtq || 0) - calcAbonado(pagos);
}

// Una orden entregada y sin saldo pendiente queda finalizada. Si deja de cumplirse
// (se desmarca la entrega o se borra un pago), vuelve a pagada / en proceso.
function calcEstadoAuto(orden, pagos) {
  if (orden.estado === 'cancelada') return orden.estado;
  const saldo = calcSaldo(orden, pagos);
  if (orden.entregado && saldo <= 0) return 'finalizada';
  if (orden.estado === 'finalizada') return saldo <= 0 ? 'pagada' : 'en_proceso';
  return orden.estado;
}

async function dbSyncEstadoOrden(id) {
  const { data: o, error } = await db
    .from('ordenes').select('estado, entregado, precio_venta_gtq, pagos(monto)').eq('id', id).single();
  if (error) throw error;
  const estado = calcEstadoAuto(o, o.pagos || []);
  if (estado !== o.estado) {
    const { error: e2 } = await db.from('ordenes').update({ estado }).eq('id', id);
    if (e2) throw e2;
  }
  return estado;
}

// Corrige en lote las órdenes cargadas (tienen que venir con pagos(monto)).
async function _aplicarEstadoAuto(ordenes) {
  const porEstado = {};
  for (const o of ordenes) {
    const estado = calcEstadoAuto(o, o.pagos || []);
    if (estado === o.estado) continue;
    o.estado = estado;
    (porEstado[estado] = porEstado[estado] || []).push(o.id);
  }
  for (const [estado, ids] of Object.entries(porEstado)) {
    for (let i = 0; i < ids.length; i += 100) {
      const { error } = await db.from('ordenes').update({ estado }).in('id', ids.slice(i, i + 100));
      if (error) console.warn('No se pudo actualizar el estado automático:', error.message);
    }
  }
}

function fmtQ(n) {
  return 'Q' + Number(n || 0).toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtUSD(n) {
  return '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function normalize(s) {
  return (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
function fmtDate(dt) {
  if (!dt) return '';
  return new Date(dt).toLocaleDateString('es-GT', { day: '2-digit', month: 'short', year: 'numeric' });
}

async function dbMovePago(pagoId, newOrdenId) {
  const { data: previo } = await db.from('pagos').select('orden_id').eq('id', pagoId).single();
  const { error } = await db.from('pagos').update({ orden_id: newOrdenId }).eq('id', pagoId);
  if (error) throw error;
  if (previo) await dbSyncEstadoOrden(previo.orden_id);
  await dbSyncEstadoOrden(newOrdenId);
}

async function dbUpdateEstadoOrden(id, estado) {
  const { data, error } = await db.from('ordenes').update({ estado }).eq('id', id).select('lote_id').single();
  if (error) throw error;
  await _syncStockSiCorresponde(data.lote_id);
  return dbSyncEstadoOrden(id);
}

async function dbSetEntregado(id, entregado) {
  const { error } = await db.from('ordenes').update({ entregado }).eq('id', id);
  if (error) throw error;
  return dbSyncEstadoOrden(id);
}

async function dbSetPedidaProveedor(id, value) {
  const { error } = await db.from('ordenes').update({ pedida_proveedor: value }).eq('id', id);
  if (error) throw error;
}

// Marca la orden como pedida al proveedor y, si se indicó, guarda dónde se pidió (campo "pedido").
async function dbMarcarPedidaProveedor(id, proveedor) {
  const fields = { pedida_proveedor: true };
  if (proveedor) fields.pedido = proveedor;
  const { error } = await db.from('ordenes').update(fields).eq('id', id);
  if (error) throw error;
}

async function dbSetPedido(id, pedido) {
  const { error } = await db.from('ordenes').update({ pedido }).eq('id', id);
  if (error) throw error;
}

async function dbMarcarPedidasPorMarca(marca) {
  const { data, error } = await db.from('ordenes')
    .update({ pedida_proveedor: true })
    .ilike('marca', `%${marca}%`)
    .eq('pedida_proveedor', false)
    .select('id');
  if (error) throw error;
  return data.length;
}

// ── LOTES DE PEDIDO ───────────────────────────────────────────────────
function generarCodigoLote(producto, marca, codigosExistentes) {
  const limpiar = (s) => (s || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase();
  const prefijo = limpiar(producto).slice(0, 2) + limpiar(marca).slice(0, 2);
  const existentesSet = new Set(codigosExistentes.map(c => (c || '').toUpperCase()));
  let n = 1;
  let codigo;
  do {
    codigo = prefijo + String(n).padStart(2, '0');
    n++;
  } while (existentesSet.has(codigo));
  return codigo;
}

async function dbCreateLote(lote, opts = {}) {
  let codigo = (lote.codigo || '').trim().toUpperCase();
  if (!codigo) {
    const { data: existentes, error: errBusq } = await db.from('lotes_pedido').select('codigo');
    if (errBusq) throw errBusq;
    codigo = generarCodigoLote(lote.producto, lote.marca, existentes.map(l => l.codigo));
  }
  const { id, ...fields } = lote;
  const { data, error } = await db.from('lotes_pedido').insert({ ...fields, codigo }).select().single();
  if (error) throw error;
  // Si está vinculado a una figura, el lote nuevo define su Disponibles/Agotado en la página.
  // La importación masiva usa skipSync: crea los lotes con la misma cantidad que ya muestra el
  // catálogo, así que no hay nada que cambiar y evita cientos de commits a GitHub.
  if (!opts.skipSync) await _syncStockSiCorresponde(data.id);
  return data;
}

function _conDisponibilidad(lote) {
  const activas = (lote.ordenes || []).filter(o => o.estado !== 'cancelada');
  const tieneOrdenes = (lote.ordenes || []).length > 0;
  const clientes = activas.map(o => o.clientes?.nombre).filter(Boolean);
  const { ordenes, ...resto } = lote;
  const entregadas = activas.filter(o => o.entregado).length;
  return { ...resto, vendidas: activas.length, entregadas, disponibles: lote.cantidad - activas.length, tieneOrdenes, clientes };
}

async function dbGetLotes() {
  const { data, error } = await db
    .from('lotes_pedido')
    .select('*, ordenes(id, estado, entregado, clientes(nombre))')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data.map(_conDisponibilidad);
}

async function dbGetLote(id) {
  const { data, error } = await db
    .from('lotes_pedido')
    .select('*, ordenes(id, estado, entregado, clientes(nombre))')
    .eq('id', id)
    .single();
  if (error) throw error;
  return _conDisponibilidad(data);
}

function _distanciaEdicion(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 1) return 2; // no puede ser <=1, cortamos temprano
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

function _palabras(s) {
  return new Set(normalize(s).split(/[^a-z0-9]+/).filter(w => w.length >= 2));
}

// Texto de relleno que traen los nombres de catálogo/proveedor y no identifica la figura:
// "Scorpion 1:10 Scale Statue", "Aquarius Camus 1:10 Art Scale Statue by Iron Studios".
const _RELLENO_NOMBRE = new Set(['scale', 'art', 'statue', 'estatua', 'escala', 'figure', 'figura', 'by', 'the', 'de', 'la', 'el', 'and', 'y']);

function _limpiaNombre(s) {
  return normalize(s)
    .replace(/\bby\s+[a-z0-9 ]*(studios?|toys|kingdom|sideshow)\b.*$/, ' ') // "by Iron Studios"
    .replace(/\d+\s*[:/]\s*\d+/g, ' ')                                        // "1:10", "1/6"
    .replace(/\b\d+\s*cm\b/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

function _palabrasClave(s) {
  return new Set([..._palabras(_limpiaNombre(s))].filter(w => !_RELLENO_NOMBRE.has(w)));
}

function _coincideParecido(a, b) {
  if (!a || !b) return false;
  const na = normalize(a), nb = normalize(b);
  if (na === nb || na.includes(nb) || nb.includes(na)) return true;
  if (_distanciaEdicion(na, nb) <= 1) return true;
  // Mismas palabras en otro orden ("Skeletor Disco Exclusive" = "Disco Skeletor Exclusive"), o
  // todas las palabras del nombre más corto (al menos 2) presentes en el otro.
  const pa = _palabras(a), pb = _palabras(b);
  const [corta, larga] = pa.size <= pb.size ? [pa, pb] : [pb, pa];
  if (corta.size >= 2 && [...corta].every(w => larga.has(w))) return true;
  // Igual que arriba pero sin el relleno ("1:10 Scale Statue"): "Scorpion 1:10 Scale Statue" ≈ "Scorpion (Marvel)".
  const ka = _palabrasClave(a), kb = _palabrasClave(b);
  if (!ka.size || !kb.size) return false;
  const [kc, kl] = ka.size <= kb.size ? [ka, kb] : [kb, ka];
  return [...kc].every(w => kl.has(w));
}

function _escalaDesdeNombre(s) {
  const m = normalize(s).match(/(\d+)\s*[:/]\s*(\d+)/);
  return m ? m[1] + ':' + m[2] : null;
}

function _normalizaEscala(s) {
  return normalize(s).replace(/[\s/]+/g, ':').replace(/:+/g, ':').replace(/^:|:$/g, '');
}

function _coincideEscala(a, b) {
  if (!a || !b) return false;
  // Solo la proporción: "1:6 - 31CM" = "1:6" = "1/6".
  const proporcion = s => { const m = normalize(s).match(/(\d+)\s*[:/]\s*(\d+)/); return m ? m[1] + ':' + m[2] : null; };
  const pa = proporcion(a), pb = proporcion(b);
  if (pa && pb) return pa === pb;
  return _normalizaEscala(a) === _normalizaEscala(b);
}

async function dbBuscarOrdenesSimilares(lote) {
  if (!lote || !lote.producto) return [];
  // Todas las órdenes sin lote (Supabase devuelve como máximo 1000 por consulta).
  // Incluye las ya entregadas: un lote de stock puede corresponder a una venta ya entregada.
  const PAGE = 1000;
  let data = [];
  for (let from = 0; ; from += PAGE) {
    const { data: pagina, error } = await db
      .from('ordenes')
      .select('*, clientes(nombre)')
      .is('lote_id', null)
      .neq('estado', 'cancelada')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    data = data.concat(pagina);
    if (pagina.length < PAGE) break;
  }

  const escalaLote = lote.escala || _escalaDesdeNombre(lote.producto);
  const conScore = data.map(o => {
    const marca = !!lote.marca && _coincideParecido(lote.marca, o.marca);
    const escala = !!escalaLote && _coincideEscala(escalaLote, o.escala || _escalaDesdeNombre(o.producto));
    const fuerte = _coincideParecido(lote.producto, o.producto);
    // Parecido parcial: comparten alguna palabra importante ("Lex Luthor Unleashed" ~ "Lex Luthor & Power Armor").
    // Solo cuenta si además coincide la marca, para no sugerir cualquier "Batman" de otra marca.
    const compartidas = fuerte ? 0 : _palabrasCompartidas(lote.producto, o.producto, lote.marca, o.marca);
    const parcial = !fuerte && marca && compartidas > 0;
    const motivo = [];
    if (fuerte) motivo.push('nombre');
    if (parcial) motivo.push('nombre (parcial)');
    if (marca) motivo.push('marca');
    if (escala) motivo.push('escala');
    // Hace falta algún parecido en el nombre: marca + escala solas traerían todas las Iron Studios 1:10.
    const ok = (fuerte && (marca || escala || !lote.marca)) || parcial;
    const score = (fuerte ? 10 : parcial ? 4 + compartidas : 0) + (marca ? 2 : 0) + (escala ? 1 : 0);
    return { ...o, _motivo: motivo, _ok: ok, _score: score };
  });

  return conScore
    .filter(o => o._ok)
    .sort((a, b) => b._score - a._score);
}

// Palabras genéricas que no identifican una figura (aparecen en cualquier versión).
const _GENERICAS_NOMBRE = new Set(['deluxe', 'dx', 'exclusive', 'exclusiva', 'regular', 'reg', 'version', 'edition',
  'edicion', 'comics', 'comic', 'vs', 'with', 'con', 'normal', 'bds', 'unleashed', 'diorama', 'bust', 'busto']);

// Palabras que solas no alcanzan ("Plastic Man" no es "Iron Man"), pero sí suman si hay otra en común.
const _DEBILES_NOMBRE = new Set(['man', 'woman', 'spider', 'super', 'captain', 'black', 'dark', 'red', 'green', 'king', 'mr', 'dr']);

// Cantidad de palabras importantes en común, o 0 si lo compartido es demasiado débil para sugerir.
function _palabrasCompartidas(a, b, marcaA, marcaB) {
  const deMarca = new Set([..._palabras(marcaA || ''), ..._palabras(marcaB || '')]);
  const clave = s => [..._palabrasClave(s)].filter(w => w.length >= 2 && !_GENERICAS_NOMBRE.has(w));
  const ka = clave(a), kb = clave(b);
  const comunes = ka.filter(w => kb.some(x => x === w || (w.length >= 5 && _distanciaEdicion(w, x) <= 1)));
  const fuertes = comunes.filter(w => w.length >= 3 && !deMarca.has(w) && !_DEBILES_NOMBRE.has(w));
  return (fuertes.length >= 1 || comunes.length >= 2) ? comunes.length : 0;
}

async function dbVincularOrdenesALote(ordenIds, loteId) {
  const { error } = await db.from('ordenes').update({ lote_id: loteId }).in('id', ordenIds);
  if (error) throw error;
  await _syncStockSiCorresponde(loteId);
}

async function dbDeleteLote(id) {
  const { error } = await db.from('lotes_pedido').delete().eq('id', id);
  if (error) throw error;
}

async function _syncStockSiCorresponde(loteId) {
  if (!loteId) return;
  try {
    const lote = await dbGetLote(loteId);
    if (lote.catalogo_id) await dbSyncStockCatalogo(lote);
  } catch (e) {
    console.error('No se pudo sincronizar el stock del catálogo:', e.message);
    alert('No se pudo sincronizar el stock en la página — revisalo a mano en Lotes de Pedido.');
  }
}

async function dbGetCatalogoLiviano() {
  const session = await dbGetSession();
  const res = await fetch('/api/stock-sync', {
    headers: { Authorization: 'Bearer ' + (session ? session.access_token : '') }
  });
  if (!res.ok) throw new Error((await res.json()).error || 'Error al cargar el catálogo');
  return res.json();
}

async function dbSyncStockCatalogo(lote) {
  if (!lote || !lote.catalogo_id) return;
  const session = await dbGetSession();
  const res = await fetch('/api/stock-sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (session ? session.access_token : '') },
    body: JSON.stringify({ catalogo_id: lote.catalogo_id, catalogo_variante: lote.catalogo_variante || null, disponibles: lote.disponibles })
  });
  if (!res.ok) throw new Error((await res.json()).error || 'Error al sincronizar stock');
  return res.json();
}

// ── DOCUMENTOS DE PROVEEDOR (importación Sideshow) ───────────────────
async function dbGetDocumentoProveedor(tipo, numero) {
  const { data, error } = await db.from('documentos_proveedor').select('*').eq('tipo', tipo).eq('numero', numero).maybeSingle();
  if (error) throw error;
  return data;
}

async function dbGuardarDocumentoProveedor(doc) {
  const { data, error } = await db.from('documentos_proveedor').upsert(doc, { onConflict: 'tipo,numero' }).select().single();
  if (error) throw error;
  return data;
}

async function dbActualizarResumenDocumento(id, resumen) {
  const { error } = await db.from('documentos_proveedor').update({ resumen }).eq('id', id);
  if (error) throw error;
}

// Actualiza varios productos de la página en un solo commit.
async function dbSyncStockCatalogoLote(items) {
  if (!items.length) return { ok: true, cambiados: 0, no_encontrados: [] };
  const session = await dbGetSession();
  const res = await fetch('/api/stock-sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (session ? session.access_token : '') },
    body: JSON.stringify({ items })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error al sincronizar stock');
  return data;
}

async function dbUpdateLote(id, fields, opts = {}) {
  const { error } = await db.from('lotes_pedido').update(fields).eq('id', id);
  if (error) throw error;
  if (!opts.skipSync) await _syncStockSiCorresponde(id);
  return dbGetLote(id);
}

async function dbImportarLotesCatalogo() {
  const catalogo = await dbGetCatalogoLiviano();
  const { data: lotesExistentes, error } = await db.from('lotes_pedido').select('codigo, catalogo_id');
  if (error) throw error;
  const idsYaVinculados = new Set(lotesExistentes.map(l => l.catalogo_id).filter(Boolean));
  const codigosExistentes = lotesExistentes.map(l => l.codigo);

  const candidatos = catalogo.filter(p =>
    !idsYaVinculados.has(p.id) &&
    p.estado !== 'Vendido' && !p.agotado &&
    !p.precio_d &&
    /^\d+$/.test(String(p.cantidad || '').trim())
  );

  let creados = 0;
  for (const p of candidatos) {
    const cantidad = parseInt(p.cantidad, 10);
    const codigo = generarCodigoLote(p.n, p.marca, codigosExistentes);
    codigosExistentes.push(codigo);
    await dbCreateLote({ producto: p.n, marca: p.marca, escala: p.escala, cantidad, codigo, catalogo_id: p.id, catalogo_variante: null }, { skipSync: true });
    creados++;
  }
  return creados;
}
