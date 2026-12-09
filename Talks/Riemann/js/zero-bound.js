/* Linked critical-strip and prime-counting scale illustration. */
(() => {
  const namespace = "http://www.w3.org/2000/svg";
  const slider = document.querySelector("#zeroBoundExponent");
  const value = document.querySelector("#zeroBoundValue");
  const region = document.querySelector("#zeroBoundRegion");
  const leftBoundary = document.querySelector("#zeroBoundLeft");
  const rightBoundary = document.querySelector("#zeroBoundRight");
  const svg = document.querySelector("#zeroBoundPlot");
  const showPrimes = document.querySelector("#zeroBoundShowPrimes");
  const counts = countPrimesUpTo(10_000);
  const x = (n) => 60 + n / 10_000 * 560;
  const y = (n) => 290 - n / 1400 * 245;
  const stripX = (real) => 55 + real * 190;
  const samples = Array.from({ length: 601 }, (_, i) => {
    const n = 2 + 9998 * i / 600;
    return { n, li: logarithmicIntegral(n) };
  });

  function add(name, attributes = {}, text) {
    const node = document.createElementNS(namespace, name);
    for (const [key, attribute] of Object.entries(attributes)) node.setAttribute(key, attribute);
    if (text !== undefined) node.textContent = text;
    svg.append(node);
    return node;
  }

  function path(points) {
    return points.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(2)} ${py.toFixed(2)}`).join(" ");
  }

  for (const tick of [0, 500, 1000]) {
    add("line", { x1: 60, y1: y(tick), x2: 620, y2: y(tick), class: "plot-grid" });
    add("text", { x: 52, y: y(tick) + 5, "text-anchor": "end" }, String(tick));
  }
  add("line", { x1: 60, y1: 45, x2: 60, y2: 290, class: "plot-axis" });
  add("line", { x1: 60, y1: 290, x2: 620, y2: 290, class: "plot-axis" });
  for (const tick of [0, 5000, 10_000]) {
    add("text", { x: x(tick), y: 315, "text-anchor": "middle" }, tick.toLocaleString("en-US"));
  }
  add("text", { x: 620, y: 340, "text-anchor": "end", class: "plot-variable" }, "x");
  const primeLabel = add("text", { x: 60, y: 25, class: "plot-accent" });
  const liLabel = add("text", { x: 155, y: 25, class: "plot-gold" });
  for (const [label, prefix] of [[primeLabel, "π"], [liLabel, "Li"]]) {
    const name = document.createElementNS(namespace, "tspan");
    if (prefix === "π") name.setAttribute("font-style", "italic");
    name.textContent = `${prefix}(`;
    const variable = document.createElementNS(namespace, "tspan");
    variable.setAttribute("font-style", "italic");
    variable.textContent = "x";
    const close = document.createElementNS(namespace, "tspan");
    close.textContent = ")";
    label.append(name, variable, close);
  }
  const correctionLabel = add("text", { x: 265, y: 25, class: "plot-purple" });
  for (const [content, attributes] of [
    ["Li(", {}], ["x", { "font-style": "italic" }], [") − Li(", {}],
    ["x", { "font-style": "italic" }], ["a", { "font-style": "italic", "baseline-shift": "super", "font-size": "70%" }], [")", {}]
  ]) {
    const part = document.createElementNS(namespace, "tspan");
    for (const [key, attribute] of Object.entries(attributes)) part.setAttribute(key, attribute);
    part.textContent = content;
    correctionLabel.append(part);
  }

  const shade = add("path", { fill: "#c8b3f1", opacity: ".18" });
  add("path", {
    d: path(samples.map(({ n, li }) => [x(n), y(li)])),
    class: "plot-line", stroke: "#ffca78", "stroke-width": 3
  });
  const correction = add("path", {
    class: "plot-line", stroke: "#c8b3f1", "stroke-width": 3
  });
  const stairs = [[x(0), y(0)]];
  for (let n = 2; n <= 10_000; n += 1) {
    if (counts[n - 1] !== counts[n - 2]) {
      stairs.push([x(n), y(counts[n - 2])], [x(n), y(counts[n - 1])]);
    }
  }
  stairs.push([x(10_000), y(counts[9999])]);
  const clip = add("clipPath", { id: "zeroBoundStaircaseClip" });
  const clipRect = document.createElementNS(namespace, "rect");
  for (const [key, attribute] of Object.entries({ x: 60, y: 0, width: 0, height: 350 })) {
    clipRect.setAttribute(key, attribute);
  }
  clip.append(clipRect);
  add("path", {
    d: path(stairs), class: "plot-line", stroke: "#8ee3cf", "stroke-width": 2,
    "clip-path": "url(#zeroBoundStaircaseClip)"
  });

  showPrimes.addEventListener("click", () => {
    showPrimes.disabled = true;
    showPrimes.blur();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      clipRect.setAttribute("width", 560);
      return;
    }

    let start;
    function reveal(timestamp) {
      if (start === undefined) start = timestamp;
      const progress = Math.min((timestamp - start) / 3500, 1);
      clipRect.setAttribute("width", 560 * progress);
      if (progress < 1) requestAnimationFrame(reveal);
    }
    requestAnimationFrame(reveal);
  });

  function render() {
    const a = Number(slider.value);
    value.textContent = a.toFixed(3);
    const left = stripX(1 - a);
    const right = stripX(a);
    region.setAttribute("x", left);
    region.setAttribute("width", right - left);
    leftBoundary.setAttribute("x1", left);
    leftBoundary.setAttribute("x2", left);
    rightBoundary.setAttribute("x1", right);
    rightBoundary.setAttribute("x2", right);

    const upper = samples.map(({ n, li }) => [x(n), y(li)]);
    const lower = samples.map(({ n, li }) => [x(n), y(a === 1 ? 0 : li - logarithmicIntegral(n ** a))]);
    correction.setAttribute("d", path(lower));
    shade.setAttribute("d", `${path(upper)} ${path(lower.reverse()).replace(/^M/, "L")} Z`);
  }

  slider.addEventListener("input", render);
  render();
})();
