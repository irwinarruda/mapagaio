export function revealFrom(control: Element, change: () => void) {
  const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (isStill || !("startViewTransition" in document)) {
    change();
    return;
  }
  const { left, top, width, height } = control.getBoundingClientRect();
  const x = left + width / 2;
  const y = top + height / 2;
  const reach = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );
  const { style } = document.documentElement;
  style.setProperty("--reveal-at", `${x}px ${y}px`);
  style.setProperty("--reveal-reach", `${reach}px`);
  const { ready } = document.startViewTransition(change);
  ready.catch(() => {});
}
