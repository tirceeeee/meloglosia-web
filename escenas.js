/* Dos cosas que usan los glifos de inicio.js: los pentagramas con todas las notas traducidas a glifos y el ejemplo
   en horizontal de como se unen las notas, igual que en el lienzo. */
(() => {
  const NOMBRE = {DO: "Do", RE: "Re", MI: "Mi", FA: "Fa", SOL: "Sol", LA: "La", SI: "Si"};
  const PASO = {DO: 0, RE: 1, MI: 2, FA: 3, SOL: 4, LA: 5, SI: 6};
  const trazo = loops => { const p = new Path2D(); for (const l of loops) { l.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); } return p; };
  function lienzo(cv) {                                          /* ajusta el lienzo a su tamano en pantalla */
    const dpr = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    return [g, w, h, dpr];
  }

  /* ---------- pentagramas: las doce notas de cada registro ---------- */
  const DOCE = [["DO", 0], ["DO", 1], ["RE", 0], ["RE", 1], ["MI", 0], ["FA", 0], ["FA", 1], ["SOL", 0], ["SOL", 1], ["LA", 0], ["LA", 1], ["SI", 0]];
  const ALTURAS = [{reg: "agudo", oct: 5, clave: "sol"}, {reg: "medio", oct: 4, clave: "sol"}, {reg: "grave", oct: 3, clave: "fa"}];
  const TEORIA = {
    alegre: {texto: "La escala mayor avanza así: tono, tono, semitono, tono, tono, tono, semitono. Do mayor son las teclas blancas de do a do. Su tercera (do a mi) mide dos tonos, y eso hace que suene abierta y luminosa.",
      pie: "En color pleno, las notas de do mayor. Atenuadas, las teclas negras, que quedan fuera.", fuera: true},
    triste: {texto: "La escala menor natural avanza así: tono, semitono, tono, tono, semitono, tono, tono. La menor usa las mismas teclas blancas, pero empezando en la. Su tercera (la a do) mide un tono y medio: suena recogida y melancólica.",
      pie: "En color pleno, las notas de la menor. Atenuadas, las teclas negras, que quedan fuera.", fuera: true},
    neutra: {texto: "En la música atonal ninguna nota hace de casa: la melodía no encaja en ninguna escala mayor ni menor y mezcla teclas blancas y negras. No suena alegre ni triste, sino extraña.",
      pie: "En lo atonal valen las doce notas por igual. Las teclas negras deforman el glifo."},
    tensa: {texto: "La tensión no es una escala, sino combinaciones que rozan: un semitono que va y vuelve (mi fa mi fa), el acorde disminuido (si re fa) y el tritono (fa si). El oído se queda esperando que se resuelvan.",
      pie: "Las doce notas en la paleta de tensión. Las teclas negras deforman el glifo."}
  };
  function partitura(cv, kind, {reg, oct, clave}, fuera) {
    const [g, w] = lienzo(cv), gap = Math.max(9, Math.min(18, w / 46));
    const y = p => gap + (12 - p) * gap / 2;                   /* p: 0 = linea de abajo, cada paso media linea */
    const base = clave === "sol" ? 4 * 7 + PASO.MI : 2 * 7 + PASO.SOL;
    const line = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
    g.strokeStyle = "rgba(7,7,7,.4)"; g.lineWidth = 1; g.fillStyle = "#070707";
    for (let p = 0; p <= 8; p += 2) line(0, y(p), w, y(p));
    g.textBaseline = "alphabetic";
    const musica = size => `${size}px "Segoe UI Symbol","Noto Music","Apple Symbols",serif`;
    if (clave === "sol") { g.font = musica(gap * 5); g.fillText("\u{1D11E}", 2, y(0) + gap); }
    else { g.font = musica(gap * 4.2); g.fillText("\u{1D122}", 2, y(2) + gap * 0.55); }
    const left = gap * 3.6, step = (w - left) / DOCE.length, size = Math.min(gap * 2.5, step * 0.9);
    DOCE.forEach(([note, alt], i) => {
      const x = left + step * (i + 0.5), p = oct * 7 + PASO[note] - base;
      for (let q = -2; q >= p; q -= 2) line(x - size * 0.62, y(q), x + size * 0.62, y(q));
      for (let q = 10; q <= p; q += 2) line(x - size * 0.62, y(q), x + size * 0.62, y(q));
      const loops = variable(note + "_" + reg, alt ? {ALTR: 1000} : {}), [x0, y0, x1, y1] = bounds(loops), k = size / Math.max(x1 - x0, y1 - y0);
      g.save();
      g.globalAlpha = alt && fuera ? 0.28 : 1;
      g.translate(x, y(p)); g.scale(k, k);
      paintGlyph(g, loops, FIGMA_FORMS[note + "_" + reg + "_original"][4], ...colors(kind, note, reg));
      g.restore();
      g.textAlign = "center";
      if (alt && step > size * 1.6) { g.font = musica(gap * 1.1); g.textBaseline = "middle"; g.fillText("♯", x - size * 0.6, y(p)); g.textBaseline = "alphabetic"; }
      g.font = `500 ${Math.max(8, gap * 0.62)}px "Plus Jakarta Sans",sans-serif`;
      g.fillText(NOMBRE[note] + (alt ? "♯" : ""), x, y(-5) + gap * 0.2);
      g.textAlign = "start";
    });
  }
  const partituras = [];
  for (const section of document.querySelectorAll(".glifos")) {
    const kind = section.dataset.kind, t = TEORIA[kind], box = document.createElement("div");
    box.className = "teoria";
    box.innerHTML = `<p>${t.texto}</p>` + ALTURAS.map(a => `<figure><figcaption>${a.reg} · clave de ${a.clave}</figcaption><canvas role="img" aria-label="Las doce notas en registro ${a.reg}, escritas con glifos en un pentagrama en clave de ${a.clave}"></canvas></figure>`).join("") + `<p class="teoria-pie">${t.pie}</p>`;
    section.querySelector("header").after(box);
    box.querySelectorAll("canvas").forEach((cv, i) => partituras.push([cv, kind, ALTURAS[i], t.fuera]));
  }
  function escribir() {
    for (const [cv, kind, altura, fuera] of partituras) {
      cv.style.height = Math.max(9, Math.min(18, cv.clientWidth / 46)) * 10.4 + "px";
      partitura(cv, kind, altura, fuera);
    }
  }

  /* ---------- como se unen las notas ---------- */
  const tira = document.querySelector(".tira"), cinta = document.getElementById("tira"), fondo = document.getElementById("tira-fondo");
  const LINK = {close: 0.05, far: 1.5, waist: 0.38, thin: 0.03, cut: 3, inset: 40};   /* las medidas del lienzo */
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  /* cuatro frases, cada una con notas de su caracter: [nota, registro, silencio antes (s), alteracion] */
  const FRASES = [
    ["alegre", "Alegre · mayor", [["DO", 1], ["MI", 1], ["SOL", 1], ["DO", 2], ["SI", 1, .7], ["SOL", 1], ["LA", 1], ["SOL", 1, 1.3], ["MI", 1]]],
    ["triste", "Triste · menor", [["LA", 0], ["DO", 1], ["MI", 1], ["RE", 1], ["DO", 1, .7], ["SI", 0], ["MI", 1, 1.3], ["DO", 1], ["LA", 0]]],
    ["neutra", "Neutro · atonal", [["DO", 1], ["MI", 1], ["FA", 1, 0, 1], ["RE", 1, .7, 1], ["SOL", 1, 0, 1], ["LA", 1, 0, 1], ["RE", 2, 1.3], ["LA", 1]]],
    ["tensa", "Tensión", [["MI", 1], ["FA", 1], ["MI", 1], ["FA", 1], ["SI", 1, .7], ["RE", 2], ["FA", 2], ["FA", 1, 1.3], ["SI", 1]]]
  ];
  const notas = [];
  let x = 0;
  for (const [kind, rotulo, lista] of FRASES) {
    lista.forEach(([note, r, pausa = 0, alt = 0], i) => {
      const reg = REG[r], loops = variable(note + "_" + reg, alt ? {ALTR: 1000} : {}), s = 0.68, [x0, y0, x1, y1] = bounds(loops);
      const w = (x1 - x0) * s;
      x += i ? 130 + pausa * 250 : (notas.length ? 900 : 0);
      /* alto de la tinta a cada lado: ahi se apoyan las uniones */
      const side = (lo, hi) => { let a = 1e9, b = -1e9; for (const l of loops) for (const [px, py] of l) if (px >= lo && px <= hi) { a = Math.min(a, py); b = Math.max(b, py); } return [a * s, b * s]; };
      const edge = (x1 - x0) * 0.22;
      notas.push({kind, note, reg, alt, s, x, w, cx: x + w / 2, y: 1500 - (r * 7 + PASO[note]) * 65, path: trazo(loops), matrix: FIGMA_FORMS[note + "_" + reg + "_original"][4],
        box: [x0, y0, x1, y1], inSide: side(x0, x0 + edge), outSide: side(x1 - edge, x1), pausa, inicio: !i, rotulo: i ? "" : rotulo});
      x += w;
    });
  }
  function glifo(g, o) {
    const [base, spot] = colors(o.kind, o.note, o.reg), [x0, y0, x1, y1] = o.box, [p, q, tx, r, s, ty] = o.matrix, det = p * s - q * r;
    g.fillStyle = base; g.fill(o.path, "nonzero");
    g.save(); g.clip(o.path, "nonzero");
    g.translate(x0, y0); g.scale(x1 - x0, y1 - y0);
    g.transform(s / det, -r / det, -q / det, p / det, (q * ty - s * tx) / det, (r * tx - p * ty) / det);
    const glow = g.createRadialGradient(0.5, 0.5, 0, 0.5, 0.5, 0.5);
    glow.addColorStop(0, spot); glow.addColorStop(0.45, spot + "cc"); glow.addColorStop(1, spot + "00");
    g.fillStyle = glow; g.fillRect(-4, -4, 9, 9);
    g.restore();
  }
  /* la union del lienzo: una cadena de gotas que sale con el alto de un glifo y llega con el del siguiente; u dice cuanto ha crecido */
  function union(g, a, b, u) {
    const near = Math.max(0, Math.min(1, (LINK.far - b.pausa) / (LINK.far - LINK.close))), keep = LINK.thin + (LINK.waist - LINK.thin) * near * near;
    const x0 = a.x + a.w - LINK.inset * a.s, x1 = b.x + LINK.inset * b.s;
    const A = a.outSide.map(v => a.y + v), B = b.inSide.map(v => b.y + v);
    const ca = rgb(colors(a.kind, a.note, a.reg)[0]), cb = rgb(colors(b.kind, b.note, b.reg)[0]);
    const steps = Math.max(6, Math.round(Math.abs(x1 - x0) / 22));
    for (let i = 0; i <= steps * u; i++) {
      const t = i / steps, s = t * t * (3 - 2 * t), e = Math.min(1, Math.min(t, 1 - t) * 3), bell = e * e * (3 - 2 * e);
      const mid = (A[0] + A[1]) / 2 + ((B[0] + B[1]) / 2 - (A[0] + A[1]) / 2) * s;
      const full = ((A[1] - A[0]) + ((B[1] - B[0]) - (A[1] - A[0])) * s) * 0.66;   /* algo mas fina, para que se siga leyendo cada forma */
      g.fillStyle = "rgb(" + ca.map((v, k) => Math.round(v + (cb[k] - v) * s)).join(",") + ")";
      g.beginPath(); g.arc(x0 + (x1 - x0) * t, mid, Math.max(1, full / 2 * (1 - (1 - keep) * bell)), 0, Math.PI * 2); g.fill();
    }
  }
  /* el filtro de lava del lienzo, con el desenfoque a la escala de este dibujo */
  const desenfoque = document.querySelector("#lava feGaussianBlur");
  document.getElementById("grainTile").setAttribute("href", grain.toDataURL());
  let escala = 1, ancho = 0, largo = 0, dibujado = -1;
  function preparar() {
    const h = cinta.clientHeight;
    ancho = cinta.clientWidth;
    escala = Math.min(h / 1150, ancho / 1500);
    desenfoque.setAttribute("stdDeviation", (3.2 * escala / (554 / 2300)).toFixed(2));
    largo = Math.max(0, notas[notas.length - 1].cx - ancho * 0.62 / escala);
    tira.style.height = innerHeight + largo * escala * 0.85 + "px";
    dibujado = -1;
  }
  function correr() {
    const caja = tira.getBoundingClientRect();
    if (caja.bottom < 0 || caja.top > innerHeight) return;
    const p = Math.max(0, Math.min(1, -caja.top / Math.max(1, caja.height - innerHeight))), at = Math.round(p * largo);
    if (at === dibujado) return;
    dibujado = at;
    const [g, w, h, dpr] = lienzo(cinta), [f] = lienzo(fondo);
    const oy = h / 2 - 790 * escala, borde = at + w * 0.9 / escala;           /* hasta donde ha "sonado" */
    f.strokeStyle = "rgba(7,7,7,.12)"; f.lineWidth = 1;
    for (let i = 0; i < 5; i++) { const yy = oy + (1500 - (9 + i * 2) * 65) * escala; f.beginPath(); f.moveTo(0, yy); f.lineTo(w, yy); f.stroke(); }
    f.fillStyle = "#070707"; f.textAlign = "center";
    g.setTransform(escala * dpr, 0, 0, escala * dpr, -at * escala * dpr, oy * dpr);
    const visibles = [];
    notas.forEach((o, i) => {
      const entra = Math.max(0, Math.min(1, (borde - o.x) / 320));
      const sx = (o.cx - at) * escala;
      if (!entra || o.x + o.w < at - 600) return;
      if (o.rotulo) { f.font = '600 12px "Plus Jakarta Sans",sans-serif'; f.textAlign = "left"; f.fillText(o.rotulo.toUpperCase(), (o.x - at) * escala, 14); f.textAlign = "center"; }
      f.font = '500 11px "Plus Jakarta Sans",sans-serif';
      f.fillText(NOMBRE[o.note] + (o.alt ? "♯" : ""), sx, h - 30);
      const a = notas[i - 1];
      if (a && !o.inicio) {
        union(g, a, o, entra);
        const texto = !o.pausa ? "" : o.pausa < 1 ? "pausa corta" : "pausa larga";
        if (texto) { f.fillStyle = "#5d5d5d"; f.fillText(texto, ((a.x + a.w + o.x) / 2 - at) * escala, h - 8); f.fillStyle = "#070707"; }
      }
      visibles.push([o, entra]);
    });
    for (const [o, entra] of visibles) {                        /* los glifos encima de sus uniones */
      const c = 0.3 + 0.7 * entra * (2 - entra), [x0, y0, x1, y1] = o.box;
      g.save();
      g.globalAlpha = entra;
      g.translate(o.cx, o.y); g.scale(o.s * c, o.s * c); g.translate(-(x0 + x1) / 2, 0);
      glifo(g, o);
      g.restore();
    }
  }
  let pedido = false;
  const pedir = () => { if (!pedido) { pedido = true; requestAnimationFrame(() => { pedido = false; correr(); }); } };
  addEventListener("scroll", pedir, {passive: true});
  let anchoVisto = 0;
  function todo() {
    if (innerWidth !== anchoVisto) { anchoVisto = innerWidth; escribir(); }
    preparar(); correr();
  }
  addEventListener("resize", todo);
  todo();
  document.fonts.ready.then(() => { escribir(); dibujado = -1; correr(); });
})();
