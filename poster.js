/* ---------- poster de la melodia ----------
   Cuando la persona pulsa «Terminar», sus formas se componen en tres carteles distintos: las notas bajan en el
   tiempo (de arriba abajo), lo grave a la izquierda y lo agudo a la derecha, giradas y fundidas como la lava.
   A la izquierda, una columna clara con el nombre, el numero, el dia, la hora y lo que ha durado. */
const Poster = (() => {
  const W = 1414, H = 2000, COL = 332;                          /* proporcion de un A3 y ancho de la columna */
  const FONT = '"Plus Jakarta Sans", system-ui, sans-serif';
  const PAPER = "#efe8da", INK = "#141214";
  const make = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const blend = (a, b, k) => { const x = rgb(a), y = rgb(b); return "rgb(" + x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(",") + ")"; };
  let song = null, chosen = 0;
  const views = [0, 1, 2].map(i => {
    const b = document.createElement("button"), cv = make(W, H);
    b.type = "button"; b.setAttribute("role", "radio"); b.setAttribute("aria-label", "Composición " + (i + 1));
    b.append(cv); b.onclick = () => pick(i);
    $("posterOptions").append(b);
    return {button: b, cv};
  });
  function pick(i) { chosen = i; views.forEach((v, k) => v.button.setAttribute("aria-checked", k === i)); }

  /* la forma de cada nota, tal como salio: su variante y, si se mantuvo, alargada */
  function shape(o) {
    const [key, long] = (o.sig || rowOf(o.name) + "_original").split("|");
    let loops = figmaPolys(key);
    if (long) {
      const k = Math.min(1.5, (FIGMA_FORMS[rowOf(o.name) + "_original"][0] + +long) / FIGMA_FORMS[key][0]);
      loops = loops.map(l => l.map(([x, y]) => [x * k, y]));
    }
    const base = figmaPolys(rowOf(o.name) + "_original").flat(), xs = base.map(p => p[0]), ys = base.map(p => p[1]);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    const path = new Path2D();
    for (const l of loops) {
      l.forEach(([x, y], i) => { i ? path.lineTo(x, y) : path.moveTo(x, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
      path.closePath();
    }
    return {path, x0, y0, w: x1 - x0, h: y1 - y0, unit: Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))};
  }

  /* las tres composiciones: cuantas notas, cuales, a que tamano y hacia que lado van las agudas */
  const spread = (list, n, shift) => list.length <= n ? list.slice()
    : Array.from({length: n}, (_, i) => list[Math.min(list.length - 1, Math.floor((i + shift) * list.length / n))]);
  const weight = o => ((o.end || o.t0) - o.t0) / 1000 + 1.5 * (o.loud || 0);
  const PLANS = [
    {pick: l => spread(l, 7, 0.5), size: 1.4, mirror: false, jitter: 0.07},
    {pick: l => { const top = new Set([...l].sort((a, b) => weight(b) - weight(a)).slice(0, 5)); return l.filter(o => top.has(o)); }, size: 1.25, mirror: false, jitter: 0.16},
    {pick: l => spread(l, 11, 0.15), size: 1.6, mirror: true, jitter: 0.2}
  ];

  function art(list, plan) {
    const notes = plan.pick(list), n = notes.length;
    const lo = Math.min(...list.map(o => o.midi)), hi = Math.max(...list.map(o => o.midi));
    const step = H * 1.04 / n, size = Math.max(250, Math.min(560, step * plan.size));
    const items = notes.map((o, i) => {
      let pitch = hi > lo ? (o.midi - lo) / (hi - lo) : 0.5;
      if (plan.mirror) pitch = 1 - pitch;
      pitch = Math.max(0, Math.min(1, pitch + (i % 2 ? 1 : -1) * plan.jitter));
      const y = -H * 0.02 + (i + 0.5) * step;
      let x = COL * 0.5 + size * 0.1 + pitch * (W - COL * 0.5 - size * 0.7);   /* parte pasa bajo el cristal */
      if (y - size / 2 < 180) x = Math.min(x, W - 400 - size * 0.4);        /* hueco para «Meloglosía» */
      const s = shape(o), colors = colorsOf(o);
      return {o, s, x, y, size, k: size / s.unit, colors};
    });
    const layer = make(W, H), c = layer.getContext("2d");
    /* uniones: un cuello de gotas de una forma a la siguiente, con el color cambiando por el camino */
    for (let i = 1; i < items.length; i++) {
      const a = items[i - 1], b = items[i], far = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / far, uy = (b.y - a.y) / far;
      const x0 = a.x + ux * a.size * 0.24, y0 = a.y + uy * a.size * 0.24, x1 = b.x - ux * b.size * 0.24, y1 = b.y - uy * b.size * 0.24;
      const steps = Math.max(8, Math.round(far / 14));
      for (let j = 0; j <= steps; j++) {
        const t = j / steps, bell = Math.sin(Math.PI * t);
        c.fillStyle = blend(a.colors[0], b.colors[0], t * t * (3 - 2 * t));
        c.beginPath(); c.arc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, size * (0.2 - 0.085 * bell), 0, Math.PI * 2); c.fill();
      }
    }
    for (const it of items) {
      const {s, o} = it, [base, spot] = it.colors;
      c.save();
      c.translate(it.x, it.y); c.rotate(Math.PI / 2); c.scale(it.k, it.k); c.translate(-(s.x0 + s.w / 2), -(s.y0 + s.h / 2));
      c.fillStyle = base; c.fill(s.path, "evenodd");
      c.clip(s.path, "evenodd");
      const [p, q, tx, r, t, ty] = o.grad, det = p * t - q * r;              /* la mancha, colocada como en la pantalla */
      c.translate(s.x0, s.y0); c.scale(s.w, s.h);
      c.transform(t / det, -r / det, -q / det, p / det, (q * ty - t * tx) / det, (r * tx - p * ty) / det);
      const g = c.createRadialGradient(0.5, 0.5, 0, 0.5, 0.5, 0.5);
      g.addColorStop(0, spot); g.addColorStop(0.45, spot + "cc"); g.addColorStop(1, spot + "00");
      c.fillStyle = g; c.fillRect(-4, -4, 9, 9);
      c.restore();
    }
    const fused = make(W, H), f = fused.getContext("2d");
    f.filter = "url(#fuse)"; f.drawImage(layer, 0, 0); f.filter = "none";
    f.globalCompositeOperation = "source-atop";
    f.fillStyle = f.createPattern(grain(), "repeat"); f.fillRect(0, 0, W, H);
    return fused;
  }

  let tile = null;
  function grain() {
    if (tile) return tile;
    tile = make(300, 300);
    const g = tile.getContext("2d");
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < 300; y += 3) for (let x = 0; x < 300; x += 3) {
      const v = rnd();
      if (v < 0.34) g.fillStyle = "rgba(24,18,14,.17)"; else if (v > 0.86) g.fillStyle = "rgba(255,250,240,.2)"; else continue;
      g.fillRect(x, y, 3, 3);
    }
    return tile;
  }

  function info() {
    const takes = new Map();                                   /* lo que ha sonado en cada tramo, sin las pausas */
    for (const o of song) {
      const t = takes.get(o.take) || [1e15, 0];
      takes.set(o.take, [Math.min(t[0], o.t0), Math.max(t[1], o.end || o.t0)]);
    }
    const secs = Math.max(1, Math.round([...takes.values()].reduce((s, [a, b]) => s + b - a, 0) / 1000));
    const two = n => String(n).padStart(2, "0"), d = new Date(Date.now() - (performance.now() - song[0].t0));
    const month = d.toLocaleDateString("es-ES", {month: "long"});
    return {day: two(d.getDate()), month: month[0].toUpperCase() + month.slice(1) + " de " + d.getFullYear(),
      hour: two(d.getHours()) + ":" + two(d.getMinutes()), time: [secs / 3600, secs / 60 % 60, secs % 60].map(v => two(Math.floor(v))).join(":")};
  }

  function paintPoster(v) {
    const c = v.cv.getContext("2d"), d = info();
    const name = $("posterTitle").value.trim() || "Melodía", num = $("posterNum").value || "1";
    c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
    c.drawImage(v.art, 0, 0);
    /* la columna es de cristal, como los botones: las formas siguen por debajo, apenas desenfocadas */
    c.save();
    c.beginPath(); c.rect(0, 0, COL, H); c.clip();
    c.fillStyle = PAPER; c.fillRect(0, 0, COL, H);
    c.filter = "blur(7px) saturate(1.3)"; c.drawImage(v.art, 0, 0); c.filter = "none";
    const veil = c.createLinearGradient(0, 0, COL, H * 0.25);
    veil.addColorStop(0, "rgba(255,255,255,.46)"); veil.addColorStop(0.55, "rgba(255,255,255,.14)"); veil.addColorStop(1, "rgba(255,255,255,.34)");
    c.fillStyle = veil; c.fillRect(0, 0, COL, H);
    c.strokeStyle = "rgba(255,255,255,.75)"; c.filter = "blur(5px)"; c.lineWidth = 12; c.strokeRect(5, 5, COL - 10, H - 10); c.filter = "none";   /* brillo del canto */
    c.restore();
    c.fillStyle = "rgba(255,255,255,.95)"; c.fillRect(COL - 3, 0, 3, H);
    c.fillStyle = "rgba(20,18,22,.08)"; c.fillRect(COL, 0, 4, H);
    /* textos girados, se leen de arriba abajo */
    c.fillStyle = INK; c.textBaseline = "alphabetic"; c.textAlign = "left";
    const down = (text, y, px = 36) => {
      c.font = "500 " + px + "px " + FONT;
      c.save(); c.translate(80, y); c.rotate(Math.PI / 2); c.fillText(text, 0, 0); c.restore();
      return y + c.measureText(text).width;
    };
    let px = 36;
    const title = name + " nº" + num;
    c.font = "500 " + px + "px " + FONT;
    while (px > 24 && c.measureText(title).width > 600) c.font = "500 " + --px + "px " + FONT;
    let y = Math.max(343, down(title, 62, px) + 80);
    y = Math.max(440, down(d.day, y) + 52);
    y = Math.max(706, down(d.month, y) + 52);
    down(d.hour, y);
    down("Duración", 1578); down(d.time, 1772);
    c.font = "500 40px " + FONT; c.textAlign = "right"; c.fillText("Meloglosía", W - 86, 92); c.textAlign = "left";
  }
  const paintAll = () => views.forEach(paintPoster);

  function open(list) {
    song = list;
    $("posterTitle").value = "Melodía";
    let next = 1;
    try { next = +localStorage.getItem("melodia_num") || 1; } catch (e) {}
    $("posterNum").value = next;
    const d = info();
    $("posterInfo").textContent = "Duración: " + d.time + "\nRecogida: " + d.day + " " + d.month + ", " + d.hour + "\nNotas: " + list.length;
    $("poster").hidden = false;
    pick(0);
    views.forEach((v, i) => { v.art = art(list, PLANS[i]); });
    paintAll();
    document.fonts.load("500 36px " + FONT).then(paintAll);
    $("posterTitle").focus(); $("posterTitle").select();
  }
  const close = () => { $("poster").hidden = true; };
  $("posterTitle").oninput = $("posterNum").oninput = paintAll;
  $("posterClose").onclick = close;
  addEventListener("keydown", e => { if (e.key === "Escape") close(); });
  $("posterSide").onsubmit = e => {
    e.preventDefault();
    const num = +$("posterNum").value || 1;
    const name = ($("posterTitle").value.trim() || "Melodía").replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, "_");
    views[chosen].cv.toBlob(b => download(b, "meloglosia_" + name + "_" + num + ".png"), "image/png");
    try { localStorage.setItem("melodia_num", num + 1); } catch (err) {}
  };
  return {open};
})();
