// pitch.js — the field: geometry constants and all pitch drawing.
// One job: know where everything on the field is, and paint the grass + lines.

export const PITCH = {
  w: 960,
  h: 600,
  // Playable rectangle inside the canvas (room left for the HUD strip on top).
  left: 48,
  top: 84,
  right: 912,
  bottom: 564,
  goalHalf: 62, // half-height of the goal mouth
  goalDepth: 26,
};

export function pitchCenter() {
  return {
    x: (PITCH.left + PITCH.right) / 2,
    y: (PITCH.top + PITCH.bottom) / 2,
  };
}

export function pitchWidth() { return PITCH.right - PITCH.left; }
export function pitchHeight() { return PITCH.bottom - PITCH.top; }

/** Clamp a point so it stays inside the playable rectangle. */
export function clampToPitch(x, y, margin = 0) {
  return {
    x: Math.max(PITCH.left + margin, Math.min(PITCH.right - margin, x)),
    y: Math.max(PITCH.top + margin, Math.min(PITCH.bottom - margin, y)),
  };
}

/** True when the point is between the goal posts on the given side. */
export function inGoalMouth(y) {
  const c = pitchCenter();
  return y > c.y - PITCH.goalHalf && y < c.y + PITCH.goalHalf;
}

/** Draw the grass, stripes, markings and both goals. */
export function drawPitch(ctx) {
  const { left, top, right, bottom, w, h } = PITCH;
  const c = pitchCenter();
  const pw = right - left;
  const ph = bottom - top;

  // Outer grass.
  ctx.fillStyle = '#2f7d32';
  ctx.fillRect(0, 0, w, h);

  // Mowing stripes across the pitch.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    if (i % 2 === 0) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(left + (pw * i) / stripes, top, pw / stripes, ph);
  }

  // Touchline border.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(left, top, pw, ph);

  // Advertising boards: a thin darker green strip hugging the touchlines.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(left - 14, top - 14, pw + 28, 6);
  ctx.fillRect(left - 14, bottom + 8, pw + 28, 6);

  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(c.x, top);
  ctx.lineTo(c.x, bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c.x, c.y, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(c.x, c.y, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes, six-yard boxes and penalty spots, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? left : right;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(
      side === 0 ? left : right - 132,
      c.y - 96, 132, 192,
    );
    ctx.strokeRect(
      side === 0 ? left : right - 52,
      c.y - 52, 52, 104,
    );
    ctx.beginPath();
    ctx.arc(x0 + dir * 96, c.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(x0 + dir * 96, c.y, 52, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [top, bottom]) {
      ctx.beginPath();
      ctx.arc(x0, cy, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
}

/** Draw one goal frame + net behind the goal line. */
function drawGoal(ctx, side) {
  const c = pitchCenter();
  const { left, right, goalHalf, goalDepth } = PITCH;
  const x0 = side === 0 ? left : right;
  const dir = side === 0 ? -1 : 1;

  // Net.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(
    side === 0 ? left - goalDepth : right,
    c.y - goalHalf, goalDepth, goalHalf * 2,
  );
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    const gx = (side === 0 ? left - goalDepth : right) + (goalDepth * i) / 5;
    ctx.beginPath(); ctx.moveTo(gx, c.y - goalHalf); ctx.lineTo(gx, c.y + goalHalf); ctx.stroke();
  }
  for (let i = 1; i < 5; i++) {
    const gy = c.y - goalHalf + (goalHalf * 2 * i) / 5;
    ctx.beginPath();
    ctx.moveTo(side === 0 ? left - goalDepth : right, gy);
    ctx.lineTo(side === 0 ? left : right + goalDepth, gy);
    ctx.stroke();
  }

  // Posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x0, c.y - goalHalf);
  ctx.lineTo(x0 + dir * goalDepth, c.y - goalHalf);
  ctx.moveTo(x0, c.y + goalHalf);
  ctx.lineTo(x0 + dir * goalDepth, c.y + goalHalf);
  ctx.moveTo(x0, c.y - goalHalf);
  ctx.lineTo(x0, c.y + goalHalf);
  ctx.stroke();
}
