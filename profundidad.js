/* Profundidad al bajar: lo que entra por abajo viene hacia delante; lo que sale por arriba se queda detras,
   mas pequeno y difuminado. */
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const escena = document.querySelector(".escena"), capitulos = document.querySelector(".capitulos");
  const parts = [...document.querySelectorAll(".colores>.rotulo, .colores>h2, .muestra, .sinopsis>.rotulo, .sinopsis>.entrada, .reglas>div, .glifos>header, .teoria, .escala>h3, .escala>.fila-glifos, .escala>.peso-titulo, .fin>*")];
  const clamp = t => Math.max(0, Math.min(1, t));
  const last = new Map();
  function put(el, scale, opacity, blur) {
    const sig = scale.toFixed(3) + opacity.toFixed(2) + blur.toFixed(1);
    if (last.get(el) === sig) return;
    last.set(el, sig);
    el.style.transform = scale > .999 ? "" : `scale(${scale.toFixed(3)})`;
    el.style.opacity = opacity > .99 ? "" : opacity.toFixed(2);
    el.style.filter = blur < .2 ? "" : `blur(${blur.toFixed(1)}px)`;
  }
  let waiting = false;
  function update() {
    waiting = false;
    const vh = innerHeight, line = capitulos.getBoundingClientRect().height + 62;      /* bajo las barras fijas */
    const end = scrollY >= document.documentElement.scrollHeight - vh - 2;
    const boxes = parts.map(el => el.getBoundingClientRect());                        /* primero medir, despues pintar */
    parts.forEach((el, i) => {
      const center = (boxes[i].top + boxes[i].bottom) / 2, half = el.offsetHeight / 2, top = center - half, bottom = center + half;
      if (top > vh + 200 || bottom < -200) return;
      const come = end ? 1 : clamp((vh - top) / Math.min(vh * .32, el.offsetHeight + 90));
      const go = clamp((line + 100 - bottom) / 160);
      const soft = come * come * (3 - 2 * come);
      put(el, .8 + .2 * soft - .2 * go, (.2 + .8 * soft) * (1 - .75 * go), 10 * go);
    });
    const go = clamp(1 - escena.getBoundingClientRect().bottom / vh);                  /* la portada tambien se va al fondo */
    put(escena, 1 - .16 * go, 1 - .6 * go, 12 * go);
  }
  const ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(update); } };
  addEventListener("scroll", ask, {passive: true});
  addEventListener("resize", ask);
  for (const tab of document.querySelectorAll(".registros")) tab.addEventListener("click", ask);
  ask();
})();
