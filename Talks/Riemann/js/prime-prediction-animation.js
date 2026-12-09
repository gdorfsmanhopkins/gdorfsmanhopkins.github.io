/* The principal-value logarithmic integral: Li(x) = Ei(log x), for x > 1. */
function logarithmicIntegral(x) {
  const u = Math.log(x);
  let sum = 0;
  let term = 1;
  for (let k = 1; k <= 100; k += 1) {
    term *= u / k;
    const addition = term / k;
    sum += addition;
    if (Math.abs(addition) < 1e-14 * Math.abs(sum)) break;
  }
  return 0.5772156649015329 + Math.log(u) + sum;
}

function drawLogarithmicIntegral({ context, cursor, left, top, plotWidth, plotHeight, toX, toY }) {
  const color = "#ffca78";

  context.save();
  context.fillStyle = color;
  context.font = "600 14px system-ui";
  context.textAlign = "left";
  context.textBaseline = "alphabetic";
  context.fillText("Li(x)", left + 6, 20);

  if (cursor >= 2) {
    context.beginPath();
    context.rect(left, top, plotWidth, plotHeight);
    context.clip();
    context.beginPath();
    context.moveTo(toX(2), toY(logarithmicIntegral(2)));

    // Sample in screen space, including the exact moving endpoint.
    const endX = toX(cursor);
    for (let pixel = toX(2) + 2; pixel < endX; pixel += 2) {
      const x = 2 + (cursor - 2) * (pixel - toX(2)) / (endX - toX(2));
      context.lineTo(pixel, toY(logarithmicIntegral(x)));
    }
    context.lineTo(endX, toY(logarithmicIntegral(cursor)));
    context.strokeStyle = color;
    context.lineWidth = 2.5;
    context.lineJoin = "round";
    context.stroke();
  }
  context.restore();
}

createPrimeStaircaseAnimation({
  canvas: document.querySelector("#predictionChart"),
  replayButton: document.querySelector("#predictionReplay"),
  drawOverlay: drawLogarithmicIntegral,
  overlayMaximum: (x) => x >= 2 ? logarithmicIntegral(x) : 0,
  finalX: 10_000
});
