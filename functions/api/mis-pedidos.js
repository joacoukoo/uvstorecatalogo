// Clientes que ven el orden por precio, por huella SHA-256 de su id interno (un UUID al azar:
// de la huella no se puede volver a él). Se decide acá, después de validar el link.
const ORDEN_PRECIO = new Set(['60735ccda117799e1d6591ccbc3489aa50f557547e8b58616a7bb00fcc62cc7a']);
export async function ordenPrecioHabilitado(id) {
  if (!id) return false;
  try {
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('uv-orden-precio:' + id));
    return ORDEN_PRECIO.has([...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''));
  } catch { return false; }
}

export async function onRequestGet({ env, request }) {
  const token = new URL(request.url).searchParams.get('t');
  if (!token) return resp({ error: 'Token requerido' }, 400);

  const base = 'https://rpaiizqttenkfbiqulng.supabase.co/rest/v1';
  const headers = {
    'apikey': env.SUPABASE_SERVICE_KEY,
    'Authorization': `Bearer ${env.SUPABASE_SERVICE_KEY}`,
    'Accept': 'application/json',
  };

  const cRes = await fetch(
    `${base}/clientes?token=eq.${encodeURIComponent(token)}&select=id,nombre,fundador`,
    { headers }
  );
  if (!cRes.ok) return resp({ error: 'Error de base de datos' }, 500);
  const clientes = await cRes.json();
  if (!Array.isArray(clientes) || !clientes.length) return resp({ error: 'No encontrado' }, 404);
  const cliente = clientes[0];

  const oRes = await fetch(
    `${base}/ordenes?cliente_id=eq.${cliente.id}&select=id,producto,marca,created_at,fecha_venta,precio_venta_gtq,estado,entregado,escala,pagos(fecha,monto,metodo)&order=created_at.desc`,
    { headers }
  );
  if (!oRes.ok) return resp({ error: 'Error de base de datos' }, 500);
  const ordenes = await oRes.json();

  const extra = await ordenPrecioHabilitado(cliente.id) ? { orden_precio: true } : {};
  return resp({ cliente: { nombre: cliente.nombre, fundador: !!cliente.fundador, ...extra }, ordenes: ordenes || [] });
}

function resp(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
