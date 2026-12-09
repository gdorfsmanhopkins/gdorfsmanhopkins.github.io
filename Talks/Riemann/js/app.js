/* Slideshow navigation and shared event handling. */

const slides = Array.from(document.querySelectorAll(".slide"));
const counter = document.querySelector("#counter");
const progressBar = document.querySelector("#bar");
const previousButton = document.querySelector("#prev");
const nextButton = document.querySelector("#next");

let currentSlideIndex = 0;
let currentRevealIndex = 0;
let transitionAnimations = [];
let eulerProduct = null;

function updateZeroScaleAccessibility() {
  const morph = document.querySelector("#zeroScaleMorph");
  document.querySelector(".zero-scale-original").setAttribute("aria-hidden", !morph.hidden);
  document.querySelector(".zero-scale-replacement").setAttribute("aria-hidden", morph.hidden);
}

function cancelLogTransition() {
  transitionAnimations.forEach((animation) => animation.cancel());
  transitionAnimations = [];
}

function animateLogTransition(target) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const expression = target.closest(".log-rhs");
  const options = { duration: 1_600, easing: "ease-in-out" };

  function move(sourceSelector, targetSelector) {
    const source = expression.querySelector(sourceSelector).getBoundingClientRect();
    const destination = expression.querySelector(targetSelector);
    const end = destination.getBoundingClientRect();
    return destination.animate([
      { transform: `translate(${source.left - end.left}px, ${source.top - end.top}px)` },
      { transform: "translate(0, 0)" }
    ], options);
  }

  transitionAnimations = [
    move(".log-source-operator", ".log-target-operator"),
    move(".log-source-symbol", ".log-target-symbol"),
    move(".log-source-factor", ".log-target-factor"),
    expression.querySelector(".log-sigma").animate([
      { opacity: 0, offset: 0 }, { opacity: 0, offset: 0.35 },
      { opacity: 1, offset: 0.7 }, { opacity: 1, offset: 1 }
    ], options),
    expression.querySelector(".log-pi").animate([
      { opacity: 1, offset: 0 }, { opacity: 1, offset: 0.35 },
      { opacity: 0, offset: 0.7 }, { opacity: 0, offset: 1 }
    ], options),
    ...Array.from(expression.querySelectorAll(".log-source-paren"), (paren) => paren.animate([
      { visibility: "visible", opacity: 1, offset: 0 },
      { visibility: "visible", opacity: 0, offset: 0.45 },
      { visibility: "visible", opacity: 0, offset: 1 }
    ], options)),
    ...Array.from(expression.querySelectorAll(".log-target-paren"), (paren) => paren.animate([
      { opacity: 0, offset: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1, offset: 1 }
    ], options))
  ];
  transitionAnimations[0].onfinish = () => { transitionAnimations = []; };
}

function updateNavigation() {
  const revealCount = slides[currentSlideIndex].querySelectorAll("[data-reveal]").length;
  previousButton.disabled = currentSlideIndex === 0 && currentRevealIndex === 0;
  nextButton.disabled = currentSlideIndex === slides.length - 1 && currentRevealIndex === revealCount;
}

function showSlide(requestedIndex, revealAll = false) {
  currentSlideIndex = Math.max(0, Math.min(slides.length - 1, requestedIndex));
  const reveals = slides[currentSlideIndex].querySelectorAll("[data-reveal]");
  currentRevealIndex = revealAll ? reveals.length : 0;
  reveals.forEach((element, index) => {
    element.hidden = index >= currentRevealIndex;
  });

  slides.forEach((slide, index) => {
    slide.classList.toggle("active", index === currentSlideIndex);
  });

  counter.textContent = `${currentSlideIndex + 1} / ${slides.length}`;
  progressBar.style.width = `${((currentSlideIndex + 1) / slides.length) * 100}%`;
  updateNavigation();

  drawPrimeNumberLine();
  complexZeta.sync();
  zetaGrid.sync();
  storyboard.sync();
  eulerProduct?.sync();
  updateZeroScaleAccessibility();
}

function advance() {
  if (transitionAnimations.length || complexZeta.isAnimating() || zetaGrid.isAnimating()
      || storyboard.isAnimating() || eulerProduct?.isAnimating()) return;
  const reveals = slides[currentSlideIndex].querySelectorAll("[data-reveal]");
  if (currentRevealIndex < reveals.length) {
    reveals[currentRevealIndex].hidden = false;
    if (reveals[currentRevealIndex].hasAttribute("data-log-transform")) {
      animateLogTransition(reveals[currentRevealIndex]);
    }
    currentRevealIndex += 1;
    updateNavigation();
    complexZeta.sync();
    zetaGrid.sync();
    storyboard.sync();
    eulerProduct?.sync();
    updateZeroScaleAccessibility();
  } else if (currentSlideIndex < slides.length - 1) {
    showSlide(currentSlideIndex + 1);
  }
}

function goBack() {
  cancelLogTransition();
  const reveals = slides[currentSlideIndex].querySelectorAll("[data-reveal]");
  if (currentRevealIndex > 0) {
    currentRevealIndex -= 1;
    reveals[currentRevealIndex].hidden = true;
    updateNavigation();
    complexZeta.sync();
    zetaGrid.sync();
    storyboard.sync();
    eulerProduct?.sync();
    updateZeroScaleAccessibility();
  } else if (currentSlideIndex > 0) {
    showSlide(currentSlideIndex - 1, true);
  }
}

previousButton.addEventListener("click", goBack);
nextButton.addEventListener("click", advance);

document.addEventListener("keydown", (event) => {
  if (["Enter", " "].includes(event.key) && event.target instanceof Element
      && event.target.closest("button, input:not([type=range]), select, textarea, a")) return;
  if (event.target instanceof HTMLInputElement && event.target.type === "range"
      && ["ArrowLeft", "ArrowRight", "PageUp", "PageDown", "Home", "End"].includes(event.key)) return;
  if (["ArrowRight", " ", "PageDown", "Enter"].includes(event.key)) {
    event.preventDefault();
    advance();
  }

  if (["ArrowLeft", "PageUp"].includes(event.key)) {
    event.preventDefault();
    goBack();
  }
});

window.addEventListener("resize", () => {
  drawPrimeNumberLine();
});
showSlide(0);
