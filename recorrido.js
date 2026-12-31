// ── RECORRIDO DEL CLIENTE ─────────────────────────────────────────────
// Historias que se pasan tocando, dentro de mis-pedidos.html. Usa rangos.js.
// Nunca muestra montos, y lo que se comparte no lleva el link personal.
(function () {
  const L = '/assets/logos/';
  // clave: el nombre sin espacios, tildes ni mayúsculas. `oscuro`: el logo es blanco y va sobre placa oscura.
  // `mono`: logo negro liso; en la imagen para compartir se vuelve metálico. `borde`: tiene letras negras y lleva contorno claro.
  // `fino`: letras delgadas, con menos relieve y canto oscuro para que se lean.
  const MARCAS = [
    { re: /^(cosbaby)?hottoys?$/,          nombre: 'Hot Toys',        logo: L + 'hot-toys.png', borde: true },
    { re: /^ironstudios?$/,                nombre: 'Iron Studios',    logo: L + 'iron-studios.jpg', mono: true },
    { re: /^sideshow(collectibles)?$/,     nombre: 'Sideshow',        logo: L + 'sideshow.png', mono: true },
    { re: /^prime1(studios?)?$/,           nombre: 'Prime 1 Studio',  logo: L + 'prime1-recorte.png', mono: true, fino: true },
    { re: /^blitzway$/,                    nombre: 'Blitzway',        logo: L + 'blitzway-recorte.png', oscuro: true, fino: true },
    { re: /^queenstudios?$/,               nombre: 'Queen Studios',   logo: L + 'queen-studios.avif', oscuro: true },
    { re: /^xmstudios?$/,                  nombre: 'XM Studios',      logo: L + 'xm-studios.png', mono: true },
    { re: /^(monsterhigh)?mattel/,         nombre: 'Mattel',          logo: L + 'mattel.svg' },
    { re: /^hasbro/,                       nombre: 'Hasbro',          logo: L + 'hasbro.svg' },
    { re: /^bandai/,                       nombre: 'Bandai',          logo: L + 'bandai.svg' },
    { re: /^lego$/,                        nombre: 'LEGO',            logo: L + 'lego.svg' },
    { re: /^kotobukiya$/,                  nombre: 'Kotobukiya',      logo: L + 'kotobukiya.webp' },
    { re: /^neca$/,                        nombre: 'NECA',            logo: L + 'neca.png', mono: true },
    { re: /^uvstore(gt)?$/,                nombre: 'UV Store',        logo: '/favicon.png', oscuro: true },
    { re: /^mondo$/,                       nombre: 'Mondo',           logo: L + 'mondo.svg', oscuro: true },
    { re: /^beastking(dom)?$/,             nombre: 'Beast Kingdom',   logo: L + 'beast-kingdom.png', mono: true },
    { re: /^threezero$/,                   nombre: 'threezero' },
    { re: /^inart$/,                       nombre: 'INART' },
    { re: /^(first4figures?|f4f)$/,        nombre: 'First 4 Figures', logo: L + 'first4figures.png', oscuro: true },
    { re: /^mezco/,                        nombre: 'Mezco',           logo: L + 'mezco.svg', oscuro: true, fino: true },
    { re: /^autoking$/,                    nombre: 'AutoKing' },
    { re: /^tamashii?(nations)?$/,         nombre: 'Tamashii Nations' },
    { re: /^asmus(toys)?$/,                nombre: 'Asmus Toys',      logo: L + 'asmus.png', oscuro: true, fino: true },
    { re: /^starace(toys)?$/,              nombre: 'Star Ace',        logo: L + 'star-ace.png', fino: true },
    { re: /^jnd(studios?)?$/,              nombre: 'JND Studios',     logo: L + 'jnd-studios.png', oscuro: true, fino: true },
    { re: /^infinitystudios?$/,            nombre: 'Infinity Studio' },
    { re: /^goodsmile(company)?$/,         nombre: 'Good Smile' },
  ];
  const clave = t => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

  function marcaDe(texto) {
    const k = clave(texto);
    if (!k || k === 'generico') return null;
    const m = MARCAS.find(x => x.re.test(k));
    return m ? { nombre: m.nombre, logo: m.logo || null, oscuro: !!m.oscuro, mono: !!m.mono, borde: !!m.borde, fino: !!m.fino } : { nombre: texto.trim(), logo: null, oscuro: false };
  }

  // Días en que se cargaron pedidos viejos en bloque: ahí created_at no dice cuándo se compró.
  // Los del 2022-01-01 sin fecha de venta son de fundadores: compras anteriores a 2022, sin más dato.
  const CARGAS = new Set(['2026-05-06', '2022-01-01']);
  const dia = o => (o.created_at || '').slice(0, 10);
  function fechaDe(o) {
    if (o.fecha_venta) return o.fecha_venta.slice(0, 10);
    if (dia(o) === '2022-01-01') return '2021-12-01';
    return dia(o) && !CARGAS.has(dia(o)) ? dia(o) : null;
  }
  // La fecha como la ve el cliente, con la precisión que realmente tenemos. Del Excel salió solo el mes
  // (guardado como día 1), y de 2022 y 2023 solo el año.
  function textoFecha(o) {
    const f = fechaDe(o);
    if (!f) return '';
    if (f < '2022') return 'Antes de 2022';
    const [a, m, d] = f.split('-').map(Number);
    if (CARGAS.has(dia(o)) && d === 1) return a < 2024 ? String(a) : new Date(a, m - 1, 1).toLocaleDateString('es-GT', { month: 'long' }) + ' ' + a;
    return (o.fecha_venta ? new Date(a, m - 1, d) : new Date(o.created_at)).toLocaleDateString('es-GT', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  // De lo más nuevo a lo más viejo; sin fecha, al final.
  const porFecha = ordenes => [...(ordenes || [])].sort((a, b) => { const x = fechaDe(a) || '', y = fechaDe(b) || ''; return x < y ? 1 : x > y ? -1 : 0; });

  const contarPor = lista => { const m = new Map(); for (const x of lista) if (x) m.set(x, (m.get(x) || 0) + 1); return [...m].map(([nombre, n]) => ({ nombre, n })).sort((a, b) => b.n - a.n); };
  const lider = l => l.length && l[0].n > 1 && (!l[1] || l[1].n < l[0].n) ? l[0] : null; // sin empates

  function gustos(os) {
    const r = os.map(o => uvPersonaje(o.producto)).filter(Boolean);
    const universos = contarPor(r.map(x => x.universo));
    return { universos, universo: r.length >= 3 ? lider(universos) : null, personaje: lider(contarPor(r.map(x => x.personaje))) };
  }
  // Compras por año, solo si casi todas tienen fecha y hay al menos dos años para comparar.
  function aniosDe(conFecha, total) {
    if (conFecha.length < total * .8) return null;
    const l = contarPor(conFecha.map(x => x.f < '2022' ? '2021' : x.f.slice(0, 4)));
    return l.length < 2 ? null : { lista: [...l].sort((a, b) => a.nombre - b.nombre), mejor: lider(l) };
  }
  // Altura aproximada (en metros) de una figura de pie en cada escala. Las 1:1 no cuentan: suelen ser cascos y bustos.
  const ALTO = { '1:3': .58, '1:4': .44, '1:6': .29, '1:7': .25, '1:8': .22, '1:9': .19, '1:10': .17, '1:12': .145 };
  const COMPARAR = [[1.7, 'una persona'], [2.02, 'Darth Vader'], [3.05, 'un aro de básquet'], [5.5, 'una jirafa'], [9, 'una casa de tres pisos'], [18, 'un Gundam de tamaño real'], [46, 'la Estatua de la Libertad sin su base']];
  function torreDe(os) {
    const alto = os.reduce((s, o) => {
      const e = (o.escala || '').trim(), m = marcaDe(o.marca);
      const seis = !e && m && /^(Hot Toys|INART)$/.test(m.nombre) && !/cosb|busto?\b|casco|helmet/i.test(o.producto + o.marca);
      return s + (ALTO[seis ? '1:6' : e] || 0);
    }, 0);
    const c = COMPARAR.filter(x => x[0] < alto).pop();
    return c ? { alto, contra: c[0], nombre: c[1] } : null;
  }

  function resumen(cliente, ordenes) {
    const todas = (ordenes || []).filter(o => o.estado !== 'cancelada');
    const os = todas.filter(o => !uvNoEsFigura(o.producto));
    if (!os.length) return null;

    const cuenta = new Map();
    for (const o of os) {
      const m = marcaDe(o.marca);
      if (!m) continue;
      const k = clave(m.nombre);
      if (!cuenta.has(k)) cuenta.set(k, { ...m, n: 0 });
      cuenta.get(k).n++;
    }
    const marcas = [...cuenta.values()].sort((a, b) => b.n - a.n || !!b.logo - !!a.logo);
    const favoritas = marcas.filter(m => m.n === marcas[0].n);

    const conFecha = os.map(o => ({ o, f: fechaDe(o) })).filter(x => x.f).sort((a, b) => a.f < b.f ? -1 : a.f > b.f ? 1 : 0);
    let primera = null;
    if (conFecha.length) {
      const { o, f } = conFecha[0];
      // Solo es "la primera" si no hay otra del mismo día ni pedidos sin fecha.
      const segura = !cliente.fundador && conFecha.length === os.length && (!conFecha[1] || conFecha[1].f !== f);
      primera = { producto: o.producto || '', marca: marcaDe(o.marca), anio: cliente.fundador || f < '2022' ? null : f.slice(0, 4), segura };
    }
    const entregadas = os.filter(o => o.entregado).length;
    return {
      nombre: (cliente.nombre || '').trim().split(/\s+/)[0] || '',
      fundador: !!cliente.fundador,
      total: os.length, entregadas, porVenir: os.length - entregadas,
      marcas: marcas.length, favoritas: favoritas.slice(0, 3), empate: favoritas.length > 1,
      primera, unica: os.length === 1 ? { producto: os[0].producto || '', marca: marcaDe(os[0].marca) } : null,
      ...gustos(os), anios: aniosDe(conFecha, os.length), torre: torreDe(os),
      monto: todas.reduce((s, o) => s + (o.precio_venta_gtq || 0), 0),
    };
  }

  // Del 26 de diciembre al 15 de enero, el cierre saluda por el año nuevo.
  function saludo(hoy) {
    const m = hoy.getMonth(), d = hoy.getDate();
    return (m === 11 && d >= 26) || (m === 0 && d <= 15) ? '¡Feliz año nuevo!' : '¡Gracias!';
  }

  // ── Pantallas ──
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const placa = m => `<div class="rc-placa${m.oscuro ? ' oscura' : ''}">${m.logo
    ? `<img src="${m.logo}" alt="${esc(m.nombre)}">` : `<span>${esc(m.nombre)}</span>`}</div>`;
  const CAJA = `<svg viewBox="0 0 200 200" aria-hidden="true">
    <g><rect x="32" y="88" width="136" height="98" rx="8" fill="#7c3aed"/><rect x="32" y="88" width="136" height="14" fill="#4c1d95" opacity=".55"/><rect x="87" y="88" width="26" height="98" fill="#f5c542"/></g>
    <g class="rc-tapa"><path d="M100 58C76 20 40 30 52 50c7 11 30 11 48 8Zm0 0c24-38 60-28 48-8-7 11-30 11-48 8Z" fill="none" stroke="#f5c542" stroke-width="11" stroke-linejoin="round"/>
    <rect x="22" y="58" width="156" height="34" rx="7" fill="#9b5cff"/><rect x="85" y="58" width="30" height="34" fill="#ffdc73"/></g></svg>`;

  // Pieza con espesor real: copias apiladas en profundidad, con cara de los dos lados. Se inclina siguiendo el dedo.
  function pieza(svg, canto) {
    const plano = svg.replace(/ style="[^"]*"/, ''), borde = plano.replaceAll('#0b0b12', canto);
    const capas = [...Array(9)].map((_, k) => `<div class="rc-canto" style="transform:translateZ(${(k - 4) * 2.4}px)">${borde}</div>`).join('');
    return `<span class="rc-3d"><span class="rc-rayos"></span><span class="rc-onda"></span><span class="rc-inclina"><span class="rc-giro">${capas}
      <div class="rc-cara" style="transform:rotateY(180deg) translateZ(12px)">${plano}</div><div class="rc-cara" style="transform:translateZ(12px)">${plano}<i class="rc-brillo"></i></div></span></span></span>`;
  }

  function caja(marcas, pregunta, titulo, texto) {
    return { luz: '#9b5cff', sorpresa: true, html: `
      <div class="rc-antes"><p class="rc-chico">${pregunta}</p><h2>Tocá la caja</h2></div>
      <button class="rc-caja" type="button" data-abrir aria-label="Abrir la caja"><span class="rc-haz"></span>${CAJA}</button>
      <div class="rc-despues"><div class="rc-placas n${marcas.length}">${marcas.map(placa).join('')}</div><h2>${titulo}</h2><p>${texto}</p></div>` };
  }

  // Pregunta con tres opciones: al elegir se marca la correcta y aparece la respuesta.
  function pregunta(luz, titulo, opciones, correcta, respuesta) {
    return { luz, sorpresa: true, quiz: true, html: `<div class="rc-antes"><p class="rc-chico">A ver si adivinás</p><h2>${titulo}</h2>
      <div class="rc-opciones">${opciones.map(o => `<button type="button" data-opcion="${o === correcta ? 1 : 0}">${esc(o)}</button>`).join('')}</div></div>
      <div class="rc-despues"><p class="rc-chico rc-veredicto">La respuesta es</p>${respuesta}</div>` };
  }

  function pantallas(r, hoy) {
    const rango = rangoPorMonto(r.monto), n = r.nombre ? ', ' + esc(r.nombre) : '', ps = [];
    ps.push({ luz: '#5b6cff', html: `<p class="rc-chico">UV Store GT</p><h2 class="rc-grande">Hola${n}</h2>
      <p>${r.unica ? 'Tu colección con nosotros ya empezó.' : 'Esta es tu historia de coleccionista con nosotros.'}</p>` });

    if (r.unica) {
      const f = `<b>${esc(r.unica.producto)}</b>`;
      if (r.unica.marca) ps.push(caja([r.unica.marca], '¿Con qué figura empezaste?', 'Tu primera figura', f));
      else ps.push({ luz: '#9b5cff', html: `<p class="rc-chico">Tu primera figura</p><h2>${esc(r.unica.producto)}</h2>` });
    } else {
      if (r.primera) ps.push({ luz: '#efbd66', html: `<p class="rc-chico">${r.primera.segura ? 'Todo empezó con' : 'Una de tus primeras figuras'}</p>
        <h2>${esc(r.primera.producto)}</h2>
        <p>${!r.primera.anio ? 'Estás con nosotros desde antes de 2022.' : `Corría el año ${r.primera.anio}.`}</p>` });
      const partes = [];
      if (!r.porVenir) partes.push('Todas ya en tu vitrina');
      else if (r.entregadas) partes.push(`<b>${r.entregadas}</b> ya en tu vitrina`);
      if (r.porVenir) partes.push(r.entregadas ? `<b>${r.porVenir}</b> por venir` : 'Todas por venir');
      const cuenta = `<div class="rc-numero" data-contar="${r.total}">${r.total}</div><h2>figuras</h2>
        <p>${partes.join(' y ')}${r.marcas > 1 ? `, de ${r.marcas} marcas distintas` : ''}.</p>`;
      if (r.total < 4) ps.push({ luz: '#2fb7c9', html: `<p class="rc-chico">${r.primera ? 'Desde entonces sumaste' : 'Con nosotros ya sumaste'}</p>${cuenta}` });
      else {
        const d = Math.max(1, Math.round(r.total * .3)), k = r.total % 3;
        ps.push(pregunta('#2fb7c9', '¿Cuántas figuras creés que sumaste con nosotros?', [0, 1, 2].map(i => String(r.total + (i - k) * d)), String(r.total), cuenta));
      }
      if (r.anios) {
        const max = Math.max(...r.anios.lista.map(x => x.n)), m = r.anios.mejor;
        const nombre = a => a === '2021' ? 'Antes' : a;
        ps.push({ luz: '#5b6cff', html: `<p class="rc-chico">Tu colección, año por año</p>
          <div class="rc-anios">${r.anios.lista.map((x, i) => `<div class="${m && x.nombre === m.nombre ? 'mejor' : ''}" style="--h:${Math.round(x.n / max * 100)}%;--i:${i}"><b>${x.n}</b><i></i><span>${nombre(x.nombre)}</span></div>`).join('')}</div>
          <h2>${!m ? 'Siempre a buen ritmo' : m.nombre === '2021' ? 'Empezaste con todo' : `${m.nombre} fue tu gran año`}</h2>` });
      }
      if (r.favoritas.length) {
        const f = r.favoritas[0];
        ps.push(r.empate
          ? caja(r.favoritas, '¿De qué team sos?', 'Sos de gustos variados', 'Tu colección no se casa con una sola marca.')
          : caja([f], '¿De qué team sos?', 'Sos Team ' + esc(f.nombre), f.n === r.total ? 'Todas tus figuras son de esta marca. Eso es fidelidad.' : `<b>${f.n}</b> de tus ${r.total} figuras son de esta marca.`));
      }
      if (r.universo) {
        const u = r.universo, max = u.n;
        const barras = `<div class="rc-universos">${r.universos.slice(0, 4).map((x, i) => `<div style="--w:${Math.round(x.n / max * 100)}%;--i:${i}"><span>${esc(x.nombre)}</span><i></i><b>${x.n}</b></div>`).join('')}</div>`;
        if (r.universos.length > 1) {
          const ops = [...new Set([...r.universos.slice(0, 3).map(x => x.nombre), 'Marvel', 'DC', 'Star Wars'])].slice(0, 3).sort();
          ps.push(pregunta('#ff5f7a', '¿Qué universo manda en tu colección?', ops, u.nombre, `<h2>${esc(u.nombre)}</h2>${barras}`));
        } else ps.push({ luz: '#ff5f7a', html: `<p class="rc-chico">En tu colección manda un universo</p><h2 class="rc-grande">${esc(u.nombre)}</h2><p><b>${u.n}</b> de tus figuras vienen de ahí.</p>` });
      }
      if (r.personaje) {
        const p = r.personaje, eco = Math.min(5, p.n);
        ps.push({ luz: '#efbd66', html: `<p class="rc-chico">Y hay alguien que se repite</p>
          <div class="rc-eco">${[...Array(eco)].map((_, i) => `<span style="--i:${i}"${i ? ' aria-hidden="true"' : ''}>${esc(p.nombre)}</span>`).join('')}</div>
          <p>Ya tenés <b>${p.n}</b>. Hay amores que no se discuten.</p>` });
      }
      if (r.torre) {
        const t = r.torre, m = t.alto.toFixed(1).replace('.', ',');
        ps.push({ luz: '#4ade80', html: `<p class="rc-chico">Si pararas tus figuras una arriba de otra</p>
          <div class="rc-torre"><div style="--h:100%"><b>${m} m</b><i></i><span>Tu torre</span></div><div style="--h:${Math.round(t.contra / t.alto * 100)}%"><b>${String(t.contra).replace('.', ',')} m</b><i></i><span>${t.nombre[0].toUpperCase() + t.nombre.slice(1)}</span></div></div>
          <h2>Más alta que ${t.nombre}</h2><p>Es un cálculo aproximado, según la escala de cada una.</p>` });
      }
      ps.push({ luz: rango.c1, sorpresa: true, html: `
        <div class="rc-antes"><p class="rc-chico">Y con todo eso llegaste a tu rango</p><h2>Tocá el escudo</h2></div>
        <button class="rc-escudo" type="button" data-abrir aria-label="Revelar tu rango">${pieza(insigniaRango(rango, 190), rango.c2)}</button>
        <div class="rc-despues"><h2 class="rc-grande" style="color:${rango.c1}">${rango.nombre}</h2><p>Tu rango de coleccionista en UV Store.</p></div>` });
    }
    if (r.fundador) ps.push({ luz: '#f5c542', html: `<div class="rc-estrella">${pieza(insigniaFundador(190), '#c9930a')}</div>
      <p class="rc-chico">Coleccionista Fundador</p><h2>Tenés un lugar especial en el corazón de UV Store</h2>
      <p>Gracias por estar desde el inicio de esta historia. Esperamos que sigas estando muchos años más.</p>` });
    ps.push({ luz: '#c58bff', final: true, html: `<h2 class="rc-grande">${saludo(hoy)}</h2>
      <p>Gracias por confiarnos tu colección${n}. Nos encanta ser parte de cada figura que llega a tus manos.</p>
      <p class="rc-firma">El equipo de UV Store</p>
      <img class="rc-flyer" alt="Imagen de tu colección para compartir" hidden>
      <div class="rc-botones"><button type="button" class="rc-principal" data-compartir>Compartir en mis historias</button>
      <button type="button" data-cerrar>Ver mis pedidos</button></div>` });
    return ps;
  }

  // ── Imagen para compartir (formato historia) ──
  const cargar = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return [c, c.getContext('2d')]; };
  const LETRA = 'Inter,"Segoe UI",system-ui,sans-serif';
  function tenir(c, color) {
    const [t, x] = lienzo(c.width, c.height); x.drawImage(c, 0, 0);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, t.width, t.height); return t;
  }
  // Escribe el nombre como si fuera un logo, para las marcas sin archivo.
  function rotulo(nombre) {
    const [c, x] = lienzo(1400, 240), f = '900 170px ' + LETRA; x.font = f;
    const w = Math.min(1380, x.measureText(nombre).width + 10); c.width = w;
    x.font = f; x.textBaseline = 'middle'; x.fillText(nombre, 5, 125, w - 10); return c;
  }
  // Convierte una figura plana en una pieza con volumen: canto extruido, brillo en la cara, sombra y resplandor.
  function relieve(img, maxW, maxH, { mono = false, borde = false, canto = ['#8b5cf6', '#2a1065'], fondo = 30 } = {}) {
    const e = Math.min(maxW / img.width, maxH / img.height), w = img.width * e, h = img.height * e, m = 90;
    let [cara, x] = lienzo(w + m * 2, h + m * 2); x.imageSmoothingQuality = 'high'; x.drawImage(img, m, m, w, h);
    if (mono) {
      const g = x.createLinearGradient(0, m, 0, m + h);
      [[0, '#ffffff'], [.42, '#d9dcec'], [.5, '#8f95b5'], [.56, '#eef0fb'], [1, '#b3b8d4']].forEach(p => g.addColorStop(...p));
      cara = tenir(cara, g);
    }
    let base = cara;
    if (borde) {
      const claro = tenir(cara, '#fff7e8'), [b, y] = lienzo(cara.width, cara.height);
      for (let a = 0; a < 32; a++) y.drawImage(claro, Math.cos(a * Math.PI / 16) * 9, Math.sin(a * Math.PI / 16) * 9);
      y.drawImage(cara, 0, 0); base = b;
    }
    const [c, y] = lienzo(cara.width, cara.height);
    y.filter = 'blur(26px)'; y.globalAlpha = .75; y.drawImage(tenir(base, '#000'), 14, fondo + 22); y.filter = 'none'; y.globalAlpha = 1;
    const osc = tenir(base, canto[1]), cla = tenir(base, canto[0]);
    for (let k = fondo; k > 0; k--) { y.drawImage(osc, k * .45, k); y.globalAlpha = 1 - k / fondo; y.drawImage(cla, k * .45, k); y.globalAlpha = 1; }
    y.drawImage(base, 0, 0);
    // Franja de luz en diagonal, solo sobre la cara.
    const [l, z] = lienzo(cara.width, cara.height); z.drawImage(base, 0, 0); z.globalCompositeOperation = 'source-in';
    const g = z.createLinearGradient(m, m, m + w, m + h);
    [[0, .3], [.3, .08], [.42, .0], [.5, .38], [.58, 0], [1, 0]].forEach(([p, a]) => g.addColorStop(p, `rgba(255,255,255,${a})`));
    z.fillStyle = g; z.fillRect(0, 0, l.width, l.height); y.drawImage(l, 0, 0);
    return c;
  }
  async function imagen(r) {
    const [c, x] = lienzo(1080, 1920), rango = rangoPorMonto(r.monto);
    const marcas = r.favoritas.slice(0, r.empate ? 3 : 1);
    const svg = t => cargar('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(t.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')));
    const [fondo, escudo, estrella, ...logos] = await Promise.all([cargar('/experiencia/assets/nebula.webp'), svg(insigniaRango(rango, 600)),
      r.fundador ? svg(insigniaFundador(400)) : null, ...marcas.map(m => m.logo ? cargar(m.logo) : null)]);
    x.fillStyle = '#070914'; x.fillRect(0, 0, 1080, 1920);
    if (fondo) { const e = Math.max(1080 / fondo.width, 1920 / fondo.height); x.globalAlpha = .7; x.drawImage(fondo, (1080 - fondo.width * e) / 2, (1920 - fondo.height * e) / 2, fondo.width * e, fondo.height * e); x.globalAlpha = 1; }
    const luz = (cy, radio, color) => { const g = x.createRadialGradient(540, cy, 0, 540, cy, radio); g.addColorStop(0, color); g.addColorStop(1, 'transparent'); x.fillStyle = g; x.fillRect(0, 0, 1080, 1920); };
    luz(860, 620, '#8b5cf666'); luz(1390, 480, rango.c2 + '88');
    x.textAlign = 'center';
    const texto = (t, y, tam, color, peso = 800) => {
      do { x.font = `${peso} ${tam}px ${LETRA}`; tam -= 4; } while (x.measureText(t).width > 940 && tam > 24);
      x.fillStyle = color; x.fillText(t, 540, y);
    };
    const poner = (p, cx, cy) => x.drawImage(p, cx - p.width / 2, cy - p.height / 2);
    texto(r.nombre ? 'La colección de ' + r.nombre : 'Mi colección', 210, 72, '#fff');
    poner(relieve(rotulo(String(r.total)), 760, 330, { mono: true }), 540, 415);
    texto(r.total === 1 ? 'figura' : 'figuras', 645, 64, '#cbabff');
    if (marcas.length) {
      texto(r.empate ? 'Mis marcas' : 'Team', 760, 48, '#d6d3ea', 650);
      const n = marcas.length, ancho = n === 1 ? 720 : 860 / n - 30;
      marcas.forEach((f, i) => poner(relieve(logos[i] || rotulo(f.nombre), ancho, n === 1 ? 300 : 210, { mono: f.mono || !logos[i], borde: f.borde, fondo: f.fino ? 10 : n === 1 ? 30 : 18, ...(f.fino && { canto: ['#4c2a9a', '#1a0b45'] }) }),
        540 + (i - (n - 1) / 2) * (860 / n), 950));
    }
    if (escudo) poner(relieve(escudo, 330, 330, { canto: [rango.c2, '#0b0b12'], fondo: 26 }), 540, 1370);
    if (estrella) poner(relieve(estrella, 150, 150, { canto: ['#a86b00', '#3a2400'], fondo: 14 }), 735, 1480);
    texto('Rango ' + rango.nombre, 1650, 72, rango.c1);
    if (r.fundador) texto('Coleccionista Fundador', 1720, 44, '#f5c542', 700);
    texto('uvstore.shop', 1825, 42, '#c3c1da', 600);
    return new Promise(ok => c.toBlob(b => ok(b && new File([b], 'mi-coleccion-uv.png', { type: 'image/png' })), 'image/png'));
  }

  // ── Funcionamiento ──
  const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function confeti(donde) {
    if (quieto()) return;
    const colores = ['#f5c542', '#9b5cff', '#2fb7c9', '#ff7a8f', '#fff'];
    for (let i = 0; i < 44; i++) {
      const p = document.createElement('i'); p.className = 'rc-papel'; p.style.background = colores[i % 5]; donde.append(p);
      const a = Math.random() * Math.PI * 2, d = 110 + Math.random() * 190, dx = Math.cos(a) * d, dy = Math.sin(a) * d - 90;
      p.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${dx}px,${dy}px) rotate(${d * 2}deg)`, opacity: 1, offset: .55 },
        { transform: `translate(${dx * 1.15}px,${dy + 260}px) rotate(${d * 4}deg)`, opacity: 0 }], { duration: 1500 + Math.random() * 900, easing: 'cubic-bezier(.15,.7,.4,1)' }).onfinish = () => p.remove();
    }
  }
  function contar(el) {
    const n = +el.dataset.contar; if (quieto() || n < 3) return;
    const t0 = performance.now();
    (function paso(t) { const k = Math.min(1, Math.max(0, (t - t0) / 1100)); el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))); if (!el.isConnected) return; if (k < 1) requestAnimationFrame(paso); else el.classList.add('llego'); })(t0);
  }

  // Polvo de estrellas que sube despacio detrás de todo, del color de cada pantalla.
  function polvo(d) {
    if (quieto()) return;
    const c = d.querySelector('.rc-polvo'), x = c.getContext('2d'), P = [...Array(46)].map(() => ({ x: Math.random(), y: Math.random(), r: .6 + Math.random() * 1.9, v: .012 + Math.random() * .035, f: Math.random() * 6.3 }));
    let antes = performance.now();
    (function paso(t) {
      if (!d.isConnected) return;
      const dt = Math.min(.05, Math.max(0, (t - antes) / 1000)); antes = t;
      const e = Math.min(2, devicePixelRatio || 1), w = d.clientWidth * e, h = d.clientHeight * e;
      if (c.width !== Math.round(w) || c.height !== Math.round(h)) { c.width = w; c.height = h; }
      x.clearRect(0, 0, w, h); const luz = d.style.getPropertyValue('--luz') || '#fff';
      P.forEach((q, i) => {
        q.y -= q.v * dt; if (q.y < -.02) { q.y = 1.02; q.x = Math.random(); }
        x.globalAlpha = .25 + .55 * Math.abs(Math.sin(t / 900 + q.f)); x.fillStyle = i % 3 ? '#fff' : luz;
        x.beginPath(); x.arc((q.x + Math.sin(t / 2600 + q.f) * .012) * w, q.y * h, q.r * e, 0, 6.3); x.fill();
      });
      requestAnimationFrame(paso);
    })(antes);
  }

  // La música vive en recorrido-musica.js; si no cargó, el recorrido funciona igual, sin botón.
  let musica = null;
  const PARLANTE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path class="rc-ondas" d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a7.8 7.8 0 0 1 0 11"/><path class="rc-tachado" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';

  function abrir(r) {
    const ps = pantallas(r, new Date());
    const d = document.createElement('dialog'); d.className = 'rc'; d.setAttribute('aria-label', 'Tu recorrido en UV Store');
    d.innerHTML = `<canvas class="rc-polvo" aria-hidden="true"></canvas><div class="rc-barras">${ps.map(() => '<i></i>').join('')}</div>
      <button type="button" class="rc-x" data-cerrar aria-label="Cerrar">✕</button>
      ${musica ? `<button type="button" class="rc-musica" data-musica aria-label="Música" aria-pressed="${musica.activa()}">${PARLANTE}</button>` : ''}
      <div class="rc-escena" aria-live="polite"></div>
      <div class="rc-nav"><button type="button" data-atras>Atrás</button><button type="button" class="rc-principal" data-seguir></button></div>`;
    document.body.append(d);
    const escena = d.querySelector('.rc-escena'), seguir = d.querySelector('[data-seguir]'), atras = d.querySelector('[data-atras]');
    let i = 0, archivo = null;

    function mostrar(k) {
      i = k; const p = ps[i];
      d.style.setProperty('--luz', p.luz);
      escena.innerHTML = `<section class="rc-pantalla${p.sorpresa ? ' cerrada' : ''}">${p.html}</section>`;
      d.querySelectorAll('.rc-barras i').forEach((b, j) => b.classList.toggle('lista', j <= i));
      atras.style.visibility = i ? '' : 'hidden';
      seguir.style.visibility = p.final ? 'hidden' : '';
      seguir.textContent = p.quiz ? 'Ver respuesta' : p.sorpresa ? 'Abrir' : i ? 'Seguir' : 'Empezar';
      const c = escena.querySelector('[data-contar]'); if (c && !p.sorpresa) contar(c);
      if (p.final) {
        archivo = archivo || imagen(r).catch(() => null);
        const v = escena.querySelector('.rc-flyer');
        archivo.then(f => { if (!f || !v.isConnected) return; v.onload = () => URL.revokeObjectURL(v.src); v.src = URL.createObjectURL(f); v.hidden = false; });
      }
    }
    let esperando = false;
    function responder(b) {
      if (esperando) return;
      esperando = true;
      const bien = b.dataset.opcion === '1', aqui = i;
      escena.querySelectorAll('[data-opcion]').forEach(x => x.classList.add(x.dataset.opcion === '1' ? 'bien' : x === b ? 'mal' : 'otra'));
      escena.querySelector('.rc-veredicto').textContent = bien ? '¡Acertaste!' : 'Casi. La respuesta es';
      setTimeout(() => { esperando = false; if (i === aqui && escena.querySelector('.cerrada')) avanzar(bien); }, 900);
    }
    function avanzar(acierto) {
      const s = escena.querySelector('.cerrada');
      if (s) {
        s.classList.replace('cerrada', 'abierta'); seguir.textContent = 'Seguir';
        const b = s.querySelector('[data-abrir]'), c = s.querySelector('[data-contar]');
        if (b) b.disabled = true;
        if (c) contar(c);
        if (!ps[i].quiz || acierto) confeti(d);
      }
      else if (i < ps.length - 1) mostrar(i + 1);
    }
    const volver = () => { if (i) mostrar(i - 1); };
    async function compartir(b) {
      const f = await archivo; if (!f) { b.textContent = 'No se pudo armar la imagen'; return; }
      if (navigator.canShare && navigator.canShare({ files: [f] })) {
        try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; }
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000); b.textContent = 'Imagen guardada, ya podés subirla';
    }
    d.addEventListener('click', e => {
      const t = e.target;
      if (t.closest('[data-cerrar]')) d.close();
      else if (t.closest('[data-musica]')) t.closest('[data-musica]').setAttribute('aria-pressed', musica.alternar());
      else if (t.closest('[data-compartir]')) compartir(t.closest('[data-compartir]'));
      else if (t.closest('[data-atras]')) volver();
      else if (t.closest('[data-opcion]')) responder(t.closest('[data-opcion]'));
      else if (t.closest('[data-seguir],[data-abrir]')) avanzar();
      // En las preguntas, tocar el fondo no revela la respuesta.
      else if (t.closest('.rc-escena') && !(ps[i].quiz && escena.querySelector('.cerrada'))) avanzar();
    });
    d.addEventListener('pointermove', e => {
      const p = escena.querySelector('.rc-inclina'); if (!p || quieto()) return;
      p.style.transform = `rotateY(${(e.clientX / d.clientWidth - .5) * 50}deg) rotateX(${(.5 - e.clientY / d.clientHeight) * 34}deg)`;
    });
    d.addEventListener('keydown', e => { if (e.key === 'ArrowRight') avanzar(); else if (e.key === 'ArrowLeft') volver(); });
    d.addEventListener('close', () => { if (musica) musica.cerrar(); d.remove(); document.documentElement.style.overflow = ''; });
    document.documentElement.style.overflow = 'hidden';
    mostrar(0); d.showModal(); polvo(d); seguir.focus({ preventScroll: true });
    if (musica) musica.abrir();
  }

  const VISTO = 'uv-recorrido-visto';
  // Tarjeta grande de la primera visita. Se recuerda por navegador y por cliente con una huella de su link:
  // el link es secreto y nunca se guarda, y de la huella no se puede volver a él.
  async function claveHero(token, cripto = globalThis.crypto) {
    if (!token) return null;
    try {
      const h = await cripto.subtle.digest('SHA-256', new TextEncoder().encode('uv-rewind-hero:' + token));
      return 'uv-rewind-hero-' + [...new Uint8Array(h)].slice(0, 10).map(b => b.toString(16).padStart(2, '0')).join('');
    } catch { return null; }
  }
  // Si el navegador no deja guardar, no hay forma de saber si ya la vio: queda el botón de siempre.
  function heroPendiente(clave, caja) {
    try {
      if (!clave || caja.getItem(clave)) return false;
      caja.setItem('uv-rewind-prueba', '1'); caja.removeItem('uv-rewind-prueba');
      return true;
    } catch { return false; }
  }
  // Cuenta como vista recién cuando aparece en pantalla, no al cargar en una pestaña de fondo.
  function alVerse(el, hacer) {
    if (!globalThis.IntersectionObserver) { requestAnimationFrame(hacer); return; }
    const o = new IntersectionObserver(v => { if (v.some(x => x.isIntersecting)) { o.disconnect(); hacer(); } }, { threshold: .5 });
    o.observe(el);
  }
  const HERO = `<section class="rc-hero" aria-labelledby="rc-hero-titulo"><span class="rc-hero-caja">${CAJA}</span>
    <h2 id="rc-hero-titulo">¡Tu Rewind <span>2026</span> está listo!</h2><p>Revive tu historia como coleccionista</p>
    <button type="button">Ver mi Rewind 2026</button></section>`;

  function montar(el, cliente, ordenes, clave) {
    const r = resumen(cliente, ordenes); if (!r) return;
    let caja; try { caja = localStorage; } catch {}
    const hero = heroPendiente(clave, caja);
    el.innerHTML = hero ? HERO : `<button type="button" class="rc-entrada"><span class="rc-mini">${CAJA}</span>
      <span><b>${r.unica ? 'Así empezó tu colección' : 'Mirá tu historia de coleccionista'}</b><small>${r.unica ? 'Tocá para verlo' : '¿De qué team sos? Descubrilo'}</small></span><i>▶</i></button>`;
    const b = el.querySelector('button');
    if (hero) alVerse(el.firstElementChild, () => { try { caja.setItem(clave, '1'); } catch {} });
    if (!musica && globalThis.uvMusica) { const m = uvMusica.crear(window); if (m.disponible) musica = m; }
    // Titila hasta que lo abren por primera vez en ese teléfono.
    let visto = false; try { visto = !!localStorage.getItem(VISTO); } catch {}
    b.classList.toggle('llama', !visto);
    b.addEventListener('click', () => { b.classList.remove('llama'); try { localStorage.setItem(VISTO, '1'); } catch {} abrir(r); });
    el.style.display = '';
  }

  globalThis.uvRecorrido = { marcaDe, fechaDe, textoFecha, porFecha, resumen, saludo, pantallas, imagen, montar, claveHero, heroPendiente };
})();
