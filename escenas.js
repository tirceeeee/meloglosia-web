/* Dos cosas que usan los glifos de inicio.js: la partitura que explica cada caracter y la melodia de ejemplo,
   que avanza en horizontal mientras se baja. */
(() => {
  const nombre = s => s[0] + s.slice(1).toLowerCase();
  /* un glifo ya pintado, con su lado mayor de "size" pixeles */
  function sello(kind, note, reg, location, size) {
    const loops = variable(note + "_" + reg, location), [x0, y0, x1, y1] = bounds(loops);
    const k = size / Math.max(x1 - x0, y1 - y0), dpr = Math.min(devicePixelRatio || 1, 2);
    const cv = document.createElement("canvas"), side = size + 8;
    cv.width = cv.height = Math.ceil(side * dpr);
    const g = cv.getContext("2d");
    g.setTransform(k * dpr, 0, 0, k * dpr, cv.width / 2, cv.height / 2);
    paintGlyph(g, loops, FIGMA_FORMS[note + "_" + reg + "_original"][4], ...colors(kind, note, reg));
    return {cv, side, w: (x1 - x0) * k, h: (y1 - y0) * k};
  }
  function lienzo(cv) {                                          /* ajusta el lienzo a su tamano en pantalla */
    const dpr = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return [g, w, h];
  }

  /* ---------- partituras ---------- */
  /* nota: [nombre, octava, alteracion (1 sostenido, -1 bemol)]; null separa dos ejemplos */
  const n = (note, oct, alt = 0) => [note, oct, alt];
  /* ocho notas que no encajan en ninguna escala y que no forman combinaciones de tension */
  const ATONAL = [n("DO", 4), n("MI", 4), n("FA", 4, 1), n("MI", 4, -1), n("LA", 4, -1), n("SI", 4, -1), n("RE", 5), n("LA", 4)];
  const TEORIA = {
    alegre: {texto: "La escala mayor avanza así: tono, tono, semitono, tono, tono, tono, semitono. Do mayor son las teclas blancas de do a do. Su tercera (do a mi) mide dos tonos, y eso hace que suene abierta y luminosa.",
      pie: "Escala de do mayor", notas: [n("DO", 4), n("RE", 4), n("MI", 4), n("FA", 4), n("SOL", 4), n("LA", 4), n("SI", 4), n("DO", 5)]},
    triste: {texto: "La escala menor natural avanza así: tono, semitono, tono, tono, semitono, tono, tono. La menor usa las mismas teclas blancas, pero empezando en la. Su tercera (la a do) mide un tono y medio: suena recogida y melancólica.",
      pie: "Escala de la menor", notas: [n("LA", 4), n("SI", 4), n("DO", 5), n("RE", 5), n("MI", 5), n("FA", 5), n("SOL", 5), n("LA", 5)]},
    neutra: {texto: "En la música atonal ninguna nota hace de casa: la melodía no encaja en ninguna escala mayor ni menor y mezcla teclas blancas y negras. No suena alegre ni triste, sino extraña. Fíjate en que las teclas negras, además, deforman el glifo.",
      pie: "Ejemplo atonal", notas: ATONAL},
    tensa: {texto: "La tensión no es una escala, sino combinaciones que rozan: un semitono que va y vuelve, el acorde disminuido y el tritono. El oído se queda esperando que se resuelvan.",
      pie: "Semitono (mi fa mi fa) · acorde disminuido (si re fa) · tritono (fa si)", notas: [n("MI", 4), n("FA", 4), n("MI", 4), n("FA", 4), null, n("SI", 4), n("RE", 5), n("FA", 5), null, n("FA", 4), n("SI", 4)]}
  };
  const PASO = {DO: 0, RE: 1, MI: 2, FA: 3, SOL: 4, LA: 5, SI: 6};
  function partitura(cv, kind, notas) {
    const [g, w] = lienzo(cv), gap = Math.max(11, Math.min(24, w / 38)), mid = gap * 4.2;
    const y = p => mid + (4 - p) * gap / 2;                     /* p: 0 = mi4 (linea de abajo), cada paso media linea */
    const line = (x0, x1, yy) => { g.beginPath(); g.moveTo(x0, yy); g.lineTo(x1, yy); g.stroke(); };
    g.strokeStyle = "rgba(7,7,7,.45)"; g.fillStyle = "#070707"; g.lineWidth = 1;
    for (let p = 0; p <= 8; p += 2) line(0, w, y(p));
    g.textBaseline = "alphabetic"; g.font = `${gap * 5.2}px "Segoe UI Symbol","Noto Music","Apple Symbols",serif`;
    g.fillText("\u{1D11E}", 2, y(0) + gap * 1.05);
    const left = gap * 3.6, step = (w - left) / notas.length, size = Math.min(gap * 2.3, step * 0.92);
    notas.forEach((nota, i) => {
      const x = left + step * (i + 0.5);
      if (!nota) { line(x, x, y(8)); g.beginPath(); g.moveTo(x, y(8)); g.lineTo(x, y(0)); g.stroke(); return; }
      const [note, oct, alt] = nota, p = PASO[note] + (oct - 4) * 7 - 2;
      for (let q = -2; q >= p; q -= 2) line(x - size * 0.7, x + size * 0.7, y(q));
      for (let q = 10; q <= p; q += 2) line(x - size * 0.7, x + size * 0.7, y(q));
      const s = sello(kind, note, oct < 4 ? "grave" : oct > 4 ? "agudo" : "medio", alt ? {ALTR: alt > 0 ? 1000 : 0} : {}, size);
      g.drawImage(s.cv, x - s.side / 2, y(p) - s.side / 2, s.side, s.side);
      if (alt) { g.font = `${gap * 1.5}px serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(alt > 0 ? "♯" : "♭", x - size * 0.72, y(p)); }
      g.font = `500 ${Math.max(9, gap * 0.6)}px "Plus Jakarta Sans",sans-serif`; g.textAlign = "center"; g.textBaseline = "alphabetic";
      g.fillText(nombre(note) + (alt > 0 ? "♯" : alt < 0 ? "♭" : ""), x, mid + gap * 6.3);
    });
    g.textAlign = "start";
  }
  const partituras = [];
  for (const section of document.querySelectorAll(".glifos")) {
    const kind = section.dataset.kind, t = TEORIA[kind], box = document.createElement("div");
    box.className = "teoria";
    box.innerHTML = `<p>${t.texto}</p><figure><canvas role="img" aria-label="${t.pie}, escrito en un pentagrama con los glifos"></canvas><figcaption>${t.pie}</figcaption></figure>`;
    section.querySelector("header").after(box);
    partituras.push([box.querySelector("canvas"), kind, t.notas]);
  }
  function escribir() {
    for (const [cv, kind, notas] of partituras) {
      const gap = Math.max(11, Math.min(24, cv.clientWidth / 38));
      cv.style.height = gap * 11 + "px";
      partitura(cv, kind, notas);
    }
  }

  /* ---------- melodia de ejemplo en horizontal ---------- */
  const tira = document.querySelector(".tira"), cinta = document.getElementById("tira");
  const azar = (a, b) => a + Math.random() * (b - a), entero = m => Math.floor(Math.random() * m);
  /* cuatro frases, una por caracter, con notas al azar */
  const FRASES = [["alegre", "Alegre · mayor"], ["triste", "Triste · menor"], ["neutra", "Neutro · atonal"], ["tensa", "Tensión"]];
  const melodia = [];
  for (const [kind, rotulo] of FRASES) {
    let pitch = 7 + entero(7);                                   /* 0..20: do grave .. si agudo */
    for (let i = 0; i < 9; i++) {
      pitch = Math.max(0, Math.min(20, pitch + entero(9) - 4));
      const largo = Math.random() < 0.18, fuerza = Math.random();
      melodia.push({kind, rotulo: i ? "" : rotulo, pitch, note: NOTAS[pitch % 7], reg: REG[Math.floor(pitch / 7)], fuerza, hueco: azar(0.85, 1.25) + (largo ? 0.5 : 0) + (i === 8 ? 1 : 0),
        location: {wght: 250 + fuerza * 600, EXPN: 250 + fuerza * 600, DURA: largo ? 800 : 0, ALTR: kind === "neutra" && Math.random() < 0.5 ? (Math.random() < 0.5 ? 0 : 1000) : 500}});
    }
  }
  let g, ancho, alto, paso, largoTotal, dibujado = -1;
  function preparar() {
    [g, ancho, alto] = lienzo(cinta);
    paso = Math.max(74, Math.min(150, ancho / 9));
    let x = ancho * 0.12;
    for (const m of melodia) {
      m.x = x; x += paso * m.hueco;
      m.y = alto * (0.88 - 0.74 * m.pitch / 20);                  /* grave abajo, agudo arriba */
      m.sello = null;
    }
    largoTotal = Math.max(0, melodia[melodia.length - 1].x - ancho * 0.6);
    tira.style.height = innerHeight + largoTotal * 0.8 + "px";
    dibujado = -1;
  }
  function correr() {
    const box = tira.getBoundingClientRect();
    if (box.bottom < 0 || box.top > innerHeight) return;
    const p = Math.max(0, Math.min(1, -box.top / Math.max(1, box.height - innerHeight))), at = Math.round(p * largoTotal);
    if (at === dibujado) return;
    dibujado = at;
    g.clearRect(0, 0, ancho, alto);
    g.strokeStyle = "rgba(7,7,7,.14)"; g.lineWidth = 1;
    for (let i = 0; i < 5; i++) { const yy = alto * (0.3 + i * 0.1); g.beginPath(); g.moveTo(0, yy); g.lineTo(ancho, yy); g.stroke(); }
    g.font = '500 11px "Plus Jakarta Sans",sans-serif'; g.fillStyle = "#070707";
    for (const m of melodia) {
      const x = m.x - at, entra = Math.max(0, Math.min(1, (ancho * 0.92 - x) / (paso * 1.2)));
      if (m.rotulo) g.fillText(m.rotulo.toUpperCase(), x - paso * 0.4, 14);
      if (!entra || x < -paso * 2) continue;                      /* la nota aparece al llegar, como al sonar */
      m.sello ||= sello(m.kind, m.note, m.reg, m.location, paso * (0.6 + m.fuerza * 0.4));
      const side = m.sello.side * (0.3 + 0.7 * entra * (2 - entra));
      g.globalAlpha = entra;
      g.drawImage(m.sello.cv, x - side / 2, m.y - side / 2, side, side);
      g.globalAlpha = 1;
    }
  }
  let pedido = false;
  const pedir = () => { if (!pedido) { pedido = true; requestAnimationFrame(() => { pedido = false; correr(); }); } };
  addEventListener("scroll", pedir, {passive: true});
  let anchoVisto = 0;
  addEventListener("resize", () => {
    if (innerWidth !== anchoVisto) { anchoVisto = innerWidth; escribir(); }
    preparar(); correr();
  });
  anchoVisto = innerWidth;
  preparar(); correr();
  document.fonts.ready.then(() => { escribir(); dibujado = -1; correr(); });
})();
