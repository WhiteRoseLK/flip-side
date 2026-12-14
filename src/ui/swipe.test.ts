import { describe, expect, it } from 'vitest';
import { createSwipe } from './swipe';

describe('swipe', () => {
  it('steps once per threshold dragged, leftwards meaning next', () => {
    const swipe = createSwipe(40);
    swipe.start(300);
    expect(swipe.move(280)).toBe(0);
    expect(swipe.move(255)).toBe(1); // 45 px to the left
    expect(swipe.move(215)).toBe(1); // 85 px: one more
    expect(swipe.move(300)).toBe(-2); // back to the start
  });

  it('tells a drag from a tap', () => {
    const tap = createSwipe(40);
    tap.start(100);
    tap.move(104);
    expect(tap.end()).toBe(false);

    const drag = createSwipe(40);
    drag.start(100);
    drag.move(30);
    expect(drag.end()).toBe(true);
  });

  it('ignores moves without a start', () => {
    const swipe = createSwipe(40);
    expect(swipe.move(10)).toBe(0);
    expect(swipe.end()).toBe(false);
  });
});
