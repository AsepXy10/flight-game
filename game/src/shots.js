// Merapi Ridge Run — staged shots.
// A screenshot needs a repeatable moment: `?shot=<name>` puts the aircraft,
// the camera and the instruments into a fixed pose, so the same URL always
// shows the same frame. The parent uses these poses for real captures too.

import { groundAt, nextRing } from './world.js';

// Place the plane at a distance along the leg, at an altitude above the
// ground there, with a speed and a throttle that read well on the HUD.
function pose(game, dist, agl, speed, throttle, pitch) {
  const plane = game.plane;
  plane.x = dist;
  plane.y = groundAt(game.world.ground, dist) + agl;
  plane.speed = speed;
  plane.throttle = throttle;
  plane.pitch = pitch;
  plane.onGround = false;
  plane.fuel = 78;
  game.heading = 90 - (pitch * 180) / Math.PI;
  game.altAgl = agl;
  game.speedKmh = speed * 3.6;
  game.nextRing = nextRing(game.world, dist);
  game.ringsAhead = game.world.rings.filter((r) => !r.passed && r.x > dist).length;
}

export function stageShot(game, name) {
  const world = game.world;
  if (name === 'menu') {
    game.state = 'menu';
    return;
  }
  // Every staged shot plays, with the panel lit and the world scrolling.
  game.state = 'playing';
  if (name === 'chase') {
    // Mid-leg cruise below the volcano cone, the next ring just above the nose.
    pose(game, 5900, 124, 62, 0.72, 0.06);
    game.score = 340;
    game.combo = 2;
  } else if (name === 'ring') {
    // Just short of a gold ring, nose on it, runway country ahead.
    const ring = world.rings[4] ?? world.rings[0];
    pose(game, ring.x - 260, ring.y - groundAt(world.ground, ring.x - 260) + 40, 58, 0.68, 0.1);
    game.plane.y = ring.y + 30;
    game.altAgl = game.plane.y - groundAt(world.ground, game.plane.x);
    game.score = 620;
    game.combo = 3;
  } else if (name === 'hud') {
    // Low and fast over the river valley, instruments working hard.
    pose(game, 8800, 70, 74, 0.9, -0.08);
    game.score = 1140;
    game.combo = 4;
  } else if (name === 'land') {
    // Final approach: 150 m out, low over the valley mouth, the runway
    // strip in frame ahead of the aircraft.
    const r = world.runway;
    pose(game, r.x0 - 150, 60, 34, 0.42, -0.12);
    game.score = 1480;
    game.combo = 0;
  } else {
    pose(game, 5900, 124, 62, 0.72, 0.06);
  }
}
