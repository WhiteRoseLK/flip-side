/** The main pointer is a finger (phone, tablet): no hover, a modest GPU, a dense screen. */
export const touchFirst = window.matchMedia('(pointer: coarse)').matches;

/** A finger may be used at all, even if a mouse or trackpad is the main pointer. */
export const touchCapable = window.matchMedia('(any-pointer: coarse)').matches;
