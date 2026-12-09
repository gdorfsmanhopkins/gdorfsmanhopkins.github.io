/* Replayable animation for the opening prime number line. */

const primeLineCanvas = document.querySelector("#primeLine");
const openingSlide = primeLineCanvas.closest(".slide");
const approachDuration = 6_000;
const holdDuration = 1_000;
const accelerationDuration = 5_000;
const animationDuration = approachDuration + holdDuration + accelerationDuration;
const finalHoldDuration = 2_000;
const cycleDuration = animationDuration + finalHoldDuration;
const initialRange = 12;
const pauseRange = 120;
const finalRange = 2_000;
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let elapsed = 0;
let startedAt = null;
let frameId = null;
let completed = false;
let slideIsVisible = openingSlide.classList.contains("active")
  && document.visibilityState === "visible";

function animationCanRun() {
  return !completed && slideIsVisible && document.visibilityState === "visible";
}

function stopAnimationFrame() {
  if (frameId !== null) {
    cancelAnimationFrame(frameId);
    frameId = null;
  }

  if (startedAt !== null) {
    elapsed += performance.now() - startedAt;
    startedAt = null;
  }
}

function rangeAtElapsedTime(currentElapsed) {
  if (currentElapsed < approachDuration) {
    const progress = currentElapsed / approachDuration;
    const easedProgress = 1 - (1 - progress) ** 3;
    return initialRange + (pauseRange - initialRange) * easedProgress;
  }

  if (currentElapsed < approachDuration + holdDuration) {
    return pauseRange;
  }

  const progress = Math.min(
    (currentElapsed - approachDuration - holdDuration) / accelerationDuration,
    1
  );
  const easedProgress = progress * progress * (3 - 2 * progress);
  return pauseRange + (finalRange - pauseRange) * easedProgress;
}

function animate(timestamp) {
  frameId = null;
  if (!animationCanRun()) return;

  if (startedAt === null) startedAt = timestamp;

  const currentElapsed = (elapsed + timestamp - startedAt) % cycleDuration;
  drawPrimeNumberLine(rangeAtElapsedTime(currentElapsed));

  frameId = requestAnimationFrame(animate);
}

function startAnimationFrame() {
  if (frameId === null && animationCanRun()) {
    frameId = requestAnimationFrame(animate);
  }
}

function updateSlideVisibility() {
  const isVisible = openingSlide.classList.contains("active")
    && document.visibilityState === "visible";
  if (isVisible === slideIsVisible) return;

  slideIsVisible = isVisible;
  if (slideIsVisible) {
    startAnimationFrame();
  } else {
    stopAnimationFrame();
  }
}

document.addEventListener("visibilitychange", updateSlideVisibility);

const slideObserver = new MutationObserver(updateSlideVisibility);
slideObserver.observe(openingSlide, { attributes: true, attributeFilter: ["class"] });

preparePrimeNumberLineFlags(finalRange);

if (prefersReducedMotion) {
  drawPrimeNumberLine(finalRange);
  elapsed = animationDuration;
  completed = true;
} else {
  drawPrimeNumberLine(initialRange);
  startAnimationFrame();
}
