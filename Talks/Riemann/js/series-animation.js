function realZetaValue(s) {
  if (!(s > 1)) throw new RangeError("The zeta series requires real s > 1.");
  const n = 32;
  let sum = 0;
  for (let k = 1; k < n; k += 1) sum += k ** -s;

  // Euler–Maclaurin tail through the B8 correction.
  return sum + n ** (1 - s) / (s - 1) + 0.5 * n ** -s
    + s / 12 * n ** (-s - 1)
    - s * (s + 1) * (s + 2) / 720 * n ** (-s - 3)
    + s * (s + 1) * (s + 2) * (s + 3) * (s + 4) / 30240 * n ** (-s - 5)
    - s * (s + 1) * (s + 2) * (s + 3) * (s + 4) * (s + 5) * (s + 6)
      / 1209600 * n ** (-s - 7);
}

function createSeriesAnimation({ canvas, element = canvas, terms, limit, exactLimit, duration = 24_000, view = "sum" }) {
  const slide = element.closest(".slide");
  const replayButton = slide.querySelector('[data-series-action="replay"]');
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sums = [0];
  for (const term of terms) sums.push(sums[sums.length - 1] + term.value);
  const harmonicGroups = view === "harmonic"
    ? Array.from({ length: 36 }, (_, i) => i === 0 ? [1, 1] : [2 ** (i - 1) + 1, 2 ** i])
    : [];
  // Euler–Maclaurin approximation, anchored to the directly summed H_32.
  function harmonicApproximation(n) {
    return Math.log(n) + 1 / (2 * n) - 1 / (12 * n ** 2)
      + 1 / (120 * n ** 4) - 1 / (252 * n ** 6);
  }
  const harmonicTotals = view === "harmonic"
    ? [0, ...harmonicGroups.map(([, last]) => last <= terms.length ? sums[last]
      : sums[terms.length] + harmonicApproximation(last) - harmonicApproximation(terms.length))]
    : [];
  const schematicSums = [0];
  if (view === "prime") {
    for (let i = 0; i < (duration - 8_000) / 1_000; i += 1) {
      schematicSums.push(schematicSums[i] + terms[terms.length - 1].value / (1 + i / 10));
    }
  }

  let elapsed = 0;
  let status = "idle";
  let frameId = null;
  let lastTimestamp = null;
  let hasAutoPlayed = false;
  let slideActive = slide.classList.contains("active");
  let zetaSamples = [];
  let zetaSampleWidth = 0;
  const zetaExponents = slide.querySelectorAll("[data-zeta-exponent]");
  const zetaLiveSeries = slide.querySelector("#zetaLiveSeries");
  const zetaHarmonicSeries = slide.querySelector("#zetaHarmonicSeries");
  const zetaAtTwo = slide.querySelector("#zetaAtTwo");
  const zetaAtFour = slide.querySelector("#zetaAtFour");
  const eulerBuild = slide.querySelector(".euler-build");
  const eulerResult = slide.querySelector(".euler-result");
  const eulerReveals = slide.querySelectorAll("[data-euler-at]");
  const eulerMatches = Array.from(slide.querySelectorAll("[data-euler-match]"));
  const eulerTerms = slide.querySelectorAll("[data-euler-term]");
  const eulerChoices = slide.querySelectorAll("[data-euler-choice]");
  const displayedTerms = slide.querySelectorAll("[data-series-term]");

  function highlightTerms(progress) {
    displayedTerms.forEach((term, index) => {
      const colorIndex = view === "harmonic"
        ? harmonicGroups.findIndex(([first, last]) => index + 1 >= first && index + 1 <= last)
        : index;
      term.style.color = progress > index ? (colorIndex % 2 === 0 ? "#8ee3cf" : "#62bba9") : "";
    });
  }

  function drawEulerProduct() {
    const showResult = elapsed >= 38_000;
    eulerBuild.hidden = showResult;
    eulerResult.hidden = !showResult;
    if (showResult) {
      eulerResult.style.opacity = Math.min(1, (elapsed - 38_000) / 800);
    } else {
      eulerBuild.style.opacity = Math.min(1, (38_000 - elapsed) / 800);
      eulerReveals.forEach((item) => {
        const progress = Math.max(0, Math.min(1, (elapsed - Number(item.dataset.eulerAt)) / 800));
        item.style.opacity = progress;
        item.style.visibility = progress > 0 ? "visible" : "hidden";
      });
    }

    const activeMatch = eulerMatches.find((item) => {
      const start = Number(item.dataset.eulerStart);
      return elapsed >= start && elapsed < start + 4_000;
    });
    const start = activeMatch ? Number(activeMatch.dataset.eulerStart) : 0;
    const highlight = activeMatch
      ? Math.min(1, (elapsed - start) / 500, (start + 4_000 - elapsed) / 500) : 0;
    const color = `rgb(${244 + 11 * highlight}, ${242 - 109 * highlight}, ${236 - 103 * highlight})`;
    const choices = activeMatch ? activeMatch.dataset.eulerChoices.split(" ") : [];
    eulerMatches.forEach((item) => {
      item.style.opacity = item === activeMatch ? highlight : 0;
      item.style.visibility = item === activeMatch && highlight > 0 ? "visible" : "hidden";
    });
    eulerChoices.forEach((item) => {
      item.style.color = choices.includes(item.dataset.eulerChoice) ? color : "";
    });
    eulerTerms.forEach((item) => {
      const match = eulerMatches.find((example) => example.dataset.eulerMatch === item.dataset.eulerTerm);
      const completed = Math.max(0, Math.min(1, (elapsed - Number(match.dataset.eulerStart) - 3_500) / 500));
      const restored = showResult ? Math.min(1, (elapsed - 38_000) / 800) : 0;
      item.style.opacity = 1 - 0.4 * completed * (1 - restored);
      item.style.color = match === activeMatch ? color : "";
    });
  }

  function harmonicState() {
    const position = Math.min(elapsed / 2_500, harmonicGroups.length);
    const groupIndex = Math.min(Math.floor(position), harmonicGroups.length - 1);
    const fraction = Math.min(1, position - groupIndex);
    const sum = harmonicTotals[groupIndex]
      + fraction * (harmonicTotals[groupIndex + 1] - harmonicTotals[groupIndex]);
    let progress = terms.length;
    if (groupIndex < 6) {
      const [first, last] = harmonicGroups[groupIndex];
      let completed = first - 1;
      while (completed < last && sums[completed + 1] <= sum) completed += 1;
      progress = completed + (completed < last ? (sum - sums[completed]) / terms[completed].value : 0);
    }
    return { sum, progress, groupIndex };
  }

  function primeScene() {
    const firstPhase = 8_000;
    if (elapsed < firstPhase) {
      const progress = terms.length * elapsed / firstPhase;
      return { progress, sum: drawnSum(progress), schematic: false };
    }
    const position = Math.min((elapsed - firstPhase) / 1_000, schematicSums.length - 1);
    const completed = Math.floor(position);
    const fraction = position - completed;
    const growth = schematicSums[completed] + (completed + 1 < schematicSums.length
      ? fraction * (schematicSums[completed + 1] - schematicSums[completed]) : 0);
    return { progress: terms.length, sum: sums[terms.length] + growth, schematic: true };
  }

  // Fractional progress reveals part of the next term, not a new partial sum.
  function termProgress() {
    if (elapsed >= duration) return terms.length;
    const firstPhase = 8_000;
    if (elapsed < firstPhase) return 8 * elapsed / firstPhase;
    const progress = (elapsed - firstPhase) / (duration - firstPhase);
    return 8 * (terms.length / 8) ** progress;
  }

  function drawnSum(progress) {
    const completed = Math.floor(progress);
    return sums[completed] + (completed < terms.length
      ? (progress - completed) * terms[completed].value : 0);
  }

  function drawGeometric(ctx, width, height, progress) {
    const boxWidth = Math.min(width - 80, (height - 90) * 2);
    const boxHeight = boxWidth / 2;
    const left = (width - boxWidth) / 2;
    const top = 40;

    ctx.fillStyle = "#10131b";
    ctx.fillRect(left, top, boxWidth, boxHeight);
    let remainingLeft = left;
    let remainingWidth = boxWidth;
    let remainingHeight = boxHeight;
    for (let i = 0; i < Math.ceil(progress); i += 1) {
      const fraction = Math.min(1, progress - i);
      const vertical = i % 2 === 0;
      const tileWidth = vertical ? remainingWidth / 2 : remainingWidth;
      const tileHeight = vertical ? remainingHeight : remainingHeight / 2;
      const tileTop = vertical ? top : top + remainingHeight - tileHeight * fraction;
      const drawnWidth = vertical ? tileWidth * fraction : tileWidth;
      const drawnHeight = vertical ? tileHeight : tileHeight * fraction;
      ctx.fillStyle = i % 2 === 0 ? "#8ee3cf" : "#62bba9";
      ctx.fillRect(remainingLeft, tileTop, drawnWidth, drawnHeight);
      if (drawnWidth > 2 && drawnHeight > 2) {
        ctx.strokeStyle = "#1a2030";
        ctx.lineWidth = 0.8;
        ctx.strokeRect(remainingLeft, tileTop, drawnWidth, drawnHeight);
      }
      if (fraction === 1 && tileWidth > 35 && tileHeight > 25) {
        ctx.fillStyle = "#10131b";
        ctx.font = "600 14px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(terms[i].label, remainingLeft + tileWidth / 2, tileTop + tileHeight / 2);
      }
      if (vertical) {
        remainingLeft += tileWidth;
        remainingWidth -= tileWidth;
      } else {
        remainingHeight -= tileHeight;
      }
    }
    ctx.strokeStyle = "#aeb7c8";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(left, top, boxWidth, boxHeight);
    ctx.font = "14px system-ui";
    ctx.fillStyle = "#aeb7c8";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("2", left + boxWidth / 2, top + boxHeight + 6);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText("1", left - 10, top + boxHeight / 2);
  }

  function drawHarmonic(ctx, width, height, { progress, sum, groupIndex }) {
    const left = 32;
    const plotWidth = width - 64;
    const barWidth = plotWidth / terms.length;
    const baseline = height - 76;
    const unitHeight = baseline - 42;

    ctx.font = "14px system-ui";
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "right";
    ctx.fillStyle = "#8ee3cf";
    ctx.fillText(`Accumulated ≈ ${sum.toFixed(3)}`, width - 32, 22);

    harmonicGroups.slice(0, 6).forEach(([first, last], groupIndex) => {
      for (let n = first; n <= last; n += 1) {
        const fraction = Math.max(0, Math.min(1, progress - (n - 1)));
        const barHeight = unitHeight / n * fraction;
        const barLeft = left + (n - 1) * barWidth;
        ctx.fillStyle = groupIndex % 2 === 0 ? "#8ee3cf" : "#62bba9";
        ctx.fillRect(barLeft, baseline - barHeight, barWidth, barHeight);
        ctx.strokeStyle = "#1a2030";
        ctx.lineWidth = 0.7;
        if (barHeight > 0) ctx.strokeRect(barLeft, baseline - barHeight, barWidth, barHeight);
      }
      const groupLeft = left + (first - 1) * barWidth;
      const groupRight = left + last * barWidth;
      ctx.strokeStyle = "#65718a";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(groupLeft, baseline + 5);
      ctx.lineTo(groupLeft, baseline + 9);
      ctx.lineTo(groupRight, baseline + 9);
      ctx.lineTo(groupRight, baseline + 5);
      ctx.stroke();
      if (groupRight - groupLeft >= 24) {
        ctx.fillStyle = "#aeb7c8";
        ctx.font = "12px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(first === last ? String(first) : `${first}–${last}`,
          (groupLeft + groupRight) / 2, baseline + 12);
      }
    });

    ctx.strokeStyle = "#65718a";
    ctx.beginPath();
    ctx.moveTo(left, baseline);
    ctx.lineTo(width - left, baseline);
    ctx.stroke();

    // Equal horizontal scale makes each completed group's contribution comparable.
    const sumTop = height - 38;
    const sumWidth = plotWidth / 5;
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, sumTop, plotWidth, 10);
    ctx.clip();
    harmonicGroups.forEach((group, groupIndex) => {
      const groupStart = harmonicTotals[groupIndex];
      const groupEnd = Math.min(sum, harmonicTotals[groupIndex + 1]);
      if (groupEnd <= groupStart) return;
      ctx.fillStyle = groupIndex % 2 === 0 ? "#8ee3cf" : "#62bba9";
      ctx.fillRect(left + groupStart * sumWidth, sumTop,
        (groupEnd - groupStart) * sumWidth, 10);
      ctx.strokeStyle = "#1a2030";
      ctx.strokeRect(left + groupStart * sumWidth, sumTop,
        (groupEnd - groupStart) * sumWidth, 10);
    });
    ctx.restore();
    if (sum > 5) {
      ctx.fillStyle = "#ffca78";
      ctx.beginPath();
      ctx.moveTo(width - left, sumTop - 3);
      ctx.lineTo(width - left + 9, sumTop + 5);
      ctx.lineTo(width - left, sumTop + 13);
      ctx.fill();
    }
  }

  function drawGroupedTerms(ctx, x, barTop, barHeight, sum, completed) {
    if (sum <= sums[8]) return;
    const end = x(sum);
    ctx.fillStyle = "#4e998e";
    ctx.fillRect(x(sums[8]), barTop, end - x(sums[8]), barHeight);

    // At high density, draw only actual boundaries separated by at least 4 pixels.
    let previous = x(sums[8]);
    ctx.beginPath();
    for (let i = 9; i <= completed; i += 1) {
      const boundary = x(sums[i]);
      if (boundary - previous < 4 || boundary >= end - 1) continue;
      ctx.moveTo(boundary, barTop);
      ctx.lineTo(boundary, barTop + barHeight);
      previous = boundary;
    }
    ctx.strokeStyle = "rgba(16, 19, 27, 0.35)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawPrimeSum(ctx, width, height, { progress, sum, schematic }) {
    const left = 32;
    const plotWidth = width - 64;
    const max = 3.2;
    const x = (value) => left + value / max * (plotWidth - 16);
    const barTop = Math.max(48, height * 0.30);
    const barHeight = Math.min(90, height * 0.32);
    const axisY = barTop + barHeight + 20;

    ctx.font = "14px system-ui";
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "right";
    ctx.fillStyle = "#8ee3cf";
    ctx.fillText(`Filled area ≈ ${sum.toFixed(4)}`, width - 32, 22);

    for (let i = 0; i < Math.min(8, Math.ceil(progress)); i += 1) {
      const fraction = Math.min(1, progress - i);
      const tileWidth = terms[i].value * fraction / max * (plotWidth - 16);
      ctx.fillStyle = i % 2 === 0 ? "#8ee3cf" : "#62bba9";
      ctx.fillRect(x(sums[i]), barTop, tileWidth, barHeight);
      ctx.strokeStyle = "#1a2030";
      if (tileWidth > 0) ctx.strokeRect(x(sums[i]), barTop, tileWidth, barHeight);
      if (fraction === 1 && tileWidth > 35) {
        ctx.fillStyle = "#10131b";
        ctx.font = "600 14px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(terms[i].label, x(sums[i]) + tileWidth / 2, barTop + barHeight / 2);
      }
    }
    if (schematic && sum > sums[terms.length]) {
      const start = x(sums[terms.length]);
      const end = x(sum);
      ctx.fillStyle = "#4e998e";
      ctx.fillRect(start, barTop, end - start, barHeight);
      ctx.strokeStyle = "rgba(16, 19, 27, 0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      let previous = start;
      for (const growth of schematicSums.slice(1)) {
        const boundary = x(sums[terms.length] + growth);
        if (boundary - previous < 4 || boundary >= end - 1) continue;
        ctx.moveTo(boundary, barTop);
        ctx.lineTo(boundary, barTop + barHeight);
        previous = boundary;
      }
      ctx.stroke();
    }

    ctx.strokeStyle = "#65718a";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left, axisY);
    ctx.lineTo(width - left, axisY);
    ctx.lineTo(width - left - 7, axisY - 5);
    ctx.moveTo(width - left, axisY);
    ctx.lineTo(width - left - 7, axisY + 5);
    ctx.moveTo(x(3), axisY);
    ctx.lineTo(x(3), axisY + 5);
    ctx.stroke();
    ctx.fillStyle = "#aeb7c8";
    ctx.font = "13px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("0", left, axisY + 8);
    ctx.fillText("3", x(3), axisY + 8);
  }

  function drawRealZeta(ctx, width, height) {
    function move(from, to, start, end) {
      const t = Math.max(0, Math.min(1, (elapsed - start) / (end - start)));
      const eased = t * t * (3 - 2 * t);
      return from + (to - from) * eased;
    }

    let s;
    if (elapsed < 6_500) s = move(1.1, 2, 0, 6_500);
    else if (elapsed < 9_500) s = 2;
    else if (elapsed < 16_000) s = move(2, 4, 9_500, 16_000);
    else if (elapsed < 19_000) s = 4;
    else s = move(4, 1, 19_000, 29_500);

    const atPole = elapsed >= 29_500;
    const displayedS = atPole ? 1 : Math.max(1.001, Number(s.toFixed(3)));
    const zeta = atPole ? null : realZetaValue(displayedS);
    const exponent = displayedS === 2 || displayedS === 4
      ? String(displayedS) : displayedS.toFixed(3);
    zetaExponents.forEach((element) => {
      if (element.textContent !== exponent) element.textContent = exponent;
    });
    zetaLiveSeries.hidden = atPole;
    zetaHarmonicSeries.hidden = !atPole;
    if (atPole) zetaHarmonicSeries.style.opacity = Math.min(1, 0.4 + (elapsed - 29_500) / 1_000);
    const atTwo = elapsed >= 6_500 && elapsed < 9_500;
    const atFour = elapsed >= 16_000 && elapsed < 19_000;
    zetaAtTwo.hidden = !atTwo;
    zetaAtFour.hidden = !atFour;
    if (atTwo) zetaAtTwo.style.opacity = Math.min(1, (elapsed - 6_500) / 700, (9_500 - elapsed) / 350);
    if (atFour) zetaAtFour.style.opacity = Math.min(1, (elapsed - 16_000) / 700, (19_000 - elapsed) / 350);
    const left = 52;
    const right = width - 32;
    const top = 43;
    const axisY = height - 27;
    const plotHeight = axisY - top;
    const yMax = atPole ? 30 : Math.min(30, Math.max(3, zeta * 1.25));
    const x = (value) => left + (value - 1) / 3.3 * (right - left);
    const y = (value) => axisY - value / yMax * plotHeight;
    const readoutSize = Math.min(24, Math.max(17, width / 22));

    ctx.font = `${readoutSize}px Georgia, serif`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = "#f4f2ec";
    ctx.fillText(`s = ${displayedS.toFixed(3)}`, left, 16);
    ctx.textAlign = "right";
    ctx.fillStyle = "#8ee3cf";
    ctx.fillText(atPole ? "Series diverges" : `ζ(s) ≈ ${zeta.toFixed(4)}`, right, 16);
    ctx.font = "12px system-ui";
    ctx.fillStyle = "#aeb7c8";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText("ζ(s)", left, top - 4);

    const targetStep = yMax / 4;
    const magnitude = 10 ** Math.floor(Math.log10(targetStep));
    const scaled = targetStep / magnitude;
    const tickStep = (scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10) * magnitude;
    ctx.font = "13px system-ui";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let value = 0; value <= yMax; value += tickStep) {
      ctx.strokeStyle = "#354057";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, y(value));
      ctx.lineTo(right, y(value));
      ctx.stroke();
      ctx.fillStyle = "#aeb7c8";
      ctx.fillText(String(value), left - 8, y(value));
    }

    const plotWidth = right - left;
    if (zetaSampleWidth !== plotWidth) {
      zetaSampleWidth = plotWidth;
      const count = Math.ceil(plotWidth);
      zetaSamples = Array.from({ length: count }, (_, i) => {
        const input = 1 + 3.3 * (i + 1) / count;
        return { input, output: realZetaValue(input) };
      });
    }
    const specialPoints = [
      { input: 2, output: realZetaValue(2) },
      { input: 4, output: realZetaValue(4) }
    ];
    const anchors = [...specialPoints, ...(atPole ? [] : [{ input: displayedS, output: zeta }])]
      .sort((a, b) => a.input - b.input);
    let anchorIndex = 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, plotWidth, plotHeight);
    ctx.clip();
    ctx.beginPath();
    let first = true;
    for (const sample of zetaSamples) {
      while (anchorIndex < anchors.length && anchors[anchorIndex].input <= sample.input) {
        const anchor = anchors[anchorIndex++];
        if (first) ctx.moveTo(x(anchor.input), y(anchor.output));
        else ctx.lineTo(x(anchor.input), y(anchor.output));
        first = false;
      }
      if (first) ctx.moveTo(x(sample.input), y(sample.output));
      else ctx.lineTo(x(sample.input), y(sample.output));
      first = false;
    }
    ctx.strokeStyle = "#8ee3cf";
    ctx.lineWidth = 2.5;
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = "#65718a";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(left, axisY);
    ctx.moveTo(left, axisY);
    ctx.lineTo(right, axisY);
    ctx.lineTo(right - 7, axisY - 5);
    ctx.moveTo(right, axisY);
    ctx.lineTo(right - 7, axisY + 5);
    ctx.stroke();
    ctx.font = "14px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let value = 1; value <= 4; value += 1) {
      ctx.strokeStyle = "#65718a";
      ctx.beginPath();
      ctx.moveTo(x(value), axisY - 5);
      ctx.lineTo(x(value), axisY + 5);
      ctx.stroke();
      ctx.fillStyle = "#aeb7c8";
      ctx.fillText(String(value), x(value), axisY + 10);
    }
    ctx.textAlign = "left";
    ctx.fillText("s", right + 6, axisY + 10);

    const pointY = atPole ? top - 8 : y(zeta);
    ctx.strokeStyle = "rgba(142, 227, 207, 0.55)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(x(displayedS), axisY);
    ctx.lineTo(x(displayedS), Math.max(top, pointY));
    if (pointY >= top) ctx.lineTo(left, pointY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#8ee3cf";
    ctx.beginPath();
    ctx.arc(x(displayedS), axisY, 4, 0, 2 * Math.PI);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, plotWidth, plotHeight);
    ctx.clip();
    ctx.beginPath();
    ctx.arc(x(displayedS), pointY, 6, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
    if (pointY < top) {
      const arrowX = Math.max(left + 5, x(displayedS));
      ctx.strokeStyle = "#8ee3cf";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(arrowX, top + 10);
      ctx.lineTo(arrowX, top + 1);
      ctx.lineTo(arrowX - 4, top + 5);
      ctx.moveTo(arrowX, top + 1);
      ctx.lineTo(arrowX + 4, top + 5);
      ctx.stroke();
    }

    ctx.font = `${width < 500 ? 13 : 17}px Georgia, serif`;
    ctx.fillStyle = "#ffca78";
    ctx.textBaseline = "bottom";
    specialPoints.forEach((point, index) => {
      if (elapsed < (index === 0 ? 6_500 : 16_000)) return;
      const label = index === 0 ? "(2, π²/6)" : "(4, π⁴/90)";
      ctx.beginPath();
      ctx.arc(x(point.input), y(point.output), 4, 0, 2 * Math.PI);
      ctx.fill();
      const labelWidth = ctx.measureText(label).width;
      ctx.textAlign = index === 0 ? "left" : "right";
      const labelX = index === 0 ? Math.min(right - labelWidth, x(point.input) + 8)
        : Math.max(left + labelWidth, x(point.input) - 8);
      const offset = index === 1 && width < 500 && yMax > 8 ? 22 : 10;
      ctx.fillText(label, labelX, Math.max(top + 14, y(point.output) - offset));
    });
  }

  function draw() {
    if (!slideActive) return;
    if (view === "euler-product") {
      drawEulerProduct();
      return;
    }
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const scale = window.devicePixelRatio || 1;
    const pixelWidth = Math.round(bounds.width * scale);
    const pixelHeight = Math.round(bounds.height * scale);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }

    const ctx = canvas.getContext("2d");
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, bounds.width, bounds.height);

    const width = bounds.width;
    const height = bounds.height;
    if (view === "geometric") {
      const progress = termProgress();
      highlightTerms(progress);
      drawGeometric(ctx, width, height, progress);
      return;
    }
    if (view === "harmonic") {
      const state = harmonicState();
      highlightTerms(state.progress);
      drawHarmonic(ctx, width, height, state);
      return;
    }
    if (view === "prime") {
      const state = primeScene();
      highlightTerms(state.progress);
      drawPrimeSum(ctx, width, height, state);
      return;
    }
    if (view === "real-zeta") {
      drawRealZeta(ctx, width, height);
      return;
    }
    const progress = termProgress();
    highlightTerms(progress);
    const count = Math.floor(progress);
    const sum = drawnSum(progress);
    const max = Math.ceil((limit ? limit * 1.12 : Math.max(2, sum * 1.12)) * 10) / 10;
    const left = 32;
    const right = 32;
    const plotWidth = width - left - right;
    const barTop = Math.max(48, height * 0.30);
    const barHeight = Math.min(90, height * 0.32);
    const axisY = barTop + barHeight + 20;
    const x = (value) => left + value / max * plotWidth;

    ctx.font = "14px system-ui";
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "right";
    ctx.fillStyle = "#8ee3cf";
    ctx.fillText(`Filled area ≈ ${sum.toFixed(4)}`, width - right, 22);

    // The first terms remain individually visible; later terms form one combined rectangle.
    const individualCount = Math.min(Math.ceil(progress), 8);
    for (let i = 0; i < individualCount; i += 1) {
      const start = x(sums[i]);
      const fraction = Math.min(1, progress - i);
      const blockWidth = (x(sums[i + 1]) - start) * fraction;
      ctx.fillStyle = i % 2 === 0 ? "#8ee3cf" : "#62bba9";
      ctx.fillRect(start, barTop, blockWidth, barHeight);
      ctx.strokeStyle = "#1a2030";
      ctx.lineWidth = 1;
      ctx.strokeRect(start, barTop, blockWidth, barHeight);
      if (fraction === 1 && blockWidth > 35) {
        ctx.fillStyle = "#10131b";
        ctx.font = "600 14px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(terms[i].label, start + blockWidth / 2, barTop + barHeight / 2);
      }
    }
    drawGroupedTerms(ctx, x, barTop, barHeight, sum, count);

    ctx.strokeStyle = "#65718a";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left, axisY);
    ctx.lineTo(width - right, axisY);
    ctx.stroke();
    ctx.textBaseline = "top";
    ctx.textAlign = "center";
    ctx.font = "13px system-ui";
    ctx.fillStyle = "#aeb7c8";
    ctx.fillText("0", left, axisY + 8);
    ctx.fillText(max.toFixed(1), width - right, axisY + 8);

    if (limit) {
      ctx.strokeStyle = "#ffca78";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x(limit), barTop - 14);
      ctx.lineTo(x(limit), axisY + 4);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#ffca78";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(exactLimit && status === "finished" ? exactLimit : "limit",
        x(limit), barTop - 18);
    }

  }

  function updateControls() {
    replayButton.disabled = reducedMotion;
  }

  function stopLoop() {
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    lastTimestamp = null;
  }

  function startLoop() {
    if (frameId === null && status === "playing" && slideActive
        && document.visibilityState === "visible") {
      frameId = requestAnimationFrame(tick);
    }
  }

  function tick(timestamp) {
    frameId = null;
    if (status !== "playing" || !slideActive || document.visibilityState !== "visible") return;
    if (lastTimestamp !== null) elapsed += Math.min(timestamp - lastTimestamp, 100);
    lastTimestamp = timestamp;
    if (elapsed >= duration) {
      finish();
      return;
    }
    draw();
    startLoop();
  }

  function finish() {
    stopLoop();
    elapsed = duration;
    status = "finished";
    updateControls();
    draw();
  }

  function replay() {
    hasAutoPlayed = true;
    stopLoop();
    elapsed = 0;
    if (reducedMotion) {
      finish();
      return;
    }
    status = "playing";
    updateControls();
    draw();
    startLoop();
  }

  if (view === "euler-product") {
    const steps = [
      [[2500, 3300]],
      [[6500, 7000]],
      [[10000, 10500], [11000, 11500]],
      [[14500, 15000], [15500, 16000]],
      [[19000, 19500], [20000, 20500]],
      [[23500, 24000], [24500, 25000]],
      [[28000, 28500], [29500, 30300]],
      [[32500, 33000]],
      [[36000, 36500], [38000, 38800]]
    ];
    let step = 0;
    let segments = [];
    let segmentIndex = 0;

    function tickEuler(timestamp) {
      frameId = null;
      if (!slideActive || document.visibilityState !== "visible") {
        lastTimestamp = null;
        return;
      }
      if (lastTimestamp !== null) elapsed += Math.min(timestamp - lastTimestamp, 100);
      lastTimestamp = timestamp;
      const end = segments[segmentIndex][1];
      if (elapsed >= end) {
        elapsed = end;
        drawEulerProduct();
        segmentIndex += 1;
        if (segmentIndex === segments.length) {
          segments = [];
          lastTimestamp = null;
          return;
        }
        elapsed = segments[segmentIndex][0];
      }
      drawEulerProduct();
      frameId = requestAnimationFrame(tickEuler);
    }

    function sync() {
      const active = slide.classList.contains("active");
      const nextStep = slide.querySelectorAll(".euler-reveals [data-reveal]:not([hidden])").length;
      if (active === slideActive && nextStep === step) return;
      const forward = active && slideActive && nextStep === step + 1;
      stopLoop();
      segments = [];
      slideActive = active;
      step = nextStep;
      if (!active) return;
      if (forward && !reducedMotion) {
        segments = steps[step - 1];
        segmentIndex = 0;
        elapsed = segments[0][0];
        drawEulerProduct();
        if (document.visibilityState === "visible") frameId = requestAnimationFrame(tickEuler);
      } else {
        elapsed = step ? steps[step - 1].at(-1)[1] : 0;
        drawEulerProduct();
      }
    }

    document.addEventListener("visibilitychange", () => {
      lastTimestamp = null;
      if (document.visibilityState === "visible" && slideActive && segments.length && frameId === null) {
        frameId = requestAnimationFrame(tickEuler);
      } else if (document.visibilityState !== "visible" && frameId !== null) {
        cancelAnimationFrame(frameId);
        frameId = null;
      }
    });
    return { sync, isAnimating: () => slideActive && segments.length > 0 };
  }

  function onClick(button, action) {
    button.addEventListener("click", () => {
      action();
      button.blur();
    });
  }
  onClick(replayButton, replay);

  new MutationObserver(() => {
    const nowActive = slide.classList.contains("active");
    if (nowActive === slideActive) return;
    slideActive = nowActive;
    if (!slideActive) {
      stopLoop();
      if (status === "playing") status = "paused";
      updateControls();
    } else if (!hasAutoPlayed) {
      replay();
    } else {
      if (status === "paused") {
        status = "playing";
        startLoop();
      }
      draw();
    }
  }).observe(slide, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") startLoop();
    else stopLoop();
  });
  window.addEventListener("resize", draw);
  updateControls();
}

const geometricTerms = Array.from({ length: 14 }, (_, index) => ({
  value: 1 / 2 ** index,
  label: index === 0 ? "1" : `1/${2 ** index}`
}));
const harmonicTerms = Array.from({ length: 32 }, (_, index) => ({
  value: 1 / (index + 1),
  label: index === 0 ? "1" : `1/${index + 1}`
}));
const squareTerms = Array.from({ length: 10_000 }, (_, index) => ({
  value: 1 / (index + 1) ** 2,
  label: index === 0 ? "1" : `1/${index + 1}²`
}));
const primeTerms = [2, 3, 5, 7, 11, 13, 17, 19]
  .map((prime) => ({ value: 1 / prime, label: `1/${prime}` }));

createSeriesAnimation({
  canvas: document.querySelector("#geometricSeries"),
  terms: geometricTerms, duration: 16_000, view: "geometric"
});
createSeriesAnimation({
  canvas: document.querySelector("#harmonicSeries"), terms: harmonicTerms, duration: 90_000, view: "harmonic"
});
createSeriesAnimation({
  canvas: document.querySelector("#squareSeries"),
  terms: squareTerms, limit: Math.PI ** 2 / 6, exactLimit: "π²/6"
});
createSeriesAnimation({
  canvas: document.querySelector("#primeSeries"), terms: primeTerms, duration: 90_000, view: "prime"
});
createSeriesAnimation({
  canvas: document.querySelector("#realZeta"), terms: [], duration: 35_000, view: "real-zeta"
});
eulerProduct = createSeriesAnimation({
  element: document.querySelector("#eulerProduct"), terms: [], duration: 44_000, view: "euler-product"
});
