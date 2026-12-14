/**
 * A click in the YouTube player moves keyboard focus into its iframe, where the page's shortcuts
 * (Space, Escape) no longer arrive. Gives focus back to the page if an iframe holds it, and
 * returns whether it did. Called when the mouse leaves the screen, when the page is pressed
 * anywhere else, and when the record leaves the turntable.
 */
export function takeFocusBackFromFrame(
  doc: Document = document,
  focusWindow: () => void = () => window.focus(),
): boolean {
  const active = doc.activeElement as HTMLElement | null;
  if (active?.tagName !== 'IFRAME') return false;
  active.blur();
  focusWindow();
  return true;
}
