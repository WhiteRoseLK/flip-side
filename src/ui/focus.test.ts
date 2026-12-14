import { describe, expect, it, vi } from 'vitest';
import { takeFocusBackFromFrame } from './focus';

const fakeDoc = (tagName: string) => {
  const blur = vi.fn();
  return { doc: { activeElement: { tagName, blur } } as unknown as Document, blur };
};

describe('takeFocusBackFromFrame', () => {
  it('takes keyboard focus back from an embedded player', () => {
    const { doc, blur } = fakeDoc('IFRAME');
    const focusWindow = vi.fn();
    expect(takeFocusBackFromFrame(doc, focusWindow)).toBe(true);
    expect(blur).toHaveBeenCalled();
    expect(focusWindow).toHaveBeenCalled();
  });

  it('leaves focus alone anywhere else (a button, the page)', () => {
    for (const tag of ['BUTTON', 'BODY']) {
      const { doc, blur } = fakeDoc(tag);
      const focusWindow = vi.fn();
      expect(takeFocusBackFromFrame(doc, focusWindow)).toBe(false);
      expect(blur).not.toHaveBeenCalled();
      expect(focusWindow).not.toHaveBeenCalled();
    }
  });
});
