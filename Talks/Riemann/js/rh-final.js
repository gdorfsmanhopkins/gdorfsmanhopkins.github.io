/* Synchronized closing graph, using the same Li(x) convention as the earlier plots. */
(() => {
  const slide = document.querySelector("#rhClosingSlide");
  const svg = document.querySelector("#rhFinalPlot");
  const namespace = "http://www.w3.org/2000/svg";
  const maxX = 100_000;
  const left = 80;
  const width = 865;
  const bottom = 300;
  const x = (n) => left + n / maxX * width;
  const y = (n) => bottom - n / 11_000 * 245;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let clipRect;
  let detail;
  const primes = [];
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

  function pointPath(points) {
    return points.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(3)} ${py.toFixed(3)}`).join(" ");
  }

  function mathLabel(xPosition, className, parts) {
    const label = add(svg, "text", { x: xPosition, y: 28, class: className });
    for (const [content, attributes = {}] of parts) add(label, "tspan", attributes, content);
  }

  function prepare() {
    if (clipRect) return;
    for (const tick of [0, 5_000, 10_000]) {
      add(svg, "line", { x1: left, y1: y(tick), x2: left + width, y2: y(tick), class: "plot-grid" });
      add(svg, "text", { x: left - 10, y: y(tick) + 5, "text-anchor": "end" }, tick.toLocaleString("en-US"));
    }
    add(svg, "line", { x1: left, y1: 55, x2: left, y2: bottom, class: "plot-axis" });
    add(svg, "line", { x1: left, y1: bottom, x2: left + width, y2: bottom, class: "plot-axis" });
    for (const tick of [0, 50_000, 100_000]) {
      add(svg, "text", { x: x(tick), y: 328, "text-anchor": "middle" }, tick.toLocaleString("en-US"));
    }
    add(svg, "text", { x: left + width, y: 352, "text-anchor": "end", class: "plot-variable" }, "x");
    mathLabel(100, "plot-gold", [["Li("], ["x", { "font-style": "italic" }], [")"]]);
    mathLabel(245, "plot-purple", [
      ["Li("], ["x", { "font-style": "italic" }], [") − Li(√"],
      ["x", { "font-style": "italic", "text-decoration": "overline" }], [")"]
    ]);
    mathLabel(475, "plot-accent", [["π", { "font-style": "italic" }], ["("], ["x", { "font-style": "italic" }], [")"]]);

    const defs = add(svg, "defs");
    const clip = add(defs, "clipPath", { id: "rhFinalClip" });
    clipRect = add(clip, "rect", { x: left, y: 0, width: 0, height: 360 });
    const curves = add(svg, "g", { "clip-path": "url(#rhFinalClip)" });
    const li = [];
    const lower = [];
    for (let i = 0; i <= 1600; i += 1) {
      const n = 2 + (maxX - 2) * i / 1600;
      const integral = logarithmicIntegral(n);
      li.push([x(n), y(integral)]);
      lower.push([x(n), y(integral - logarithmicIntegral(Math.sqrt(n)))]);
    }
    add(curves, "path", { d: pointPath(li), class: "plot-line", stroke: "#ffca78", "stroke-width": 3 });
    add(curves, "path", { d: pointPath(lower), class: "plot-line", stroke: "#c8b3f1", "stroke-width": 3 });

    preparePrimeNumberLineFlags(maxX);
    const stairs = [[x(0), y(0)]];
    const detailLeft = 160;
    const detailWidth = 250;
    let count = 0;
    for (let n = 2; n <= maxX; n += 1) {
      if (!primeNumberLineFlags[n]) continue;
      primes.push(n);
      stairs.push([x(n), y(count)], [x(n), y(count + 1)]);
      count += 1;
    }
    stairs.push([x(maxX), y(count)]);
    add(curves, "path", { d: pointPath(stairs), class: "plot-line", stroke: "#8ee3cf", "stroke-width": 2 });

    const detailClip = add(defs, "clipPath", { id: "rhFinalDetailClip" });
    add(detailClip, "rect", { x: detailLeft, y: 87, width: detailWidth, height: 92 });
    const panel = add(svg, "g", { id: "rhFinalDetail" });
    add(panel, "rect", { x: 110, y: 53, width: 325, height: 153, rx: 8, fill: "#1a2030", stroke: "#354057" });
    add(panel, "text", { x: 122, y: 73 }, "Detail");
    const ticks = Array.from({ length: 2 }, () => ({
      line: add(panel, "line", { x1: detailLeft, x2: detailLeft + detailWidth, class: "plot-grid" }),
      label: add(panel, "text", { x: detailLeft - 7, "text-anchor": "end" })
    }));
    add(panel, "line", { x1: detailLeft, y1: 87, x2: detailLeft, y2: 179, class: "plot-axis" });
    add(panel, "line", { x1: detailLeft, y1: 179, x2: detailLeft + detailWidth, y2: 179, class: "plot-axis" });
    const startLabel = add(panel, "text", { x: detailLeft, y: 199, "text-anchor": "middle" });
    const endLabel = add(panel, "text", { x: detailLeft + detailWidth, y: 199, "text-anchor": "middle" });
    const detailCurves = add(panel, "g", { "clip-path": "url(#rhFinalDetailClip)" });
    const gold = add(detailCurves, "path", { class: "plot-line", stroke: "#ffca78", "stroke-width": 2 });
    const purple = add(detailCurves, "path", { class: "plot-line", stroke: "#c8b3f1", "stroke-width": 2 });
    const staircase = add(detailCurves, "path", { class: "plot-line", stroke: "#f4f2ec", "stroke-width": 1.5 });
    detail = { ticks, startLabel, endLabel, gold, purple, staircase };
    render(0);
  }

  function render(progress) {
    clipRect.setAttribute("width", width * progress);
    const end = maxX * progress;
    const start = Math.max(0, end - 2_500);
    const high = Math.max(500, (end >= 2 ? logarithmicIntegral(end) : 0) + 60);
    const low = high - 500;
    const detailX = (n) => 160 + (n - start) / (end - start || 1) * 250;
    const detailY = (n) => 179 - (n - low) / 500 * 92;
    detail.startLabel.textContent = Math.floor(start).toLocaleString("en-US");
    detail.endLabel.textContent = Math.floor(end).toLocaleString("en-US");
    const firstTick = Math.ceil(low / 100) * 100;
    detail.ticks.forEach(({ line, label }, i) => {
      const tick = firstTick + i * 400;
      const position = detailY(tick);
      line.setAttribute("y1", position);
      line.setAttribute("y2", position);
      label.setAttribute("y", position + 5);
      label.textContent = tick.toLocaleString("en-US");
    });

    const li = [];
    const lower = [];
    if (end >= 2) {
      const from = Math.max(2, start);
      for (let i = 0; i <= 200; i += 1) {
        const n = from + (end - from) * i / 200;
        const integral = logarithmicIntegral(n);
        li.push([detailX(n), detailY(integral)]);
        lower.push([detailX(n), detailY(integral - logarithmicIntegral(Math.sqrt(n)))]);
      }
    }
    detail.gold.setAttribute("d", pointPath(li));
    detail.purple.setAttribute("d", pointPath(lower));

    let lowIndex = 0;
    let highIndex = primes.length;
    while (lowIndex < highIndex) {
      const middle = Math.floor((lowIndex + highIndex) / 2);
      if (primes[middle] < start) lowIndex = middle + 1;
      else highIndex = middle;
    }
    let count = lowIndex;
    const stairs = [[detailX(start), detailY(count)]];
    while (count < primes.length && primes[count] <= end) {
      const px = detailX(primes[count]);
      stairs.push([px, detailY(count)], [px, detailY(count + 1)]);
      count += 1;
    }
    stairs.push([detailX(end), detailY(count)]);
    detail.staircase.setAttribute("d", pointPath(stairs));
  }

  function tick(timestamp) {
    frameId = null;
    if (!slide.classList.contains("active") || document.visibilityState !== "visible") {
      lastTimestamp = null;
      return;
    }
    if (lastTimestamp !== null) elapsed += Math.min(timestamp - lastTimestamp, 100);
    lastTimestamp = timestamp;
    const progress = Math.min(elapsed / 12_000, 1);
    render(progress);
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
        render(1);
        elapsed = 12_000;
      }
    }
    if (elapsed < 12_000 && document.visibilityState === "visible" && frameId === null) {
      frameId = requestAnimationFrame(tick);
    }
  }

  new MutationObserver(sync).observe(slide, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("visibilitychange", sync);
  sync();
})();
