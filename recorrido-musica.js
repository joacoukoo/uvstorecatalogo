// ── MÚSICA DEL RECORRIDO ──────────────────────────────────────────────
// Pieza original de UV Store, generada en el teléfono con Web Audio: sin archivos, sin terceros.
// Piano eléctrico, colchón de sintetizador y un pulso suave en fa mayor, a 76 por minuto.
// Suena solo con el recorrido abierto; la abre y la cierra recorrido.js.
(function () {
  const VOLUMEN = .5, NEGRA = 60 / 76, COMPAS = NEGRA * 4, CLAVE = 'uv-recorrido-musica';
  // Cada acorde: bajo y cuatro notas (números MIDI). La vuelta B se va un momento a mi bemol.
  const A = [[41, 57, 60, 64, 67], [38, 57, 60, 64, 65], [46, 57, 60, 62, 65], [36, 55, 60, 62, 64], [45, 55, 60, 64, 67], [46, 57, 60, 62, 65], [43, 58, 62, 65, 69], [36, 58, 60, 62, 65]];
  const B = [[38, 57, 60, 64, 65], [45, 55, 60, 64, 67], [46, 57, 60, 62, 65], [45, 57, 60, 65, 67], [43, 58, 62, 65, 69], [38, 57, 60, 62, 65], [39, 58, 62, 65, 67], [36, 58, 60, 62, 65]];
  // Qué suena en cada vuelta de ocho compases: entra de a poco y cada tanto respira.
  const VUELTAS = [{ ac: A, pulso: 0, canto: .35 }, { ac: A, pulso: .7, canto: .6 }, { ac: B, pulso: 1, canto: .8 }, { ac: A, pulso: 1, canto: .6 }, { ac: B, pulso: .35, canto: .4 }];
  const ESCALA = [69, 72, 74, 77, 79, 81, 84];
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);

  // Arma los instrumentos sobre un contexto y devuelve cómo escribir la música hasta cierto momento.
  function componer(ac, destino) {
    const tope = ac.createDynamicsCompressor(); tope.threshold.value = -14; tope.ratio.value = 4; tope.connect(destino);
    const seco = ac.createGain(); seco.gain.value = 1; seco.connect(tope);
    // Eco cálido que rebota de lado a lado.
    const eco = ac.createGain(), d1 = ac.createDelay(2), d2 = ac.createDelay(2), vuelta = ac.createGain(), filtro = ac.createBiquadFilter(), izq = ac.createStereoPanner(), der = ac.createStereoPanner();
    eco.gain.value = .34; d1.delayTime.value = NEGRA * .75; d2.delayTime.value = NEGRA; vuelta.gain.value = .36; izq.pan.value = -.6; der.pan.value = .6;
    filtro.type = 'lowpass'; filtro.frequency.value = 1900;
    eco.connect(filtro); filtro.connect(d1); d1.connect(izq); izq.connect(tope); d1.connect(d2); d2.connect(der); der.connect(tope); d2.connect(vuelta); vuelta.connect(filtro);

    let semilla = 2026, compas = 0, voz = 3;
    const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
    function osc(tipo, f, t, fin, a) { const o = ac.createOscillator(); o.type = tipo; o.frequency.value = f; o.connect(a); o.start(t); o.stop(fin); return o; }

    // Piano eléctrico: una onda pura con un brillo que se apaga rápido.
    function piano(n, t, vol, lado) {
      const f = hz(n), fin = t + 3.2, g = ac.createGain(), m = ac.createGain(), p = ac.createStereoPanner();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.setTargetAtTime(0, t + .012, .62);
      m.gain.setValueAtTime(f * 1.1, t); m.gain.setTargetAtTime(f * .12, t, .22);
      p.pan.value = lado; g.connect(p); p.connect(seco); p.connect(eco);
      const o = osc('sine', f, t, fin, g); osc('sine', f, t, fin, m); m.connect(o.frequency);
    }
    // Colchón: dos ondas apenas desafinadas detrás de un filtro que se abre y se cierra.
    function colchon(notas, t) {
      const g = ac.createGain(), f = ac.createBiquadFilter(), fin = t + COMPAS + 2.6;
      f.type = 'lowpass'; f.Q.value = .4; f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(980, t + COMPAS * .55); f.frequency.linearRampToValueAtTime(420, t + COMPAS + 1.4);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.03, t + 1.3); g.gain.setValueAtTime(.03, t + COMPAS); g.gain.linearRampToValueAtTime(0, fin - .1);
      f.connect(g); g.connect(seco); g.connect(eco);
      for (const n of notas) for (const c of [-6, 6]) osc('sawtooth', hz(n), t, fin, f).detune.value = c;
    }
    function bajo(n, t, dura, vol) {
      const g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 320;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .05); g.gain.setTargetAtTime(0, t + dura * .6, dura * .22);
      f.connect(g); g.connect(seco); osc('triangle', hz(n), t, t + dura * 2, f);
    }
    // Pulso: notas cortas y apagadas del acorde, en lugar de batería.
    function pulso(n, t, vol) {
      const g = ac.createGain(), f = ac.createBiquadFilter(), p = ac.createStereoPanner(); f.type = 'lowpass'; f.frequency.value = 1150; p.pan.value = azar() * .7 - .35;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .015); g.gain.setTargetAtTime(0, t + .02, .09);
      f.connect(g); g.connect(p); p.connect(seco); p.connect(eco); osc('triangle', hz(n), t, t + .8, f);
    }

    function escribir(t) {
      const v = VUELTAS[Math.floor(compas / 8) % VUELTAS.length], c = compas % 8, [raiz, ...notas] = v.ac[c];
      colchon(notas, t);
      bajo(raiz, t, NEGRA * 2.4, .17); if (v.pulso) bajo(raiz, t + NEGRA * 2.5, NEGRA * 1.2, .1 * v.pulso);
      // El acorde se toca abierto, con el tiempo apenas humano.
      notas.forEach((n, i) => piano(n, t + i * .035 + azar() * .012, .05 + azar() * .012, -.25 + i * .16));
      if (c % 2) notas.slice(1, 3).forEach((n, i) => piano(n, t + NEGRA * 2.5 + i * .03, .03, .2));
      if (v.pulso) for (let k = 0; k < 8; k++) pulso(notas[[0, 2, 1, 3, 2, 1, 3, 2][k]] + 12, t + k * NEGRA / 2, (k % 2 ? .02 : .03) * v.pulso);
      // El canto camina de a pasos cortos por la escala y deja silencios.
      for (const k of [1, 1.5, 2.5, 3]) if (azar() < v.canto * (c % 4 === 3 ? .35 : .7)) {
        voz = Math.max(0, Math.min(ESCALA.length - 1, voz + Math.round(azar() * 4 - 2)));
        piano(ESCALA[voz], t + NEGRA * k + azar() * .015, .055 + azar() * .015, .25);
      }
      compas++;
    }
    const inicio = ac.currentTime + .08;
    return hasta => { while (inicio + compas * COMPAS < hasta) escribir(inicio + compas * COMPAS); };
  }

  function crear(w) {
    const AC = w.AudioContext || w.webkitAudioContext, doc = w.document;
    let ac = null, salida, hasta, reloj = 0, cierre = 0, abierto = false, quiere = true;
    try { quiere = w.localStorage.getItem(CLAVE) !== 'no'; } catch {}

    const volumen = (v, tarda) => { const g = salida.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.setTargetAtTime(v, t, tarda); };
    const retomar = () => { if (ac && !cierre && !doc.hidden && ac.state !== 'running') ac.resume().catch(() => {}); };
    function pausar() { if (ac) ac.suspend().catch(() => {}); }
    function soltar() { clearInterval(reloj); clearTimeout(cierre); cierre = 0; if (ac) ac.close().catch(() => {}); ac = null; }

    function sonar() {
      if (!AC) return;
      try {
        if (!ac) {
          // En iPhone respeta el interruptor de silencio y no corta la música que ya esté escuchando.
          try { if (w.navigator.audioSession) w.navigator.audioSession.type = 'ambient'; } catch {}
          ac = new AC(); salida = ac.createGain(); salida.gain.value = 0; salida.connect(ac.destination);
          hasta = componer(ac, salida); hasta(ac.currentTime + 2);
          reloj = setInterval(() => { if (ac.state === 'running') hasta(ac.currentTime + 2); }, 400);
        }
        clearTimeout(cierre); cierre = 0; volumen(VOLUMEN, 1.1); retomar();
      } catch { soltar(); }
    }
    function callar() { if (ac && !cierre) { volumen(0, .3); cierre = setTimeout(soltar, 1600); } }

    doc.addEventListener('visibilitychange', () => doc.hidden ? pausar() : retomar());
    doc.addEventListener('click', retomar);
    w.addEventListener('pagehide', pausar);
    w.addEventListener('pageshow', retomar);

    return {
      disponible: !!AC,
      activa: () => quiere,
      abrir() { abierto = true; if (quiere) sonar(); },
      cerrar() { abierto = false; callar(); },
      alternar() {
        quiere = !quiere; try { w.localStorage.setItem(CLAVE, quiere ? 'si' : 'no'); } catch {}
        if (quiere && abierto) sonar(); else callar();
        return quiere;
      },
    };
  }

  globalThis.uvMusica = { crear, componer };
})();
