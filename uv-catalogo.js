// Catálogo por universos: salas con su luz y su figura, barra de filtros que acompaña,
// piezas destacadas a lo ancho y ficha que se recorre sin volver a la lista.
// Usa los datos y las funciones de index_template.html (goFranchise, _facetSel, openModal…).
window.uvCatalogo = (() => {
  const SALAS = {
    'Marvel': { fig: 'spider', luz: '232,57,84', poder: 'telarana' },
    'DC Comics': { fig: 'batman', luz: '86,128,255', poder: 'murcielagos' },
    'Star Wars': { fig: 'vader', luz: '255,64,58', poder: 'sable' },
    'Anime': { fig: 'goku', luz: '255,176,46', poder: 'rayos' },
    'Gaming': { fig: 'cloud', luz: '52,214,156', poder: 'mako' },
    'Otros': { fig: 'bumblebee', luz: '92,190,255', poder: 'repulsor' },
  };
  const quieto = matchMedia('(prefers-reduced-motion: reduce)'), movil = matchMedia('(max-width: 768px)');
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const $ = id => document.getElementById(id);

  /* ── Puertas: la entrada a cada universo ── */
  function puertas(caja, elegido) {
    if (!caja) return;
    caja.replaceChildren(...FRANCHISE_KEYS.map(f => {
      const n = getFranchiseProducts(f).length; if (!n) return null;
      const s = SALAS[f], b = el('button', 'puerta', (s ? `<img src="/assets/hero/${s.fig}.webp" alt="" loading="lazy">` : `<img class="puerta-tapa" src="/${FRANCHISE_ICONS[f]}" alt="" loading="lazy">`) +
        `<span class="puerta-txt"><b>${esc(f)}</b><small>${n} figuras</small></span>`);
      b.type = 'button'; b.style.setProperty('--luz', s ? s.luz : '190,70,150');
      if (f === elegido) b.setAttribute('aria-current', 'true');
      b.onclick = () => f === 'Adultos' ? showAgeGate(f) : goFranchise(f);
      return b;
    }).filter(Boolean));
  }

  /* ── Sala: encabezado de cada página del catálogo ── */
  let lanzar = null, turno = 0;
  function sala(tipo, nombre) {
    const mio = ++turno; if (lanzar) lanzar(); // apaga el efecto de la sala anterior
    const caja = $('cp-sala'), s = tipo === 'universo' ? SALAS[nombre] : null, img = $('cp-fig'), tapa = $('cp-tapa');
    caja.style.setProperty('--luz', s ? s.luz : '150,110,255');
    caja.classList.toggle('sala--universo', !!s);
    img.hidden = !s; tapa.hidden = !(tipo === 'categoria' && CAT_COVERS[nombre]);
    if (!tapa.hidden) { tapa.src = CAT_COVERS[nombre]; tapa.style.objectPosition = CAT_IMG_POS[nombre] || 'center'; }
    const nav = $('cp-universos'); nav.hidden = tipo !== 'universo';
    if (!nav.hidden) {
      nav.replaceChildren(...['Todo', ...Object.keys(SALAS)].map(f => {
        const b = el('button', 'uni', esc(f)); b.type = 'button';
        if (f === nombre) b.setAttribute('aria-current', 'true');
        b.onclick = () => f === 'Todo' ? goCatalog('recent') : goFranchise(f);
        return b;
      }));
      const act = nav.querySelector('[aria-current]'); if (act) nav.scrollLeft = act.offsetLeft - nav.clientWidth / 2 + act.offsetWidth / 2;
    }
    if (!s) return;
    // La figura aparece recién cuando cargó: con conexión lenta no queda la de la sala anterior.
    img.style.visibility = 'hidden'; img.classList.remove('entra'); img.src = '/assets/hero/' + s.fig + '.webp';
    lanzar = lanzar || uvHero.escena(caja.querySelector('.sala-fondo'), caja.querySelector('.sala-frente'));
    (img.decode ? img.decode() : Promise.resolve()).then(() => {
      if (mio !== turno) return;
      img.style.visibility = ''; void img.offsetWidth; img.classList.add('entra');
      setTimeout(() => {
        if (mio !== turno || !$('cat-page').classList.contains('active')) return;
        lanzar(s.poder, { x: img.offsetLeft + img.offsetWidth / 2, y: img.offsetTop + img.offsetHeight * .42, w: img.offsetWidth, h: Math.min(img.offsetHeight, caja.offsetHeight * 1.05) });
      }, 260);
    }, () => {});
  }

  /* ── Barra de filtros ── */
  const LISTAS = {
    cp: { base: () => _cpProds, filtro: () => _cpFilter, orden: () => _cpSort, ponerFiltro: f => _cpSetFilter(f), ponerOrden: o => _cpSetSort(o), inicio: () => _cpSort === 'recent' ? 'recent' : 'default' },
    cat: { base: null, filtro: () => _catFilter, orden: () => _catSort, ponerFiltro: f => _catSetFilter(f), ponerOrden: o => goCatalog(o), inicio: () => 'recent' },
    sr: { base: () => _srProds, filtro: () => _srFilter, orden: () => _srSort, ponerFiltro: f => _srSetFilter(f), ponerOrden: o => _srSetSort(o), inicio: () => 'default' },
  };
  const FLECHA = '<svg width="10" height="7" viewBox="0 0 10 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M1 1l4 4 4-4"/></svg>';
  const visto = {}; // lo último que se dibujó de cada lista: opciones de cada grupo y total
  const panel = el('div', 'fb-panel'); panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Filtros');
  const velo = el('div', 'fb-velo'); velo.hidden = true; document.body.append(velo, panel);
  let abierto = null; // { ns, grupo }  grupo = null: todos (celular)

  const nombreDe = (k, v) => k === 'marca' ? _marcaLabel(v) : v;
  function opciones(ns, lista) {
    const sel = _facetSel[ns], r = {};
    for (const g of _FACET_GROUPS) {
      const cuenta = {};
      for (const { p } of lista) { if (!_facetMatch(p, sel, g.k)) continue; const v = _facetVal(p, g.k); if (v) cuenta[v] = (cuenta[v] || 0) + 1; }
      if (sel[g.k] && !cuenta[sel[g.k]]) cuenta[sel[g.k]] = 0;
      let vals = Object.keys(cuenta);
      if (g.k === 'precio') vals = _PRECIOS.map(x => x[2]).filter(v => v in cuenta);
      else if (g.k === 'escala') vals.sort((a, b) => cuenta[b] - cuenta[a]);
      else vals.sort((a, b) => (a === 'Otros') - (b === 'Otros') || cuenta[b] - cuenta[a] || a.localeCompare(b));
      if (vals.length > 1 || sel[g.k]) r[g.k] = vals.map(v => [v, cuenta[v]]);
    }
    return r;
  }
  function barra(ns, lista) {
    const caja = $(ns + '-facets'); if (!caja) return;
    if (ns === 'cp' && !_cpProds.length) { caja.innerHTML = ''; return; }
    // En "Otros" el grupo son franquicias sueltas (Alien, Transformers…), no universos.
    _FACET_GROUPS[0].label = ns === 'cp' && $('cp-title').textContent === 'Otros' ? 'Franquicia' : 'Universo';
    const af = caja.contains(document.activeElement) ? document.activeElement : null, foco = af && (af.matches('[data-orden]') ? '[data-orden]' : 'filtro' in af.dataset ? `[data-filtro="${af.dataset.filtro}"]` : 'grupo' in af.dataset ? `[data-grupo="${af.dataset.grupo}"]` : '');
    const L = LISTAS[ns], sel = _facetSel[ns], ops = opciones(ns, lista), total = lista.filter(r => _facetMatch(r.p, sel)).length;
    visto[ns] = { ops, total };
    const base = L.base && L.base(), hay = re => !base || base.some(r => re.test(r.p.disp || ''));
    const seg = hay(/inmediata/i) && hay(/pre/i) ? [['all', 'Todo'], ['stock', 'En stock'], ['pre', 'Pre-orden']] : null;
    const puestos = _FACET_GROUPS.filter(g => sel[g.k]).length, ini = L.inicio();
    const ordenes = [[ini, ini === 'recent' ? 'Más recientes' : ns === 'sr' ? 'Relevancia' : 'Destacadas primero'], ...(ns === 'cp' && ini !== 'recent' ? [['recent', 'Más recientes']] : []), ['price-a', 'Menor precio'], ['price-d', 'Mayor precio']];
    caja.className = 'fb'; caja.dataset.ns = ns;
    caja.innerHTML = (seg ? `<div class="fb-seg" role="group" aria-label="Disponibilidad">${seg.map(([v, t]) => `<button type="button" data-filtro="${v}" aria-pressed="${L.filtro() === v}">${t}</button>`).join('')}</div>` : '') +
      `<div class="fb-grupos">${_FACET_GROUPS.filter(g => ops[g.k]).map(g => `<button type="button" class="fb-btn${sel[g.k] ? ' on' : ''}" data-grupo="${g.k}" aria-haspopup="dialog">${sel[g.k] ? esc(nombreDe(g.k, sel[g.k])) : g.label}${FLECHA}</button>`).join('')}</div>` +
      `<button type="button" class="fb-btn fb-abrir${puestos ? ' on' : ''}" data-grupo="" aria-haspopup="dialog">Filtros${puestos ? ' (' + puestos + ')' : ''}</button>` +
      (puestos ? '<button type="button" class="fb-limpiar" data-limpiar>Limpiar</button>' : '') +
      `<span class="fb-total" aria-live="polite">${total} ${total === 1 ? 'resultado' : 'resultados'}</span>` +
      `<label class="fb-orden"><span>Ordenar por</span><select data-orden>${ordenes.map(([v, t]) => `<option value="${v}"${L.orden() === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
    if (foco) caja.querySelector(foco)?.focus({ preventScroll: true });
    if (abierto && abierto.ns === ns) pintarPanel();
  }
  function pintarPanel() {
    const { ns, grupo } = abierto, { ops, total } = visto[ns], sel = _facetSel[ns], foco = panel.querySelector('input'), q = foco ? foco.value : '';
    const chips = (k, lista) => lista.map(([v, n]) => `<button type="button" class="fb-op${sel[k] === v ? ' on' : ''}" data-k="${k}" data-v="${esc(v)}" aria-pressed="${sel[k] === v}">${esc(nombreDe(k, v))}<small>${n}</small></button>`).join('');
    panel.innerHTML = (grupo ? '' : '<div class="fb-asa"></div>') + _FACET_GROUPS.filter(g => ops[g.k] && (!grupo || g.k === grupo)).map(g =>
      `<section data-g="${g.k}"><h3>${g.label}</h3>${g.k === 'marca' && ops.marca.length > 12 ? '<input type="search" placeholder="Buscar marca" aria-label="Buscar marca">' : ''}<div class="fb-ops">${chips(g.k, ops[g.k])}</div></section>`).join('') +
      (grupo ? '' : `<div class="fb-pie"><button type="button" data-limpiar>Limpiar</button><button type="button" class="fb-ver" data-cerrar>Ver ${total} ${total === 1 ? 'resultado' : 'resultados'}</button></div>`);
    const inp = panel.querySelector('input'); if (inp) { inp.value = q; filtrarMarcas(q); }
  }
  function filtrarMarcas(q) {
    const ops = [...panel.querySelectorAll('[data-g="marca"] .fb-op')], n = _norm(q.trim());
    ops.forEach((b, i) => { b.hidden = n ? !_norm(b.textContent).includes(n) : i >= 24 && !b.classList.contains('on'); });
  }
  // En escritorio el desplegable cuelga de su botón, también si la página se mueve.
  function ubicarPanel() {
    const boton = document.querySelector(`#${abierto.ns}-facets [data-grupo="${abierto.grupo}"]`), b = boton && boton.getBoundingClientRect();
    if (!b || b.bottom < 0 || b.top > innerHeight - 80) return cerrarPanel();
    panel.style.top = b.bottom + 8 + 'px'; panel.style.left = Math.max(12, Math.min(b.left, innerWidth - panel.offsetWidth - 12)) + 'px';
  }
  function abrirPanel(ns, grupo) {
    abierto = { ns, grupo }; panel.innerHTML = ''; pintarPanel(); panel.hidden = false;
    panel.classList.toggle('fb-panel--hoja', !grupo); velo.hidden = !!grupo;
    panel.style.top = panel.style.left = ''; if (grupo) ubicarPanel(); else document.body.style.overflow = 'hidden';
    if (!movil.matches) panel.querySelector('input,button')?.focus({ preventScroll: true });
  }
  function cerrarPanel() {
    if (!abierto) return;
    if (!abierto.grupo) document.body.style.overflow = '';
    if (panel.contains(document.activeElement)) $(abierto.ns + '-facets').querySelector(`[data-grupo="${abierto.grupo || ''}"]`)?.focus({ preventScroll: true });
    abierto = null; panel.hidden = velo.hidden = true;
  }
  // Si la barra ya está pegada arriba, un filtro nuevo muestra la lista desde el principio.
  function alInicio(ns) {
    const sec = $(ns + '-facets').parentElement, y = sec.getBoundingClientRect().top + scrollY - 60;
    if (scrollY > y) scrollTo({ top: y, behavior: 'instant' });
  }
  document.addEventListener('click', e => {
    const t = e.target, fb = t.closest('.fb'), dentro = t.closest('.fb-panel');
    if (!fb && !dentro) { if (abierto) cerrarPanel(); return; }
    const ns = fb ? fb.dataset.ns : abierto.ns, b = t.closest('button'); if (!b) return;
    if ('filtro' in b.dataset) { cerrarPanel(); LISTAS[ns].ponerFiltro(b.dataset.filtro); alInicio(ns); }
    else if ('grupo' in b.dataset) { const g = b.dataset.grupo || null; if (abierto && abierto.ns === ns && abierto.grupo === g) cerrarPanel(); else abrirPanel(ns, g); }
    else if ('limpiar' in b.dataset) { _facetClear(ns); alInicio(ns); }
    else if ('cerrar' in b.dataset) cerrarPanel();
    else if (b.dataset.k) { const uno = abierto.grupo; _facetToggle(ns, b.dataset.k, b.dataset.v); if (uno) cerrarPanel(); alInicio(ns); }
  });
  document.addEventListener('change', e => { if (e.target.matches('[data-orden]')) { const ns = e.target.closest('.fb').dataset.ns; LISTAS[ns].ponerOrden(e.target.value); alInicio(ns); } });
  panel.addEventListener('input', e => filtrarMarcas(e.target.value));
  for (const ev of ['scroll', 'resize']) addEventListener(ev, () => { if (abierto && abierto.grupo) ubicarPanel(); }, { passive: true });

  // Lista vacía: dice por qué y ofrece una salida.
  function vacio(grid) {
    const ns = { 'cp-grid': 'cp', 'catalog-grid': 'cat', 'search-inline-res': 'sr' }[grid.id]; if (!ns) return;
    const nada = ns === 'cp' && !_cpProds.length, ofertas = nada && $('cp-title').textContent === 'Ofertas';
    const d = el('div', 'vacio', `<b>${ofertas ? 'Ahora no hay ofertas activas' : nada ? 'Todavía no hay figuras acá' : 'Ninguna figura cumple con todos esos filtros'}</b>`);
    const b = el('button', 'fb-btn on', nada ? 'Ver figuras en stock' : 'Quitar filtros'); b.type = 'button';
    b.onclick = () => { if (nada) return goCategory(0); _facetSel[ns] = {}; LISTAS[ns].ponerFiltro('all'); };
    d.append(b); grid.prepend(d);
  }

  /* ── Volver a una lista tal como estaba: filtros, orden y altura ── */
  history.scrollRestoration = 'manual';
  const DE = { 'cat-page': ['cp', 'cp-grid'], 'catalog-page': ['cat', 'catalog-grid'], 'search-page': ['sr', 'search-inline-res'] };
  function guardar() {
    if (_uvRuteando || $('modal').classList.contains('open')) return;
    const pag = document.querySelector('.page.active').id, [ns, g] = DE[pag] || [], v = { pag, y: Math.round(scrollY) };
    if (ns) Object.assign(v, { f: LISTAS[ns].filtro(), o: LISTAS[ns].orden(), s: { ..._facetSel[ns] }, n: $(g).children.length });
    try { history.replaceState({ ...history.state, v }, ''); } catch (e) { /* Safari limita cuántas veces por minuto */ }
  }
  function restaurar() {
    const v = history.state && history.state.v; if (!v || !$(v.pag).classList.contains('active')) return;
    const [ns, g] = DE[v.pag] || [];
    if (ns) {
      _facetSel[ns] = { ...v.s }; _uvRuteando = true; // que rearmar la lista no pise lo guardado
      if (ns === 'cp') { _cpFilter = v.f; _cpSort = v.o; _cpRenderGrid(); }
      else if (ns === 'cat') { _catFilter = v.f; goCatalog(v.o); }
      else { _srFilter = v.f; _srSort = v.o; _srRenderGrid(); }
      if ($(g)._hasta) $(g)._hasta(v.n);
      _uvRuteando = false;
    }
    scrollTo({ top: v.y, behavior: 'instant' });
  }
  for (const f of ['goCatalog', 'goOfertas', 'goPreOrdenes', 'goFranchises', 'goFranchise', 'goCategory', 'openSearchPage']) {
    const original = window[f]; window[f] = (...a) => { guardar(); return original(...a); };
  }
  addEventListener('popstate', cerrarPanel);

  /* ── Grilla con ritmo ── */
  // Cada tanto una pieza ocupa todo el ancho: la mejor de las próximas (destacada, con precio y varias fotos).
  function elegirAnchas(grid, rows) {
    const s = new Set(); if (grid.id === 'search-inline-res' || rows.length < 14) return s;
    for (let i = 7; i < rows.length - 2; i += 17) {
      const c = rows.slice(i, i + 7).map((r, k) => [i + k, r]).filter(([, r]) => r.cat !== 'Adultos' && r.p.precio && !_esAgotado(r.p) && (r.p.fotos || []).length > 2);
      const mejor = c.find(([, r]) => r.p.destacado) || c[0]; if (mejor) s.add(mejor[0]);
    }
    return s;
  }
  function ensanchar(card, p) {
    card.classList.add('ancha');
    const wrap = card.querySelector('.prod-img-wrap');
    p.fotos.slice(1, 3).forEach(f => { const i = el('img', 'prod-img'); i.loading = 'lazy'; i.decoding = 'async'; i.alt = ''; i.src = _miniFoto(f, 800); i.onerror = () => i.remove(); wrap.append(i); });
    // Una foto apaisada va sola: partida en tres se corta la figura.
    const primera = wrap.querySelector('.prod-img'); primera.src = _miniFoto(p.fotos[0], 1200);
    primera.addEventListener('load', () => wrap.classList.toggle('apaisada', primera.naturalWidth > primera.naturalHeight * 1.1));
    const txt = (p.content || []).find(b => b.t === 'notion-text' && b.x), info = card.querySelector('.prod-info');
    if (txt) { const d = el('p', 'ancha-txt'); d.textContent = txt.x; info.querySelector('.prod-name').after(d); }
    info.append(el('span', 'ancha-ver', 'Ver figura'));
  }
  // La segunda foto aparece al pasar el mouse; recién ahí se descarga.
  if (matchMedia('(hover: hover)').matches) document.addEventListener('pointerover', e => {
    const c = e.target.closest?.('.prod-card'); if (!c || c._dos || c.classList.contains('ancha') || c.classList.contains('prod-adult')) return;
    c._dos = true; const f = c._p && (c._p.fotos || [])[1]; if (!f) return;
    const i = el('img', 'prod-dos'); i.alt = ''; i.onload = () => i.classList.add('lista'); i.onerror = () => i.remove(); i.src = _miniFoto(f, 800); c.querySelector('.prod-img-wrap').append(i);
  });

  /* ── Ficha: la foto crece desde la tarjeta y se pasa de figura en figura ── */
  let lista = null, origen = null, movida = false, volverA = null;
  const paso = el('div', 'paso', '<button type="button" aria-label="Figura anterior">Anterior</button><span></span><button type="button" aria-label="Figura siguiente">Siguiente</button>');
  document.querySelector('#modal .modal-body').prepend(paso);
  const [ant, sig] = paso.querySelectorAll('button');
  document.addEventListener('click', e => {
    const c = e.target.closest('.prod-card'); if (!c || !c._p) return;
    const g = c.parentElement, rows = g._rows || [...g.querySelectorAll('.prod-card')].filter(x => x._p && x.style.display !== 'none').map(x => ({ p: x._p, cat: x._cat }));
    lista = { g, rows, i: rows.findIndex(r => r.p === c._p) }; movida = false;
    const im = c.querySelector('.prod-img'); origen = im && im.naturalWidth ? { r: im.getBoundingClientRect(), src: im.src } : null;
  }, true);

  const abrirOriginal = window.openModal;
  window.openModal = function (p, cat) {
    const yaAbierta = $('modal').classList.contains('open');
    abrirOriginal(p, cat);
    if (!$('modal').classList.contains('open') || _modalProd !== p) return; // falta confirmar la edad
    const i = lista ? lista.rows.findIndex(r => r.p === p) : -1;
    paso.hidden = i < 0 || lista.rows.length < 2;
    if (i >= 0) { lista.i = i; paso.querySelector('span').textContent = i + 1 + ' de ' + lista.rows.length; ant.disabled = vecina(-1) < 0; sig.disabled = vecina(1) < 0; }
    const m = document.querySelector('#modal>.modal'); m.scrollTop = 0; m.querySelector('.modal-body').scrollTop = 0;
    if (!yaAbierta) { volverA = document.activeElement; m.tabIndex = -1; m.focus({ preventScroll: true }); }
    if (!yaAbierta && origen) volar(m, origen);
    origen = null;
  };
  function vecina(d) {
    for (let i = lista.i + d; i >= 0 && i < lista.rows.length; i += d) if (lista.rows[i].cat !== 'Adultos' || _edadOk()) return i;
    return -1;
  }
  function mover(d) {
    if (!lista || paso.hidden) return; const i = vecina(d); if (i < 0) return;
    const r = lista.rows[i]; movida = true;
    window._uvPaso = true; try { openModal(r.p, r.cat); } finally { window._uvPaso = false; } // reemplaza la URL: "atrás" cierra, no repasa todas
    if (!quieto.matches) for (const x of [$('modal-carousel'), document.querySelector('#modal .modal-body')]) x.animate([{ transform: `translateX(${d * 46}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  function volar(m, { r, src }) {
    if (quieto.matches || r.bottom < 0 || r.top > innerHeight) return;
    m.style.animation = 'none'; const c = $('modal-carousel'), b = c.getBoundingClientRect(), pista = $('carousel-track');
    const f = el('img', 'vuelo'); f.src = src; f.alt = ''; document.body.append(f);
    pista.style.opacity = 0;
    const caja = q => ({ left: q.left + 'px', top: q.top + 'px', width: q.width + 'px', height: q.height + 'px' });
    f.animate([{ ...caja(r), borderRadius: '16px', opacity: 1 }, { ...caja(b), borderRadius: '4px', opacity: 1, offset: .78 }, { ...caja(b), borderRadius: '4px', opacity: 0 }], { duration: 460, easing: 'cubic-bezier(.2,.8,.2,1)' }).finished.catch(() => {}).then(() => f.remove());
    setTimeout(() => { pista.style.opacity = ''; }, 300);
    m.querySelector('.modal-body').animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 80, fill: 'backwards', easing: 'ease-out' });
  }
  const ocultarOriginal = window._hideModal;
  window._hideModal = function () {
    ocultarOriginal(); document.querySelector('#modal>.modal').style.animation = '';
    // Si avanzó a otras figuras, la lista queda en la última que vio.
    if (movida && lista) { const { g, rows, i } = lista, id = 'prod-' + rows[i].p.id; setTimeout(() => {
      if (g._hasta) g._hasta(i);
      const c = [...g.children].find(x => x.id === id); if (!c) return; const b = c.getBoundingClientRect();
      if (b.top < 110 || b.bottom > innerHeight) c.scrollIntoView({ block: 'center', behavior: 'instant' });
      c.classList.add('vista'); setTimeout(() => c.classList.remove('vista'), 1400);
    }, 90); }
    else if (volverA && volverA.isConnected) volverA.focus({ preventScroll: true });
    movida = false; lista = null; volverA = null;
  };
  ant.onclick = () => mover(-1); sig.onclick = () => mover(1);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') cerrarPanel();
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.prod-card')) { e.preventDefault(); e.target.click(); return; }
    if (!$('modal').classList.contains('open') || $('lightbox').classList.contains('open') || e.target.matches('input,textarea,select')) return;
    if (e.key === 'ArrowLeft') mover(-1); else if (e.key === 'ArrowRight') mover(1);
  });
  let toque = null; const cuerpo = document.querySelector('#modal .modal-body');
  cuerpo.addEventListener('touchstart', e => { toque = [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
  cuerpo.addEventListener('touchend', e => { if (!toque) return; const dx = e.changedTouches[0].clientX - toque[0], dy = e.changedTouches[0].clientY - toque[1]; toque = null; if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) mover(dx < 0 ? 1 : -1); });

  window.buildFranchiseGrid = id => puertas($(id));
  return { sala, barra, vacio, restaurar, elegirAnchas, ensanchar, puertas };
})();
