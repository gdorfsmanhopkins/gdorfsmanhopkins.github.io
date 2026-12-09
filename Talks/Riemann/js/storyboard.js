/* Visuals for the final section of the talk. */
const storyboard = (() => {
  const namespace = "http://www.w3.org/2000/svg";
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const poleZeroSlide = document.querySelector("#poleZeroSlide");
  const poleZeroRelation = poleZeroSlide.querySelector("#poleZeroRelation");
  const poleContribution = poleZeroSlide.querySelector("#poleContribution");
  const zeroContribution = poleZeroSlide.querySelector("#zeroContribution");
  const zerosSlide = document.querySelector("#criticalZerosSlide");
  const zerosSvg = document.querySelector("#criticalZerosPlot");
  const zeroHeights = [
    14.134725141734695,
    21.022039638771555,
    25.01085758014569,
    30.42487612585951,
    32.93506158773919
  ];
  const zeroMarkerHeights = [...zeroHeights, ...zeroHeights.map((height) => -height)]
    .sort((a, b) => a - b);
  const colors = { accent: "#8ee3cf", gold: "#ffca78", purple: "#c8b3f1" };
  const firstT = 8;
  const lastT = 34;
  const zeroDuration = 17_000;
  let activeSlide = null;
  let step = 0;
  let animation = null;
  let frameId = null;
  let elapsed = 0;
  let lastTimestamp = null;
  let furthestT = firstT;
  let formulaAnimations = [];
  let zeroSamples;
  let zeroMarkers;

  function add(parent, name, attributes = {}, text) {
    const node = document.createElementNS(namespace, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    parent.append(node);
    return node;
  }

  function line(parent, x1, y1, x2, y2, className = "plot-axis", extra = {}) {
    return add(parent, "line", { x1, y1, x2, y2, class: className, ...extra });
  }

  function text(parent, x, y, value, className = "", extra = {}) {
    return add(parent, "text", { x, y, class: className, ...extra }, value);
  }

  function path(parent, d, stroke, extra = {}) {
    return add(parent, "path", { d, class: "plot-line", stroke, "stroke-width": 2.5, ...extra });
  }

  function pointPath(points) {
    return points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`).join(" ");
  }

  function prepareZeros() {
    if (zeroSamples) return;
    const svg = zerosSvg;
    const inputRealX = (real) => 190 + 135 * real;
    const inputX = inputRealX(.5);
    const inputTop = 45;
    const inputBottom = 385;
    const minImaginary = -4;
    const maxImaginary = 38;
    const inputY = (t) => inputBottom
      - (t - minImaginary) * (inputBottom - inputTop) / (maxImaginary - minImaginary);
    const realAxisY = inputY(0);
    const outputPoint = (value) => [650 + 80 * value.real, 215 - 80 * value.imag];

    text(svg, 55, 30, "Input s", "plot-title");
    text(svg, 545, 30, "Output ζ(s)", "plot-title");
    const realZeroX = inputRealX(0);
    const realOneX = inputRealX(1);
    add(svg, "rect", {
      x: realZeroX, y: inputTop, width: realOneX - realZeroX, height: inputBottom - inputTop,
      fill: colors.accent, opacity: .08
    });
    for (const real of [-1, 1, 2]) {
      const x = inputRealX(real);
      line(svg, x, inputTop, x, inputBottom, "plot-grid");
    }
    for (const t of [10, 20, 30]) {
      line(svg, inputRealX(-1), inputY(t), inputRealX(2), inputY(t), "plot-grid");
    }
    line(svg, inputRealX(-1), realAxisY, inputRealX(2), realAxisY);
    line(svg, realZeroX, inputTop, realZeroX, inputBottom);
    line(svg, realOneX, inputTop, realOneX, inputBottom, "plot-grid");
    line(svg, inputX, inputTop, inputX, inputBottom, "plot-axis", {
      stroke: colors.accent, "stroke-dasharray": "6 6"
    });
    for (const [real, label] of [[0, "0"], [1, "1"]]) {
      const x = inputRealX(real);
      line(svg, x, realAxisY - 5, x, realAxisY + 5);
      text(svg, x, realAxisY + 22, label, "", { "text-anchor": "middle" });
    }
    text(svg, inputRealX(2) + 7, realAxisY - 8, "Re(s)");
    text(svg, realZeroX + 7, inputTop + 14, "Im(s)");
    zeroMarkers = zeroHeights.map((t) => {
      const group = add(svg, "g", { opacity: 0 });
      add(group, "circle", { cx: inputX, cy: inputY(t), r: 5, fill: colors.gold });
      return { height: t, group };
    });
    line(svg, 520, 215, 925, 215);
    line(svg, 650, 55, 650, 370);
    text(svg, 919, 205, "Re");
    text(svg, 660, 65, "Im");
    const originMarker = add(svg, "circle", { cx: 650, cy: 215, r: 7, fill: "none", stroke: colors.gold, "stroke-width": 2 });
    text(svg, 632, 241, "0");
    text(svg, 665, 241, "ζ(s) = 0", "plot-gold");

    const trace = path(svg, "", colors.gold, { "stroke-width": 2.5 });
    const inputDot = add(svg, "circle", { cx: inputX, cy: inputY(firstT), r: 7, fill: colors.accent });
    const outputDot = add(svg, "circle", { cx: 650, cy: 215, r: 6, fill: colors.gold });
    const inputLabel = text(svg, 70, 414, "", "plot-accent");
    const outputLabel = text(svg, 545, 414, "", "plot-gold");

    const times = Array.from({ length: 521 }, (_, i) => firstT + (lastT - firstT) * i / 520);
    times.push(...zeroHeights);
    times.sort((a, b) => a - b);
    zeroSamples = times.map((t) => ({ t, point: outputPoint(zetaValues.evaluateContinued(.5, t, 64)) }));
    zerosSvg.storyParts = { inputY, outputPoint, trace, inputDot, outputDot, originMarker, inputLabel, outputLabel };
  }

  function renderZeros(t, maxT) {
    const { inputY, outputPoint, trace, inputDot, outputDot, originMarker, inputLabel, outputLabel } = zerosSvg.storyParts;
    const value = zetaValues.evaluateContinued(.5, t, 64);
    const [x, y] = outputPoint(value);
    const points = zeroSamples.filter((sample) => sample.t <= maxT).map((sample) => sample.point);
    points.push(outputPoint(zetaValues.evaluateContinued(.5, maxT, 64)));
    trace.setAttribute("d", pointPath(points));
    inputDot.setAttribute("cy", inputY(t));
    outputDot.setAttribute("cx", x);
    outputDot.setAttribute("cy", y);
    originMarker.setAttribute("stroke-width", zeroMarkerHeights.some((height) => Math.abs(t - height) < .15) ? 4 : 2);
    inputLabel.textContent = `s = 1/2 ${t < 0 ? "−" : "+"} ${Math.abs(t).toFixed(2)}i`;
    outputLabel.textContent = `ζ(s) ≈ ${value.real.toFixed(2)} ${value.imag < 0 ? "−" : "+"} ${Math.abs(value.imag).toFixed(2)}i`;
    zeroMarkers.forEach(({ height, group }) => group.setAttribute("opacity", maxT >= height ? 1 : 0));
  }

  function stop() {
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    animation = null;
    lastTimestamp = null;
    formulaAnimations.forEach((currentAnimation) => currentAnimation.cancel());
    formulaAnimations = [];
  }

  function setPoleZeroMorph(element, morphed) {
    element.classList.toggle("is-morphed", morphed);
    element.querySelector(".pole-zero-source").setAttribute("aria-hidden", morphed);
    element.querySelector(".pole-zero-target").setAttribute("aria-hidden", !morphed);
  }

  function animatePoleZeroMorph(element) {
    if (reducedMotion.matches) {
      setPoleZeroMorph(element, true);
      return;
    }

    const source = element.querySelector(".pole-zero-source");
    const target = element.querySelector(".pole-zero-target");
    const options = { duration: 1_000, easing: "ease-in-out" };
    const morphAnimations = [
      source.animate([
        { opacity: 1, transform: "translateY(0)" },
        { opacity: 0, transform: "translateY(-10px)" }
      ], options),
      target.animate([
        { opacity: 0, transform: "translateY(10px)" },
        { opacity: 1, transform: "translateY(0)" }
      ], options)
    ];
    formulaAnimations.push(...morphAnimations);
    morphAnimations[0].onfinish = () => {
      setPoleZeroMorph(element, true);
      morphAnimations.forEach((currentAnimation) => currentAnimation.cancel());
      formulaAnimations = formulaAnimations.filter((currentAnimation) => !morphAnimations.includes(currentAnimation));
    };
  }

  function start() {
    stop();
    elapsed = 0;
    furthestT = firstT;
    if (reducedMotion.matches) {
      renderZeros(lastT, lastT);
      return;
    }
    animation = "zeros";
    renderZeros(firstT, firstT);
    if (document.visibilityState === "visible") frameId = requestAnimationFrame(tick);
  }

  function tick(timestamp) {
    frameId = null;
    if (!activeSlide || document.visibilityState !== "visible") {
      lastTimestamp = null;
      return;
    }
    if (lastTimestamp !== null) elapsed += Math.min(timestamp - lastTimestamp, 100);
    lastTimestamp = timestamp;
    const progress = Math.min(elapsed / zeroDuration, 1);
    const position = 1 - (1 - progress) ** 2;
    const t = firstT + (lastT - firstT) * position;
    furthestT = Math.max(furthestT, t);
    renderZeros(t, furthestT);
    if (progress === 1) animation = null;
    else frameId = requestAnimationFrame(tick);
  }

  function sync() {
    const nextSlide = [poleZeroSlide, zerosSlide]
      .find((slide) => slide.classList.contains("active")) ?? null;
    const nextStep = nextSlide ? nextSlide.querySelectorAll("[data-reveal]:not([hidden])").length : 0;
    if (nextSlide === activeSlide && nextStep === step) return;
    const forward = nextSlide === activeSlide && nextStep === step + 1;
    stop();
    activeSlide = nextSlide;
    step = nextStep;
    if (nextSlide === poleZeroSlide) {
      setPoleZeroMorph(poleZeroRelation, step >= 5 && !(forward && step === 5));
      setPoleZeroMorph(poleContribution, step >= 4 && !(forward && step === 4));
      setPoleZeroMorph(zeroContribution, step >= 7 && !(forward && step === 7));
      if (forward && step === 4) animatePoleZeroMorph(poleContribution);
      else if (forward && step === 5) animatePoleZeroMorph(poleZeroRelation);
      else if (forward && step === 7) animatePoleZeroMorph(zeroContribution);
    } else if (nextSlide === zerosSlide) {
      prepareZeros();
      if (forward && step === 1) start();
      else renderZeros(step ? lastT : firstT, step ? lastT : firstT);
    }
  }

  document.querySelector("#criticalZerosReplay").addEventListener("click", start);
  document.addEventListener("visibilitychange", () => {
    lastTimestamp = null;
    if (document.visibilityState === "visible" && activeSlide && animation && frameId === null) {
      frameId = requestAnimationFrame(tick);
    }
  });

  return {
    sync,
    isAnimating: () => activeSlide !== null && (animation !== null || formulaAnimations.length > 0)
  };
})();
