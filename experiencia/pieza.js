// Al tocar una figura, su ficha se abre dentro del recorrido en vez de salir a la tienda.
// Los enlaces originales quedan intactos: Ctrl+clic, o sin JavaScript, siguen yendo a la tienda.
(() => {
  const TIENDA = 'https://uvstore.shop/p/', WA = 'https://wa.me/50230261622?text=';
  // Precio, reserva, entrega y stock se actualizan solos desde el catálogo (ver ponerAlDia);
  // lo de acá es el respaldo por si no responde. En el orden del recorrido.
  const PIEZAS = [
    { id: 'super-saiyan-goku-dragon-ball-1-6-statue-lp-x-ins--my5zitsq', nombre: 'Super Saiyan Goku', linea: 'Dragon Ball · Pre-orden',
      texto: 'Estatua de LP Studio x INS Studio en edición limitada de 88 piezas, con base iluminada por LED.',
      datos: [['Precio', 'Q4,400'], ['Reserva', 'Q880'], ['Escala', '1:6'], ['Altura', '36.2 cm'], ['Entrega estimada', 'Q2 2027'], ['Material', 'Resina y PU']],
      fotos: ['goku', 'goku-2', 'goku-3'] },
    { id: 'the-dark-knight-batman-1-3-deluxe-queen-studios-mwdxku2b', nombre: 'The Dark Knight Batman', linea: 'DC Comics · Entrega inmediata',
      texto: 'Edición Deluxe de Queen Studios, limitada a 500 piezas. Incluye la cabeza con máscara y una adicional con el rostro de Christian Bale.',
      datos: [['Precio', 'Q16,500'], ['Disponibilidad', 'Entrega inmediata'], ['Escala', '1:3'], ['Altura', '68.5 cm'], ['Base', '40 × 35 cm'], ['Material', 'Polystone']],
      fotos: ['bat-mask', 'bat-face', 'bat-detail', 'bat-4', 'bat-5'] },
    { id: 'spider-man-1-6-1-4-statue-spider-studio-my5zmyd8', nombre: 'Spider-Man', linea: 'Marvel · Pre-orden',
      texto: 'Estatua de SPIDER Studio en resina y PU, disponible en dos escalas.',
      datos: [['Escala 1:6 · 28 cm', 'Q5,100'], ['Reserva 1:6', 'Q1,020'], ['Escala 1:4 · 40 cm', 'Q7,500'], ['Reserva 1:4', 'Q1,500'], ['Entrega estimada', 'Q2 2027'], ['Material', 'Resina y PU']],
      fotos: ['spider', 'spider-2'] },
    { id: 'spider-man-3-my0j1xb6', nombre: 'Spider-Man 3', linea: 'Marvel · Pre-orden',
      texto: 'Figura articulada de Hot Toys con cabeza enmascarada y de Peter Parker, diez pares de manos y seis efectos de telaraña.',
      datos: [['Precio', 'Q3,600'], ['Reserva', 'Q720'], ['Escala', '1:6'], ['Altura', '30 cm'], ['Entrega estimada', 'Mar. 2028'], ['Articulaciones', '30 puntos']],
      fotos: ['spider3-1', 'spider3-2', 'spider3-3', 'spider3-4'] },
    { id: 'darth-vader-action-figure-by-hono-studio-muhnnpq0', nombre: 'Darth Vader', linea: 'Star Wars · Entrega inmediata',
      texto: 'Figura de HONO Studio con sable de luz LED rojo, alimentado por USB, y capa de tela.',
      datos: [['Precio', 'Q2,800'], ['Disponibilidad', 'Entrega inmediata'], ['Escala', '1:6'], ['Altura', '30 cm'], ['Material', 'Plástico, tela y metal']],
      fotos: ['vader-1', 'vader-2', 'vader-3', 'vader-4'] },
    { id: 'link-ocarina-of-time-1-4-statue-mw1o7u3e', nombre: 'Link', linea: 'The Legend of Zelda · Pre-orden',
      texto: 'Estatua de Crimson Fox Studio inspirada en Ocarina of Time, con base de rocas, musgo y flores.',
      datos: [['Precio', 'Q4,500'], ['Reserva', 'Q900'], ['Escala', '1:4'], ['Altura', '45-50 cm aprox.'], ['Entrega estimada', 'Q1 2027'], ['Material', 'Resina']],
      fotos: ['link-1', 'link-2', 'link-3', 'link-4'] },
  ];
  // Le pasa los datos frescos a la ficha y a los precios escritos en la página.
  function ponerAlDia(vivos) {
    const q = v => 'Q' + Number(String(v).replace(/[^\d.]/g, '')).toLocaleString('en-US');
    for (const p of PIEZAS) {
      const v = vivos[p.id], disp = !v || v.agotada ? 'Agotada' : /inmediata/i.test(v.disp || '') ? 'Entrega inmediata' : 'Pre-orden';
      const precio = !v || v.agotada ? 'Agotada' : v.precio ? q(v.precio) : 'Consultar', hay = precio[0] === 'Q';
      p.linea = p.linea.split(' · ')[0] + ' · ' + disp;
      const nuevos = { 'Precio': precio, 'Escala 1:6 · 28 cm': precio, 'Disponibilidad': disp,
        'Escala 1:4 · 40 cm': hay && v.precio_d ? q(v.precio_d) : precio, 'Reserva': v?.reserva && q(v.reserva), 'Reserva 1:6': v?.reserva && q(v.reserva),
        'Reserva 1:4': v?.reserva_d && q(v.reserva_d), 'Entrega estimada': v?.entrega };
      // Una reserva o entrega que ya no está en el catálogo se saca en vez de mostrar el dato viejo.
      p.datos = p.datos.map(([k, d]) => [k, k in nuevos ? nuevos[k] : d]).filter(([k, d]) => d && !(!hay && /^Reserva/.test(k)));
      for (const e of document.querySelectorAll(`[data-precio="${p.id}"]`))
        e.textContent = !hay ? precio : 'desde' in e.dataset ? 'Desde ' + precio : 'mas' in e.dataset ? precio + '+' : precio;
      for (const e of document.querySelectorAll(`[data-disp="${p.id}"]`)) e.textContent = p.linea.toUpperCase();
    }
  }
  fetch('/experiencia/piezas?ids=' + PIEZAS.map(p => p.id).join(',')).then(r => r.ok ? r.json() : null).then(v => v && ponerAlDia(v)).catch(() => {});
  const src = f => 'assets/' + f + '.webp', quieto = matchMedia('(prefers-reduced-motion: reduce)');
  const d = document.createElement('dialog');
  d.className = 'pieza';
  d.setAttribute('aria-labelledby', 'pieza-titulo');
  d.innerHTML = `<div class="pieza-panel"><button class="pieza-cerrar" type="button">Seguir recorrido</button>
    <div class="pieza-fotos"><img class="pieza-foto" alt=""><div class="pieza-minis"></div></div>
    <div class="pieza-info"><div class="eyebrow"></div><h2 id="pieza-titulo"></h2><p></p><dl class="pieza-datos"></dl>
      <div class="pieza-acciones"><a class="pill" target="_blank" rel="noopener">Consultar por WhatsApp</a><a class="cta2" target="_blank" rel="noopener">Ver ficha en la tienda</a></div>
      <div class="pieza-pasos"><button type="button"></button><button type="button"></button></div></div></div>`;
  document.body.append(d);
  const $ = s => d.querySelector(s), panel = $('.pieza-panel'), foto = $('.pieza-foto'), minis = $('.pieza-minis');
  const [antes, despues] = d.querySelectorAll('.pieza-pasos button');
  const vecina = n => (actual + n + PIEZAS.length) % PIEZAS.length;
  let actual = 0, origen = null, cerrando = false;

  function verFoto(f) {
    foto.src = src(f);
    for (const b of minis.children) b.setAttribute('aria-current', b.dataset.foto === f);
  }
  function mostrar(i, f) {
    const p = PIEZAS[actual = i];
    $('.eyebrow').textContent = p.linea;
    $('h2').textContent = foto.alt = p.nombre;
    $('p').textContent = p.texto;
    $('dl').replaceChildren(...p.datos.map(([k, v]) => {
      const fila = document.createElement('div');
      fila.append(Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v }));
      return fila;
    }));
    minis.replaceChildren(...p.fotos.map((x, n) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', onclick: () => verFoto(x) });
      b.dataset.foto = x;
      b.setAttribute('aria-label', 'Foto ' + (n + 1) + ' de ' + p.fotos.length);
      b.append(Object.assign(new Image(), { src: src(x), alt: '' }));
      return b;
    }));
    verFoto(p.fotos.includes(f) ? f : p.fotos[0]);
    $('.pieza-acciones .pill').href = WA + encodeURIComponent('Hola, me interesa ' + p.nombre + ': ' + TIENDA + p.id);
    $('.pieza-acciones .cta2').href = TIENDA + p.id;
    antes.textContent = '← ' + PIEZAS[vecina(-1)].nombre;
    despues.textContent = PIEZAS[vecina(1)].nombre + ' →';
    $('.pieza-info').scrollTop = 0;
  }
  // La ficha sale de la foto tocada y al cerrar vuelve a ella.
  function volar(alReves) {
    if (quieto.matches || !origen) return null;
    const a = origen.getBoundingClientRect(), b = panel.getBoundingClientRect();
    const x = a.x + a.width / 2 - b.x - b.width / 2, y = a.y + a.height / 2 - b.y - b.height / 2;
    return panel.animate([{ transform: `translate(${x}px,${y}px) scale(${Math.max(.12, a.width / b.width)}) rotate(${origen.dataset.rz || 0}deg)`, opacity: 0 }, { opacity: 1, offset: .45 }, { transform: 'none', opacity: 1 }],
      { duration: alReves ? 300 : 520, easing: 'cubic-bezier(.2,.8,.2,1)', direction: alReves ? 'reverse' : 'normal', fill: 'both' });
  }
  function abrir(i, enlace) {
    origen = enlace;
    mostrar(i, enlace.querySelector('img')?.getAttribute('src').replace(/^assets\/|\.webp$/g, ''));
    d.showModal();
    history.pushState({ pieza: true }, ''); // así "atrás" en el celular cierra la ficha y no la página
    volar(false);
  }
  async function cerrar() {
    if (!d.open || cerrando) return;
    cerrando = true;
    const vuelo = volar(true);
    if (vuelo) await vuelo.finished.catch(() => {});
    d.close();
    panel.getAnimations().forEach(a => a.cancel());
    origen?.focus({ preventScroll: true });
    cerrando = false;
  }
  const pedirCierre = () => { if (!cerrando) history.state?.pieza ? history.back() : cerrar(); };
  addEventListener('popstate', cerrar);
  $('.pieza-cerrar').addEventListener('click', pedirCierre);
  d.addEventListener('cancel', e => { e.preventDefault(); pedirCierre(); });
  d.addEventListener('click', e => { if (e.target === d) pedirCierre(); });
  antes.addEventListener('click', () => mostrar(vecina(-1)));
  despues.addEventListener('click', () => mostrar(vecina(1)));
  d.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') mostrar(vecina(-1));
    else if (e.key === 'ArrowRight') mostrar(vecina(1));
  });
  // Con la ficha abierta el recorrido de atrás no se mueve; solo se desplaza el texto si no entra.
  const frenar = e => { const t = e.target.closest?.('.pieza-info'); if (!t || t.scrollHeight <= t.clientHeight) e.preventDefault(); };
  d.addEventListener('wheel', frenar, { passive: false });
  d.addEventListener('touchmove', frenar, { passive: false });

  document.addEventListener('click', e => {
    const enlace = e.target.closest('main a[href^="' + TIENDA + '"]');
    if (!enlace || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const i = PIEZAS.findIndex(p => TIENDA + p.id === enlace.href);
    if (i < 0) return;
    e.preventDefault();
    abrir(i, enlace);
  });
})();
