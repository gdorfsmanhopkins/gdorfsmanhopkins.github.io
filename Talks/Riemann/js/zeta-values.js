/* Dirichlet-series values and a tail estimate for Re(z) > 1. */
const zetaValues = (() => {
  function term(n, realPart, imaginaryPart) {
    const magnitude = n ** -realPart;
    const angle = -imaginaryPart * Math.log(n);
    return { real: magnitude * Math.cos(angle), imag: magnitude * Math.sin(angle) };
  }

  function approximateLimit(sum, n, realPart, imaginaryPart) {
    // Approximate the tail after N by its integral minus half the Nth term.
    const power = term(n, realPart, imaginaryPart);
    const denominator = (realPart - 1) ** 2 + imaginaryPart ** 2;
    const integralReal = n * (power.real * (realPart - 1) + power.imag * imaginaryPart) / denominator;
    const integralImag = n * (power.imag * (realPart - 1) - power.real * imaginaryPart) / denominator;
    return {
      real: sum.real + integralReal - power.real / 2,
      imag: sum.imag + integralImag - power.imag / 2
    };
  }

  function evaluate(realPart, imaginaryPart, count) {
    let real = 0;
    let imag = 0;
    for (let n = 1; n <= count; n += 1) {
      const value = term(n, realPart, imaginaryPart);
      real += value.real;
      imag += value.imag;
    }
    return approximateLimit({ real, imag }, count, realPart, imaginaryPart);
  }

  function evaluateContinued(realPart, imaginaryPart, count) {
    if (realPart === 1 && imaginaryPart === 0) {
      throw new RangeError("Zeta has a pole at 1");
    }

    const result = evaluate(realPart, imaginaryPart, count);
    const coefficients = [1 / 12, -1 / 720, 1 / 30240, -1 / 1209600];
    let risingReal = 1;
    let risingImag = 0;
    let factors = 0;

    // Euler–Maclaurin corrections analytically continue the tail estimate.
    coefficients.forEach((coefficient, index) => {
      while (factors < 2 * index + 1) {
        const nextReal = risingReal * (realPart + factors) - risingImag * imaginaryPart;
        risingImag = risingReal * imaginaryPart + risingImag * (realPart + factors);
        risingReal = nextReal;
        factors += 1;
      }
      const power = term(count, realPart + 2 * index + 1, imaginaryPart);
      result.real += coefficient * (risingReal * power.real - risingImag * power.imag);
      result.imag += coefficient * (risingReal * power.imag + risingImag * power.real);
    });
    return result;
  }

  return { term, approximateLimit, evaluate, evaluateContinued };
})();
