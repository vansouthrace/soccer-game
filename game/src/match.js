// match.js — the match itself: clock, score, kickoffs, goals and the whistle.
// One job: own the state machine (title -> play -> goal -> fulltime) and the
// rules that move the ball between players (tackles, interceptions, shots).

import { PITCH, inGoalMouth, pitchCenter } from './pitch.js';
import { TEAM_HOME, TEAM_AWAY, TEAMS, nearestOutfield } from './players.js';
import { BALL_RADIUS } from './ball.js';

export const MATCH_SECONDS = 120; // a two-minute match
export const WINNING_GOALS = 3; // first to three ends it early

export class Match {
  constructor(ball, players, audio) {
    this.ball = ball;
    this.players = players;
    this.audio = audio;
    this.state = 'title'; // title | play | goal | fulltime
    this.paused = false;
    this.score = [0, 0];
    this.clock = MATCH_SECONDS; // seconds remaining
    this.goalTimer = 0;
    this.goalScorer = null; // team that just scored
    this.goalFlash = 0;
    this.kickoffTeam = TEAM_HOME;
    this.message = '';
    this.messageTimer = 0;
    this.crowdMood = 0; // 0 calm .. 1 roaring, decays over time
    this.shots = [0, 0];
    this.passes = [0, 0];
    this.events = []; // short commentary lines, newest last
  }

  get homeScore() { return this.score[TEAM_HOME]; }
  get awayScore() { return this.score[TEAM_AWAY]; }

  get clockText() {
    const total = Math.max(0, Math.ceil(this.clock));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  get over() { return this.state === 'fulltime'; }

  startMatch() {
    this.score = [0, 0];
    this.clock = MATCH_SECONDS;
    this.kickoffTeam = TEAM_HOME;
    this.shots = [0, 0];
    this.passes = [0, 0];
    this.events = [];
    this.crowdMood = 0.25;
    this.kickoff();
    this.state = 'play';
    this.audio.whistle(2);
    this.say('Kick-off! Kampung United start the derby.');
  }

  /** Reset everyone to formation and give the ball to the kickoff forward. */
  kickoff() {
    const c = pitchCenter();
    this.ball.reset();
    for (const p of this.players) {
      p.placeAtKickoff(this.ball.x);
      p.hasBall = false;
      p.controlled = false;
    }
    const fwd = this.players.find(
      (p) => p.team === this.kickoffTeam && p.role === 'FWD',
    );
    if (fwd) {
      fwd.x = c.x - (this.kickoffTeam === TEAM_HOME ? 16 : -16);
      fwd.y = c.y;
      fwd.hasBall = true;
      this.ball.glueTo(fwd);
      this.ball.lastTouch = fwd;
    }
  }

  say(text) {
    this.events.push(text);
    if (this.events.length > 3) this.events.shift();
    this.message = text;
    this.messageTimer = 3;
  }

  /** A goal was scored by `team`. Freeze play, celebrate, then kick off again. */
  goal(team) {
    this.score[team]++;
    this.goalScorer = team;
    this.state = 'goal';
    this.goalTimer = 2.6;
    this.goalFlash = 1;
    this.crowdMood = 1;
    this.audio.cheer();
    this.audio.whistle(1);
    this.say(`GOAL! ${TEAMS[team].name} score — ${this.score[0]}-${this.score[1]}!`);
    this.ball.vx = 0;
    this.ball.vy = 0;
    if (this.ball.owner) this.ball.owner.hasBall = false;
    this.ball.owner = null;
  }

  endMatch(reason) {
    this.state = 'fulltime';
    this.audio.whistle(3);
    this.crowdMood = 0.6;
    const winner =
      this.score[0] === this.score[1] ? null : this.score[0] > this.score[1] ? TEAM_HOME : TEAM_AWAY;
    this.say(
      winner === null
        ? `Full time — honours even at ${this.score[0]}-${this.score[1]}. ${reason}`
        : `Full time — ${TEAMS[winner].name} win ${this.score[0]}-${this.score[1]}! ${reason}`,
    );
  }

  /** The controlled player's shot: toward the opponent goal, rising a little. */
  shoot(p) {
    if (p.kickCooldown > 0 || !p.hasBall) return;
    const attackDir = p.team === TEAM_HOME ? 1 : -1;
    const goalX = attackDir === 1 ? PITCH.right : PITCH.left;
    const c = pitchCenter();
    // Aim at the far post from the keeper: pick the corner further from the GK.
    const gk = this.players.find((q) => q.team === 1 - p.team && q.role === 'GK');
    const farCorner = gk && gk.y > c.y ? c.y - 46 : c.y + 46;
    const dx = goalX - this.ball.x;
    const dy = farCorner - this.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    const power = 560 + Math.min(160, Math.hypot(goalX - p.x, farCorner - p.y) * 0.25);
    this.ball.kick((dx / d) * power, (dy / d) * power, 130);
    this.ball.lastTouch = p;
    p.hasBall = false;
    p.kickCooldown = 0.45;
    this.shots[p.team]++;
    this.audio.kick(true);
  }

  /** Pass toward the cursor: pick the teammate best aligned with that direction. */
  passToward(p, wx, wy) {
    if (p.kickCooldown > 0 || !p.hasBall) return;
    const dx = wx - p.x;
    const dy = wy - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 12) return;
    const ux = dx / d;
    const uy = dy / d;
    let best = null;
    let bestScore = 0.35; // must be roughly in the cursor's direction
    for (const q of this.players) {
      if (q.team !== p.team || q === p) continue;
      const qdx = q.x - p.x;
      const qdy = q.y - p.y;
      const qd = Math.hypot(qdx, qdy);
      if (qd < 20 || qd > 520) continue;
      const align = (qdx * ux + qdy * uy) / qd;
      const score = align - qd / 900;
      if (score > bestScore) { bestScore = score; best = q; }
    }
    if (best) {
      const qdx = best.x - p.x;
      const qdy = best.y - p.y;
      const qd = Math.hypot(qdx, qdy);
      const power = Math.min(430, 240 + qd * 0.55);
      this.ball.kick((qdx / qd) * power, (qdy / qd) * power, 0);
      this.ball.lastTouch = p;
      this.ball.passTarget = best;
      p.hasBall = false;
      p.kickCooldown = 0.35;
      this.passes[p.team]++;
      this.audio.kick(false);
    } else {
      // Nobody in that direction: hit it toward the cursor instead.
      this.ball.kick(ux * 480, uy * 480, 60);
      this.ball.lastTouch = p;
      p.hasBall = false;
      p.kickCooldown = 0.45;
      this.shots[p.team]++;
      this.audio.kick(true);
    }
  }

  /** A defender close to the carrier can win the ball, then needs a breather. */
  tryTackle(defender) {
    const carrier = this.ball.owner;
    if (!carrier || carrier.team === defender.team) return;
    if (defender.tackleCooldown > 0 || defender.stunned > 0) return;
    const d = Math.hypot(defender.x - carrier.x, defender.y - carrier.y);
    if (d > 26) return;
    defender.tackleCooldown = 1.1;
    carrier.stunned = 0.7;
    carrier.hasBall = false;
    this.ball.owner = null;
    // The ball spills loose toward the defender's goal.
    const attackDir = defender.team === TEAM_HOME ? 1 : -1;
    this.ball.kick(attackDir * 130, (Math.random() - 0.5) * 160, 0);
    this.audio.tackle();
    this.say(`${defender.name} wins it back for ${TEAMS[defender.team].name}!`);
  }

  /** Loose-ball pickups and interceptions, run every tick. */
  resolveBall() {
    const b = this.ball;
    if (b.owner) return;
    if (b.speed > 520) return; // too hot to control — let it fly
    // The intended pass receiver gets first shout on a pass.
    const target = b.passTarget;
    if (target && target.stunned <= 0) {
      const td = Math.hypot(target.x - b.x, target.y - b.y);
      if (td < BALL_RADIUS + 14) {
        target.hasBall = true;
        b.glueTo(target);
        b.lastTouch = target;
        b.passTarget = null;
        return;
      }
    }
    for (const p of this.players) {
      if (p.stunned > 0) continue;
      const d = Math.hypot(p.x - b.x, p.y - b.y);
      if (d < BALL_RADIUS + 12) {
        // A pass meant for someone else can still be cut out by a defender.
        p.hasBall = true;
        b.glueTo(p);
        b.lastTouch = p;
        b.passTarget = null;
        if (p.role === 'GK') this.say(`${p.name} claims it calmly.`);
        return;
      }
    }
  }

  /** Goal-line check, called after the ball moves. */
  checkGoal() {
    const b = this.ball;
    if (this.state !== 'play') return;
    if (b.x <= PITCH.left + 2 && inGoalMouth(b.y) && b.vx <= 0) {
      this.goal(TEAM_AWAY); // into the home goal: away scores
    } else if (b.x >= PITCH.right - 2 && inGoalMouth(b.y) && b.vx >= 0) {
      this.goal(TEAM_HOME);
    }
  }

  update(dt) {
    if (this.paused) return;
    if (this.messageTimer > 0) this.messageTimer -= dt;
    if (this.goalFlash > 0) this.goalFlash = Math.max(0, this.goalFlash - dt * 0.5);
    this.crowdMood = Math.max(0.12, this.crowdMood - dt * 0.06);

    if (this.state === 'goal') {
      this.goalTimer -= dt;
      if (this.goalTimer <= 0) {
        this.kickoffTeam = 1 - this.goalScorer;
        this.kickoff();
        if (this.score[TEAM_HOME] >= WINNING_GOALS || this.score[TEAM_AWAY] >= WINNING_GOALS) {
          this.endMatch(`First to ${WINNING_GOALS} — the derby is decided.`);
        } else {
          this.state = 'play';
          this.audio.whistle(1);
          this.say('Play resumes from the centre spot.');
        }
      }
      return;
    }

    if (this.state !== 'play') return;

    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0;
      this.endMatch('The referee blows for full time.');
      return;
    }

    this.resolveBall();
    this.checkGoal();
  }
}
