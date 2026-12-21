import { html, raw, icon } from './ui.js';

export function petting(rules, blocked) {
  return {
    disabled: false,
    tools: html`<div class="pet-heart">${raw(icon('heart'))}${raw(icon('heart'))}</div>
 <strong>${blocked ? 'Pet for fun' : '+' + rules.petXP + ' Bond XP'}</strong>
 <small>${blocked ? 'No extra rewards until the next turn.' : 'Stroke the forehead, cheek or neck.'}</small>`
  };
}
export function strokeHorse(stage, root, { rules, blocked, finish, puff }) {
  const goal = rules.petSeconds * 1000;
  const task = root.querySelector('[data-task]');
  const progress = root.querySelector('progress');
  const heart = root.querySelector('.pet-heart');
  let elapsed = 0,
    last = 0,
    nextHeart = 0,
    held = false,
    done = false;
  function paint() {
    progress.value = elapsed / goal;
    heart.style.setProperty('--filled', 100 * progress.value + '%');
    task.textContent = 'Pet · ' + (elapsed / 1000).toFixed(1) + ' / ' + rules.petSeconds + ' s';
  }
  function stroke(x, y) {
    if (done || !stage.isConnected || root.hidden) return;
    const now = performance.now();
    if (last) elapsed += Math.min(110, now - last);
    last = now;
    if (elapsed >= nextHeart) {
      puff(stage, x, y, 'hearts');
      nextHeart = elapsed + 330;
    }
    if (elapsed >= goal) {
      elapsed = goal;
      if (blocked) {
        root.querySelector('[role=status]').textContent = 'Petted · ' + blocked;
        elapsed = nextHeart = 0;
      } else {
        done = true;
        void finish({ duration: goal });
      }
    }
    paint();
  }
  stage.onpointerdown = e => {
    if (e.button !== 0) return;
    stage.setPointerCapture(e.pointerId);
    last = performance.now();
  };
  stage.onpointermove = e => {
    if (!stage.hasPointerCapture(e.pointerId)) return;
    const b = stage.getBoundingClientRect();
    const x = ((e.clientX - b.left) * 100) / b.width,
      y = ((e.clientY - b.top) * 100) / b.height;
    // Both renderers share this portrait framing. Their SVG masks and use
    // elements don't provide a consistent painted pointer target.
    const cheek = Math.hypot((x - 33) / 13, (y - 42) / 17);
    const neck = Math.hypot((x - 49) / 17, (y - 55) / 22);
    if (Math.min(cheek, neck) <= 1) stroke(x, y);
    else last = 0;
  };
  stage.onpointerup = stage.onpointercancel = () => {
    last = 0;
  };
  let timer;
  function tick() {
    if (!held || done || root.hidden || !stage.isConnected || document.activeElement !== stage) {
      held = false;
      return;
    }
    stroke(42, 46);
    timer = setTimeout(tick, 32);
  }
  stage.onkeydown = e => {
    if (![' ', 'Enter'].includes(e.key) && e.code !== 'Space') return;
    e.preventDefault();
    if (!held && !e.repeat) {
      held = true;
      last = 0;
      tick();
    }
  };
  stage.onblur = stage.onkeyup = () => {
    clearTimeout(timer);
    held = false;
    last = 0;
  };
  paint();
}
