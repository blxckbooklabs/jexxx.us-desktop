/** Wait until an element participates in layout with non-zero bounds. */
export function waitForNonZeroSize(
  el: HTMLElement,
  maxFrames = 90,
): Promise<boolean> {
  return new Promise((resolve) => {
    let frames = 0;
    const tick = () => {
      const { width, height } = el.getBoundingClientRect();
      if (width >= 80 && height >= 40) {
        resolve(true);
        return;
      }
      frames += 1;
      if (frames >= maxFrames) {
        resolve(false);
        return;
      }
      requestAnimationFrame(tick);
    };
    tick();
  });
}

/** Run several deferred fits so xterm catches up after flex dock changes. */
export function burstFit(runFit: () => void): void {
  runFit();
  requestAnimationFrame(() => {
    runFit();
    requestAnimationFrame(() => {
      runFit();
      requestAnimationFrame(runFit);
    });
  });
  window.setTimeout(runFit, 16);
  window.setTimeout(runFit, 64);
  window.setTimeout(runFit, 200);
}