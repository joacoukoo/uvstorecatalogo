// Cloudflare Pages Function — precio y stock al día para la intro 3D.
// Ruta: /experiencia/piezas?ids=a,b  →  solo esas figuras (productos.json entero pesa más de 4 MB).
const CAMPOS = ['precio', 'precio_d', 'reserva', 'reserva_d', 'entrega', 'disp'];

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const ids = new Set((url.searchParams.get('ids') || '').split(',').filter(Boolean).slice(0, 20));
  let catalogo;
  try {
    const req = new Request(`${url.origin}/productos.json`);
    const resp = env?.ASSETS ? await env.ASSETS.fetch(req) : await fetch(req);
    if (!resp.ok) throw new Error(`status ${resp.status}`);
    catalogo = await resp.json();
  } catch {
    return Response.json({ error: 'catalogo no disponible' }, { status: 502 });
  }
  const piezas = {};
  for (const cat of Object.values(catalogo)) for (const p of cat?.products || []) {
    if (!ids.has(p.id) || piezas[p.id]) continue;
    // Misma regla que _esAgotado de la web (index_template.html).
    const agotada = /^vendido$/i.test(p.estado || '') || /^vendido$/i.test(p.disp || '') || !!p.agotado ||
      !!(p.precio_d && p.agotado_r && p.agotado_d);
    piezas[p.id] = { agotada, ...Object.fromEntries(CAMPOS.filter(c => p[c]).map(c => [c, p[c]])) };
  }
  return Response.json(piezas, { headers: { 'Cache-Control': 'public, max-age=300' } });
}
