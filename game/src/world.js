// The match itself: two 5-a-side teams, a ball with real momentum, a goalkeeper on each
// side, a clock that ends the match, stamina for sprinting, and a crowd that erupts on a
// goal. Team 0 (Azure, the player's team) defends the left goal and attacks the right;
// team 1 (Crimson) does the opposite. The world advances in fixed steps and nothing in it
// reads the wall clock, so the same seed always plays the same match.
import { BALL, FORMATION, GOAL, GOAL_PAUSE, MATCH, PITCH, PITCH_CX, PITCH_CY, PLAYER, STEP } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_KICK = 4;
export const EVENT_TACKLE = 8;
export const EVENT_WHISTLE = 16;
export const EVENT_SAVE = 32;

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_OVER = 'over';

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Where a player stands at kick-off, from their formation slot. */
function anchorOf(team, slot) {
  const f = FORMATION[slot];
  const x = PITCH.x + f.x * PITCH.width;
  const y = PITCH.y + f.y * PITCH.height;
  return team === 0 ? { x, y } : { x: PITCH.x + PITCH.width - (x - PITCH.x), y };
}

function makePlayer(team, slot) {
  const anchor = anchorOf(team, slot);
  return {
    team,
    slot,
    role: FORMATION[slot].role,
    num: slot + 1,
    x: anchor.x,
    y: anchor.y,
    vx: 0,
    vy: 0,
    facing: team === 0 ? 0 : Math.PI,
    stamina: 100,
    sprinting: false,
    tackleCd: 0,
    shootCd: 0,
    passCd: 0,
    anchor,
    controlled: false,
  };
}

export function createWorld(random) {
  const state = {
    time: 0,
    score: [0, 0],
    phase: PHASE_TITLE,
    phaseT: 0,
    goalScorer: null,
    goalTeam: null,
    ball: { x: PITCH_CX, y: PITCH_CY, vx: 0, vy: 0, z: 0, vz: 0, owner: null },
    players: [],
    crowd: 0,
    kickoffTeam: 0,
  };
  for (let team = 0; team < 2; team += 1) {
    for (let slot = 0; slot < 5; slot += 1) state.players.push(makePlayer(team, slot));
  }

  function goalCentreX(team) {
    // The goal the given team attacks.
    return team === 0 ? PITCH.x + PITCH.width : PITCH.x;
  }

  function resetPositions(kickoffTeam) {
    for (const p of state.players) {
      p.x = p.anchor.x;
      p.y = p.anchor.y;
      p.vx = 0;
      p.vy = 0;
      p.facing = p.team === 0 ? 0 : Math.PI;
      p.tackleCd = 0;
      p.shootCd = 0;
      p.passCd = 0;
      p.controlled = false;
    }
    // The kick-off forward stands on the ball; the other forward waits just behind.
    const taker = state.players.find((p) => p.team === kickoffTeam && p.role === 'fw' && p.anchor.y < PITCH_CY);
    taker.x = PITCH_CX + (kickoffTeam === 0 ? -16 : 16);
    taker.y = PITCH_CY;
    const ball = state.ball;
    ball.x = PITCH_CX;
    ball.y = PITCH_CY;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.vz = 0;
    ball.owner = taker;
    state.kickoffTeam = kickoffTeam;
  }

  function reset() {
    state.time = 0;
    state.score = [0, 0];
    state.phase = PHASE_TITLE;
    state.phaseT = 0;
    state.goalScorer = null;
    state.goalTeam = null;
    state.crowd = 0;
    resetPositions(0);
  }

  /** The controlled player: the outfielder nearest the ball on the player's team. */
  function controlledPlayer() {
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== 0 || p.role === 'gk') continue;
      const d = distance(p.x, p.y, state.ball.x, state.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function movePlayer(p, tx, ty, dt, effort) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 2) {
      p.vx *= 0.8;
      p.vy *= 0.8;
      return;
    }
    const wantSprint = d > 90 && p.stamina > PLAYER.tiredBelow;
    const speed = PLAYER.speed * effort * (wantSprint ? PLAYER.sprintMultiplier : 1) * (p.stamina < PLAYER.tiredBelow ? PLAYER.tiredMultiplier : 1);
    p.sprinting = wantSprint;
    p.vx = (dx / d) * speed;
    p.vy = (dy / d) * speed;
    p.facing = Math.atan2(dy, dx);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  function idlePlayer(p, dt) {
    // Drift back to the anchor spot and catch breath.
    movePlayer(p, p.anchor.x, p.anchor.y, dt, 0.55);
    p.stamina = Math.min(100, p.stamina + PLAYER.staminaRegen * dt);
  }

  function nearestPlayer(team, x, y, excludeRole) {
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== team || p.role === excludeRole) continue;
      const d = distance(p.x, p.y, x, y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function openTeammate(carrier) {
    // The teammate with the most space ahead of them, weighted toward the attack.
    let best = null;
    let bestScore = -Infinity;
    for (const p of state.players) {
      if (p.team !== carrier.team || p === carrier || p.role === 'gk') continue;
      let nearestOpp = Infinity;
      for (const q of state.players) {
        if (q.team === carrier.team) continue;
        nearestOpp = Math.min(nearestOpp, distance(p.x, p.y, q.x, q.y));
      }
      const forward = carrier.team === 0 ? p.x : PITCH.x + PITCH.width - p.x;
      const score = nearestOpp + forward * 0.35;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    return best;
  }

  function shoot(p) {
    const goalX = goalCentreX(p.team);
    // A shot's aim wanders more the further out it is taken: from close in it is
    // near-certain, from distance a good few sail past the post and bounce away.
    const distGoal = distance(state.ball.x, state.ball.y, goalX, PITCH_CY);
    const spread = 40 + distGoal * 0.3;
    const aimY = PITCH_CY + (random() - 0.5) * spread;
    const dx = goalX - state.ball.x;
    const dy = aimY - state.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    state.ball.vx = (dx / d) * BALL.shotSpeed;
    state.ball.vy = (dy / d) * BALL.shotSpeed;
    state.ball.vz = BALL.shotRise;
    state.ball.owner = null;
    p.shootCd = 0.9;
    return EVENT_KICK;
  }

  function passBall(p, tx, ty) {
    const mate = openTeammate(p);
    if (!mate) return 0;
    const leadX = mate.x + mate.vx * 0.35;
    const leadY = mate.y + mate.vy * 0.35;
    // A click pass aims at the teammate nearest the clicked point instead.
    let target = { x: leadX, y: leadY };
    if (tx !== undefined) {
      let best = mate;
      let bestD = distance(mate.x, mate.y, tx, ty);
      for (const q of state.players) {
        if (q.team !== p.team || q === p || q.role === 'gk') continue;
        const d = distance(q.x, q.y, tx, ty);
        if (d < bestD) {
          bestD = d;
          best = q;
        }
      }
      target = { x: best.x + best.vx * 0.3, y: best.y + best.vy * 0.3 };
    }
    const dx = target.x - state.ball.x;
    const dy = target.y - state.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    state.ball.vx = (dx / d) * BALL.passSpeed;
    state.ball.vy = (dy / d) * BALL.passSpeed;
    state.ball.vz = 0;
    state.ball.owner = null;
    p.passCd = 0.7;
    return EVENT_KICK;
  }

  function tackle(p) {
    if (p.tackleCd > 0) return 0;
    p.tackleCd = PLAYER.tackleCooldown;
    const ball = state.ball;
    if (!ball.owner || ball.owner.team === p.team) return 0;
    if (distance(p.x, p.y, ball.owner.x, ball.owner.y) > PLAYER.tackleRange) return 0;
    if (random() < PLAYER.tackleChance) {
      ball.owner = p;
      ball.vx = 0;
      ball.vy = 0;
      return EVENT_TACKLE;
    }
    // A missed tackle knocks the ball loose instead.
    ball.owner = null;
    ball.vx = (ball.x - p.x) * 4;
    ball.vy = (ball.y - p.y) * 4;
    return EVENT_TACKLE;
  }

  function goalkeeperAI(p, dt) {
    const ball = state.ball;
    const gx = p.team === 0 ? PITCH.x + 26 : PITCH.x + PITCH.width - 26;
    // Hold the line shading toward the ball, but stay near the middle: a keeper glued
    // to the ball's line covers the whole mouth and no shot ever beats him.
    const ty = clamp(PITCH_CY + (ball.y - PITCH_CY) * 0.5, PITCH_CY - 70, PITCH_CY + 70);
    movePlayer(p, gx, ty, dt, ball.owner === p ? 0.6 : 0.8);
    if (ball.owner === p && p.passCd <= 0) passBall(p);
    // A diving save: if a fast ball is heading for our goal, charge at it — but the
    // dive is slower than the shot, so a well-placed finish still beats him.
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    if (!ball.owner && ballSpeed > 200) {
      const headingHome = p.team === 0 ? ball.vx < 0 : ball.vx > 0;
      const nearGoal = p.team === 0 ? ball.x < PITCH.x + 240 : ball.x > PITCH.x + PITCH.width - 240;
      if (headingHome && nearGoal && Math.abs(ball.y - PITCH_CY) < GOAL.half + 60) {
        movePlayer(p, ball.x, ball.y, dt, 1.4);
      }
    }
  }

  function outfielderAI(p, dt) {
    const ball = state.ball;
    const myBall = ball.owner && ball.owner.team === p.team;
    const oppBall = ball.owner && ball.owner.team !== p.team;
    if (ball.owner === p) {
      // Carry it toward goal; shoot in range, pass when pressed.
      const goalX = goalCentreX(p.team);
      const distGoal = distance(p.x, p.y, goalX, PITCH_CY);
      let nearestOpp = Infinity;
      for (const q of state.players) {
        if (q.team !== p.team) nearestOpp = Math.min(nearestOpp, distance(p.x, p.y, q.x, q.y));
      }
      // Shoot only from inside 250 pixels, and not the instant the range is reached:
      // the carrier dribbles a beat closer first, so a goal is earned, not gifted.
      if (distGoal < 250 && p.shootCd <= 0 && random() < 0.35) {
        shoot(p);
        return;
      }
      if (nearestOpp < 36 && p.passCd <= 0 && random() < 0.06) {
        passBall(p);
        return;
      }
      const weave = Math.sin(state.time * 1.7 + p.slot * 2.1) * 60;
      movePlayer(p, goalX, PITCH_CY + weave, dt, 1.0);
      return;
    }
    if (myBall) {
      // Support the carrier: hold a lane ahead of the ball.
      const tx = p.anchor.x + (ball.x - p.anchor.x) * 0.3;
      const ty = p.anchor.y + (ball.y - p.anchor.y) * 0.35;
      movePlayer(p, tx, ty, dt, 0.85);
      return;
    }
    if (oppBall) {
      const presser = nearestPlayer(p.team, ball.x, ball.y, 'gk');
      if (presser === p) {
        movePlayer(p, ball.owner.x, ball.owner.y, dt, 1.05);
        if (distance(p.x, p.y, ball.owner.x, ball.owner.y) < PLAYER.tackleRange) tackle(p);
      } else {
        // Drop between the ball and our goal.
        const gx = p.team === 0 ? PITCH.x : PITCH.x + PITCH.width;
        const tx = p.anchor.x * 0.6 + gx * 0.25 + ball.x * 0.15;
        const ty = p.anchor.y * 0.6 + ball.y * 0.4;
        movePlayer(p, tx, ty, dt, 0.85);
      }
      return;
    }
    // Loose ball: the nearest outfielder chases, the rest hold shape.
    const chaser = nearestPlayer(p.team, ball.x, ball.y, 'gk');
    if (chaser === p) movePlayer(p, ball.x, ball.y, dt, 1.05);
    else idlePlayer(p, dt);
  }

  function stepBall(dt) {
    const ball = state.ball;
    if (ball.owner) {
      const o = ball.owner;
      ball.x = o.x + Math.cos(o.facing) * (PLAYER.radius + BALL.radius + 2);
      ball.y = o.y + Math.sin(o.facing) * (PLAYER.radius + BALL.radius + 2);
      ball.vx = o.vx;
      ball.vy = o.vy;
      ball.z = 0;
      ball.vz = 0;
      return 0;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const keep = Math.pow(BALL.friction, dt);
    ball.vx *= keep;
    ball.vy *= keep;
    if (ball.z > 0 || ball.vz > 0) {
      ball.vz -= BALL.gravity * dt;
      ball.z += ball.vz * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        ball.vz = 0;
      }
    }
    // A goalkeeper parries a fast ball that reaches him: the shot is turned away
    // instead of flying through him, so goals have to beat the keeper, not just arrive.
    // The reach is exactly the two bodies touching: a shot past his gloves goes in.
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 200) {
      for (const p of state.players) {
        if (p.role !== 'gk') continue;
        if (distance(ball.x, ball.y, p.x, p.y) < PLAYER.radius + BALL.radius) {
          ball.vx = -ball.vx * 0.3 + (random() - 0.5) * 120;
          ball.vy = (random() - 0.5) * 320;
          ball.vz = 120;
          return EVENT_SAVE;
        }
      }
    }
    // Goals: through the mouth, the ball is in.
    if (ball.x < PITCH.x && Math.abs(ball.y - PITCH_CY) < GOAL.half) return scoreGoal(1);
    if (ball.x > PITCH.x + PITCH.width && Math.abs(ball.y - PITCH_CY) < GOAL.half) return scoreGoal(0);
    // Everywhere else the ball bounces off the boards, arcade style.
    if (ball.x < PITCH.x) {
      ball.x = PITCH.x;
      ball.vx = Math.abs(ball.vx) * 0.6;
    } else if (ball.x > PITCH.x + PITCH.width) {
      ball.x = PITCH.x + PITCH.width;
      ball.vx = -Math.abs(ball.vx) * 0.6;
    }
    if (ball.y < PITCH.y) {
      ball.y = PITCH.y;
      ball.vy = Math.abs(ball.vy) * 0.6;
    } else if (ball.y > PITCH.y + PITCH.height) {
      ball.y = PITCH.y + PITCH.height;
      ball.vy = -Math.abs(ball.vy) * 0.6;
    }
    // A slow loose ball is trapped by the nearest player.
    if (speed < PLAYER.trapSpeed && ball.z === 0) {
      let best = null;
      let bestD = Infinity;
      for (const p of state.players) {
        const d = distance(p.x, p.y, ball.x, ball.y);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      if (best && bestD < PLAYER.trapRange) {
        ball.owner = best;
        ball.vx = 0;
        ball.vy = 0;
      }
    }
    return 0;
  }

  function scoreGoal(team) {
    state.score[team] += 1;
    state.goalTeam = team;
    state.goalScorer = state.ball.owner;
    state.phase = PHASE_GOAL;
    state.phaseT = 0;
    state.crowd = 1;
    state.ball.vx = 0;
    state.ball.vy = 0;
    return EVENT_GOAL;
  }

  function kickoff() {
    // The team that conceded kicks off.
    resetPositions(state.goalTeam === 0 ? 1 : 0);
    state.phase = PHASE_PLAY;
    state.phaseT = 0;
    state.goalScorer = null;
    state.goalTeam = null;
  }

  /** Advance the world one fixed step. `input` drives the controlled player; `attract`
   *  runs the title-screen idle (no clock, no goals). Returns an event bitmask. */
  function step(dt, input, attract) {
    let events = 0;
    state.crowd = Math.max(0, state.crowd - dt * 0.12);
    if (attract || state.phase === PHASE_TITLE) {
      for (const p of state.players) idlePlayer(p, dt);
      state.ball.x = PITCH_CX;
      state.ball.y = PITCH_CY;
      state.ball.owner = null;
      return 0;
    }
    if (state.phase === PHASE_GOAL) {
      state.phaseT += dt;
      // The clock keeps running through the celebration, as in a real match: without
      // this, a goal-heavy game would never reach full time inside the fixed step budget.
      state.time += dt;
      if (state.time >= MATCH.seconds) {
        state.time = MATCH.seconds;
        state.phase = PHASE_OVER;
        state.phaseT = 0;
        return EVENT_OVER | EVENT_WHISTLE;
      }
      // The ball stays in the net while the crowd celebrates: stepBall is not run
      // here, because the ball is already past the goal line and would score again.
      for (const p of state.players) {
        // The scorer's team jogs toward the corner they attacked, the rest hold still.
        if (state.goalTeam !== null && p.team === state.goalTeam) {
          const cornerX = state.goalTeam === 0 ? PITCH.x + PITCH.width - 120 : PITCH.x + 120;
          movePlayer(p, cornerX, PITCH.y + 60, dt, 0.5);
        }
      }
      if (state.phaseT >= GOAL_PAUSE) kickoff();
      return 0;
    }
    if (state.phase === PHASE_OVER) return 0;

    state.time += dt;
    if (state.time >= MATCH.seconds) {
      state.time = MATCH.seconds;
      state.phase = PHASE_OVER;
      state.phaseT = 0;
      return EVENT_OVER | EVENT_WHISTLE;
    }

    for (const p of state.players) {
      p.tackleCd = Math.max(0, p.tackleCd - dt);
      p.shootCd = Math.max(0, p.shootCd - dt);
      p.passCd = Math.max(0, p.passCd - dt);
      p.sprinting = false;
    }

    const controlled = controlledPlayer();
    for (const p of state.players) p.controlled = p === controlled;

    // The controlled player follows the human input.
    if (controlled) {
      const dir = input ? input.direction : { x: 0, y: 0 };
      const len = Math.hypot(dir.x, dir.y) || 1;
      const sprint = input ? input.sprint : false;
      const moving = dir.x !== 0 || dir.y !== 0;
      if (moving) {
        const wantSprint = sprint && controlled.stamina > 0;
        const speed = PLAYER.speed * (wantSprint ? PLAYER.sprintMultiplier : 1) * (controlled.stamina < PLAYER.tiredBelow ? PLAYER.tiredMultiplier : 1);
        controlled.sprinting = wantSprint;
        controlled.vx = (dir.x / len) * speed;
        controlled.vy = (dir.y / len) * speed;
        controlled.facing = Math.atan2(dir.y, dir.x);
        controlled.x += controlled.vx * dt;
        controlled.y += controlled.vy * dt;
      } else {
        controlled.vx *= 0.8;
        controlled.vy *= 0.8;
      }
      if (controlled.sprinting) controlled.stamina = Math.max(0, controlled.stamina - PLAYER.staminaDrain * dt);
      else controlled.stamina = Math.min(100, controlled.stamina + PLAYER.staminaRegen * dt);
      if (input) {
        if (input.shoot) {
          if (state.ball.owner === controlled) events |= shoot(controlled);
          else events |= tackle(controlled);
        }
        if (input.passPoint) {
          if (state.ball.owner === controlled && controlled.passCd <= 0) {
            events |= passBall(controlled, input.passPoint.x, input.passPoint.y);
          }
        }
      }
    }

    // Everyone else plays their own game.
    for (const p of state.players) {
      if (p === controlled) continue;
      if (p.role === 'gk') goalkeeperAI(p, dt);
      else outfielderAI(p, dt);
      if (p.role !== 'gk' || p !== controlled) {
        if (p.sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
        else p.stamina = Math.min(100, p.stamina + PLAYER.staminaRegen * dt);
      }
    }

    // Keep players on the pitch (goalkeepers may step into their net mouth).
    for (const p of state.players) {
      p.x = clamp(p.x, PITCH.x - 8, PITCH.x + PITCH.width + 8);
      p.y = clamp(p.y, PITCH.y + 6, PITCH.y + PITCH.height - 6);
    }

    events |= stepBall(dt);
    return events;
  }

  return { state, reset, resetPositions, step, controlledPlayer };
}
