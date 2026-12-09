/* Presenter-controlled partial sums for real and complex zeta inputs. */
const complexZeta = (() => {
  const slide = document.querySelector("#complexZetaSlide");
  const visual = slide.querySelector(".complex-zeta-visual");
  const equation = slide.querySelector(".complex-zeta-equation");
  const svg = slide.querySelector("#complexZetaPlane");
  const reveals = slide.querySelector("#complexZetaReveals");
  const realTerms = 6;
  const complexTerms = 12;
  const stepCount = 4;
  const origin = { x: 220, y: 305, scale: 130 };
  const detail = { x: 600, y: 90, width: 260, height: 210, scale: 450 };
  const svgNamespace = "http://www.w3.org/2000/svg";
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  for (let i = 0; i < stepCount; i += 1) {
    const reveal = document.createElement("span");
    reveal.setAttribute("data-reveal", "");
    reveal.hidden = true;
    reveals.append(reveal);
  }

  svg.innerHTML = `
    <line class="plane-line" x1="50" y1="305" x2="850" y2="305" />
    <g class="real-ticks"></g>
    <g class="complex-axis">
      <line class="plane-line" x1="220" y1="25" x2="220" y2="390" />
      <text class="plane-label" x="231" y="38">Im(z)</text>
      <text class="plane-label" x="810" y="294">Re(z)</text>
    </g>
    <g class="complex-input">
      <circle r="7" fill="#8ee3cf" />
      <text class="plane-math input-label" x="12" y="-12"></text>
    </g>
    <g class="complex-output"></g>
  `;

  function element(name, attributes = {}) {
    const node = document.createElementNS(svgNamespace, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  }

  function text(parent, x, y, content, className) {
    const node = element("text", { x, y, class: className });
    node.textContent = content;
    parent.append(node);
  }

  const ticks = svg.querySelector(".real-ticks");
  for (let n = -1; n <= 4; n += 1) {
    const x = origin.x + origin.scale * n;
    ticks.append(element("line", { x1: x, y1: 299, x2: x, y2: 311, class: "plane-line" }));
    text(ticks, x, 330, String(n), "plane-label");
  }

  function point(sum, view) {
    return { x: view.x + sum.real * view.scale, y: view.y - sum.imag * view.scale };
  }

  function partialSums(realPart, imaginaryPart, count) {
    const sums = [{ real: 0, imag: 0 }];
    for (let n = 1; n <= count; n += 1) {
      const previous = sums[n - 1];
      const next = zetaValues.term(n, realPart, imaginaryPart);
      sums.push({ real: previous.real + next.real, imag: previous.imag + next.imag });
    }
    return sums;
  }

  const realSums = partialSums(2, 0, 10_000);
  const complexSums = partialSums(2, 2, 10_000);
  const detailView = { x: detail.x - 315, y: detail.y + 22.5, scale: detail.scale };

  function detailViewFor(sums) {
    const points = sums.slice(1);
    const minReal = Math.min(...points.map((sum) => sum.real));
    const maxReal = Math.max(...points.map((sum) => sum.real));
    const minImag = Math.min(...points.map((sum) => sum.imag));
    const maxImag = Math.max(...points.map((sum) => sum.imag));
    const scale = Math.min(detail.scale, (detail.width - 30) / (maxReal - minReal),
      (detail.height - 30) / (maxImag - minImag));
    return {
      x: detail.x + detail.width / 2 - (minReal + maxReal) * scale / 2,
      y: detail.y + detail.height / 2 + (minImag + maxImag) * scale / 2,
      scale
    };
  }

  function arrow(parent, from, to, view, animate) {
    const a = point(from, view);
    const b = point(to, view);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    const head = Math.min(7, length * 0.6);
    const ux = dx / length;
    const uy = dy / length;
    const group = element("g");
    const line = element("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: "vector" });
    const tip = element("path", {
      d: `M ${b.x - head * ux - head * .45 * uy} ${b.y - head * uy + head * .45 * ux} L ${b.x} ${b.y} L ${b.x - head * ux + head * .45 * uy} ${b.y - head * uy - head * .45 * ux}`,
      class: "vector"
    });
    group.append(line, tip);
    parent.append(group);
    if (animate && !reducedMotion.matches) {
      line.animate([{ strokeDasharray: length, strokeDashoffset: length }, { strokeDasharray: length, strokeDashoffset: 0 }], { duration: 500, easing: "ease-out" });
      tip.animate([{ opacity: 0, offset: 0 }, { opacity: 0, offset: .7 }, { opacity: 1, offset: 1 }], { duration: 500 });
    }
  }

  function tail(parent, sums, start, view, animate) {
    const points = sums.slice(start).map((sum) => {
      const p = point(sum, view);
      return `${p.x.toFixed(2)},${p.y.toFixed(2)}`;
    }).join(" ");
    const line = element("polyline", { points, class: "tail" });
    parent.append(line);
    if (animate && !reducedMotion.matches) {
      const length = line.getTotalLength();
      line.animate([{ strokeDasharray: length, strokeDashoffset: length }, { strokeDasharray: length, strokeDashoffset: 0 }],
        { duration: 700, easing: "ease-out" });
    }
  }

  function formatComplex(sum) {
    const sign = sum.imag < 0 ? "−" : "+";
    return `<mn>${sum.real.toFixed(3)}</mn><mo>${sign}</mo><mn>${Math.abs(sum.imag).toFixed(3)}</mn><mi>i</mi>`;
  }

  let step = 0;
  let count = 0;
  let showLimit = false;
  let running = false;
  let frameId = null;
  let elapsed = 0;
  let lastTimestamp = null;
  let active = false;

  function render(animateNew = false, input = { real: 2, imag: 2 }, animateTail = false) {
    const complex = step >= 3;
    const exploring = step === 4;
    const sums = exploring ? partialSums(input.real, input.imag, 256) : complex ? complexSums : realSums;
    const limit = showLimit
      ? exploring ? zetaValues.approximateLimit(sums[sums.length - 1], sums.length - 1, input.real, input.imag)
        : complex ? sums[sums.length - 1] : { real: Math.PI ** 2 / 6, imag: 0 }
      : null;
    const output = svg.querySelector(".complex-output");
    const inputMarker = svg.querySelector(".complex-input");

    visual.classList.toggle("is-plane", step >= 1);
    visual.classList.toggle("has-input", step >= 2);
    visual.classList.toggle("is-complex", complex);
    visual.classList.toggle("is-exploring", exploring);
    inputMarker.style.transform = exploring
      ? `translate(${origin.x + origin.scale * input.real}px, ${origin.y - origin.scale * input.imag}px)` : "";
    const inputLabel = inputMarker.querySelector("text");
    inputLabel.setAttribute("x", exploring ? -12 : 12);
    inputLabel.setAttribute("text-anchor", exploring ? "end" : "start");
    inputLabel.textContent = exploring
      ? `z ≈ ${input.real.toFixed(2)} + ${input.imag.toFixed(2)}i` : complex ? "z = 2 + 2i" : "z = 2";
    output.replaceChildren();

    equation.setAttribute("aria-live", exploring ? "off" : "polite");
    if (step < 2) {
      equation.innerHTML = "";
    } else {
      const exponent = exploring ? "<mi>z</mi>" : complex
        ? "<mn>2</mn><mo>+</mo><mn>2</mn><mi>i</mi>" : "<mn>2</mn>";
      const argument = exploring ? "<mi>z</mi>" : complex
        ? "<mn>2</mn><mo>+</mo><mn>2</mn><mi>i</mi>" : "<mn>2</mn>";
      const terms = [1, 2, 3].map((n) =>
        `<mfrac${count >= n ? ' class="contributed"' : ""}><mn>1</mn><msup><mn>${n}</mn><mrow>${exponent}</mrow></msup></mfrac>`
      ).join("<mo>+</mo>");
      const total = !limit ? "" : complex
        ? `<mo>≈</mo>${formatComplex(limit)}`
        : "<mo>=</mo><mfrac><msup><mi>π</mi><mn>2</mn></msup><mn>6</mn></mfrac>";
      equation.innerHTML = `<math displaystyle="true"><mi>ζ</mi><mo stretchy="false">(</mo>${argument}<mo stretchy="false">)</mo><mo>=</mo>${terms}<mo>+</mo><mo>⋯</mo>${total}</math>`;
    }

    for (let n = 1; n <= count; n += 1) {
      arrow(output, sums[n - 1], sums[n], origin, animateNew && n === count && !showLimit);
    }
    if (count) {
      const end = point(sums[count], origin);
      output.append(element("circle", { cx: end.x, cy: end.y, r: 3, fill: "#ffca78" }));
    }

    if (showLimit) {
      tail(output, sums, count, origin, animateTail);
      const end = point(limit, origin);
      output.append(element("circle", { cx: end.x, cy: end.y, r: 5, fill: "#ffca78" }));
      text(output, complex ? end.x + 10 : end.x - 20, end.y + (complex ? 25 : 52),
        exploring ? "ζ(z)" : complex ? "ζ(2 + 2i)" : "ζ(2)", "plane-math sum-label");
    }

    if (complex && count >= 2) {
      const zoom = exploring ? detailViewFor(sums) : detailView;
      output.append(element("rect", { x: detail.x, y: detail.y, width: detail.width, height: detail.height, rx: 12, class: "detail-box" }));
      text(output, detail.x + 12, detail.y + 22, "detail", "plane-label");
      const clipId = "complex-zeta-detail-clip";
      const clip = element("clipPath", { id: clipId });
      clip.append(element("rect", { x: detail.x + 2, y: detail.y + 2, width: detail.width - 4, height: detail.height - 4, rx: 10 }));
      output.append(clip);
      const detailPath = element("g", { "clip-path": `url(#${clipId})` });
      output.append(detailPath);
      for (let n = 2; n <= count; n += 1) {
        arrow(detailPath, sums[n - 1], sums[n], zoom, animateNew && n === count && !showLimit);
      }
      if (showLimit) tail(detailPath, sums, count, zoom, animateTail);
    }

    svg.setAttribute("aria-label", step < 1 ? "Real number line" : `Complex plane${step >= 2 ? `, input ${exploring ? `${input.real.toFixed(2)} plus ${input.imag.toFixed(2)}i` : complex ? "2 plus 2i" : "2"}` : ""}${count ? `, ${count} partial-sum vectors` : ""}`);
  }

  function stop() {
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    running = false;
    lastTimestamp = null;
  }

  function tick(timestamp) {
    frameId = null;
    if (!active || document.visibilityState !== "visible") {
      lastTimestamp = null;
      return;
    }
    if (lastTimestamp !== null) elapsed += Math.min(timestamp - lastTimestamp, 100);
    lastTimestamp = timestamp;

    if (step === 4) {
      const transition = Math.min(elapsed / 8_000, 1);
      const ease = transition * transition * (3 - 2 * transition);
      const phase = Math.max(0, elapsed - 8_000) * 2 * Math.PI / 20_000;
      render(false, {
        real: 2 + .12 * Math.sin(phase),
        imag: 2 + (.65 + .15 * Math.cos(phase) - 2) * ease
      });
    } else {
      const total = step === 2 ? realTerms : complexTerms;
      const lead = step === 2 ? 600 : 1_000;
      const interval = step === 2 ? 1_000 : 850;
      const laterInterval = 300;
      const laterStart = lead + 3 * interval;
      const nextCount = Math.min(total, Math.max(0, elapsed < laterStart
        ? Math.floor((elapsed - lead) / interval) + 1
        : 3 + Math.floor((elapsed - laterStart) / laterInterval) + 1));
      const nextLimit = elapsed >= laterStart + (total - 3) * laterInterval;
      if (nextCount !== count || nextLimit !== showLimit) {
        const animateNew = nextCount === count + 1;
        const animateTail = nextLimit && !showLimit;
        count = nextCount;
        showLimit = nextLimit;
        render(animateNew, undefined, animateTail);
      }
      if (nextLimit) {
        running = false;
        return;
      }
    }
    frameId = requestAnimationFrame(tick);
  }

  function start() {
    elapsed = 0;
    lastTimestamp = null;
    running = true;
    if (document.visibilityState === "visible") frameId = requestAnimationFrame(tick);
  }

  function sync() {
    const nextActive = slide.classList.contains("active");
    const nextStep = Array.from(reveals.children).filter((reveal) => !reveal.hidden).length;
    if (nextActive === active && nextStep === step) return;
    const forward = active && nextActive && nextStep === step + 1;
    stop();
    active = nextActive;
    step = nextStep;
    if (!active) return;

    count = step < 2 ? 0 : step === 2 ? realTerms : complexTerms;
    showLimit = step >= 2;
    if (forward && (step === 2 || step === 3) && !reducedMotion.matches) {
      count = 0;
      showLimit = false;
      start();
    } else if (step === 4 && !reducedMotion.matches) {
      start();
    }
    render();
  }

  document.addEventListener("visibilitychange", () => {
    lastTimestamp = null;
    if (document.visibilityState === "visible" && active && running && frameId === null) {
      frameId = requestAnimationFrame(tick);
    }
  });

  render();
  return { sync, isAnimating: () => active && running && step !== 4 };
})();
