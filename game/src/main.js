// main.js — the entry point: boot, game loop, control switching and demo modes.
// One job: wire input, match, ball and players together and run the frames.

import { Ball } from './ball.js';
import { Input } from './input.js';
import { AudioSys } from './audio.js';
import { Match } from './match.js';
import { buildSquads, nearestOutfield, updateAI, TEAM_HOME } from './players.js';
import { render } from './render.js';
import { PITCH } from './pitch.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const input = new Input(canvas);
const audio = new AudioSys();
const ball = new Ball();
const players = buildSquads();
const match = new Match(ball, players, audio);

const game = {
  match,
  ball,
  players,
  time: 0,
  controlled: null, // the home player the human drives
};

/** Pick the human's player: whoever on the home team is closest to the ball. */
function switchControl() {
  if (match.state !== 'play') return;
  const best = nearestOutfield(players, TEAM_HOME, ball.x, ball.y);
  if (best && best !== game.controlled) {
    if (game.controlled) game.controlled.controlled = false;
    game.controlled = best;
    best.controlled = true;
  }
}

/** Demo modes for screenshots: ?demo=kickoff|play|goal|fulltime */
function applyDemo(mode) {
  if (!mode) return;
  match.startMatch();
  if (mode === 'kickoff') {
    // Fresh kickoff, ball at the centre spot, clock on 02:00.
    match.say('Kick-off! Kampung United start the derby.');
    return;
  }
  if (mode === 'play') {
    match.clock = 68; // 01:08 left, well into the second half of the derby
    match.score = [1, 0];
    match.passes = [7, 5];
    match.shots = [4, 2];
    // Open play: the home forward carries it toward the Pantai box.
    const fwd = players.find((p) => p.team === TEAM_HOME && p.role === 'FWD');
    const mid = players.find((p) => p.team === TEAM_HOME && p.role === 'MID' && p.index === 3);
    fwd.x = 640; fwd.y = 300; fwd.facing = 0;
    fwd.hasBall = true;
    ball.glueTo(fwd);
    ball.lastTouch = fwd;
    if (mid) { mid.x = 520; mid.y = 380; }
    const opp = players.find((p) => p.team === 1 && p.role === 'DEF' && p.index === 1);
    if (opp) { opp.x = 700; opp.y = 280; }
    match.say('Dedi drives at the Pantai defence!');
    return;
  }
  if (mode === 'goal') {
    match.clock = 41;
    match.score = [2, 1];
    match.shots = [6, 4];
    match.passes = [11, 9];
    match.goalScorer = TEAM_HOME;
    match.state = 'goal';
    match.goalTimer = 2.2;
    match.goalFlash = 1;
    match.crowdMood = 1;
    ball.x = PITCH.right + 6;
    ball.y = 324;
    ball.vx = 0;
    ball.vy = 0;
    const fwd = players.find((p) => p.team === TEAM_HOME && p.role === 'FWD');
    if (fwd) { fwd.x = 780; fwd.y = 320; fwd.facing = 0; }
    match.say('GOAL! Kampung United score — 2-1!');
    return;
  }
  if (mode === 'fulltime') {
    match.clock = 0;
    match.score = [3, 2];
    match.shots = [9, 7];
    match.passes = [18, 15];
    match.state = 'fulltime';
    match.say('Full time — Kampung United win 3-2!');
    return;
  }
}

function handleKeys() {
  // First gesture unlocks audio.
  if (input.wasPressed('Enter')) {
    audio.ensure();
    input.consumePressed('Enter');
    if (match.state === 'title') {
      audio.click();
      match.startMatch();
      switchControl();
      input.clearPressed();
      return;
    }
  }
  if (input.wasPressed('p') || input.wasPressed('P')) {
    input.consumePressed('p');
    input.consumePressed('P');
    if (match.state === 'play') {
      match.paused = !match.paused;
      audio.click();
    }
  }
  if (input.wasPressed('r') || input.wasPressed('R')) {
    input.consumePressed('r');
    input.consumePressed('R');
    if (match.state === 'fulltime' || match.state === 'play') {
      audio.ensure();
      match.startMatch();
      switchControl();
      input.clearPressed();
    }
  }
  if (input.wasPressed('m') || input.wasPressed('M')) {
    input.consumePressed('m');
    input.consumePressed('M');
    audio.ensure();
    const muted = audio.toggleMute();
    match.say(muted ? 'Sound off.' : 'Sound on.');
  }
  if (input.wasPressed(' ')) {
    audio.ensure();
    input.consumePressed(' ');
  }
}

/** Drive the controlled player and resolve their actions. */
function updateControlled(dt) {
  const p = game.controlled;
  if (!p || match.state !== 'play' || match.paused) return;

  const mv = input.moveVector();
  if (mv) {
    p.moveToward(p.x + mv.x * 60, p.y + mv.y * 60, dt, input.sprint);
  } else {
    p.vx *= 0.82;
    p.vy *= 0.82;
    p.sprinting = false;
  }

  if (p.hasBall) {
    if (input.shoot) match.shoot(p);
    if (input.consumeClick()) match.passToward(p, input.clickX, input.clickY);
  } else if (input.consumeClick()) {
    // Click without the ball: still good for a shot if the ball is loose nearby.
    if (Math.hypot(ball.x - p.x, ball.y - p.y) < 40 && !ball.owner) {
      p.hasBall = true;
      ball.glueTo(p);
      match.passToward(p, input.clickX, input.clickY);
    }
  }
  if (input.shoot) input.consumePressed(' ');
}

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.time += dt;

  handleKeys();

  if (match.state === 'play' && !match.paused) {
    switchControl();
    // The controlled player is driven by input; everyone else runs AI.
    for (const p of players) {
      if (p === game.controlled) continue;
      updateAI(p, { ball, players }, dt);
    }
    updateControlled(dt);
    for (const p of players) {
      p.recover(dt);
      p.step(dt);
    }
    // Defenders near the carrier try to win it back.
    if (ball.owner) {
      for (const p of players) {
        if (p.team !== ball.owner.team) match.tryTackle(p);
      }
    }
    ball.update(dt);
    match.update(dt);
  } else if (match.state === 'goal') {
    // During the celebration the players jog back toward their halves.
    for (const p of players) {
      const spot = p.formationPosition(ball.x);
      p.moveToward(spot.x, spot.y, dt, false);
      p.recover(dt);
      p.step(dt);
    }
    ball.update(dt);
    match.update(dt);
  }

  render(ctx, game);
  requestAnimationFrame(frame);
}

// Kickoff positions on load so the title screen already shows a formed-up pitch.
for (const p of players) p.placeAtKickoff(480);
match.say('Welcome to the Kampung Derby!');
applyDemo(new URLSearchParams(location.search).get('demo'));
switchControl();
requestAnimationFrame(frame);
