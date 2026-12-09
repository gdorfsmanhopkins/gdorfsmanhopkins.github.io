/* Prime-counting data and drawing functions. */

function isPrime(number) {
  if (number < 2) return false;

  for (let divisor = 2; divisor * divisor <= number; divisor += 1) {
    if (number % divisor === 0) return false;
  }

  return true;
}

function countPrimesUpTo(maximum) {
  const counts = [];
  let count = 0;

  for (let number = 1; number <= maximum; number += 1) {
    if (isPrime(number)) count += 1;
    counts.push(count);
  }

  return counts;
}


let primeNumberLineEnd = 12;
let primeNumberLineFlags = new Uint8Array();

function preparePrimeNumberLineFlags(maximum) {
  if (primeNumberLineFlags.length > maximum) return;

  primeNumberLineFlags = new Uint8Array(maximum + 1);
  primeNumberLineFlags.fill(1, 2);

  for (let prime = 2; prime * prime <= maximum; prime += 1) {
    if (!primeNumberLineFlags[prime]) continue;

    for (let multiple = prime * prime; multiple <= maximum; multiple += prime) {
      primeNumberLineFlags[multiple] = 0;
    }
  }
}

/* Draw the opening number line, highlighting prime numbers. */
function drawPrimeNumberLine(last = primeNumberLineEnd) {
  const canvas = document.querySelector("#primeLine");
  if (!canvas) return;

  const bounds = canvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;

  primeNumberLineEnd = last;

  const deviceScale = window.devicePixelRatio || 1;
  const pixelWidth = Math.round(bounds.width * deviceScale);
  const pixelHeight = Math.round(bounds.height * deviceScale);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }

  const context = canvas.getContext("2d");
  context.setTransform(deviceScale, 0, 0, deviceScale, 0, 0);

  const width = bounds.width;
  const height = bounds.height;
  const first = 1;
  const left = 34;
  const right = 34;
  const lineY = Math.round(height * 0.53);
  const plotWidth = width - left - right;
  const step = plotWidth / (last - first);
  const targetLabelInterval = Math.max(5, (last - first) * 45 / plotWidth);
  const labelPower = 10 ** Math.floor(Math.log10(targetLabelInterval));
  const labelScale = targetLabelInterval / labelPower;
  const labelInterval = (labelScale <= 1 ? 1 : labelScale <= 2 ? 2 : labelScale <= 5 ? 5 : 10)
    * labelPower;
  const tickInterval = Math.max(1, Math.ceil(8 / step));
  const markerRadius = Math.max(1, Math.min(4.2, step * 0.42));
  const primeTickHalfHeight = Math.max(2.5, Math.min(9, step * 1.2));
  const otherTickHalfHeight = Math.min(5, step * 0.6);
  const finalInteger = Math.floor(last);

  preparePrimeNumberLineFlags(finalInteger);

  context.clearRect(0, 0, width, height);

  // Main number line and arrow.
  context.strokeStyle = "#354057";
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(left - 8, lineY);
  context.lineTo(width - right + 10, lineY);
  context.lineTo(width - right + 3, lineY - 5);
  context.moveTo(width - right + 10, lineY);
  context.lineTo(width - right + 3, lineY + 5);
  context.stroke();

  context.beginPath();
  context.strokeStyle = "#65718a";
  context.lineWidth = 1;
  for (let number = first; number <= finalInteger; number += 1) {
    if (primeNumberLineFlags[number] || (number - first) % tickInterval !== 0) continue;

    const x = left + (number - first) * step;
    context.moveTo(x, lineY - otherTickHalfHeight);
    context.lineTo(x, lineY + otherTickHalfHeight);
  }
  context.stroke();

  context.beginPath();
  context.strokeStyle = "#8ee3cf";
  context.lineWidth = 1.5;
  for (let number = 2; number <= finalInteger; number += 1) {
    if (!primeNumberLineFlags[number]) continue;

    const x = left + (number - first) * step;
    context.moveTo(x, lineY - primeTickHalfHeight);
    context.lineTo(x, lineY + primeTickHalfHeight);
  }
  context.stroke();

  context.fillStyle = "#8ee3cf";
  context.beginPath();
  for (let number = 2; number <= finalInteger; number += 1) {
    if (!primeNumberLineFlags[number]) continue;

    const x = left + (number - first) * step;
    context.moveTo(x + markerRadius, lineY);
    context.arc(x, lineY, markerRadius, 0, Math.PI * 2);
  }
  context.fill();

  context.textAlign = "center";
  context.textBaseline = "top";
  for (let number = first; number <= finalInteger; number += 1) {
    if (number === first || number % labelInterval === 0) {
      const x = left + (number - first) * step;
      const prime = primeNumberLineFlags[number] === 1;
      context.fillStyle = prime ? "#8ee3cf" : "#aeb7c8";
      context.font = prime ? "600 12px system-ui" : "11px system-ui";
      context.fillText(String(number), x, lineY + 15);
    }
  }

  context.textAlign = "left";
  context.textBaseline = "alphabetic";
  context.fillStyle = "#aeb7c8";
  context.font = "13px system-ui";
  context.fillText("Primes", left, 22);
  context.fillStyle = "#8ee3cf";
  context.beginPath();
  context.arc(left + 52, 18, 4, 0, Math.PI * 2);
  context.fill();
}
