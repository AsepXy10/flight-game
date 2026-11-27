// Merapi Ridge Run — keyboard and mouse.
// One object holds the whole control state; the flight model reads it, the
// menus read the edge-triggered presses. Mouse steering is optional: moving
// the pointer above or below the aircraft pitches toward it, clicking boosts.

import { KEYS } from './config.js';

export function newInput() {
  return {
    held: new Set(),
    pressed: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    mouseSeen: false,
  };
}

function codeMatches(list, code) {
  return list.includes(code);
}

// Bind listeners on a window/canvas pair. Returns a detach function.
export function bindInput(input, target, canvas) {
  const down = (e) => {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    input.held.add(e.code);
    input.pressed.add(e.code);
  };
  const up = (e) => {
    input.held.delete(e.code);
  };
  const blur = () => {
    input.held.clear();
    input.mouseDown = false;
  };
  const move = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
    input.mouseSeen = true;
  };
  const press = (e) => {
    move(e);
    input.mouseDown = true;
  };
  const release = () => {
    input.mouseDown = false;
  };
  target.addEventListener('keydown', down);
  target.addEventListener('keyup', up);
  target.addEventListener('blur', blur);
  canvas.addEventListener('mousemove', move);
  canvas.addEventListener('mousedown', press);
  target.addEventListener('mouseup', release);
  return () => {
    target.removeEventListener('keydown', down);
    target.removeEventListener('keyup', up);
    target.removeEventListener('blur', blur);
    canvas.removeEventListener('mousemove', move);
    canvas.removeEventListener('mousedown', press);
    target.removeEventListener('mouseup', release);
  };
}

// The control frame the flight model reads each tick. Mouse steering blends
// in only while the pointer has actually moved over the canvas.
export function readControls(input, planeScreenY) {
  const held = input.held;
  const ctl = {
    climb: KEYS.climb.some((c) => held.has(c)),
    descend: KEYS.descend.some((c) => held.has(c)),
    throttleUp: KEYS.throttleUp.some((c) => held.has(c)),
    throttleDown: KEYS.throttleDown.some((c) => held.has(c)),
    boost: KEYS.boost.some((c) => held.has(c)) || input.mouseDown,
  };
  if (input.mouseSeen && !ctl.climb && !ctl.descend) {
    const dy = planeScreenY - input.mouseY;
    if (dy > 24) ctl.climb = true;
    else if (dy < -24) ctl.descend = true;
  }
  return ctl;
}

// True once when the key was pressed since the last call to consumePresses.
export function wasPressed(input, list) {
  return list.some((c) => input.pressed.has(c));
}

// Clear the edge-triggered presses; call once per frame after the menus read them.
export function consumePresses(input) {
  input.pressed.clear();
}
