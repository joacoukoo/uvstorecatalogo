// Vitrina viva de la portada: al tocar una figura pasa al frente y desata su poder.
// Precio, stock y ficha salen del catálogo (productos.json); acá solo van la foto recortada y el poder.
// Una figura agotada o borrada del catálogo sale sola. Con menos de dos vuelve el carrusel de siempre.
window.uvHero = (() => {
  const FIGURAS = [
    { id: 'darth-vader-action-figure-by-hono-studio-muhnnpq0', poder: 'sable' },
    { id: 'super-saiyan-goku-dragon-ball-1-6-statue-lp-x-ins--my5zitsq', poder: 'rayos' },
    { id: 'spider-man-3-my0j1xb6', poder: 'telarana' },
    { id: 'the-dark-knight-batman-1-3-deluxe-queen-studios-mwdxku2b', poder: 'murcielagos' },
    { id: 'iron-man-mark-xliii-2-0-estandar', poder: 'repulsor' },
  ];
  const { PODERES, escena } = window.uvPoderes, quieto = matchMedia('(prefers-reduced-motion: reduce)');

  const raiz = document.getElementById('hv'), $ = s => raiz.querySelector(s);
  const lanzar = escena($('.hv-fondo'), $('.hv-frente'));
  let vivas = FIGURAS.map((f, i) => ({ ...f, el: raiz.querySelectorAll('.hv-fig')[i] })), activa = 2, estrenada = false;

  function acomodar() {
    const n = vivas.length, m = n >> 1;
    vivas.forEach((v, i) => {
      const pos = ((i - activa + n + m) % n) - m;
      v.el.dataset.pos = pos; v.el.setAttribute('aria-pressed', pos === 0);
    });
    const v = vivas[activa]; raiz.style.setProperty('--luz', PODERES[v.poder].luz);
    if (!v.p) return;
    const enStock = /inmediata/i.test(v.p.disp || '');
    $('.hv-nombre').textContent = v.p.n;
    $('.hv-precio').textContent = 'Q' + fmtQ(v.p.precio);
    $('.hv-disp').textContent = enStock ? 'En stock, entrega inmediata' : 'Pre-orden' + (v.p.reserva ? ', reservás con ' + fmtReserva(v.p.reserva) : '');
    $('.hv-ficha').hidden = false;
  }
  function desatar() {
    const v = vivas[activa], b = $('.hv-escena').getBoundingClientRect(), h = v.el.offsetHeight, w = v.el.offsetWidth;
    // Se calcula el lugar final, porque la figura todavía viene en camino.
    lanzar(v.poder, { x: b.width / 2, y: v.el.offsetTop + h / 2, w, h });
    v.el.classList.remove('golpe'); void v.el.offsetWidth; v.el.classList.add('golpe');
  }
  function elegir(i) { activa = (i + vivas.length) % vivas.length; acomodar(); desatar(); }

  vivas.forEach(v => v.el.addEventListener('click', () => elegir(vivas.indexOf(v))));
  $('.hv-ver').addEventListener('click', () => { const v = vivas[activa]; if (v.p) { _uvOpenedFromNav = true; openModal(v.p, v.cat); } });
  let x0 = null;
  $('.hv-escena').addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  $('.hv-escena').addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 45) { e.preventDefault(); elegir(activa + (dx < 0 ? 1 : -1)); } });
  if (matchMedia('(hover: hover)').matches && !quieto.matches) raiz.addEventListener('pointermove', e => {
    raiz.style.setProperty('--mx', (e.clientX / innerWidth - .5).toFixed(3)); raiz.style.setProperty('--my', (e.clientY / innerHeight - .5).toFixed(3));
  });

  // En el resto de la tienda: tocar una tarjeta de estos personajes también desata su poder.
  const PERSONAJES = [
    [/spider-?man|spider-?gwen|miles morales|spider-?verse/i, 'telarana'], [/batman|dark knight/i, 'murcielagos'],
    [/goku|saiyan|vegeta|broly|gohan|thor\b|palpatine|pikachu|raiden/i, 'rayos'], [/vader|kylo|darth|sith/i, 'sable'], [/iron man|hulkbuster|war machine/i, 'repulsor'], [/cloud strife|sephiroth/i, 'mako'],
  ];
  const capa = document.createElement('canvas'); capa.className = 'hv-capa'; capa.setAttribute('aria-hidden', 'true'); document.body.append(capa);
  const lanzarCapa = escena(capa, capa);
  document.addEventListener('click', e => {
    const t = e.target.closest('.prod-card'); if (!t || t.classList.contains('prod-adult')) return;
    const nombre = t.querySelector('.prod-name')?.textContent || '', hit = PERSONAJES.find(([re]) => re.test(nombre));
    if (hit) { const b = t.getBoundingClientRect(); lanzarCapa(hit[1], { x: b.x + b.width / 2, y: b.y + b.height / 2, w: Math.min(b.width, 420) * .8, h: Math.min(b.height, innerHeight * .6), encima: true }); }
  }, true);

  return {
    escena,
    // La llama buildHome cuando ya está el catálogo. Devuelve false si hay que usar el carrusel anterior.
    montar() {
      const actual = vivas[activa]?.id;
      vivas = vivas.filter(v => {
        const r = _figuraPorId(v.id), ok = r && !_esAgotado(r.p) && r.p.precio && !/vendid/i.test(r.p.disp || '');
        if (ok) { v.p = r.p; v.cat = r.cat; } else v.el.remove();
        return ok;
      });
      if (vivas.length < 2) { raiz.hidden = true; document.querySelector('#home .hero').hidden = false; return false; }
      activa = Math.max(0, vivas.findIndex(v => v.id === actual));
      acomodar();
      if (!estrenada && document.getElementById('home').classList.contains('active')) {
        estrenada = true; const img = vivas[activa].el.querySelector('img');
        (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => setTimeout(desatar, 350));
      }
      return true;
    },
  };
})();

// Tarjetas con profundidad: se inclinan hacia el mouse y la luz las sigue.
if (matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
  let ultima = null;
  const soltar = () => { if (ultima) { ultima.style.removeProperty('--rx'); ultima.style.removeProperty('--ry'); ultima = null; } };
  document.addEventListener('pointermove', e => {
    const t = e.target.closest?.('.prod-card,.cat-card');
    if (t !== ultima) soltar();
    if (!t) return;
    ultima = t; const b = t.getBoundingClientRect(), x = (e.clientX - b.x) / b.width, y = (e.clientY - b.y) / b.height;
    t.style.setProperty('--ry', ((x - .5) * 9).toFixed(2) + 'deg'); t.style.setProperty('--rx', ((.5 - y) * 7).toFixed(2) + 'deg');
    t.style.setProperty('--gx', (x * 100).toFixed(1) + '%'); t.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
  }, { passive: true });
}
