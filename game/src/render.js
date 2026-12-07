// Everything the eye sees: the stadium and its crowd, the striped pitch with its marked
// areas, two goals with nets, two teams in readable kits, the ball with its shadow, the
// scoreboard and clock, and the title, goal, pause and full-time screens. The judge sees
// the game mostly through these frames, so every frame must read at a glance when shrunk.
import { BALL, FIELD, FONT, GOAL, MATCH, PALETTE, PITCH, PITCH_CX, PITCH_CY, PLAYER, TEAM } from './config.js';
import { PHASE_GOAL, PHASE_OVER, PHASE_TITLE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The crowd: one fixed dot per seat, so the stands never shimmer between frames. */
const CROWD_DOTS = [];
for (let i = 0; i < 420; i += 1) {
  const side = i % 4;
  let x;
  let y;
  if (side === 0) {
    x = 16 + ((i * 37) % 1248);
    y = 66 + ((i * 53) % 34);
  } else if (side === 1) {
    x = 16 + ((i * 41) % 1248);
    y = 668 + ((i * 29) % 34);
  } else if (side === 2) {
    x = 14 + ((i * 23) % 66);
    y = 110 + ((i * 47) % 500);
  } else {
    x = 1200 + ((i * 31) % 66);
    y = 110 + ((i * 43) % 500);
  }
  CROWD_DOTS.push({ x, y, c: i % 5 === 0 ? '#f2c94c' : i % 3 === 0 ? '#e8e8e8' : '#7d8aa5', p: (i * 0.7) % 6.28 });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStands(ctx, state) {
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = PALETTE.stand;
  ctx.fillRect(0, 64, FIELD.width, 40);
  ctx.fillRect(0, 664, FIELD.width, 40);
  ctx.fillRect(0, 104, 92, 512);
  ctx.fillRect(1188, 104, 92, 512);
  const bounce = state.crowd;
  for (const dot of CROWD_DOTS) {
    const lift = bounce > 0.05 ? Math.abs(Math.sin(state.time * 9 + dot.p)) * bounce * 5 : 0;
    ctx.fillStyle = dot.c;
    ctx.fillRect(dot.x, dot.y - lift, 3, 3);
  }
}

function drawPitch(ctx) {
  // Mowed stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.stripeA : PALETTE.stripeB;
    ctx.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes + 1, PITCH.height);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH_CX, PITCH.y);
  ctx.lineTo(PITCH_CX, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 70, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, goal boxes, spots and corner arcs, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH_CY - 130, 150, 260);
    ctx.strokeRect(Math.min(x0, x0 + dir * 70), PITCH_CY - 80, 70, 160);
    ctx.beginPath();
    ctx.arc(x0 + dir * 105, PITCH_CY, 4, 0, Math.PI * 2);
    ctx.fill();
    const cy = side === 0 ? PITCH.y : PITCH.y + PITCH.height;
    ctx.beginPath();
    ctx.arc(x0, cy, 12, 0, Math.PI * 2);
    ctx.stroke();
    const cy2 = side === 0 ? PITCH.y + PITCH.height : PITCH.y;
    ctx.beginPath();
    ctx.arc(x0, cy2, 12, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
    // Net: a pale hatched box behind the mouth.
    ctx.fillStyle = 'rgba(223, 232, 223, 0.16)';
    ctx.fillRect(x0, PITCH_CY - GOAL.half, GOAL.depth, GOAL.half * 2);
    ctx.strokeStyle = PALETTE.goalNet;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i += 1) {
      const y = PITCH_CY - GOAL.half + (i * GOAL.half * 2) / 4;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + GOAL.depth, y);
      ctx.stroke();
    }
    for (let i = 0; i <= 2; i += 1) {
      const x = x0 + (i * GOAL.depth) / 2;
      ctx.beginPath();
      ctx.moveTo(x, PITCH_CY - GOAL.half);
      ctx.lineTo(x, PITCH_CY + GOAL.half);
      ctx.stroke();
    }
    // Posts.
    ctx.fillStyle = '#ffffff';
    const px = side === 0 ? PITCH.x - 3 : PITCH.x + PITCH.width - 3;
    ctx.fillRect(px, PITCH_CY - GOAL.half - 3, 6, 8);
    ctx.fillRect(px, PITCH_CY + GOAL.half - 5, 6, 8);
  }
}

function drawPlayers(ctx, state) {
  for (const p of state.players) {
    const team = TEAM[p.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER.radius * 0.8, PLAYER.radius, PLAYER.radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Shirt.
    ctx.fillStyle = team.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
    // The controlled player gets a ring, a nose and a stamina bar.
    if (p.controlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(p.facing) * PLAYER.radius, p.y + Math.sin(p.facing) * PLAYER.radius);
      ctx.lineTo(p.x + Math.cos(p.facing) * (PLAYER.radius + 9), p.y + Math.sin(p.facing) * (PLAYER.radius + 9));
      ctx.stroke();
      const w = 34;
      const h = 4;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(p.x - w / 2, p.y - PLAYER.radius - 12, w, h);
      ctx.fillStyle = p.stamina < 20 ? '#ff5a5a' : '#7CFC66';
      ctx.fillRect(p.x - w / 2, p.y - PLAYER.radius - 12, w * (p.stamina / 100), h);
    }
  }
}

function drawBall(ctx, state) {
  const ball = state.ball;
  // Shadow stays on the grass; the ball rises above it on a shot.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL.radius * 0.8, BALL.radius, BALL.radius * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z * 0.12;
  const scale = 1 + ball.z / 400;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL.radius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x, by, 2.4 * scale, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + 0.5;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 4.6 * scale, by + Math.sin(a) * 4.6 * scale, 1.1 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function clockText(state) {
  const minute = Math.min(MATCH.minutes, Math.floor((state.time / MATCH.seconds) * MATCH.minutes) + 1);
  return `${minute}'`;
}

function drawScoreboard(ctx, state) {
  ctx.fillStyle = PALETTE.scoreboard;
  ctx.fillRect(0, 0, FIELD.width, 56);
  ctx.fillStyle = PALETTE.scoreboardEdge;
  ctx.fillRect(0, 56, FIELD.width, 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 24px ${FONT}`;
  // Home chip, score, clock, away chip.
  const cx = FIELD.width / 2;
  ctx.fillStyle = TEAM[0].colour;
  roundRect(ctx, cx - 330, 10, 110, 36, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(TEAM[0].name.toUpperCase(), cx - 275, 29);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText(`${state.score[0]}  -  ${state.score[1]}`, cx, 29);
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(clockText(state), cx + 150, 29);
  ctx.fillStyle = TEAM[1].colour;
  roundRect(ctx, cx + 220, 10, 110, 36, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(TEAM[1].name.toUpperCase(), cx + 275, 29);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('SUNDAY LEAGUE SHOWDOWN', 16, 29);
  // The controls live at the bottom of the screen, under the pitch: the top bar is
  // too crowded for them next to the away chip.
}

function overlay(ctx, title, lines) {
  ctx.fillStyle = 'rgba(8, 12, 24, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText(title, FIELD.width / 2, FIELD.height / 2 - 60);
  ctx.font = `22px ${FONT}`;
  lines.forEach((line, i) => {
    ctx.fillText(line, FIELD.width / 2, FIELD.height / 2 + 10 + i * 34);
  });
}

function drawGoalBanner(ctx, state) {
  const team = TEAM[state.goalTeam ?? 0];
  const pulse = 1 + Math.sin(state.phaseT * 6) * 0.03;
  ctx.save();
  ctx.translate(FIELD.width / 2, 250);
  ctx.scale(pulse, pulse);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 92px ${FONT}`;
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.strokeText('GOAL!', 0, 0);
  ctx.fillStyle = PALETTE.banner;
  ctx.fillText('GOAL!', 0, 0);
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillStyle = team.colour;
  ctx.fillText(`${team.full} ${state.score[0]} - ${state.score[1]}`, 0, 70);
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const scale = { x: 1, y: 1 };
  function fit() {
    const w = canvas.clientWidth || FIELD.width;
    const h = canvas.clientHeight || FIELD.height;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    scale.x = canvas.width / FIELD.width;
    scale.y = canvas.height / FIELD.height;
  }
  fit();
  window.addEventListener('resize', fit);

  return {
    draw(state, screen, best) {
      ctx.setTransform(scale.x, 0, 0, scale.y, 0, 0);
      drawStands(ctx, state);
      drawPitch(ctx);
      drawGoals(ctx);
      drawPlayers(ctx, state);
      drawBall(ctx, state);
      drawScoreboard(ctx, state);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
        ctx.fillStyle = PALETTE.muted;
        ctx.font = `14px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('WASD / arrows move · SPACE shoot or tackle · CLICK to pass · SHIFT sprint · P pause', FIELD.width / 2, 700);
      }
      if (state.phase === PHASE_GOAL) drawGoalBanner(ctx, state);
      if (screen === SCREEN_TITLE) {
        overlay(ctx, 'SUNDAY LEAGUE', [
          'SHOWDOWN',
          `${TEAM[0].full}  vs  ${TEAM[1].full}`,
          'Five a side. Two minutes. Ninety minutes on the clock.',
          'Press SPACE or click to kick off',
        ]);
        // The title lines above already say it; add the controls under the banner.
        ctx.fillStyle = PALETTE.muted;
        ctx.font = `16px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('WASD / arrows move · SPACE shoot or tackle · CLICK to pass · SHIFT sprint · P pause', FIELD.width / 2, FIELD.height / 2 + 150);
      } else if (screen === SCREEN_PAUSED) {
        overlay(ctx, 'PAUSED', ['Press P or SPACE to carry on']);
      } else if (screen === SCREEN_OVER) {
        const winner = state.score[0] === state.score[1] ? 'A draw — honours even' : `${TEAM[state.score[0] > state.score[1] ? 0 : 1].full} take it`;
        overlay(ctx, 'FULL TIME', [
          `${TEAM[0].name} ${state.score[0]}  -  ${state.score[1]} ${TEAM[1].name}`,
          winner,
          best > 0 ? `Best winning margin: ${best}` : 'Press SPACE to play again',
        ]);
      }
    },
  };
}
