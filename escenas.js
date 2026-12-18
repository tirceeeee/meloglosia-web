/* Dos cosas que usan los glifos de inicio.js: los pentagramas con todas las notas traducidas a glifos y el ejemplo
   en horizontal de como se unen las notas, igual que en el lienzo. */
(() => {
  const NOMBRE = {DO: "Do", RE: "Re", MI: "Mi", FA: "Fa", SOL: "Sol", LA: "La", SI: "Si"};
  const PASO = {DO: 0, RE: 1, MI: 2, FA: 3, SOL: 4, LA: 5, SI: 6};
  function lienzo(cv) {                                          /* ajusta el lienzo a su tamano en pantalla */
    const dpr = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    return [g, w, h, dpr];
  }

  /* ---------- pentagramas: las doce notas de cada registro ---------- */
  const DOCE = [["DO", 0], ["DO", 1], ["RE", -1], ["RE", 0], ["RE", 1], ["MI", -1], ["MI", 0], ["FA", 0], ["FA", 1], ["SOL", -1], ["SOL", 0], ["SOL", 1], ["LA", -1], ["LA", 0], ["LA", 1], ["SI", -1], ["SI", 0]];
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
      const loops = variable(note + "_" + reg, alt ? {ALTR: alt > 0 ? 1000 : 0} : {}), [x0, y0, x1, y1] = bounds(alt ? variable(note + "_" + reg, {}) : loops), k = size / Math.max(x1 - x0, y1 - y0);   /* la medida la da la forma original: el bemol y el sostenido se ven como variacion suya */
      g.save();
      g.globalAlpha = alt && fuera ? 0.5 : 1;
      g.translate(x, y(p)); g.scale(k, k);
      paintGlyph(g, loops, FIGMA_FORMS[note + "_" + reg + "_original"][4], ...colors(kind, note, reg));
      g.restore();
      g.textAlign = "center";
      if (alt && step > size * 1.6) { g.font = musica(gap * 1.1); g.textBaseline = "middle"; g.fillText(alt > 0 ? "♯" : "♭", x - size * 0.6, y(p)); g.textBaseline = "alphabetic"; }
      g.font = `500 ${Math.max(8, gap * 0.62)}px "Plus Jakarta Sans",sans-serif`;
      g.fillText(NOMBRE[note] + (alt > 0 ? "♯" : alt < 0 ? "♭" : ""), x, y(-5) + gap * 1.3);
      g.textAlign = "start";
    });
  }
  function suena(e) {                                           /* la nota del pentagrama que se esta senalando */
    const cv = e.currentTarget, w = cv.clientWidth, gap = Math.max(9, Math.min(18, w / 46)), left = gap * 3.6;
    const nota = DOCE[Math.floor((e.offsetX - left) / ((w - left) / DOCE.length))];
    const cual = nota ? nota.join() : "";
    if (cual === cv.dataset.cual && e.type === "pointermove") return;
    cv.dataset.cual = cual;
    if (nota && window.sonar) sonar(nota[0], nota[1], cv.dataset.reg);
  }
  const partituras = [];
  for (const section of document.querySelectorAll(".glifos")) {
    const kind = section.dataset.kind, t = TEORIA[kind], box = document.createElement("div");
    box.className = "teoria";
    box.innerHTML = `<p>${t.texto}</p>` + ALTURAS.map(a => `<figure><figcaption>${a.reg} · clave de ${a.clave}</figcaption><canvas role="img" aria-label="Todas las notas, con bemoles y sostenidos, en registro ${a.reg}, escritas con glifos en un pentagrama en clave de ${a.clave}"></canvas></figure>`).join("") + `<p class="teoria-pie">${t.pie}</p>`;
    section.querySelector("header").after(box);
    box.querySelectorAll("canvas").forEach((cv, i) => {
      cv.dataset.reg = ALTURAS[i].reg;
      cv.onpointermove = cv.onpointerdown = suena; cv.onpointerleave = () => { cv.dataset.cual = ""; };
      partituras.push([cv, kind, ALTURAS[i], t.fuera]);
    });
  }
  function escribir() {
    for (const [cv, kind, altura, fuera] of partituras) {
      cv.style.height = Math.max(9, Math.min(18, cv.clientWidth / 46)) * 11.5 + "px";
      partitura(cv, kind, altura, fuera);
    }
  }

  /* ---------- como se unen las notas ----------
     El mismo calculo que el lienzo (app.js): forma segun duracion, ritmo y volumen, sitio de cada nota, uniones
     y lava. Aqui las notas salen de una partitura fija y el tiempo lo pone el desplazamiento. */
  const tira = document.querySelector(".tira"), cinta = document.getElementById("tira"), fondo = document.getElementById("tira-fondo");
  const WORLD_H = 2300, GAP = 70, SPEED = 650, POLY = 0.68, STEP = 65, LOW = 1750;
  const LINK = {close: 0.05, far: 1.5, waist: 0.38, thin: 0.03, cut: 3, inset: 40};
  const SEMI = [["DO", 0], ["DO", 1], ["RE", 0], ["RE", 1], ["MI", 0], ["FA", 0], ["FA", 1], ["SOL", 0], ["SOL", 1], ["LA", 0], ["LA", 1], ["SI", 0]];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  /* [nota MIDI (o acorde), duracion s, volumen, silencio despues s] */
  const FRASES = [
    ["alegre", "Alegre · mayor", false, [[60,.3,.6,0],[64,.3,.5,0],[67,.3,.45,.03],[72,1.3,.65,.1],[67,.3,.2,.5],[64,.3,.1,.6],[65,.35,.75,0],[69,.35,.75,0],[67,.3,.9,0],[60,1.4,.6,0]]],
    ["triste", "Triste · menor", false, [[57,.9,.22,.05],[60,.35,.22,0],[64,1.3,.22,.05],[62,.3,.1,1.3],[60,.35,.22,0],[59,.3,.22,.6],[52,.4,.3,0],[57,1.7,.22,0]]],
    ["neutra", "Neutro · atonal", false, [[60,.3,.4,0],[66,1.1,.4,0],[63,.3,.6,0],[68,.3,.2,.9],[70,.9,.4,0],[73,.3,.4,0],[69,.3,.8,0],[62,1.2,.4,0]]],
    ["tensa", "Tensión · varias notas a la vez", true, [[[60,66],.35,.5,0],[[61,67],.35,.5,0],[68,.35,.5,0],[[62,73],.9,.6,0],[67,.3,.3,.6],[[59,65,71],1.3,.7,0],[66,.35,.4,0],[[60,72],.35,.5,0],[61,1.2,.6,0]]]
  ];
  const polys = {};
  function figma(key) {                                         /* trazado de Figma sin centrar, como en el lienzo */
    if (polys[key]) return polys[key];
    const t = FIGMA_FORMS[key][2].match(/[MLCQZmlcqz]|-?\d+(\.\d+)?/g), loops = [];
    let i = 0, x = 0, y = 0, loop = null;
    while (i < t.length) {
      const c = t[i++], C = c.toUpperCase();
      if (C === "Z") { if (loop) [x, y] = loop[0]; continue; }
      const p = [];
      for (let k = 0; k < (C === "C" ? 6 : C === "Q" ? 4 : 2); k++) p.push(+t[i++] + (c !== C ? (k % 2 ? y : x) : 0));
      if (C === "M") { loop = [[p[0], p[1]]]; loops.push(loop); }
      else if (C === "L") loop.push([p[0], p[1]]);
      else for (let s = 1; s <= 12; s++) {
        const u = s / 12, v = 1 - u;
        loop.push(C === "C"
          ? [v * v * v * x + 3 * v * v * u * p[0] + 3 * v * u * u * p[2] + u * u * u * p[4], v * v * v * y + 3 * v * v * u * p[1] + 3 * v * u * u * p[3] + u * u * u * p[5]]
          : [v * v * x + 2 * v * u * p[0] + u * u * p[2], v * v * y + 2 * v * u * p[1] + u * u * p[3]]);
      }
      x = p[p.length - 2]; y = p[p.length - 1];
    }
    return polys[key] = loops;
  }
  function build(o, held) {                                     /* la forma de la nota cuando lleva "held" segundos sonando */
    const L = Math.max(0, (held - 0.22) * SPEED / o.s);
    const variante = o.alt ? "sostenido" : L > 220 ? "alargado" : o.wdth < 88 ? "estrecho" : o.wdth > 112 ? "ancho"
      : o.level >= 0.85 ? "expandido" : o.level >= 0.7 ? "grueso" : o.level <= 0.12 ? "contraído" : o.level <= 0.25 ? "fino" : "original";
    const sig = variante + (variante === "alargado" ? Math.round(L) : "");
    if (o.sig === sig) return o;
    o.sig = sig;
    const key = o.row + "_" + variante;
    let loops = figma(key);
    if (variante === "alargado") { const k = (FIGMA_FORMS[o.row + "_original"][0] + L) / FIGMA_FORMS[key][0]; loops = loops.map(l => l.map(([x, y]) => [x * k, y])); }
    let x0 = 1e9, x1 = -1e9;
    for (const l of loops) for (const [x] of l) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    const path = new Path2D();
    for (const l of loops) { l.forEach(([x, y], i) => i ? path.lineTo(x - x0, y) : path.moveTo(x - x0, y)); path.closePath(); }
    const side = (lo, hi) => { let a = 1e9, b = -1e9; for (const l of loops) for (const [x, y] of l) if (x - x0 >= lo && x - x0 <= hi) { a = Math.min(a, y); b = Math.max(b, y); } return [a, b]; };
    const edge = (x1 - x0) * 0.22;
    [o.top, o.bot] = side(-1e9, 1e9);
    o.inSide = side(0, edge); o.outSide = side(x1 - x0 - edge, 1e9);
    o.path = path; o.width = x1 - x0; o.rule = FIGMA_FORMS[key][3] ? "evenodd" : "nonzero"; o.grad = FIGMA_FORMS[key][4];
    o.y = o.line + (o.shift || 0) - (o.top + o.bot) / 2 * o.s;
    return o;
  }
  const derecha = o => o.x + o.width * o.s;
  /* se escribe la melodia entera una vez: el sitio de cada nota depende de las anteriores */
  const notas = [];
  let reloj = 0, rodillo = 0, cursor = 120, column = null, ultimo = -9, tempo = 100, fin = 0;
  for (const [kind, rotulo, varias, lista] of FRASES) {
    let primera = true;
    for (const [midis, dur, vol, rest] of lista) {
      const acorde = [].concat(midis), t0 = reloj, tv = rodillo;
      if (t0 - ultimo > 0.09) tempo = 75 + 50 * clamp((t0 - ultimo - 0.18) / 1.1, 0, 1);
      ultimo = t0;
      const silencio = fin ? clamp((t0 - fin) * 220, 0, 500) : 0, sonando = [];
      if (!varias) cursor += silencio;
      for (const midi of acorde) {
        const [nombre, alt] = SEMI[midi % 12], r = clamp(Math.floor(midi / 12) - 4, 0, 2), n = PASO[nombre];
        const o = {kind, note: nombre, reg: REG[r], row: nombre + "_" + REG[r], alt, midi, level: vol, wdth: tempo, s: varias ? POLY : 0.68,
          t0, end: t0 + dur, tv, dur, line: LOW - clamp(r * 7 + n, -2, 22) * STEP, seed: n + r, x: cursor, prev: null, rotulo: primera ? rotulo : ""};
        primera = false;
        o.y = o.line - 263 * o.s;
        if (varias) {
          if (column && t0 - column.t < 0.13) o.x = column.x;
          else {
            o.x = column && sonando.length ? column.x + Math.max(584 * POLY + GAP, (t0 - column.t) * SPEED) : cursor + silencio;
            column = {x: o.x, t: t0};
          }
          const room = 526 * POLY + 30, libre = y => y >= 0 && y <= WORLD_H - room && sonando.every(v => Math.abs(v.y - y) >= room);
          if (!libre(o.y)) {
            const up = sonando.every(v => o.midi > v.midi) ? -1 : 1;
            for (let d = 20; d < WORLD_H; d += 20) {
              if (libre(o.y + up * d)) { o.shift = up * d; o.y += o.shift; break; }
              if (libre(o.y - up * d)) { o.shift = -up * d; o.y += o.shift; break; }
            }
          }
        }
        build(o, 0);
        const izquierda = notas.filter(v => v.x < o.x - 1).slice(-8);      /* se une con la anterior de altura mas parecida */
        if (izquierda.length) {
          const col = Math.max(...izquierda.map(v => v.x));
          o.prev = izquierda.filter(v => v.x > col - 1).reduce((a, b) => Math.abs(b.midi - o.midi) < Math.abs(a.midi - o.midi) ? b : a);
        }
        sonando.push(o);
        notas.push(o);
      }
      for (const o of sonando) { o.sig = null; build(o, dur); cursor = Math.max(cursor, derecha(o) + GAP); }
      fin = t0 + dur;
      reloj = fin + rest + 0.06;
      rodillo += dur + Math.min(rest, 0.3) + 0.06;
    }
    reloj += 3.5; rodillo += 0.3;                                 /* silencio largo: empieza otra frase */
  }
  function union(g, a, b) {
    const gap = Math.max(0, b.t0 - a.end);
    if (gap > LINK.cut || b.t0 < a.t0) return;
    const near = clamp((LINK.far - gap) / (LINK.far - LINK.close), 0, 1), keep = LINK.thin + (LINK.waist - LINK.thin) * near * near;
    const x0 = a.x + (a.width - LINK.inset) * a.s, x1 = b.x + LINK.inset * b.s;
    const A = a.outSide.map(v => a.y + v * a.s), B = b.inSide.map(v => b.y + v * b.s);
    const ca = rgb(colors(a.kind, a.note, a.reg)[0]), cb = rgb(colors(b.kind, b.note, b.reg)[0]);
    const steps = Math.max(4, Math.round(Math.abs(x1 - x0) / 26));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, s = t * t * (3 - 2 * t), e = Math.min(1, Math.min(t, 1 - t) * 3), bell = e * e * (3 - 2 * e);
      const mid = (A[0] + A[1]) / 2 + ((B[0] + B[1]) / 2 - (A[0] + A[1]) / 2) * s;
      const full = (A[1] - A[0]) + ((B[1] - B[0]) - (A[1] - A[0])) * s;
      g.fillStyle = "rgb(" + ca.map((v, k) => Math.round(v + (cb[k] - v) * s)).join(",") + ")";
      g.beginPath(); g.arc(x0 + (x1 - x0) * t, mid, Math.max(1, full / 2 * (1 - (1 - keep) * bell)), 0, Math.PI * 2); g.fill();
    }
  }
  function glifo(g, o) {
    const [base, spot] = colors(o.kind, o.note, o.reg), [p, q, tx, r, s, ty] = o.grad, det = p * s - q * r;
    g.fillStyle = base; g.fill(o.path, o.rule);
    g.save(); g.clip(o.path, o.rule);
    g.translate(0, o.top); g.scale(o.width, o.bot - o.top);
    g.transform(s / det, -r / det, -q / det, p / det, (q * ty - s * tx) / det, (r * tx - p * ty) / det);
    const glow = g.createRadialGradient(0.5, 0.5, 0, 0.5, 0.5, 0.5);
    glow.addColorStop(0, spot); glow.addColorStop(0.45, spot + "cc"); glow.addColorStop(1, spot + "00");
    g.fillStyle = glow; g.fillRect(-4, -4, 9, 9);
    g.restore();
  }
  /* el grano y el desenfoque del filtro de lava, como en el lienzo */
  {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const x = c.getContext("2d"), img = x.createImageData(256, 256), n = new Float32Array(65536);
    let s = 4; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < n.length; i++) n[i] = (rnd() + rnd()) / 2;
    for (let y = 0; y < 256; y++) for (let X = 0; X < 256; X++) {
      const v = (n[y * 256 + X] * 2 + n[y * 256 + (X + 1) % 256] + n[((y + 1) % 256) * 256 + X]) / 4, k = (y * 256 + X) * 4;
      img.data[k] = 26; img.data[k + 1] = 26; img.data[k + 2] = 31; img.data[k + 3] = Math.round(0.6 * clamp(0.6 - 1.1 * v, 0, 1) * 255);
    }
    x.putImageData(img, 0, 0);
    document.getElementById("grainTile").setAttribute("href", c.toDataURL("image/png"));
  }
  const DESDE = 1.2, TOTAL = rodillo;                             /* se empieza con las primeras notas ya escritas */
  let escala = 1, ancho = 0, camara = 0, dibujado = "", pedido = false;
  function preparar() {
    const h = cinta.clientHeight;
    ancho = cinta.clientWidth;
    escala = Math.min(h / WORLD_H * 1.5, ancho / 1900);             /* en el movil caben varias notas */
    document.querySelector("#lava feGaussianBlur").setAttribute("stdDeviation", (3.2 * escala / (554 / 2300)).toFixed(2));
    tira.style.height = innerHeight + (TOTAL - DESDE) * 150 + "px";
    dibujado = "";
  }
  function correr() {
    pedido = false;
    const caja = tira.getBoundingClientRect();
    if (caja.bottom < 0 || caja.top > innerHeight) return;
    const p = clamp(-caja.top / Math.max(1, caja.height - innerHeight), 0, 1), T = DESDE + p * (TOTAL - DESDE);
    const vistas = notas.filter(o => o.tv <= T);
    let cabeza = 0;
    for (const o of vistas) { build(o, Math.min(o.dur, T - o.tv)); cabeza = Math.max(cabeza, derecha(o)); }
    const meta = Math.max(0, cabeza - ancho / escala * 0.82);
    camara += (meta - camara) * 0.25;                              /* la camara sigue a la escritura, como en el lienzo */
    if (Math.abs(meta - camara) < 2) camara = meta; else pedir();
    const sig = camara.toFixed(0) + "|" + vistas.length + "|" + vistas.slice(-4).map(o => o.sig).join();
    if (sig === dibujado) return;
    dibujado = sig;
    const [g, w, h, dpr] = lienzo(cinta), [f] = lienzo(fondo);
    const oy = h / 2 - 1100 * escala;
    f.fillStyle = "#070707"; f.font = '600 12px "Plus Jakarta Sans",sans-serif';
    g.setTransform(escala * dpr, 0, 0, escala * dpr, -camara * escala * dpr, oy * dpr);
    for (const o of vistas) {
      if (derecha(o) < camara - 600) continue;
      if (o.prev) union(g, o.prev, o);
      g.save(); g.translate(o.x, o.y); g.scale(o.s, o.s); glifo(g, o); g.restore();
    }
  }
  function pedir() { if (!pedido) { pedido = true; requestAnimationFrame(correr); } }
  addEventListener("scroll", pedir, {passive: true});
  let anchoVisto = 0;
  function todo() {
    if (innerWidth !== anchoVisto) { anchoVisto = innerWidth; escribir(); }
    preparar(); correr();
  }
  addEventListener("resize", todo);
  todo();
  document.fonts.ready.then(() => { escribir(); dibujado = ""; correr(); });
})();
