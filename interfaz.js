/* Interfaz del diseño de Figma: desplegable de instrumento, boton reproducir/pausa, y mas opciones.
   Usa los mismos elementos que app.js (instr, mic, file, stop, clear...), asi que la logica no cambia. */
(function () {
  const $ = id => document.getElementById(id);

  /* ---- instrumento: lista de pastillas ---- */
  const list = $("instrList"), btn = $("instrBtn");
  const short = t => t.replace(/\s*\/\s*/g, "/").replace(/^Piano\/teclado$/, "Piano").replace(/^Saxo\/trompeta\/clarinete$/, "Saxo/Clarinete");
  for (const o of $("instr").options) {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.key = o.value; b.textContent = short(o.textContent); b.setAttribute("role", "option");
    b.onclick = () => { $("instr").value = o.value; $("instr").onchange(); mark(); close(); };
    list.append(b);
  }
  const mark = () => list.querySelectorAll("button").forEach(b => b.classList.toggle("sel", b.dataset.key === $("instr").value));
  const close = () => { list.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); };
  btn.onclick = e => { e.stopPropagation(); closeMore(); mark(); const open = list.classList.toggle("open"); btn.setAttribute("aria-expanded", open); };
  document.addEventListener("click", e => { if (!list.contains(e.target)) close(); if (!$("more").contains(e.target) && e.target !== $("moreBtn")) closeMore(); });

  /* ---- reproducir / pausa ---- */
  /* El icono es un solo dibujo que se transforma: el triangulo se parte en dos mitades liquidas que
     giran y se estiran hasta ser las dos barras de la pausa (y al reves). La pausa es simetrica al girar
     180 grados, asi que el giro siempre sigue hacia delante. */
  const SHAPES = [
    ["M9 4.5c0-2 2.2-3.1 3.8-2L18 6.1V25.9L12.8 29.5c-1.6 1.1-3.8 0-3.8-2z", "M4 7a5 5 0 0 1 10 0V25a5 5 0 0 1-10 0z"],
    ["M17.6 5.8L28.5 13.3c2 1.4 2 4 0 5.4L17.6 26.2z", "M18 7a5 5 0 0 1 10 0V25a5 5 0 0 1-10 0z"]
  ];
  /* huecos [x, y, ancho, alto] y punto [x, y, radio]: en play -> en pausa */
  const HOLES = [[[13.1, 12.6, 6.8, 6.8], [7.6, 6.5, 2.8, 11]], [[13.1, 12.6, 6.8, 6.8], [21.6, 14.5, 2.8, 11]]];
  const DOT = [[4, 16, 2.6], [9, 16, 0]];
  function morphIcon(button) {
    button.innerHTML = '<svg class="ppicon" width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">'
      + '<filter id="ppGoo" filterUnits="userSpaceOnUse" x="-10" y="-10" width="52" height="52" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.3"/><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8"/></filter>'
      + '<mask id="ppHoles" maskUnits="userSpaceOnUse" x="-10" y="-10" width="52" height="52"><rect x="-10" y="-10" width="52" height="52" fill="#fff"/><rect fill="#000"/><rect fill="#000"/></mask>'
      + '<g><g mask="url(#ppHoles)" fill="#1c1a1f"><path/><path/><circle/></g></g></svg>';
    const svg = button.firstChild, goo = svg.querySelector("g"), paths = svg.querySelectorAll("path"),
          holes = svg.querySelectorAll("mask rect:not(:first-child)"), dot = svg.querySelector("circle");
    /* cada silueta se muestrea en los mismos puntos para poder interpolarlas */
    const N = 72, probe = document.createElementNS("http://www.w3.org/2000/svg", "path");
    svg.appendChild(probe);
    const sample = d => { probe.setAttribute("d", d); const L = probe.getTotalLength();
      return Array.from({length: N}, (_, i) => { const p = probe.getPointAtLength(L * i / N); return [p.x, p.y]; }); };
    const pts = SHAPES.map(s => s.map(sample));
    probe.remove();
    const mix = (a, b, k) => a + (b - a) * k;
    const spring = x => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };  /* se pasa un poco y vuelve */
    const clamp = x => Math.max(0, Math.min(1, x));
    function draw(from, to, x) {
      const moving = x < 1;
      /* la segunda mitad sale un instante despues que la primera */
      const k = [0, 1].map(i => mix(from, to, spring(clamp((x - i * 0.14) / 0.86))));
      paths.forEach((el, i) => el.setAttribute("d", "M" + pts[i][0].map((p, n) =>
        mix(p[0], pts[i][1][n][0], k[i]).toFixed(2) + " " + mix(p[1], pts[i][1][n][1], k[i]).toFixed(2)).join("L") + "Z"));
      holes.forEach((el, i) => { const [a, b] = HOLES[i], v = a.map((n, m) => Math.max(0, mix(n, b[m], k[i])));
        el.setAttribute("x", v[0]); el.setAttribute("y", v[1]); el.setAttribute("width", v[2]); el.setAttribute("height", v[3]);
        el.setAttribute("rx", Math.min(v[2], v[3]) / 2); });
      dot.setAttribute("cx", mix(DOT[0][0], DOT[1][0], k[0])); dot.setAttribute("cy", DOT[0][1]);
      dot.setAttribute("r", Math.max(0, mix(DOT[0][2], DOT[1][2], clamp(k[0]))));
      const e = x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, wave = Math.sin(Math.PI * x);
      const turn = moving ? (to ? 0 : 180) + 180 * e : 0;
      goo.setAttribute("transform", "translate(16 16) rotate(" + turn + ") scale(" + (1 + 0.28 * wave) + " " + (1 - 0.18 * wave) + ") translate(-16 -16)");
      moving ? goo.setAttribute("filter", "url(#ppGoo)") : goo.removeAttribute("filter");
    }
    let state = null, raf = 0;
    return on => {
      const to = on ? 1 : 0, from = state;
      state = to; cancelAnimationFrame(raf);
      if (from === null || matchMedia("(prefers-reduced-motion: reduce)").matches) return draw(to, to, 1);
      const t0 = performance.now(), step = now => { const x = clamp((now - t0) / 620); draw(from, to, x); if (x < 1) raf = requestAnimationFrame(step); };
      step(t0);
      button.animate([{transform: "scale(1)"}, {transform: "scale(.86)", offset: .2}, {transform: "scale(1.14)", offset: .55}, {transform: "scale(.97)", offset: .8}, {transform: "scale(1)"}], {duration: 620, easing: "ease-out"});
    };
  }

  const pp = $("pp");
  let last = null, shown = null;
  const setIcon = morphIcon(pp);
  $("mic").addEventListener("click", () => { last = "mic"; });
  $("file").addEventListener("change", e => { if (e.target.files[0]) last = e.target.files[0]; });
  pp.onclick = () => {
    if (running) { $("stop").click(); return; }      /* «Parar» de app.js, oculto: pausa */
    if (last && last !== "mic") playFile(last); else $("mic").click();
  };
  function refresh() {
    const on = !!running;
    if (on !== shown) { shown = on; setIcon(on); pp.setAttribute("aria-label", on ? "Pausa" : "Reproducir"); }
    mark();
  }
  setInterval(refresh, 150); refresh();

  /* ---- tamaño: el diseño es de 1728 px de ancho; en pantallas mas estrechas se reduce todo en proporcion
     (los margenes y la fila de botones quedan como en el prototipo). Por debajo de 1280 px los botones se reordenan en filas. ---- */
  function fit() {
    const w = window.innerWidth, s = w >= 1280 && w < 1728 ? w / 1728 : 1;
    document.documentElement.style.setProperty("--s", s);
  }
  window.addEventListener("resize", fit); fit();
  /* texto de ayuda: en el movil las notas caen de arriba hacia abajo */
  const hint = $("hint"), hintText = hint.innerHTML;
  function hintDir() { hint.innerHTML = window.innerWidth <= 700 ? hintText.replace("de izquierda a derecha", "de arriba hacia abajo") : hintText; }
  window.addEventListener("resize", hintDir); hintDir();

  /* ---- mas opciones ---- */
  const more = $("more");
  function closeMore() { more.classList.remove("open"); $("moreBtn").setAttribute("aria-expanded", "false"); }
  $("moreBtn").onclick = e => { e.stopPropagation(); close(); const open = more.classList.toggle("open"); $("moreBtn").setAttribute("aria-expanded", open); };
  more.addEventListener("click", e => { if (e.target.closest(".row button")) closeMore(); });

  /* mapa de la lente: 0,5 = sin desplazamiento; en los bordes empuja el contenido hacia fuera, como un cristal grueso */
  (function () {
    const N = 128, c = document.createElement("canvas"); c.width = c.height = N;
    const x = c.getContext("2d"), img = x.createImageData(N, N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u = (i + .5) / N * 2 - 1, v = (j + .5) / N * 2 - 1, k = (j * N + i) * 4;
      const f = t => Math.sign(t) * Math.pow(Math.abs(t), 4);
      img.data[k] = 128 + 127 * f(u); img.data[k + 1] = 128 + 127 * f(v); img.data[k + 2] = 128; img.data[k + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    $("lensMap").setAttribute("href", c.toDataURL("image/png"));
  })();

  /* grano del efecto de lava: se dibuja una sola vez como baldosa (antes se recalculaba en cada cuadro) */
  (function () {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const x = c.getContext("2d"), img = x.createImageData(256, 256);
    let s = 4; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    const n = new Float32Array(256 * 256); for (let i = 0; i < n.length; i++) n[i] = (rnd() + rnd()) / 2;
    for (let y = 0; y < 256; y++) for (let X = 0; X < 256; X++) {
      const v = (n[y * 256 + X] * 2 + n[y * 256 + (X + 1) % 256] + n[((y + 1) % 256) * 256 + X]) / 4;
      const a = 0.6 * Math.max(0, Math.min(1, 0.6 - 1.1 * v)), k = (y * 256 + X) * 4;
      img.data[k] = 26; img.data[k + 1] = 26; img.data[k + 2] = 31; img.data[k + 3] = Math.round(a * 255);
    }
    x.putImageData(img, 0, 0);
    $("grainTile").setAttribute("href", c.toDataURL("image/png"));
  })();
})();
