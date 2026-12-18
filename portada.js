/* Portada: al bajar cambian la forma y el color. Tres glifos de Meloglosia (alegre, triste y tension), cada uno
   moviendose por los ejes de FontLab; entre uno y otro el contorno se funde. El ultimo crece como una mancha de
   tinta hasta llenar la pantalla y aparece el lema. */
(() => {
  const box = document.querySelector(".portada"), escena = box.querySelector(".escena"), cv = document.getElementById("tinta"), g = cv.getContext("2d");
  const lema = box.querySelector(".lema"), baja = box.querySelector(".bajar"), barra = baja.querySelector("b"), cual = box.querySelector(".esquina.cual");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const over = document.createElement("canvas"), o = over.getContext("2d");
  const PARTS = [                                               /* glifo, caracter y recorrido por los ejes */
    {note: "DO", reg: "grave", kind: "alegre", text: "Alegre · escala mayor", from: {}, to: {wght: 900, EXPN: 850}},
    {note: "MI", reg: "grave", kind: "triste", text: "Triste · escala menor", from: {wdth: 125, ALTR: 900}, to: {wdth: 80, ALTR: 150}},
    {note: "LA", reg: "grave", kind: "tensa", text: "Tensión · notas ásperas", from: {EXPN: 850, wght: 700}, to: {}}
  ];
  const HOLD = [[0, .17], [.27, .42], [.52, .66]], N = 200;
  const clamp = t => Math.max(0, Math.min(1, t));
  const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const area = l => l.reduce((s, [x, y], i) => { const [u, v] = l[(i + 1) % l.length]; return s + x * v - u * y; }, 0) / 2;

  function look(part, t, time, breathe) {                      /* forma y color de un tramo en el punto t */
    const loc = {};
    for (const [tag, , def] of FL_AXES) loc[tag] = mix(part.from[tag] ?? def, part.to[tag] ?? def, smooth(t));
    if (breathe && !still) loc.wght += 140 * Math.sin(time / 900);
    const name = part.note + "_" + part.reg, [base, spot] = colors(part.kind, part.note, part.reg);
    const all = variable(name, loc).sort((a, b) => Math.abs(area(b)) - Math.abs(area(a))), outer = area(all[0]);
    const holes = all.slice(1).filter(l => Math.abs(area(l)) > Math.abs(outer) * .004);   /* sin motas */
    return {loops: [all[0], ...holes], base, spot, matrix: FIGMA_FORMS[name + "_original"][4], text: part.text};
  }
  function resample(l, sign) {                                 /* N puntos repartidos por el contorno, en el sentido pedido */
    if (Math.sign(area(l)) !== sign) l = l.slice().reverse();
    const len = l.map((p, i) => { const q = l[(i + 1) % l.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); }), total = len.reduce((a, b) => a + b, 0);
    const out = [];
    for (let k = 0, i = 0, run = 0; k < N; k++) {
      const s = total * k / N;
      while (run + len[i] < s && i < l.length - 1) run += len[i++];
      const p = l[i], q = l[(i + 1) % l.length], u = len[i] ? (s - run) / len[i] : 0;
      out.push([mix(p[0], q[0], u), mix(p[1], q[1], u)]);
    }
    return out;
  }
  function between(a, b, t) {                                  /* funde dos contornos buscando el mejor punto de partida */
    let best = 0, cost = Infinity;
    for (let s = 0; s < N; s++) {
      let c = 0;
      for (let i = 0; i < N && c < cost; i += 4) c += (a[i][0] - b[(i + s) % N][0]) ** 2 + (a[i][1] - b[(i + s) % N][1]) ** 2;
      if (c < cost) { cost = c; best = s; }
    }
    return a.map((p, i) => [mix(p[0], b[(i + best) % N][0], t), mix(p[1], b[(i + best) % N][1], t)]);
  }
  const shrunk = l => { const [x0, y0, x1, y1] = bounds([l]), c = [(x0 + x1) / 2, (y0 + y1) / 2]; return l.map(() => c); };
  function fuse(A, B, t) {
    const sign = Math.sign(area(A.loops[0])), loops = [];
    for (let i = 0; i < Math.max(A.loops.length, B.loops.length); i++) {
      const way = i ? -sign : sign;                            /* los huecos giran al reves que el borde */
      const a = A.loops[i] && resample(A.loops[i], way), b = B.loops[i] && resample(B.loops[i], way);
      loops.push(between(a || shrunk(b), b || shrunk(a), t));
    }
    return {loops, base: A.base, spot: A.spot, matrix: A.matrix, next: B, wipe: t,           /* los colores no se mezclan */
      text: t < .5 ? A.text : B.text};
  }
  function at(p, time) {
    for (let i = 0; i < PARTS.length; i++) {
      const [a, b] = HOLD[i];
      if (p <= b || i === PARTS.length - 1) return look(PARTS[i], (p - a) / (b - a), time, i === 0 && p < .01);
      if (p < HOLD[i + 1][0]) return fuse(look(PARTS[i], 1), look(PARTS[i + 1], 0), smooth((p - b) / (HOLD[i + 1][0] - b)));
    }
  }
  /* el fondo de la frase: los dos colores del ultimo glifo, como los lleva el (color base y mancha), con su grano */
  const ULTIMO = PARTS[PARTS.length - 1];
  const MANCHAS = [[.1, .9, .7], [.92, .1, .6]];               /* donde cae la mancha: lejos del texto */
  function fondo(g) {                                          /* lo pinta entero en el lienzo auxiliar */
    const W = cv.width, H = cv.height, far = Math.max(W, H), [base, spot] = colors(ULTIMO.kind, ULTIMO.note, ULTIMO.reg);
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    for (const [x, y, r] of MANCHAS) {
      const glow = g.createRadialGradient(x * W, y * H, 0, x * W, y * H, r * far);
      glow.addColorStop(0, spot); glow.addColorStop(.45, spot + "cc"); glow.addColorStop(1, spot + "00");
      g.fillStyle = glow; g.fillRect(0, 0, W, H);
    }
    g.fillStyle = g.createPattern(grain, "repeat"); g.fillRect(0, 0, W, H);
  }
  {                                                            /* los creditos del final llevan ese mismo fondo */
    const [base, spot] = colors(ULTIMO.kind, ULTIMO.note, ULTIMO.reg);
    document.querySelector(".fin").style.background = [`url(${grain.toDataURL()})`,
      ...MANCHAS.map(([x, y, r]) => `radial-gradient(circle ${r * 100}vmax at ${x * 100}% ${y * 100}%, ${spot} 0, ${spot}cc 45%, ${spot}00 100%)`).reverse()].join() + " " + base;
  }
  /* junto a la informacion: las mismas formas, pequenas, cambiando solas y despacio (no dependen del scroll) */
  const vivo = document.querySelector(".vivo"), v = vivo.getContext("2d"), capa = document.createElement("canvas"), c2 = capa.getContext("2d");
  const QUIETA = 6000, FUNDE = 4500, VUELTA = QUIETA + FUNDE;
  function viva(time) {
    requestAnimationFrame(viva);
    const r = vivo.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    if (r.bottom < 0 || r.top > innerHeight || !r.width || document.getElementById("ficha").open) return;
    const W = Math.round(vivo.clientWidth * dpr), H = Math.round(vivo.clientHeight * dpr);
    if (vivo.width !== W || vivo.height !== H) { vivo.width = W; vivo.height = H; }
    const now = still ? 0 : time % (VUELTA * PARTS.length), i = Math.floor(now / VUELTA), t = now - i * VUELTA;
    const f = t < QUIETA ? look(PARTS[i], smooth(t / QUIETA), 0) : fuse(look(PARTS[i], 1), look(PARTS[(i + 1) % PARTS.length], 0), smooth((t - QUIETA) / FUNDE));
    const [x0, y0, x1, y1] = bounds(f.loops), k = Math.min(W * .86 / (x1 - x0), H * .86 / (y1 - y0));
    const draw = (ctx, c) => { ctx.setTransform(k, 0, 0, k, W / 2, H / 2); paint(ctx, f.loops, c.matrix, c.base, c.spot, "nonzero"); };
    v.setTransform(1, 0, 0, 1, 0, 0); v.clearRect(0, 0, W, H);
    draw(v, f);
    if (f.next) {                                              /* el color siguiente entra poco a poco */
      capa.width = W; capa.height = H; draw(c2, f.next);
      v.setTransform(1, 0, 0, 1, 0, 0); v.globalCompositeOperation = "source-atop"; v.globalAlpha = f.wipe; v.drawImage(capa, 0, 0); v.globalAlpha = 1;
    }
    v.setTransform(1, 0, 0, 1, 0, 0); v.globalCompositeOperation = "source-atop";
    v.fillStyle = v.createPattern(grain, "repeat"); v.fillRect(0, 0, W, H);
    v.globalCompositeOperation = "source-over";
  }
  requestAnimationFrame(viva);
  document.querySelectorAll(".reglas>div").forEach((card, i) => {   /* cada tarjeta se enciende con los colores de un glifo */
    const [kind, note] = [["alegre", "DO"], ["triste", "MI"], ["tensa", "LA"], ["alegre", "SOL"], ["triste", "DO"]][i % 5];
    const [base, spot] = colors(kind, note, "grave");
    card.style.setProperty("--c1", base); card.style.setProperty("--c2", spot);
  });
  let drawn = "";
  function frame(time) {
    requestAnimationFrame(frame);
    const r = box.getBoundingClientRect(), w = cv.clientWidth, h = cv.clientHeight;
    document.body.classList.toggle("dentro", r.bottom <= innerHeight * .35);
    if (r.bottom < 0) return;
    const p = clamp(-r.top / (r.height - h));
    const sig = [p.toFixed(4), w, h, p < .01 && !still ? Math.round(time / 30) : 0].join();
    if (sig === drawn) return;
    drawn = sig;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const f = at(p, time), grow = smooth((p - .68) / .16), ink = smooth((p - .68) / .1);
    const [x0, y0, x1, y1] = bounds(f.loops);
    const k = Math.min(w * .66 / (x1 - x0), h * .52 / (y1 - y0)) * Math.pow(14, grow);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cv.width, cv.height);
    const paintOn = (ctx, c) => {
      ctx.setTransform(dpr * k, 0, 0, dpr * k, cv.width / 2, cv.height / 2);
      paint(ctx, f.loops, c.matrix, c.base, c.spot, "nonzero");
    };
    paintOn(g, f);
    if (f.next) {                                              /* el color siguiente se extiende dentro del glifo, con el borde difuminado */
      over.width = cv.width; over.height = cv.height;
      paintOn(o, f.next);
      const far = Math.hypot(x1 - x0, y1 - y0) / 2 * k * dpr, edge = f.wipe * far * 1.6;
      const veil = o.createRadialGradient(cv.width / 2, cv.height / 2, Math.max(0, edge - far * .6), cv.width / 2, cv.height / 2, edge + 1);
      veil.addColorStop(0, "#000"); veil.addColorStop(1, "#0000");
      o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = "destination-in";
      o.fillStyle = veil; o.fillRect(0, 0, cv.width, cv.height); o.globalCompositeOperation = "source-over";
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-atop";
      g.drawImage(over, 0, 0); g.globalCompositeOperation = "source-over";
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-atop"; g.globalAlpha = 1 - ink;
    g.fillStyle = g.createPattern(grain, "repeat"); g.fillRect(0, 0, cv.width, cv.height);
    g.globalCompositeOperation = "source-over";
    if (p > .66) {                                             /* el fondo entra por detras mientras el glifo crece, */
      over.width = cv.width; over.height = cv.height; fondo(o);   /* sin dejar huecos grises, y luego lo cubre */
      g.globalCompositeOperation = "destination-over"; g.globalAlpha = smooth((p - .67) / .07); g.drawImage(over, 0, 0);
      g.globalCompositeOperation = "source-over"; g.globalAlpha = smooth((p - .73) / .11); g.drawImage(over, 0, 0);
      g.globalAlpha = 1;
    }
    const show = smooth((p - .85) / .1);
    lema.style.opacity = show; lema.style.transform = `translateY(${(1 - show) * 40}px)`;
    cual.textContent = f.text; cual.style.opacity = 1 - ink;
    baja.style.opacity = p > .92 ? 0 : 1; baja.style.pointerEvents = p > .92 ? "none" : "";
    barra.style.width = 8 + 92 * clamp(p / .92) + "%";
  }
  baja.onclick = () => scrollBy({top: innerHeight * .9, behavior: "smooth"});   /* tambien se puede pulsar */
  requestAnimationFrame(frame);
})();
