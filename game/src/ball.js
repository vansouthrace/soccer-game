// ball.js — the ball: physics, dribbling, kicks, and drawing.
// One job: move like a ball (roll, friction, bounce, spin trail) and look like one.

import { PITCH, inGoalMouth, pitchCenter } from './pitch.js';

export const BALL_RADIUS = 9;

export class Ball {
  constructor() {
    this.trail = []; // recent positions, for the motion streak
    this.spin = 0;
    this.reset();
  }

  reset() {
    const c = pitchCenter();
    this.x = c.x;
    this.y = c.y;
    this.vx = 0;
    this.vy = 0;
    this.z = 0; // height above the ground, for shots that rise
    this.vz = 0;
    this.owner = null; // player currently dribbling, or null when loose
    this.lastTouch = null;
    this.trail.length = 0;
  }

  /** Launch the ball with a flat velocity and an optional lift. */
  kick(vx, vy, vz = 0) {
    this.vx = vx;
    this.vy = vy;
    this.vz = vz;
    this.owner = null;
  }

  /** Stick the ball to a dribbling carrier, just ahead of their feet. */
  glueTo(player) {
    this.owner = player;
    const ahead = 13;
    this.x = player.x + Math.cos(player.facing) * ahead;
    this.y = player.y + Math.sin(player.facing) * ahead;
    this.vx = 0;
    this.vy = 0;
    this.z = 0;
    this.vz = 0;
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  update(dt) {
    if (this.owner) {
      this.glueTo(this.owner);
      return;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;
    if (this.z > 0) {
      this.vz -= 900 * dt; // gravity pulls a lifted ball back down
      if (this.z <= 0) { this.z = 0; this.vz = 0; }
    }

    // Rolling friction on the grass.
    const friction = this.z > 0 ? 0.35 : 1.6;
    const f = Math.max(0, 1 - friction * dt);
    this.vx *= f;
    this.vy *= f;
    if (Math.abs(this.vx) < 4) this.vx = 0;
    if (Math.abs(this.vy) < 4) this.vy = 0;

    // Bounce off the top and bottom touchlines.
    if (this.y < PITCH.top + BALL_RADIUS) {
      this.y = PITCH.top + BALL_RADIUS;
      this.vy = Math.abs(this.vy) * 0.62;
    } else if (this.y > PITCH.bottom - BALL_RADIUS) {
      this.y = PITCH.bottom - BALL_RADIUS;
      this.vy = -Math.abs(this.vy) * 0.62;
    }

    // Goal lines: through the mouth the ball drifts into the net (match.js
    // calls it a goal); elsewhere it bounces off the goal line.
    if (this.x < PITCH.left + BALL_RADIUS) {
      if (!inGoalMouth(this.y)) {
        this.x = PITCH.left + BALL_RADIUS;
        this.vx = Math.abs(this.vx) * 0.62;
      }
    } else if (this.x > PITCH.right - BALL_RADIUS) {
      if (!inGoalMouth(this.y)) {
        this.x = PITCH.right - BALL_RADIUS;
        this.vx = -Math.abs(this.vx) * 0.62;
      }
    }

    // Net backstop: stop the ball a little past the line once it is a goal.
    if (this.x < PITCH.left - 14) { this.x = PITCH.left - 14; this.vx = 0; }
    if (this.x > PITCH.right + 14) { this.x = PITCH.right + 14; this.vx = 0; }

    // A ball rolling dead slow in the open is fair game again: clear a stale owner.
    if (this.owner && this.owner.stunned > 0) this.owner = null;

    this.spin += this.speed * dt * 0.02;
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 7) this.trail.shift();
  }

  draw(ctx) {
    const lift = this.z * 0.55; // lifted balls render higher and cast a shadow below
    // Shadow on the grass.
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 4, BALL_RADIUS * 0.9, BALL_RADIUS * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    // Motion streak when the ball is travelling fast.
    if (this.speed > 260) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      const t = this.trail[0];
      ctx.moveTo(t.x, t.y - lift);
      ctx.lineTo(this.x, this.y - lift);
      ctx.stroke();
    }

    const bx = this.x;
    const by = this.y - lift;
    // Classic panelled ball: white base, dark pentagon patches that rotate with spin.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bx, by, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#1c1c1c';
    for (let i = 0; i < 3; i++) {
      const a = this.spin + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(bx + Math.cos(a) * 4.5, by + Math.sin(a) * 4.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(bx, by, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}
