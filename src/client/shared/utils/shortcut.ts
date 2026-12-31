const BusyPlaces =
  "input, textarea, select, [contenteditable='true'], [role='dialog']";

export function readShortcut(event: KeyboardEvent) {
  const { target, key } = event;
  if (event.metaKey || event.ctrlKey || event.altKey) return undefined;
  if (target instanceof Element && target.closest(BusyPlaces)) return undefined;
  return key.length === 1 ? key.toLowerCase() : key;
}
