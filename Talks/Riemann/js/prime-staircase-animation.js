/* Animated prime-counting staircase. */

function createPrimeStaircaseAnimation({ canvas, replayButton, drawOverlay, overlayMaximum, finalX = 2_000 }) {
  const slide = canvas.closest(".slide");
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Timeline: edit these values to retune the pacing. */
  const SLOW_DURATION = 14_000;  // gentle start through the small primes (ms)
  const ZOOM_DURATION = 10_000;  // accelerate, zoom out, and settle (ms)
  const TOTAL_DURATION = SLOW_DURATION + ZOOM_DURATION;
  const SLOW_END_X = 100;        // where the cursor is when the zoom-out begins
  const SLOW_EXPONENT = 1.6;     // > 1 makes the cursor speed up steadily

  /* View and labels. */
  const MIN_VIEW = 24;           // closest view: x from 0 to about 24
  const CURSOR_FRACTION = 0.88;  // how far across the view the cursor travels
  const RISER_LENGTH = 0.35;     // x-distance over which each jump rises
  const LABEL_FADE_START = 70;   // prime labels begin fading at this view width
  const LABEL_FADE_END = 130;    // ...and are gone by this one
  const TICK_STEPS = [1, 5, 10, 50, 100, 500, 1000, 5000];

  const ACCENT = "#8ee3cf";
  const MUTED = "#aeb7c8";
  const LINE = "#354057";

  /* Prime data, reusing countPrimesUpTo from primes.js: counts[n - 1] = π(n). */
  const counts = countPrimesUpTo(finalX);
  const primes = [];
  counts.forEach((count, index) => {
    if (count > (counts[index - 1] ?? 0)) primes.push(index + 1);
  });

  function primeCount(n) {
    return n < 1 ? 0 : counts[Math.min(n, finalX) - 1];
  }

  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const lerp = (from, to, amount) => from + (to - from) * amount;

  function smoothstep(edge0, edge1, value) {
    const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  /* Cursor position (x) as a function of elapsed time. */
  const ZOOM_LOG = Math.log(finalX / SLOW_END_X);
  const HANDOFF_SPEED = (SLOW_END_X * SLOW_EXPONENT) / (SLOW_DURATION / 1000);
  // Cubic easing of log(x): starts at the slow phase's speed, ends at rest.
  const ZOOM_SLOPE = (HANDOFF_SPEED * (ZOOM_DURATION / 1000)) / (SLOW_END_X * ZOOM_LOG);

  function zoomEase(u) {
    return u * (ZOOM_SLOPE + u * ((3 - 2 * ZOOM_SLOPE) + u * (ZOOM_SLOPE - 2)));
  }

  function sceneAt(ms) {
    let cursor;
    if (ms <= SLOW_DURATION) {
      cursor = SLOW_END_X * (ms / SLOW_DURATION) ** SLOW_EXPONENT;
    } else {
      const u = Math.min((ms - SLOW_DURATION) / ZOOM_DURATION, 1);
      cursor = u >= 1 ? finalX : SLOW_END_X * Math.exp(ZOOM_LOG * zoomEase(u));
    }

    // The cursor drifts to the right edge only at the very end of the zoom.
    const zoomProgress = clamp((ms - SLOW_DURATION) / ZOOM_DURATION, 0, 1);
    const fraction = lerp(CURSOR_FRACTION, 1, smoothstep(0.55, 1, zoomProgress));
    const viewMax = (MIN_VIEW ** 4 + (cursor / fraction) ** 4) ** 0.25;

    return { cursor, viewMax };
  }

  /* Axis ticks that fade in and out smoothly as the scale changes. */
  function visibleTicks(maxValue, lengthPx, minSpacing) {
    const ticks = new Map();

    for (const step of TICK_STEPS) {
      const alpha = smoothstep(minSpacing, minSpacing * 1.15, (step * lengthPx) / maxValue);
      if (alpha < 0.02) continue;

      for (let value = 0; value <= maxValue; value += step) {
        ticks.set(value, Math.max(ticks.get(value) ?? 0, alpha));
      }
    }

    return ticks;
  }

  function draw() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;

    const deviceScale = window.devicePixelRatio || 1;
    const pixelWidth = Math.round(bounds.width * deviceScale);
    const pixelHeight = Math.round(bounds.height * deviceScale);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }

    const context = canvas.getContext("2d");
    context.setTransform(deviceScale, 0, 0, deviceScale, 0, 0);
    context.clearRect(0, 0, bounds.width, bounds.height);

    const width = bounds.width;
    const height = bounds.height;
    const left = 52;
    const right = 26;
    const top = 30;
    const bottom = 44;
    const plotWidth = width - left - right;
    const plotHeight = height - top - bottom;
    const axisY = top + plotHeight;

    const { cursor, viewMax } = sceneAt(elapsed);
    const count = primeCount(Math.floor(cursor));
    const lastPrime = count > 0 ? primes[count - 1] : 0;
    const riseFraction = count > 0
      ? smoothstep(0, 1, clamp((cursor - lastPrime) / RISER_LENGTH, 0, 1))
      : 0;
    const head = count > 0 ? count - 1 + riseFraction : 0;

    const yTop = Math.max(6, head * 1.15 + 1.5,
      overlayMaximum ? overlayMaximum(cursor) * 1.15 + 1.5 : 0);
    const pixelsPerUnit = plotWidth / viewMax;
    const toX = (value) => left + value * pixelsPerUnit;
    const toY = (value) => axisY - (value / yTop) * plotHeight;
    const labelFade = 1 - smoothstep(LABEL_FADE_START, LABEL_FADE_END, viewMax);

    // Horizontal grid lines and y-axis labels.
    context.font = "13px system-ui";
    context.textAlign = "right";
    context.textBaseline = "middle";
    for (const [value, alpha] of visibleTicks(yTop, plotHeight, 30)) {
      context.globalAlpha = alpha * 0.5;
      context.strokeStyle = LINE;
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(left, toY(value));
      context.lineTo(width - right, toY(value));
      context.stroke();

      context.globalAlpha = alpha;
      context.fillStyle = MUTED;
      context.fillText(String(value), left - 8, toY(value));
    }
    context.globalAlpha = 1;

    // Axes.
    context.strokeStyle = "#65718a";
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(left, top);
    context.lineTo(left, axisY);
    context.lineTo(width - right, axisY);
    context.stroke();

    // Numeric x ticks take over from the prime labels as we zoom out.
    context.textAlign = "center";
    context.textBaseline = "top";
    for (const [value, alpha] of visibleTicks(viewMax, plotWidth, 64)) {
      context.globalAlpha = alpha * (1 - labelFade);
      if (context.globalAlpha < 0.02) continue;

      context.strokeStyle = "#65718a";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(toX(value), axisY);
      context.lineTo(toX(value), axisY + 5);
      context.stroke();

      context.fillStyle = MUTED;
      context.fillText(String(value), toX(value), axisY + 12);
    }
    context.globalAlpha = 1;

    // Prime labels at the bottom, revealed as the cursor reaches each prime.
    if (labelFade > 0.01) {
      context.font = "600 15px system-ui";
      for (let index = 0; index < count; index += 1) {
        const prime = primes[index];
        const text = String(prime);
        const previousPrime = index > 0 ? primes[index - 1] : prime - 2;
        const textWidth = context.measureText(text).width;
        const spacingFit = smoothstep(textWidth + 8, textWidth + 24,
          (prime - previousPrime) * pixelsPerUnit);
        const reveal = smoothstep(0, 1, clamp((cursor - prime) / 0.8, 0, 1));
        const alpha = labelFade * reveal;
        const x = toX(prime);

        // Dotted guide from the jump down to its label.
        const jumpTop = index === count - 1 ? head : index + 1;
        context.globalAlpha = alpha * 0.35;
        context.strokeStyle = ACCENT;
        context.lineWidth = 1;
        context.setLineDash([3, 4]);
        context.beginPath();
        context.moveTo(x, toY(jumpTop));
        context.lineTo(x, axisY);
        context.stroke();
        context.setLineDash([]);

        context.globalAlpha = alpha;
        context.fillStyle = ACCENT;
        context.beginPath();
        context.arc(x, toY(jumpTop), 3.2, 0, Math.PI * 2);
        context.fill();

        context.globalAlpha = alpha * spacingFit;
        context.textAlign = "center";
        context.textBaseline = "top";
        context.fillText(text, x, axisY + 12);
      }
      context.globalAlpha = 1;
    }

    if (drawOverlay) {
      drawOverlay({ context, cursor, left, top, plotWidth, plotHeight, toX, toY });
    }

    // The staircase: a horizontal run between primes, a jump at each prime.
    context.beginPath();
    context.moveTo(toX(0), toY(0));
    for (let index = 0; index < count; index += 1) {
      const rise = index === count - 1 ? riseFraction : 1;
      context.lineTo(toX(primes[index]), toY(index));
      context.lineTo(toX(primes[index]), toY(index + rise));
    }
    context.lineTo(toX(cursor), toY(head));
    context.strokeStyle = ACCENT;
    context.lineWidth = 3 - smoothstep(30, 300, viewMax);
    context.lineJoin = "miter";
    context.stroke();

    // Cursor.
    context.fillStyle = "rgba(142, 227, 207, 0.25)";
    context.beginPath();
    context.arc(toX(cursor), toY(head), 9, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = ACCENT;
    context.beginPath();
    context.arc(toX(cursor), toY(head), 4.5, 0, Math.PI * 2);
    context.fill();

    // Axis name and live readout.
    context.font = "14px system-ui";
    context.textBaseline = "alphabetic";
    context.textAlign = "left";
    context.fillStyle = MUTED;
    context.fillText("π(x)", 8, 20);

    const readout = `x = ${Math.floor(cursor)}   π(x) = `;
    const countText = String(count);
    context.textAlign = "right";
    context.fillStyle = ACCENT;
    context.fillText(countText, width - right, 20);
    context.fillStyle = MUTED;
    context.fillText(readout, width - right - context.measureText(countText).width, 20);
  }

  /* Playback state. */
  let elapsed = 0;
  let status = "idle"; // "idle" | "playing" | "paused" | "finished"
  let frameId = null;
  let lastTimestamp = null;
  let hasAutoPlayed = false;
  let slideActive = slide.classList.contains("active");

  function updateControls() {
    replayButton.disabled = prefersReducedMotion;
  }

  function stopLoop() {
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    lastTimestamp = null;
  }

  function startLoop() {
    if (frameId === null && status === "playing" && slideActive) {
      frameId = requestAnimationFrame(tick);
    }
  }

  function tick(timestamp) {
    frameId = null;
    if (status !== "playing" || !slideActive) return;

    // Cap each step so a stalled tab never makes the animation jump ahead.
    if (lastTimestamp !== null) elapsed += Math.min(timestamp - lastTimestamp, 100);
    lastTimestamp = timestamp;

    if (elapsed >= TOTAL_DURATION) {
      finish();
      return;
    }

    draw();
    frameId = requestAnimationFrame(tick);
  }

  function finish() {
    stopLoop();
    elapsed = TOTAL_DURATION;
    status = "finished";
    draw();
    updateControls();
  }

  function startPlayback() {
    hasAutoPlayed = true;
    stopLoop();
    elapsed = 0;

    if (prefersReducedMotion) {
      finish();
      return;
    }

    status = "playing";
    draw();
    updateControls();
    startLoop();
  }

  function handleSlideChange() {
    const nowActive = slide.classList.contains("active");
    if (nowActive === slideActive) return;
    slideActive = nowActive;

    if (!slideActive) {
      // Leaving the slide pauses playback; coming back never autoplays again.
      stopLoop();
      if (status === "playing") status = "paused";
      updateControls();
      return;
    }

    if (!hasAutoPlayed) {
      startPlayback();
    } else {
      if (status === "paused") {
        status = "playing";
        startLoop();
      }
      draw();
    }
  }

  // Blur after clicking so the Space key keeps advancing slides.
  function onClick(button, action) {
    button.addEventListener("click", () => {
      action();
      button.blur();
    });
  }

  onClick(replayButton, startPlayback);

  new MutationObserver(handleSlideChange)
    .observe(slide, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("resize", draw);

  if (slideActive) {
    startPlayback();
  } else {
    if (prefersReducedMotion) {
      elapsed = TOTAL_DURATION;
      status = "finished";
    }
    updateControls();
  }
}

createPrimeStaircaseAnimation({
  canvas: document.querySelector("#primeChart"),
  replayButton: document.querySelector("#staircaseReplay")
});
