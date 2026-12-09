/* The final graph reuses the deck's prime counts and logarithmic integral. */
(() => {
  const slide = document.querySelector("#thankYouSlide");
  const svg = document.querySelector("#thankYouPlot");
  const namespace = "http://www.w3.org/2000/svg";
  const maxX = 2_000;
  const left = 60;
  const width = 510;
  const bottom = 290;
  const x = (n) => left + n / maxX * width;
  const y = (n) => bottom - n / 350 * 245;
  const counts = countPrimesUpTo(maxX);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const duration = 12_000;
  let clipRect;
  let elapsed = 0;
  let frameId = null;
  let lastTimestamp = null;
  let started = false;

  function add(parent, name, attributes = {}, text) {
    const node = document.createElementNS(namespace, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    parent.append(node);
    return node;
  }

  function path(points) {
    return points.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(3)} ${py.toFixed(3)}`).join(" ");
  }

  function prepare() {
    if (clipRect) return;
    for (const tick of [0, 100, 200, 300]) {
      add(svg, "line", { x1: left, y1: y(tick), x2: left + width, y2: y(tick), class: "plot-grid" });
      add(svg, "text", { x: left - 10, y: y(tick) + 5, "text-anchor": "end" }, String(tick));
    }
    add(svg, "line", { x1: left, y1: 45, x2: left, y2: bottom, class: "plot-axis" });
    add(svg, "line", { x1: left, y1: bottom, x2: left + width, y2: bottom, class: "plot-axis" });
    for (const tick of [0, 1_000, 2_000]) {
      add(svg, "text", { x: x(tick), y: 318, "text-anchor": "middle" }, tick.toLocaleString("en-US"));
    }

    const defs = add(svg, "defs");
    const clip = add(defs, "clipPath", { id: "thankYouClip" });
    clipRect = add(clip, "rect", { x: left, y: 45, width: 0, height: bottom - 45 });
    const curves = add(svg, "g", { "clip-path": "url(#thankYouClip)" });
    const li = [];
    const correction = [];
    for (let i = 0; i <= 800; i += 1) {
      const n = 2 + (maxX - 2) * i / 800;
      const integral = logarithmicIntegral(n);
      li.push([x(n), y(integral)]);
      correction.push([x(n), y(integral - logarithmicIntegral(Math.sqrt(n)))]);
    }
    add(curves, "path", { d: path(li), class: "plot-line", stroke: "#ffca78", "stroke-width": 3 });
    add(curves, "path", { d: path(correction), class: "plot-line", stroke: "#c8b3f1", "stroke-width": 3 });
    const stairs = [[x(0), y(0)]];
    for (let n = 2; n <= maxX; n += 1) {
      if (counts[n - 1] !== counts[n - 2]) {
        stairs.push([x(n), y(counts[n - 2])], [x(n), y(counts[n - 1])]);
      }
    }
    stairs.push([x(maxX), y(counts[maxX - 1])]);
    add(curves, "path", { d: path(stairs), class: "plot-line", stroke: "#8ee3cf", "stroke-width": 2 });
  }

  function tick(timestamp) {
    frameId = null;
    if (!slide.classList.contains("active") || document.visibilityState !== "visible") {
      lastTimestamp = null;
      return;
    }
    if (lastTimestamp !== null) elapsed += Math.min(timestamp - lastTimestamp, 100);
    lastTimestamp = timestamp;
    const progress = Math.min(elapsed / duration, 1);
    clipRect.setAttribute("width", width * progress);
    if (progress < 1) frameId = requestAnimationFrame(tick);
  }

  function sync() {
    if (!slide.classList.contains("active")) {
      if (frameId !== null) cancelAnimationFrame(frameId);
      frameId = null;
      lastTimestamp = null;
      return;
    }
    prepare();
    if (!started) {
      started = true;
      if (reducedMotion.matches) {
        clipRect.setAttribute("width", width);
        elapsed = duration;
      }
    }
    if (elapsed < duration && document.visibilityState === "visible" && frameId === null) {
      frameId = requestAnimationFrame(tick);
    }
  }

  new MutationObserver(sync).observe(slide, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("visibilitychange", sync);
  sync();
})();
