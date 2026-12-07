// render.js — everything the eye sees: HUD, crowd, overlays and the goal flash.
// One job: draw one frame of the match from the current state, nothing more.

import { PITCH, drawPitch, pitchCenter } from './pitch.js';
import { TEAMS } from './players.js';

// Deterministic crowd dots: same seats every frame, seeded by index.
const CROWD = [];
for (let i = 0; i < 260; i++) {
  CROWD.push({
    x: 20 + ((i * 137.5) % 920),
    y: 8 + ((i * 61.7) % 34),
    c: ['#ffd23f', '#ffffff', '#ff7a5c', '#7ec8ff', '#b6ff9e'][(i * 7) % 5],
    ph: (i % 10) * 0.6,
  });
}
const CROWD_BOTTOM = [];
for (let i = 0; i < 220; i++) {
  CROWD_BOTTOM.push({
    x: 20 + ((i * 173.3) % 920),
    y: 574 + ((i * 47.3) % 20),
    c: ['#ffd23f', '#ffffff', '#ff7a5c', '#7ec8ff', '#b6ff9e'][(i * 11) % 5],
    ph: (i % 10) * 0.6,
  });
}

export function render(ctx, game) {
  const { match, ball, players, time } = game;
  ctx.clearRect(0, 0, PITCH.w, PITCH.h);

  drawCrowd(ctx, CROWD, time, match.crowdMood);
  drawPitch(ctx);
  drawCrowd(ctx, CROWD_BOTTOM, time, match.crowdMood);

  // Players, sorted so lower ones draw over higher ones.
  const sorted = [...players].sort((a, b) => a.y - b.y);
  for (const p of sorted) p.draw(ctx, p === game.controlled);

  ball.draw(ctx);
  drawScoreboard(ctx, match);
  drawCommentary(ctx, match);
  drawStaminaBar(ctx, game.controlled);

  if (match.state === 'goal') drawGoalOverlay(ctx, match);
  if (match.state === 'title') drawTitle(ctx, game);
  if (match.state === 'fulltime') drawFulltime(ctx, match);
  if (match.paused && match.state === 'play') drawPaused(ctx);
}

/** The stands: two rows of dots that bounce when the crowd roars. */
function drawCrowd(ctx, seats, time, mood) {
  for (const s of seats) {
    const bounce = Math.sin(time * 6 + s.ph) * 2.2 * mood;
    ctx.fillStyle = s.c;
    ctx.beginPath();
    ctx.arc(s.x, s.y + bounce, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Top strip: team names, score, clock, shots and passes. */
function drawScoreboard(ctx, match) {
  const c = pitchCenter();
  ctx.fillStyle = 'rgba(6,26,14,0.92)';
  ctx.fillRect(0, 0, PITCH.w, 66);
  ctx.fillStyle = '#173d24';
  ctx.fillRect(0, 66, PITCH.w, 3);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 20px system-ui, sans-serif';

  // Home (left, red) and away (right, blue).
  ctx.fillStyle = TEAMS[0].color;
  ctx.fillRect(150, 14, 26, 26);
  ctx.fillStyle = '#fff';
  ctx.fillText(TEAMS[0].name, 300, 27);
  ctx.fillStyle = TEAMS[1].color;
  ctx.fillRect(784, 14, 26, 26);
  ctx.fillStyle = '#fff';
  ctx.fillText(TEAMS[1].name, 660, 27);

  // Score in the middle, clock under it.
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${match.score[0]}  -  ${match.score[1]}`, 480, 24);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = match.clock <= 15 && match.state === 'play' ? '#ff5c5c' : '#cfe8d4';
  ctx.fillText(match.state === 'fulltime' ? 'FULL TIME' : match.clockText, 480, 52);

  // Match stats, small, at the strip's edges.
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#9fc3a8';
  ctx.textAlign = 'left';
  ctx.fillText(`Shots ${match.shots[0]}  ·  Passes ${match.passes[0]}`, 16, 56);
  ctx.textAlign = 'right';
  ctx.fillText(`Shots ${match.shots[1]}  ·  Passes ${match.passes[1]}`, 944, 56);
  ctx.textAlign = 'center';
}

/** The latest commentary line, fading, above the bottom stand. */
function drawCommentary(ctx, match) {
  if (!match.message || match.messageTimer <= 0) return;
  const alpha = Math.min(1, match.messageTimer);
  ctx.globalAlpha = alpha;
  ctx.font = 'italic 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(match.message).width + 28;
  ctx.fillStyle = 'rgba(6,26,14,0.85)';
  ctx.beginPath();
  ctx.roundRect(480 - w / 2, 570 - 34, w, 24, 12);
  ctx.fill();
  ctx.fillStyle = '#ffe14d';
  ctx.fillText(match.message, 480, 570 - 22);
  ctx.globalAlpha = 1;
}

/** Stamina bar for the controlled player, bottom-left. */
function drawStaminaBar(ctx, controlled) {
  if (!controlled) return;
  // Dark pill behind the label so the crowd dots never fight the text.
  ctx.fillStyle = 'rgba(6,26,14,0.85)';
  ctx.beginPath();
  ctx.roundRect(10, 572, 150, 26, 8);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`STAMINA — ${controlled.name}`, 16, 580);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(16, 586, 120, 7);
  ctx.fillStyle = controlled.stamina > 35 ? '#7ee081' : '#ffb02e';
  ctx.fillRect(16, 586, 120 * (controlled.stamina / 100), 7);
}

/** Big GOAL! flash with the scorer and the new score. */
function drawGoalOverlay(ctx, match) {
  const c = pitchCenter();
  ctx.fillStyle = `rgba(0,0,0,${0.25 * match.goalFlash})`;
  ctx.fillRect(0, 0, PITCH.w, PITCH.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const pop = 1 + 0.12 * Math.sin(match.goalTimer * 9);
  ctx.save();
  ctx.translate(c.x, c.y - 40);
  ctx.scale(pop, pop);
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillStyle = '#ffe14d';
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 8;
  ctx.strokeText('GOAL!', 0, 0);
  ctx.fillText('GOAL!', 0, 0);
  ctx.restore();
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(
    `${TEAMS[match.goalScorer].name}  ·  ${match.score[0]} - ${match.score[1]}`,
    c.x, c.y + 40,
  );
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8d4';
  ctx.fillText('The crowd is on its feet!', c.x, c.y + 72);
}

/** Title screen: name, teams, how to play, press Enter. */
function drawTitle(ctx, game) {
  const c = pitchCenter();
  ctx.fillStyle = 'rgba(4,18,10,0.72)';
  ctx.fillRect(0, 0, PITCH.w, PITCH.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillStyle = '#ffe14d';
  ctx.fillText('KAMPUNG DERBY', c.x, c.y - 130);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Kampung United  vs  Pantai FC', c.x, c.y - 84);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8d4';
  ctx.fillText('A two-minute village derby. First to 3 goals wins — or the whistle decides it.', c.x, c.y - 52);

  const lines = [
    'Move ......... WASD or arrow keys',
    'Sprint ....... hold Shift (drains stamina)',
    'Shoot ........ Space — aims at the far corner',
    'Pass / shoot . Click toward the cursor',
    'Pause ........ P      Restart .... R      Mute .... M',
  ];
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  lines.forEach((line, i) => ctx.fillText(line, c.x, c.y + 6 + i * 26));

  const blink = 0.6 + 0.4 * Math.sin(game.time * 4);
  ctx.globalAlpha = blink;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#ffe14d';
  ctx.fillText('Press ENTER to kick off', c.x, c.y + 168);
  ctx.globalAlpha = 1;
}

/** Full-time screen: result, scoreline, stats, press R. */
function drawFulltime(ctx, match) {
  const c = pitchCenter();
  ctx.fillStyle = 'rgba(4,18,10,0.78)';
  ctx.fillRect(0, 0, PITCH.w, PITCH.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const winner = match.score[0] === match.score[1]
    ? null
    : match.score[0] > match.score[1] ? 0 : 1;
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillStyle = '#ffe14d';
  ctx.fillText(winner === null ? 'DRAW!' : `${TEAMS[winner].short} WIN!`, c.x, c.y - 110);
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(
    `${TEAMS[0].name}  ${match.score[0]} - ${match.score[1]}  ${TEAMS[1].name}`,
    c.x, c.y - 52,
  );
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8d4';
  ctx.fillText(`Shots  ${match.shots[0]} - ${match.shots[1]}     Passes  ${match.passes[0]} - ${match.passes[1]}`, c.x, c.y - 8);
  ctx.fillText('Thanks for playing the Kampung Derby!', c.x, c.y + 28);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffe14d';
  ctx.fillText('Press R to play again', c.x, c.y + 78);
}

function drawPaused(ctx) {
  const c = pitchCenter();
  ctx.fillStyle = 'rgba(4,18,10,0.6)';
  ctx.fillRect(0, 0, PITCH.w, PITCH.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PAUSED', c.x, c.y - 10);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8d4';
  ctx.fillText('Press P to resume', c.x, c.y + 34);
}
