// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// that drives the controlled player (chase the ball, pass when pressed, shoot in range),
// so every frame is what a short match really looks like and the same seed always gives
// the same frame.
import { GOAL, MATCH, PITCH, PITCH_CX, PITCH_CY, STEP } from './config.js';
import { EVENT_GOAL, EVENT_OVER, PHASE_GOAL, PHASE_OVER, PHASE_TITLE, PHASE_PLAY } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const GOAL_LIMIT_SECONDS = 150;
const SAMPLE = STEP;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** What the autopilot wants the controlled player to do this step. */
function autopilot(world) {
  const state = world.state;
  const ball = state.ball;
  const me = world.controlledPlayer();
  if (!me) return { direction: { x: 0, y: 0 }, sprint: false, shoot: false, passPoint: null };
  const goalX = PITCH.x + PITCH.width;
  if (ball.owner === me) {
    const distGoal = distance(me.x, me.y, goalX, PITCH_CY);
    if (distGoal < 250) return { direction: { x: 0, y: 0 }, sprint: false, shoot: true, passPoint: null };
    const dx = goalX - me.x;
    const dy = PITCH_CY + Math.sin(state.time * 1.7) * 50 - me.y;
    const d = Math.hypot(dx, dy) || 1;
    return { direction: { x: dx / d, y: dy / d }, sprint: true, shoot: false, passPoint: null };
  }
  if (ball.owner && ball.owner.team === 0) {
    // Support: hold a lane ahead of the carrier.
    const tx = me.anchor.x + (ball.x - me.anchor.x) * 0.3;
    const ty = me.anchor.y + (ball.y - me.anchor.y) * 0.35;
    const dx = tx - me.x;
    const dy = ty - me.y;
    const d = Math.hypot(dx, dy) || 1;
    return { direction: { x: dx / d, y: dy / d }, sprint: false, shoot: false, passPoint: null };
  }
  // Chase the ball, whoever has it (or wherever it is rolling loose).
  const targetX = ball.owner ? ball.owner.x : ball.x;
  const targetY = ball.owner ? ball.owner.y : ball.y;
  const dx = targetX - me.x;
  const dy = targetY - me.y;
  const d = Math.hypot(dx, dy) || 1;
  const shoot = ball.owner && ball.owner.team !== 0 && d < 26;
  return { direction: { x: dx / d, y: dy / d }, sprint: d > 120, shoot, passPoint: null };
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is start)
 * and return the screen to draw over it and the best result to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) world.step(SAMPLE, null, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  // reset() leaves the world on the title screen, where step() only idles: kick off
  // for real before any of the match scenes below, or the clock never moves.
  world.state.phase = PHASE_PLAY;
  if (name === 'goal') {
    // Play until somebody scores, then hold the frame in the celebration. A goal in
    // the opening seconds would frame the kick-off, not a match: only a goal after
    // twelve seconds of play counts for this shot, earlier ones are played through.
    for (let i = 0; i < GOAL_LIMIT_SECONDS / SAMPLE; i += 1) {
      const events = world.step(SAMPLE, autopilot(world), false);
      if ((events & EVENT_GOAL) && world.state.time > 12) break;
      if (world.state.phase === PHASE_OVER) break;
    }
    if (world.state.phase === PHASE_GOAL) {
      for (let i = 0; i < 0.8 / SAMPLE; i += 1) world.step(SAMPLE, null, false);
      return { screen: SCREEN_PLAY, best: 0 };
    }
    // No goal came: fall back to a mid-match frame rather than an empty one.
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    for (let i = 0; i < MATCH.seconds / SAMPLE; i += 1) {
      const events = world.step(SAMPLE, autopilot(world), false);
      if (events & EVENT_OVER) break;
    }
    const margin = Math.abs(world.state.score[0] - world.state.score[1]);
    return { screen: SCREEN_OVER, best: margin };
  }
  for (let i = 0; i < PLAY_SECONDS / SAMPLE; i += 1) {
    const events = world.step(SAMPLE, autopilot(world), false);
    if (events & EVENT_OVER) break;
    if (world.state.phase === PHASE_GOAL) {
      // Let the celebration finish and the match resume, so the frame is live play.
      for (let j = 0; j < 2.6 / SAMPLE && world.state.phase === PHASE_GOAL; j += 1) {
        world.step(SAMPLE, autopilot(world), false);
      }
    }
  }
  return { screen: SCREEN_PLAY, best: 0 };
}
