// Merapi Ridge Run — the aircraft: state and the flight model.
// The plane flies in a vertical slice of the world: x runs along the leg,
// y is altitude in metres, pitch is the nose angle. Speed comes from the
// throttle, lift comes from speed and pitch, gravity always pulls. There is
// no autopilot: hold the throttle and the pitch, or the ridge wins.

import { PLANE, WORLD, SCORE } from './config.js';
import { groundAt } from './world.js';

// A fresh aircraft at the start of a leg, sitting on the departure strip.
// `startY` is the ground height there plus a small clearance.
export function newPlane(startY = 125) {
  return {
    x: 120,
    y: startY,
    speed: 0,
    pitch: 0,
    throttle: 0.55,
    fuel: 100,
    damage: 0,
    onGround: true,
    boosting: false,
    stalled: false,
  };
}

// One physics step. `ctl` is { climb, descend, throttleUp, throttleDown, boost }
// with booleans; `dt` is seconds since the last step (clamped by the caller).
// Returns an event string when something worth a sound or a message happens:
// 'takeoff' | 'stall' | 'recover' | null.
export function stepPlane(plane, ctl, world, dt) {
  let event = null;

  // Throttle answers at every speed: hold right to spool up, left to spool down.
  if (ctl.throttleUp) plane.throttle = Math.min(1, plane.throttle + dt * 0.55);
  if (ctl.throttleDown) plane.throttle = Math.max(0, plane.throttle - dt * 0.7);
  plane.boosting = ctl.boost && plane.fuel > 0 && !plane.onGround;

  // Pitch: up climbs, down dives; the stick is lighter at low speed.
  const authority = 0.45 + 0.55 * Math.min(1, plane.speed / PLANE.maxSpeed);
  if (ctl.climb) plane.pitch = Math.min(PLANE.maxPitch, plane.pitch + PLANE.pitchRate * authority * dt);
  if (ctl.descend) plane.pitch = Math.max(-PLANE.maxPitch, plane.pitch - PLANE.pitchRate * authority * dt);
  if (!ctl.climb && !ctl.descend) plane.pitch *= Math.max(0, 1 - dt * 1.4);

  // Engine push, drag, and the boost bottle.
  const thrust = PLANE.accel * plane.throttle + (plane.boosting ? PLANE.boostAccel : 0);
  plane.speed += (thrust - PLANE.drag * plane.speed) * dt;
  plane.speed = Math.max(0, Math.min(PLANE.maxSpeed * 1.25, plane.speed));

  // Rolling resistance on the ground, and brakes when the throttle is cut:
  // without these a touchdown at cruise throttle would roll forever.
  if (plane.onGround) {
    plane.speed -= 2.5 * dt;
    if (plane.throttle < 0.3) plane.speed -= 6 * dt;
    plane.speed = Math.max(0, plane.speed);
  }

  // Lift: the wing flies when it is fast enough and pitched. Below stall
  // speed the nose drops and the aircraft sinks, whatever the stick says.
  // And even above the stall, a slow wing does not hold the weight: below
  // level speed the aircraft sinks gently at level pitch, so a landing
  // needs a real flare and a takeoff needs real speed.
  const wasStalled = plane.stalled;
  plane.stalled = !plane.onGround && plane.speed < PLANE.stallSpeed;
  if (plane.stalled && !wasStalled) event = 'stall';
  if (!plane.stalled && wasStalled) event = 'recover';
  const lift = plane.stalled ? 0.25 : 1;
  const sink = Math.max(0, 45 - plane.speed) * 0.22;
  const vy = Math.sin(plane.pitch) * plane.speed * lift - sink - (plane.stalled ? 14 : 0);
  const vx = Math.cos(plane.pitch) * plane.speed;

  plane.x += vx * dt;
  plane.y += vy * dt;

  // Fuel: the throttle drinks it, the boost gulps it.
  const burn = PLANE.fuelBurn * (0.25 + plane.throttle) + (plane.boosting ? PLANE.boostBurn : 0);
  plane.fuel = Math.max(0, plane.fuel - burn * dt);

  // The ground: rolling on it, taking off from it, or hitting it.
  const ground = groundAt(world.ground, plane.x);
  const runway = world.runway;
  if (plane.onGround) {
    // Rolling: the strip holds the aircraft on the ground, and the takeoff
    // check runs even when a downslope lets the wheels leave early.
    if (plane.y <= ground + 2) plane.y = ground + 2;
    if (plane.speed > 32 && plane.pitch > 0.08) {
      plane.onGround = false;
      event = 'takeoff';
    }
  } else if (plane.y <= ground + 2) {
    // Touching down: a gentle sink on the runway is a landing; anything
    // else — a hard sink, a hillside, a stall — is a crash.
    const sink = -vy;
    // The strip and the flat overrun past it are both landable ground.
    if (plane.x >= runway.x0 && sink <= SCORE.crashSink && Math.abs(plane.pitch) < 0.3) {
      plane.y = ground + 2;
      plane.onGround = true;
      plane.speed *= Math.max(0, 1 - dt * 1.8);
    } else {
      plane.y = ground + 2;
      plane.damage = 100;
    }
  }

  // Out of fuel is not a crash by itself: the aircraft glides, and the
  // pilot may still walk it onto the runway. The throttle just stops answering.
  if (plane.fuel <= 0) plane.throttle = 0;

  // The leg ends past the runway; the sortie is complete once the aircraft
  // rolls to a stop on it.
  return event;
}

// Heading in degrees, as the compass shows it: 090 flies east along the leg,
// smaller when climbing, larger when diving. It is the velocity's direction,
// not the nose alone, so it reads true in a stall too.
export function headingDeg(plane) {
  return 90 - (plane.pitch * 180) / Math.PI;
}

// Altitude above the ground beneath the aircraft, in metres.
export function altitudeAgl(plane, world) {
  return Math.max(0, plane.y - groundAt(world.ground, plane.x));
}

// True airspeed in km/h for the HUD tape.
export function speedKmh(plane) {
  return plane.speed * 3.6;
}

// True if the aircraft is down: wrecked on the terrain or out of the leg.
export function isCrashed(plane) {
  return plane.damage >= 100;
}

// True if the sortie is complete: landed on the runway (or its flat overrun)
// and rolled to a stop.
export function isLanded(plane, world) {
  const runway = world.runway;
  return plane.onGround && plane.x >= runway.x0 && plane.speed < 4;
}

// A ring is threaded when the aircraft's centre passes within its radius.
export function ringHit(plane, ring) {
  const dx = plane.x - ring.x;
  const dy = plane.y - ring.y;
  return dx * dx + dy * dy < ring.r * ring.r;
}

// Score for threading a ring: base points, plus a combo for consecutive rings
// with no miss in between (the combo is kept by the caller).
export function ringPoints(combo) {
  return WORLD.ringScore + Math.min(4, combo) * 25;
}
