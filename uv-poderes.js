// Los poderes de cada personaje (rayos, telaraña, murciélagos, sable, repulsor, mako, hyrule), dibujados en canvas.
// Los usan la portada y el catálogo (uv-hero.js, uv-catalogo.js) y la intro (experiencia/mundos.js).
window.uvPoderes = (() => {
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  const azar = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
  const suave = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
  const tramo = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));

  function trazo(c, pts, ancho, color, brillo) {
    c.lineJoin = c.lineCap = 'round';
    c.beginPath();
    pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
    // Dos pasadas anchas hacen el resplandor: shadowBlur es demasiado lento en celulares.
    if (brillo) { c.strokeStyle = brillo; c.globalAlpha *= .22; c.lineWidth = ancho * 7; c.stroke(); c.lineWidth = ancho * 3; c.stroke(); c.globalAlpha /= .22; }
    c.strokeStyle = color; c.lineWidth = ancho; c.stroke();
  }
  function rayo(x1, y1, x2, y2, quiebre) {
    let pts = [[x1, y1], [x2, y2]];
    for (let d = quiebre; d > 4; d /= 2) {
      const n = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const [a, b] = [pts[i - 1], pts[i]];
        n.push([(a[0] + b[0]) / 2 + azar(-d, d), (a[1] + b[1]) / 2 + azar(-d, d)], b);
      }
      pts = n;
    }
    return pts;
  }
  function halo(c, x, y, r, color, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${color},${a})`); g.addColorStop(1, `rgba(${color},0)`);
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function murcielago(c, x, y, s, aleteo) {
    const w = s * (.75 + .25 * Math.cos(aleteo)), h = s * .42 * Math.sin(aleteo);
    c.beginPath(); c.moveTo(x, y - s * .22);
    c.lineTo(x + s * .1, y - s * .36); c.lineTo(x + s * .16, y - s * .12);
    c.quadraticCurveTo(x + w * .5, y - s * .3 - h, x + w, y - h);
    c.quadraticCurveTo(x + w * .72, y - h * .3, x + w * .6, y + s * .2 - h * .3);
    c.quadraticCurveTo(x + w * .4, y, x + w * .28, y + s * .22); c.quadraticCurveTo(x + s * .1, y + s * .1, x, y + s * .4);
    c.quadraticCurveTo(x - s * .1, y + s * .1, x - w * .28, y + s * .22); c.quadraticCurveTo(x - w * .4, y, x - w * .6, y + s * .2 - h * .3);
    c.quadraticCurveTo(x - w * .72, y - h * .3, x - w, y - h);
    c.quadraticCurveTo(x - w * .5, y - s * .3 - h, x - s * .16, y - s * .12);
    c.lineTo(x - s * .1, y - s * .36); c.closePath(); c.fill();
  }

  // Cada poder recibe la figura (centro y tamaño) y devuelve cómo se dibuja en el instante t (0 a 1).
  // f = lienzo detrás de la figura, a = lienzo delante.
  const PODERES = {
    rayos: { dura: 1900, luz: '255,205,70', crear({ x, y, h, W, H }) {
      const chispas = Array.from({ length: 46 }, () => [x + azar(-h * .32, h * .32), y + h * .5, azar(.4, 1.1), azar(1, 3), azar(0, .5)]);
      let bolts = [], prox = 0;
      return (f, a, t, ms) => {
        const vida = t < .75 ? 1 : 1 - tramo(t, .75, 1);
        halo(f, x, y, h * .85 * suave(t * 6), '255,196,50', .5 * vida * (.8 + .2 * Math.sin(ms / 38)));
        if (ms > prox) {
          prox = ms + 85;
          bolts = Array.from({ length: 6 }, (_, i) => {
            const g = azar(0, TAU), r = Math.max(W, H) * azar(.35, .75), x2 = x + Math.cos(g) * r, y2 = y - h * .1 - Math.abs(Math.sin(g)) * r * .8;
            const p = rayo(x + azar(-h * .12, h * .12), y + azar(-h * .3, h * .2), x2, y2, h * .17), m = p[p.length >> 1];
            return [p, rayo(m[0], m[1], m[0] + azar(-h * .4, h * .4), m[1] - azar(0, h * .4), h * .08), i < 1];
          });
        }
        for (const [p, rama, delante] of bolts) {
          const c = delante ? a : f; c.globalAlpha = vida * azar(.65, 1);
          trazo(c, p, 2.6, '#fffbe0', '#ffc93a'); trazo(c, rama, 1.4, '#fff1b0', '#ffb92e'); c.globalAlpha = 1;
        }
        for (const [cx, cy, v, r, d] of chispas) {
          const k = (t * 1.7 * v + d) % 1; a.fillStyle = `rgba(255,226,130,${(1 - k) * vida})`;
          a.fillRect(cx, cy - k * h * 1.05, r, r * 5);
        }
      };
    } },
    telarana: { dura: 2300, luz: '225,60,80', crear({ x, y, h, W, H }) {
      const cy = y - h * .12, R = Math.hypot(W, H) * .62, n = 18;
      const ang = Array.from({ length: n }, (_, i) => (i + azar(-.22, .22)) * TAU / n);
      const aros = Array.from({ length: 11 }, (_, i) => Math.pow((i + 1) / 11, 1.45));
      return (f, a, t) => {
        const crece = suave(t * 3.4), vida = 1 - tramo(t, .68, 1);
        halo(f, x, cy, h * .8, '225,50,75', .3 * vida);
        f.globalAlpha = vida * .8; f.strokeStyle = '#eef3ff'; f.lineWidth = 1.5;
        f.beginPath();
        for (const g of ang) { f.moveTo(x, cy); f.lineTo(x + Math.cos(g) * R * crece, cy + Math.sin(g) * R * crece); }
        aros.forEach(k => {
          if (k > crece) return;
          for (let i = 0; i < n; i++) {
            const g1 = ang[i], g2 = ang[(i + 1) % n] + (i === n - 1 ? TAU : 0), gm = (g1 + g2) / 2, r = k * R;
            f.moveTo(x + Math.cos(g1) * r, cy + Math.sin(g1) * r);
            f.quadraticCurveTo(x + Math.cos(gm) * r * .82, cy + Math.sin(gm) * r * .82, x + Math.cos(g2) * r, cy + Math.sin(g2) * r);
          }
        });
        f.stroke(); f.globalAlpha = 1;
      };
    } },
    murcielagos: { dura: 2500, luz: '240,214,140', crear({ x, y, h, W, H, encima }) {
      const banda = Array.from({ length: 64 }, () => { const g = azar(0, TAU), d = azar(0, .38);
        return { g, d, v: azar(.7, 1.3), s: azar(.022, .075) * h, giro: azar(-1.1, 1.1), al: azar(0, 6), delante: Math.random() < .3 }; });
      return (f, a, t, ms) => {
        const vida = 1 - tramo(t, .72, 1), ly = y - h * .2, r = h * .5 * suave(t * 4);
        // Sobre la ficha solo vuelan los murciélagos: la luna taparía el nombre y el precio.
        if (!encima) {
        halo(f, x, ly, r * 2.1, '240,206,120', .42 * vida);
        f.globalAlpha = vida * .95; const g = f.createRadialGradient(x, ly, 0, x, ly, r || 1);
        g.addColorStop(0, '#fff4cf'); g.addColorStop(.9, '#eccb7c'); g.addColorStop(1, '#eccb7c00');
        f.fillStyle = g; f.beginPath(); f.arc(x, ly, r, 0, TAU); f.fill(); f.globalAlpha = 1;
        }
        for (const m of banda) {
          const k = tramo(t, m.d, m.d + .6 / m.v); if (!k || k === 1) continue;
          const dist = Math.pow(k, 1.25) * Math.max(W, H) * .85, gg = m.g + m.giro * k, c = m.delante ? a : f;
          c.fillStyle = '#05040a';
          murcielago(c, x + Math.cos(gg) * dist, ly + Math.sin(gg) * dist * .72, m.s * (.5 + k * 1.7), ms / 62 + m.al);
        }
      };
    } },
    sable: { dura: 1900, luz: '255,40,50', crear({ x, y, h, W, H, tono = ['255,20,36', '#ff1f35', '255,90,70'] }) {
      const L = Math.max(W * .62, h), cortes = [[.04, -.62, 1], [.2, .58, -1], [.38, -.12, 1]];
      const brasas = Array.from({ length: 50 }, () => [azar(0, W), azar(0, H), azar(.3, 1), azar(1, 3.4)]);
      return (f, a, t) => {
        const vida = 1 - tramo(t, .7, 1);
        halo(f, x, y - h * .1, h * 1.15 * suave(t * 5), tono[0], .48 * vida);
        for (const [d, g, s] of cortes) {
          const k = suave(tramo(t, d, d + .13)), ida = 1 - tramo(t, d + .12, d + .42); if (!k || !ida) continue;
          const pts = []; for (let i = 0; i <= 26; i++) { const q = (i / 26 * k * 2 - 1) * s, u = q * L; pts.push([x + Math.cos(g) * u, y - h * .12 + Math.sin(g) * u + (q * q - .5) * h * .2]); }
          a.globalAlpha = ida; trazo(a, pts, 6 * ida + 1, '#ffffff', tono[1]); a.globalAlpha = 1;
        }
        for (const [bx, by, v, r] of brasas) { f.fillStyle = `rgba(${tono[2]},${vida * v})`; f.fillRect(bx, by - t * H * .35 * v, r, r); }
      };
    } },
    repulsor: { dura: 2000, luz: '120,220,255', crear({ x, y, w, h, W, H }) {
      const px = x + w * .44, py = y - h * .35, fin = W + 60;
      const esquirlas = Array.from({ length: 40 }, () => [azar(-.35, .35), azar(.3, 1), azar(1, 3)]);
      return (f, a, t, ms) => {
        const carga = tramo(t, 0, .26), tiro = suave(tramo(t, .26, .36)), vida = 1 - tramo(t, .72, 1);
        halo(f, x, y - h * .15, h * .9, '80,190,255', .4 * Math.max(carga, tiro) * vida);
        f.strokeStyle = '#a5ecff'; f.lineWidth = 2;
        for (let i = 0; i < 4; i++) { // aros de la interfaz del casco
          const r = h * (.24 + i * .13) * suave(t * 4 - i * .25); if (r <= 0) continue;
          f.globalAlpha = vida * .7; f.setLineDash(i % 2 ? [r * .5, r * .16] : [3, 11]);
          f.beginPath(); f.arc(x, y - h * .15, r, ms / 600 * (i % 2 ? 1 : -1), ms / 600 * (i % 2 ? 1 : -1) + TAU); f.stroke();
        }
        f.setLineDash([]); f.globalAlpha = 1;
        halo(a, px, py, h * (.03 + .14 * carga) * (1 + .12 * Math.sin(ms / 24)), '205,248,255', vida);
        if (tiro) {
          const ex = px + (fin - px) * tiro, an = h * .045 * vida * (1 + .15 * Math.sin(ms / 20)), dy = H * .03;
          a.globalAlpha = vida;
          for (const [k, col] of [[3.4, 'rgba(70,180,255,.22)'], [1.9, 'rgba(120,220,255,.5)'], [.8, '#ffffff']]) {
            a.fillStyle = col; a.beginPath(); a.moveTo(px, py - an * k * .35); a.lineTo(ex, py + dy - an * k); a.lineTo(ex, py + dy + an * k); a.lineTo(px, py + an * k * .35); a.fill();
          }
          a.globalAlpha = 1;
          for (const [g, v, r] of esquirlas) { const k = tramo(t, .26, .85) * v; a.fillStyle = `rgba(200,245,255,${(1 - k) * vida})`; a.fillRect(px + Math.cos(g) * k * W * .5, py + Math.sin(g) * k * W * .5, r * 3, r); }
        }
      };
    } },
  };

  // El tajo de Cloud: el mismo corte, con la energía verde de Final Fantasy VII.
  PODERES.mako = { ...PODERES.sable, luz: '52,214,156', crear: o => PODERES.sable.crear({ ...o, tono: ['30,210,150', '#23e6a0', '120,255,200'] }) };

  // Link: la Trifuerza se arma detrás, un tajo cruza la pantalla y Navi vuela con otras hadas dejando estela.
  PODERES.hyrule = { dura: 3000, luz: '64,214,120', crear({ x, y, h, W, H }) {
    const hadas = Array.from({ length: 9 }, (_, i) => ({ r: azar(.34, .75) * h, al: azar(-.32, .3) * h, g: azar(0, TAU), v: azar(3, 6) * (i % 2 ? 1 : -1), s: i ? azar(3, 6) : 11 }));
    const polvo = Array.from({ length: 60 }, () => [azar(0, W), azar(0, H), azar(.3, 1), azar(1, 3)]);
    return (f, a, t) => {
      const vida = 1 - tramo(t, .72, 1), cy = y - h * .24, L = Math.min(h * .27, W * .27);
      halo(f, x, cy, h * 1.1 * suave(t * 4), '255,214,90', .42 * vida);
      [[0, -.58], [-.5, .29], [.5, .29]].forEach(([dx, dy], i) => { // los tres triángulos llegan desde afuera
        const k = suave(tramo(t, i * .05, i * .05 + .2)), ox = x + dx * L * (2 + (1 - k) * 3), oy = cy + dy * L * (2 + (1 - k) * 3), l = L * .95;
        const luz = f.createLinearGradient(0, oy - l * .87, 0, oy + l * .87); luz.addColorStop(0, 'rgba(255,240,170,.85)'); luz.addColorStop(1, 'rgba(255,196,50,.16)');
        f.globalAlpha = k * vida; f.fillStyle = luz; f.lineJoin = 'round';
        f.beginPath(); f.moveTo(ox, oy - l * .577 * 1.5); f.lineTo(ox + l, oy + l * .866); f.lineTo(ox - l, oy + l * .866); f.closePath(); f.fill();
        for (const [an, col] of [[16, 'rgba(255,200,70,.18)'], [7, 'rgba(255,214,100,.35)'], [2.2, '#fffbe2']]) { f.lineWidth = an; f.strokeStyle = col; f.stroke(); }
      });
      f.globalAlpha = 1;
      const c = suave(tramo(t, .2, .3)), ida = 1 - tramo(t, .32, .56);
      if (c && ida) { const M = Math.max(W * .6, h), pts = []; for (let i = 0; i <= 26; i++) { const q = i / 26 * c * 2 - 1; pts.push([x + q * M, y - h * .05 - q * h * .34 + (q * q - .5) * h * .22]); } a.globalAlpha = ida; trazo(a, pts, 6 * ida + 1, '#ffffff', '#7dffb0'); a.globalAlpha = 1; }
      for (const q of hadas) for (let n = 9; n >= 0; n--) {
        const g = q.g + (t - n * .012) * q.v, z = Math.sin(g), px = x + Math.cos(g) * q.r, py = cy + q.al + z * q.r * .28 + Math.sin(g * 3) * h * .03, b = z > 0 ? a : f, u = (1 - n / 10) * vida * tramo(t, 0, .1);
        if (n) { b.fillStyle = `rgba(150,225,255,${u * .4})`; b.beginPath(); b.arc(px, py, q.s * (1 - n / 12) * .6, 0, TAU); b.fill(); }
        else { halo(b, px, py, q.s * 4.5, '150,220,255', .8 * u); b.fillStyle = `rgba(255,255,255,${u})`; b.beginPath(); b.arc(px, py, q.s * .7, 0, TAU); b.fill(); }
      }
      for (const [bx, by, v, r] of polvo) { f.fillStyle = `rgba(150,255,180,${vida * v})`; f.fillRect(bx, by - t * H * .25 * v, r, r); }
    };
  } };

  // Un par de lienzos (detrás y delante). Solo gasta batería mientras hay un poder en pantalla.
  function escena(fondo, frente) {
    let id = 0;
    const cf = fondo.getContext('2d'), ca = frente === fondo ? cf : frente.getContext('2d');
    const limpiar = () => { for (const c of [cf, ca]) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); } };
    return (nombre, punto) => {
      cancelAnimationFrame(id); limpiar();
      if (!nombre || quieto.matches) return; // sin nombre: solo apaga
      const W = frente.clientWidth, H = frente.clientHeight, e = Math.min(devicePixelRatio || 1, 1.5), p = PODERES[nombre];
      for (const c of [fondo, frente]) { c.width = W * e; c.height = H * e; }
      const dibujar = p.crear({ ...punto, W, H }); let t0;
      const cuadro = ahora => {
        t0 ??= ahora; const ms = ahora - t0, t = ms / p.dura;
        limpiar(); if (t >= 1) return;
        cf.setTransform(e, 0, 0, e, 0, 0); ca.setTransform(e, 0, 0, e, 0, 0);
        dibujar(cf, ca, t, ms); id = requestAnimationFrame(cuadro);
      };
      id = requestAnimationFrame(cuadro);
    };
  }

  return { PODERES, escena };
})();
