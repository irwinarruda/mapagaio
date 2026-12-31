const KeysWithoutPower = /^(Escape|Shift|Control|Alt|Meta)/;
const TapPx = 10;
const ClickAfterTouchMs = 700;

export function createTapReader() {
  let start: Touch | undefined;
  let touchedAt = Number.NEGATIVE_INFINITY;

  return (event: MouseEvent | TouchEvent | KeyboardEvent) => {
    if ("key" in event)
      return !event.repeat && !KeysWithoutPower.test(event.key);
    if (!("touches" in event)) {
      return event.timeStamp - touchedAt > ClickAfterTouchMs;
    }
    const [finger] = event.changedTouches;
    touchedAt = event.timeStamp;
    if (event.type === "touchstart") {
      start = event.touches.length === 1 ? finger : undefined;
      return false;
    }
    if (!start || !finger) return false;
    const { clientX, clientY } = start;
    const moved = Math.hypot(
      finger.clientX - clientX,
      finger.clientY - clientY,
    );
    return moved <= TapPx;
  };
}
