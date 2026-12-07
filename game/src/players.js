// players.js — the footballers: teams, formations, stamina, movement and AI.
// One job: make eleven-a-side feel alive — a human-controlled star, smart
// teammates, pressing opponents and goalkeepers who guard their line.

import { PITCH, clampToPitch, pitchCenter } from './pitch.js';

export const TEAM_HOME = 0; // Kampung United — attacks right
export const TEAM_AWAY = 1; // Pantai FC — attacks left

export const TEAMS = [
  { name: 'Kampung United', short: 'KPG', color: '#e33f2f', trim: '#ffffff', skin: '#f2c79b' },
  { name: 'Pantai FC', short: 'PAN', color: '#2f6fe3', trim: '#ffd23f', skin: '#8a5a33' },
];

// Formation spots as fractions of the pitch (x across, y down), from each team's
// own left-to-right view: GK, 2 defenders, 2 midfielders, 1 forward.
const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.50 },
  { role: 'DEF', x: 0.24, y: 0.28 },
  { role: 'DEF', x: 0.24, y: 0.72 },
  { role: 'MID', x: 0.48, y: 0.32 },
  { role: 'MID', x: 0.48, y: 0.68 },
  { role: 'FWD', x: 0.68, y: 0.50 },
];

const NAMES_HOME = ['Budi', 'Agus', 'Slamet', 'Joko', 'Rian', 'Dedi'];
const NAMES_AWAY = ['Made', 'Putu', 'Kadek', 'Nyoman', 'Wayan', 'Komang'];

let nextId = 1;

export class Player {
  constructor(team, index) {
    this.id = nextId++;
    this.team = team;
    this.index = index;
    const spot = FORMATION[index];
    this.role = spot.role;
    this.name = (team === TEAM_HOME ? NAMES_HOME : NAMES_AWAY)[index];
    this.homeX = spot.x; // formation fraction, mirrored for the away team
    this.homeY = spot.y;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.facing = team === TEAM_HOME ? 0 : Math.PI;
    this.speed = this.role === 'FWD' ? 168 : this.role === 'GK' ? 150 : 158;
    this.stamina = 100;
    this.sprinting = false;
    this.controlled = false;
    this.stunned = 0; // seconds after losing the ball in a tackle
    this.tackleCooldown = 0;
    this.kickCooldown = 0;
    this.hasBall = false;
  }

  get teamDef() { return TEAMS[this.team]; }

  /** Where this player stands at kickoff / when play resets. */
  formationPosition(ballX) {
    const c = pitchCenter();
    const pw = PITCH.right - PITCH.left;
    const ph = PITCH.bottom - PITCH.top;
    // Formation slides with the ball: the whole team shifts up the pitch as
    // the ball moves, so the shape stays compact instead of standing still.
    const shift = ((ballX - c.x) / pw) * 0.28;
    let fx = this.homeX + (this.team === TEAM_HOME ? shift : -shift);
    if (this.team === TEAM_AWAY) fx = 1 - fx;
    const x = PITCH.left + fx * pw;
    const y = PITCH.top + this.homeY * ph;
    return { x, y };
  }

  placeAtKickoff(ballX) {
    const p = this.formationPosition(ballX);
    // The forward of the kicking-off team starts on the ball.
    if (this.role === 'FWD' && this.team === TEAM_HOME) {
      this.x = pitchCenter().x - 16;
      this.y = pitchCenter().y;
    } else {
      this.x = p.x;
      this.y = p.y;
    }
    this.vx = 0;
    this.vy = 0;
    this.stunned = 0;
  }

  /** Move toward a target point, sprinting if asked and stamina allows. */
  moveToward(tx, ty, dt, sprint) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 3) {
      this.vx *= 0.8;
      this.vy *= 0.8;
      return;
    }
    const wantSprint = sprint && this.stamina > 8 && dist > 40;
    const top = this.speed * (wantSprint ? 1.45 : 1) * (this.hasBall ? 0.88 : 1);
    this.vx = (dx / dist) * top;
    this.vy = (dy / dist) * top;
    this.facing = Math.atan2(dy, dx);
    this.sprinting = wantSprint;
    if (wantSprint) this.stamina = Math.max(0, this.stamina - 26 * dt);
  }

  /** Stamina comes back when the player is not sprinting. */
  recover(dt) {
    if (!this.sprinting) this.stamina = Math.min(100, this.stamina + 13 * dt);
    if (this.stunned > 0) this.stunned -= dt;
    if (this.tackleCooldown > 0) this.tackleCooldown -= dt;
    if (this.kickCooldown > 0) this.kickCooldown -= dt;
  }

  step(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const p = clampToPitch(this.x, this.y, 10);
    this.x = p.x;
    this.y = p.y;
  }

  draw(ctx, isActive) {
    const t = this.teamDef;
    // Stamina ring under a tired player.
    if (this.stamina < 35) {
      ctx.strokeStyle = 'rgba(255,200,60,0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 15, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * this.stamina) / 100);
      ctx.stroke();
    }
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 9, 11, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body: kit-coloured circle with trim ring and shirt number.
    ctx.fillStyle = t.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = t.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(this.index + 1), this.x, this.y + 0.5);

    // Facing tick so direction of travel reads at a glance.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(this.x + Math.cos(this.facing) * 12, this.y + Math.sin(this.facing) * 12);
    ctx.lineTo(this.x + Math.cos(this.facing) * 18, this.y + Math.sin(this.facing) * 18);
    ctx.stroke();

    // The human-controlled player gets a bright marker + name tag.
    if (isActive) {
      ctx.strokeStyle = '#ffe14d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffe14d';
      ctx.beginPath();
      ctx.moveTo(this.x, this.y - 30);
      ctx.lineTo(this.x - 6, this.y - 22);
      ctx.lineTo(this.x + 6, this.y - 22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText(this.name, this.x, this.y - 36);
    }
  }
}

/** Build both squads: 6 a side, goalkeeper included. */
export function buildSquads() {
  const players = [];
  for (let i = 0; i < 6; i++) players.push(new Player(TEAM_HOME, i));
  for (let i = 0; i < 6; i++) players.push(new Player(TEAM_AWAY, i));
  return players;
}

/** The outfield player of a team closest to the ball (goalkeepers excluded). */
export function nearestOutfield(players, team, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== team || p.role === 'GK') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/**
 * One AI tick for a single player. `ctx` carries the shared match picture:
 * ball, both teams, who has the ball and which way each team attacks.
 */
export function updateAI(p, world, dt) {
  const { ball, players } = world;
  const attackDir = p.team === TEAM_HOME ? 1 : -1;
  const goalX = attackDir === 1 ? PITCH.right : PITCH.left;
  const ownGoalX = attackDir === 1 ? PITCH.left : PITCH.right;
  const c = pitchCenter();

  if (p.stunned > 0) {
    p.vx *= 0.85;
    p.vy *= 0.85;
    return;
  }

  // Goalkeeper: hold the line, shuffle with the ball, rush a close shot.
  if (p.role === 'GK') {
    const ballThreat = (attackDir === 1 ? ball.x < PITCH.left + 260 : ball.x > PITCH.right - 260)
      && Math.abs(ball.vx) > 120;
    let tx = ownGoalX + (attackDir === 1 ? 16 : -16);
    let ty = c.y + (ball.y - c.y) * 0.55;
    if (ballThreat || Math.abs(ball.x - ownGoalX) < 130) {
      tx = ball.x + (attackDir === 1 ? 26 : -26);
      ty = ball.y;
    }
    p.moveToward(tx, ty, dt, false);
    return;
  }

  const myTeamHasIt = ball.owner && ball.owner.team === p.team;
  const loose = !ball.owner;

  if (p.hasBall) {
    // Dribble up the pitch, veering away from the nearest defender.
    let tx = goalX;
    let ty = c.y + (p.y - c.y) * 0.4;
    const presser = nearestOutfield(players, 1 - p.team, p.x, p.y);
    if (presser && Math.hypot(presser.x - p.x, presser.y - p.y) < 70) {
      ty = p.y + (p.y < c.y ? -90 : 90); // sidestep the press
    }
    p.moveToward(tx, ty, dt, p.stamina > 30);
    return;
  }

  if (myTeamHasIt) {
    // Support run: push into space ahead of the carrier, off the ball.
    const carrier = ball.owner;
    const spot = p.formationPosition(ball.x);
    const ahead = carrier.x + attackDir * 90;
    const tx = Math.max(PITCH.left + 20, Math.min(PITCH.right - 20, (spot.x + ahead) / 2));
    const ty = spot.y + (carrier.y - c.y) * 0.25;
    p.moveToward(tx, ty, dt, false);
    return;
  }

  // Defending or chasing a loose ball: the closest outfielder presses,
  // everyone else falls back to a compact shape.
  const presser = nearestOutfield(players, p.team, ball.x, ball.y);
  if (loose && presser === p) {
    p.moveToward(ball.x, ball.y, dt, p.stamina > 25);
    return;
  }
  if (!loose && presser === p) {
    const carrier = ball.owner;
    p.moveToward(carrier.x, carrier.y, dt, p.stamina > 25);
    return;
  }
  // Second-nearest defender cuts the passing lane between carrier and goal.
  const second = players
    .filter((q) => q.team === p.team && q.role !== 'GK' && q !== presser)
    .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y))[0];
  if (!loose && second === p && ball.owner) {
    const carrier = ball.owner;
    p.moveToward((carrier.x + goalX) / 2, (carrier.y + c.y) / 2, dt, false);
    return;
  }
  const spot = p.formationPosition(ball.x);
  const goalSide = attackDir === 1 ? PITCH.left + 60 : PITCH.right - 60;
  const tx = (spot.x + goalSide) / 2 + (ball.x - c.x) * 0.08;
  p.moveToward(tx, spot.y, dt, false);
}
