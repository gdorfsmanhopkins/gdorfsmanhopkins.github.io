/* Map a sampled grid and its analytic continuation under zeta. */
const zetaGrid = (() => {
  const slide = document.querySelector("#zetaGridSlide");
  const svg = slide.querySelector("#zetaGrid");
  const reveals = Array.from(slide.querySelectorAll("[data-reveal]"));
  const replayButton = slide.querySelector("#zetaGridReplay");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const namespace = "http://www.w3.org/2000/svg";
  const origin = { x: 140, y: 220, scale: 95 };
  const plot = { left: 45, right: 845, top: 24, bottom: 416 };
  const boundary = screenPoint({ real: 1, imag: 0 });
  const gridSpacing = .4;
  const gridRealStart = 1.25;
  const gridRealEnd = gridRealStart - 10 * gridSpacing;
  const poleGap = .02;
  const duration = 9_000;
  const extensionDuration = 3_000;
  const sumTerms = 32;
  const lines = [];
  const continuationLines = [];
  let prepared = false;
  let active = false;
  let step = 0;
  let animation = null;
  let frameId = null;
  let elapsed = 0;
  let lastTimestamp = null;

  svg.innerHTML = `
    <defs>
      <clipPath id="zeta-grid-clip"><rect x="${plot.left}" y="${plot.top}" width="${plot.right - plot.left}" height="${plot.bottom - plot.top}" /></clipPath>
    </defs>
    <rect class="grid-domain" x="${boundary.x}" y="${plot.top}" width="${plot.right - boundary.x}" height="${plot.bottom - plot.top}" />
    <g class="grid-context"></g>
    <g class="grid-original" clip-path="url(#zeta-grid-clip)"></g>
    <g class="grid-extension-region" clip-path="url(#zeta-grid-clip)" opacity="0">
      <rect x="${plot.left}" y="${plot.top}" width="${boundary.x - plot.left}" height="${plot.bottom - plot.top}" fill="#c8b3f1" opacity=".06" />
      <g class="grid-extension-lines"></g>
      <g class="grid-continuation"></g>
    </g>
    <line class="grid-axis" x1="${plot.left}" y1="${boundary.y}" x2="${plot.right}" y2="${boundary.y}" />
    <line class="grid-axis" x1="${origin.x}" y1="${plot.top + 1}" x2="${origin.x}" y2="${plot.bottom - 1}" />
    <line class="grid-axis" x1="${boundary.x}" y1="${plot.top + 1}" x2="${boundary.x}" y2="${plot.bottom - 1}" stroke-dasharray="5 6" />
    <text class="grid-label grid-one-label" x="${boundary.x + 5}" y="${boundary.y + 22}">1</text>
    <text class="grid-label" x="${origin.x + 5}" y="${boundary.y + 22}">0</text>
    <text class="grid-label grid-real-label" x="790" y="207">Re(z)</text>
    <text class="grid-label grid-imag-label" x="150" y="39">Im(z)</text>
    <g class="grid-extension-info" opacity="0" aria-hidden="true">
      <line class="grid-axis" x1="${boundary.x}" y1="${plot.top + 1}" x2="${boundary.x}" y2="${plot.bottom - 1}" stroke-dasharray="5 6" />
      <circle cx="${boundary.x}" cy="${boundary.y}" r="8" fill="none" stroke="#f0a8a2" stroke-width="2" />
    </g>
    <g class="grid-image" clip-path="url(#zeta-grid-clip)"></g>
  `;

  function element(name, attributes = {}) {
    const node = document.createElementNS(namespace, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  }

  function screenPoint(value) {
    return { x: origin.x + origin.scale * value.real, y: origin.y - origin.scale * value.imag };
  }

  function sampledPoint(real, imag) {
    return { source: screenPoint({ real, imag }), target: screenPoint(zetaValues.evaluateContinued(real, imag, sumTerms)) };
  }

  function pathAt(points, progress) {
    return points.map(({ source, target }, index) => {
      const x = source.x + (target.x - source.x) * progress;
      const y = source.y + (target.y - source.y) * progress;
      return `${index ? "L" : "M"}${x.toFixed(3)} ${y.toFixed(3)}`;
    }).join(" ");
  }

  function addLine(vertical, fixed, ranges, continuation, sharedBoundary) {
    const points = [];
    for (const [start, end, count] of ranges) {
      for (let i = points.length ? 1 : 0; i <= count; i += 1) {
        const variable = i === count ? end : start + (end - start) * i / count;
        points.push(!vertical && variable === 1 && sharedBoundary
          ? sharedBoundary
          : vertical ? sampledPoint(fixed, variable) : sampledPoint(variable, fixed));
      }
    }
    const initialPath = pathAt(points, 0);
    if (continuation) {
      const image = element("path", {
        d: initialPath, class: `grid-echo ${vertical ? "grid-extension-vertical" : "grid-extension-horizontal"}`
      });
      svg.querySelector(".grid-continuation").append(image);
      continuationLines.push({ points, image });
    } else {
      const ghost = element("path", { d: initialPath, class: "grid-ghost" });
      const image = element("path", {
        d: initialPath, class: `grid-moving ${vertical ? "grid-vertical" : "grid-horizontal"}`
      });
      svg.querySelector(".grid-original").append(ghost);
      svg.querySelector(".grid-image").append(image);
      lines.push({ points, image });
    }
  }

  function prepare() {
    if (prepared) return;
    const context = svg.querySelector(".grid-context");
    for (let i = 1; i <= 5; i += 1) {
      const x = screenPoint({ real: gridRealStart - gridSpacing * i, imag: 0 }).x;
      context.append(element("line", {
        x1: x, y1: plot.top,
        x2: x, y2: plot.bottom,
        class: "grid-ghost"
      }));
    }
    for (let i = -5; i <= 5; i += 1) {
      const y = screenPoint({ real: 0, imag: gridSpacing * i }).y;
      context.append(element("line", {
        x1: plot.left, y1: y,
        x2: boundary.x, y2: y,
        class: "grid-ghost"
      }));
    }
    const extension = svg.querySelector(".grid-extension-lines");
    for (let i = 1; i <= 5; i += 1) {
      const x = screenPoint({ real: gridRealStart - gridSpacing * i, imag: 0 }).x;
      extension.append(element("line", {
        x1: x, y1: plot.top, x2: x, y2: plot.bottom, class: "grid-extension grid-extension-vertical"
      }));
    }
    for (let i = -5; i <= 5; i += 1) {
      const y = screenPoint({ real: 0, imag: gridSpacing * i }).y;
      extension.append(element("line", {
        x1: plot.left, y1: y, x2: boundary.x, y2: y, class: "grid-extension grid-extension-horizontal"
      }));
    }
    const verticalRanges = [[-5.2, -2, 64], [-2, 2, 240], [2, 5.2, 64]];
    for (let i = 0; i <= 20; i += 1) {
      addLine(true, gridRealStart + gridSpacing * i, verticalRanges, false);
    }
    for (let i = 1; i <= 10; i += 1) {
      addLine(true, gridRealStart - gridSpacing * i, verticalRanges, true);
    }
    for (let i = -13; i <= 13; i += 1) {
      const imaginary = gridSpacing * i;
      const sharedBoundary = imaginary === 0 ? null : sampledPoint(1, imaginary);
      const leftEnd = imaginary === 0 ? 1 - poleGap : 1;
      const rightStart = imaginary === 0 ? 1 + poleGap : 1;
      addLine(false, imaginary, [[gridRealEnd, .75, 168], [.75, leftEnd, 48]], true, sharedBoundary);
      addLine(false, imaginary, [[rightStart, gridRealStart, 48], [gridRealStart, 6.25, 240], [6.25, 9.25, 60]], false, sharedBoundary);
    }
    prepared = true;
  }

  let mapProgress = 0;
  let extensionProgress = 0;

  function updateLabels() {
    const both = extensionProgress > 0;
    svg.querySelector(".grid-real-label").textContent = both ? "Re" : mapProgress === 1 ? "Re(ζ(z))" : "Re(z)";
    svg.querySelector(".grid-imag-label").textContent = both ? "Im" : mapProgress === 1 ? "Im(ζ(z))" : "Im(z)";
    svg.setAttribute("aria-label", both
      ? `${mapProgress === 1 ? "Image of grid lines" : "Grid moving"} under the analytically continued zeta function, colored by the side of the input boundary; the input pole at 1 is marked`
      : mapProgress === 1 ? "Image of a sampled grid under zeta, with the original grid faintly visible"
        : "Complex plane with the region Re(z) greater than 1 highlighted");
  }

  function render(progress) {
    mapProgress = progress;
    for (const { points, image } of lines) image.setAttribute("d", pathAt(points, progress));
    updateLabels();
  }

  function renderExtension(progress) {
    extensionProgress = progress;
    svg.querySelector(".grid-extension-region").setAttribute("opacity", progress);
    for (const { points, image } of continuationLines) image.setAttribute("d", pathAt(points, progress));
    svg.querySelector(".grid-extension-info").setAttribute("opacity", progress * .45);
    svg.querySelector(".grid-context").setAttribute("opacity", 1 - progress);
    svg.querySelector(".grid-one-label").setAttribute("opacity", 1 - progress);
    updateLabels();
  }

  function stop() {
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    animation = null;
    lastTimestamp = null;
  }

  function replay() {
    stop();
    elapsed = 0;
    if (step >= 3) renderExtension(1);
    if (reducedMotion.matches) {
      render(1);
    } else {
      animation = "map";
      render(0);
      if (document.visibilityState === "visible") frameId = requestAnimationFrame(tick);
    }
  }

  function tick(timestamp) {
    frameId = null;
    if (!active || document.visibilityState !== "visible") {
      lastTimestamp = null;
      return;
    }
    if (lastTimestamp !== null) elapsed += Math.min(timestamp - lastTimestamp, 100);
    lastTimestamp = timestamp;
    const progress = Math.min(elapsed / (animation === "map" ? duration : extensionDuration), 1);
    const eased = progress * progress * (3 - 2 * progress);
    if (animation === "map") render(eased);
    else renderExtension(eased);
    if (progress === 1) {
      animation = null;
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  function sync() {
    const nextActive = slide.classList.contains("active");
    const nextStep = reveals.filter((reveal) => !reveal.hidden).length;
    if (nextActive === active && nextStep === step) return;
    const forward = active && nextActive && nextStep === step + 1;
    stop();
    active = nextActive;
    step = nextStep;
    if (!active) return;
    prepare();
    if (forward && step === 1) {
      renderExtension(0);
      replay();
    } else if (forward && step === 3) {
      render(1);
      if (reducedMotion.matches) {
        renderExtension(1);
      } else {
        elapsed = 0;
        animation = "extension";
        renderExtension(0);
        if (document.visibilityState === "visible") frameId = requestAnimationFrame(tick);
      }
    } else {
      render(step >= 1 ? 1 : 0);
      renderExtension(step >= 3 ? 1 : 0);
    }
  }

  replayButton.addEventListener("click", replay);

  document.addEventListener("visibilitychange", () => {
    lastTimestamp = null;
    if (document.visibilityState === "visible" && active && animation !== null && frameId === null) {
      frameId = requestAnimationFrame(tick);
    }
  });

  return { sync, isAnimating: () => active && animation !== null };
})();
