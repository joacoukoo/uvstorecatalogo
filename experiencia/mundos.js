// Los mundos del recorrido: mueve figuras y fichas, abre los portales, desata los poderes y maneja el sonido.
// El motor de la cámara está en index.html y llama a mundos.cuadro() en cada fotograma.
window.mundos = (() => {
  const { PODERES, escena } = uvPoderes, $ = s => document.querySelector(s);
  // Por parada: color del espacio y poder al llegar (null = el espacio de siempre).
  const PARADAS = [null, 'murcielagos', 'telarana', 'sable', 'rayos', 'hyrule', null, null];
  const LUZ = PARADAS.map(k => k ? PODERES[k].luz : '176,140,255'); LUZ[1] = '96,130,255';
  const piezas = [...document.querySelectorAll('[data-mundo]')].map(e => ({ e, m: +e.dataset.mundo, dz: +e.dataset.dz, pos: e.dataset.pos.split(',').map(Number), cel: e.dataset.cel.split(',').map(Number),
    ry: +e.dataset.ry || 0, rz: +e.dataset.rz || 0, toca: !e.matches('.palabra'), fig: e.matches('.figura') }));
  const tinte = $('#tinte'), fondo = $('#poder-fondo'), frente = $('#poder-frente'), lanzar = escena(fondo, frente);
  const figura = m => m === 1 ? $('.showcase') : (piezas.find(q => q.m === m && q.fig) || {}).e;
  let parada = 0, activo = -1, tinteDe = -1;

  function desatar(m) {
    const f = figura(m); if (!f || !PARADAS[m]) return;
    const b = f.getBoundingClientRect(), s = stage.getBoundingClientRect(); activo = m;
    // En Batman la luna sale detrás de la figura, que está en la mitad izquierda del panel.
    lanzar(PARADAS[m], { x: b.x - s.x + b.width * (m === 1 ? .26 : .5), y: b.y - s.y + b.height * .5, w: b.width * (m === 1 ? .4 : 1), h: b.height });
    if (m > 1) { f.classList.remove('golpe'); void f.offsetWidth; f.classList.add('golpe'); }
  }
  for (const q of piezas) if (q.fig) q.e.addEventListener('click', () => desatar(q.m));

  // Un aro de luz a mitad de camino entre dos mundos, del color del que viene.
  function portales(camX, camZ, t) {
    const focal = W < 750 ? 560 : 1000, cy = H / 2;
    for (let i = 1; i <= FIN; i++) {
      const d = focal - (-(i - .5) * PASO - camZ); if (d < 60 || d > focal + 1250) continue;
      const k = focal / d, r = (W < 750 ? 420 : 640) * k, cx = W / 2 + ((xs[i - 1] + xs[i]) / 2 * (W < 750 ? .52 : 1) - camX) * k;
      if (r > Math.hypot(W, H)) continue;
      const a = Math.min(1, (focal + 1250 - d) / 700);
      ctx.save(); ctx.translate(cx, cy); ctx.lineCap = 'round';
      for (const [an, al] of [[26, .1], [10, .22], [2.5, .95]]) { ctx.strokeStyle = `rgba(${LUZ[i]},${a * al})`; ctx.lineWidth = an * Math.min(2.4, k); ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.stroke(); }
      ctx.strokeStyle = `rgba(255,255,255,${a * .75})`; ctx.lineWidth = 1.6 * Math.min(2.4, k);
      for (let n = 0; n < 5; n++) { const g = n * 1.257 + t * (n % 2 ? .5 : -.36); ctx.beginPath(); ctx.arc(0, 0, r * (1.05 + n * .025), g, g + .55); ctx.stroke(); }
      ctx.restore();
    }
  }

  function cuadro(paso, camX, camZ, t, vel) {
    const cel = W < 750, cerca = Math.round(paso), lejos = Math.abs(paso - cerca);
    for (const q of piezas) {
      const z = -q.m * PASO + q.dz - camZ, s = q.e.style;
      const op = z > 170 ? 1 - (z - 170) / 420 : z < -780 - 560 ? 0 : Math.min(1, (z + 1340) / 560);
      if (op < .015) { if (s.visibility !== 'hidden') { s.visibility = 'hidden'; s.pointerEvents = 'none'; q.e.setAttribute('aria-hidden', 'true'); } continue; }
      const [vx, vy] = cel ? q.cel : q.pos, quieta = q.m === cerca && lejos < .12, prof = q.dz / 100;
      const x = vx * W / 100 + (xs[q.m] * (cel ? .52 : Math.min(1.24, W / 1320)) - camX) + px * (8 + Math.abs(prof) * 5), y = vy * H / 100 + py * (5 + Math.abs(prof) * 3) + (reduced ? 0 : Math.sin(t * .7 + q.dz + q.m) * (q.fig ? 5 : 8));
      s.transform = `translate(-50%,-50%) translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${z.toFixed(1)}px) rotateY(${(q.ry + px * (q.fig ? 7 : 4)).toFixed(2)}deg) rotateZ(${q.rz}deg)`;
      s.opacity = op.toFixed(3); s.visibility = 'visible'; s.zIndex = Math.round(z + 14000);
      s.pointerEvents = q.toca && quieta ? 'auto' : 'none';
      if (q.toca) q.e.setAttribute('aria-hidden', quieta ? 'false' : 'true');
    }
    if (!reduced) portales(camX, camZ, t);
    // El color del mundo sube al acercarse y se apaga en el viaje.
    if (cerca !== tinteDe) { tinteDe = cerca; stage.classList.toggle('en-mundo', cerca > 1 && !!PARADAS[cerca]); stage.classList.toggle('en-fin', cerca === FIN); tinte.style.setProperty('--luz', LUZ[cerca]); }
    tinte.style.opacity = PARADAS[cerca] ? ((cerca === 3 ? .74 : .52) * Math.max(0, 1 - lejos / .46)).toFixed(3) : 0;
    const v = Math.max(0, 1 - Math.max(0, lejos - .06) / .22); fondo.style.opacity = frente.style.opacity = cerca === activo ? v.toFixed(2) : 0;
    if (cerca !== parada && lejos < .035) { parada = cerca; desatar(cerca); }
    else if (lejos > .4) parada = -1;
  }

  /* ── Nunca queda a medias: al soltar, sigue solo hasta la figura que toca ── */
  (() => {
    const largo = () => journey.offsetHeight - stage.offsetHeight, paso = () => (scrollY - journey.offsetTop) / largo() * FIN;
    let origen = clamp(Math.round(paso()), 0, FIN), reloj = 0, vuelo = 0, dedo = false;
    const frenar = () => { cancelAnimationFrame(vuelo); vuelo = 0; };
    function ir(n) {
      frenar(); origen = n = clamp(n, 0, FIN);
      const de = scrollY, a = Math.round(journey.offsetTop + largo() * n / FIN), t0 = performance.now(), dura = clamp(Math.abs(a - de) * .95, 380, 1000);
      if (reduced) return scrollTo({ top: a, behavior: 'instant' });
      (function mover(t) {
        const k = clamp((t - t0) / dura, 0, 1), s = 1 - Math.pow(1 - k, 3);
        scrollTo({ top: de + (a - de) * s, behavior: 'instant' }); vuelo = k < 1 ? requestAnimationFrame(mover) : 0;
      })(t0);
    }
    function acomodar() {
      if (dedo || vuelo || document.querySelector('dialog[open]')) return;
      const s = paso(), n = Math.round(s); if (s >= FIN - .004) { origen = FIN; return; }
      if (Math.abs(s - n) < .012) { origen = clamp(n, 0, FIN); return; }
      // Un deslizamiento corto alcanza para pasar a la siguiente; si ya cruzó alguna, va a la que quedó más cerca.
      const baja = s > origen, piso = Math.floor(s), resto = baja ? s - piso : piso + 1 - s, inicio = baja ? piso : piso + 1;
      ir(inicio === origen || resto > .35 ? inicio + (baja ? 1 : -1) : inicio);
    }
    const armar = () => { clearTimeout(reloj); reloj = setTimeout(acomodar, 130); };
    addEventListener('scroll', () => { if (!vuelo) armar(); }, { passive: true });
    addEventListener('touchstart', () => { dedo = true; frenar(); clearTimeout(reloj); }, { passive: true });
    for (const e of ['touchend', 'touchcancel']) addEventListener(e, v => { dedo = v.touches.length > 0; armar(); }, { passive: true });
    addEventListener('wheel', () => { if (vuelo) { frenar(); armar(); } }, { passive: true });
    addEventListener('keydown', () => { if (vuelo) { frenar(); armar(); } });
    $('#hint').addEventListener('click', () => ir(Math.round(clamp(paso(), 0, FIN)) + 1));
  })();

  /* ── Sonido de fondo: sintetizado, apagado hasta que lo piden ── */
  (() => {
    const boton = $('.sonido'); let ac = null, salida, encendido = false, aire, reloj = 0, ultima = -1;
    function armar() {
      // En iPhone, sin esto el interruptor de silencio lo deja mudo.
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const tope = ac.createDynamicsCompressor(); tope.connect(ac.destination);
      salida = ac.createGain(); salida.gain.value = 0; salida.connect(tope);
      // Las notas del ambiente pasan por un eco largo que rebota de lado a lado.
      aire = ac.createGain(); aire.gain.value = .5; aire.connect(salida);
      const eco = ac.createDelay(2), eco2 = ac.createDelay(2), vuelta = ac.createGain(), izq = ac.createStereoPanner(), der = ac.createStereoPanner();
      eco.delayTime.value = .46; eco2.delayTime.value = .61; vuelta.gain.value = .42; izq.pan.value = -.8; der.pan.value = .8;
      aire.connect(eco); eco.connect(izq).connect(salida); eco.connect(eco2); eco2.connect(der).connect(salida); eco2.connect(vuelta).connect(eco);
    }
    // Ambiente: notas sueltas, a tiempos irregulares, que entran despacio, cruzan de un lado al otro y se apagan.
    // Nunca hay un tono fijo; cada mundo tiene su escala.
    const ESCALAS = [[0, 4, 7, 11, 14], [0, 3, 7, 10, 12], [0, 2, 7, 9, 14], [0, 1, 5, 7, 12], [0, 4, 7, 9, 12], [0, 2, 4, 9, 11], [0, 4, 7, 11, 14], [0, 4, 7, 11, 16]];
    const BASES = [262, 220, 294, 208, 330, 349, 262, 294];
    function nota() {
      const m = Math.max(0, tinteDe), e = ESCALAS[m]; let n; do n = Math.floor(Math.random() * e.length); while (n === ultima); ultima = n;
      const t = ac.currentTime, dura = 2.6 + Math.random() * 2.2, vol = .05 + Math.random() * .05, f = BASES[m] * Math.pow(2, e[n] / 12), lado = Math.random() < .5 ? -1 : 1;
      const p = ac.createStereoPanner(), g = ac.createGain(); p.pan.setValueAtTime(-.75 * lado, t); p.pan.linearRampToValueAtTime(.75 * lado, t + dura);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .5); g.gain.exponentialRampToValueAtTime(.0001, t + dura); g.connect(p).connect(aire);
      for (const [k, v] of [[1, 1], [2.003, .22]]) { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = f * k; a.gain.value = v; o.connect(a).connect(g); o.start(t); o.stop(t + dura); }
    }
    function ambiente() { clearTimeout(reloj); if (!encendido || document.hidden) return; nota(); reloj = setTimeout(ambiente, 1300 + Math.random() * 2600); }
    boton.addEventListener('click', () => {
      if (!ac) armar(); encendido = !encendido; ac.resume();
      salida.gain.setTargetAtTime(encendido ? .95 : 0, ac.currentTime, .4);
      ambiente(); boton.setAttribute('aria-pressed', encendido); boton.textContent = encendido ? 'Silenciar' : 'Activar sonido';
    });
    document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : encendido && ac.resume(); ambiente(); });
  })();
  return { cuadro, desatar };
})();
