import { html, raw, icon } from './ui.js';

export function petting(rules, blocked) {
  return {
    disabled: false,
    tools: html`<div class="pet-heart">${raw(icon('heart'))}${raw(icon('heart'))}</div>
 <strong>${blocked ? 'Pet for fun' : '+' + rules.petXP + ' Bond XP'}</strong>
 <small>${blocked ? 'No extra rewards until the next turn.' : 'Stroke anywhere on the horse.'}</small>`
  };
}
export function strokeHorse(stage, root, { rules, blocked, finish, puff }) {
  const goal = rules.petSeconds * 1000;
  const task = root.querySelector('[data-task]');
  const progress = root.querySelector('progress');
  const heart = root.querySelector('.pet-heart');
  let elapsed = 0,
    lastKeyTick = 0,
    nextHeart = 0,
    held = false,
    done = false;
  function paint() {
    progress.value = elapsed / goal;
    heart.style.setProperty('--filled', 100 * progress.value + '%');
    task.textContent = 'Pet · ' + (elapsed / 1000).toFixed(1) + ' / ' + rules.petSeconds + ' s';
  }
  function stroke(x, y, duration) {
    if (done || !stage.isConnected || root.hidden) return;
    elapsed += duration;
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
  const horse = stage.querySelector('[data-horse-model]');
  function onHorse(e) {
    const hit = horse.contains(document.elementFromPoint(e.clientX, e.clientY));
    // During pointer capture the stage supplies the cursor, even over the horse.
    stage.classList.toggle('petting-hover', hit);
    return hit;
  }
  let pointerId = null;
  let previous;
  stage.onpointerdown = e => {
    if (e.button !== 0 || pointerId !== null) return;
    pointerId = e.pointerId;
    previous = onHorse(e) ? e : null;
    stage.setPointerCapture(pointerId);
  };
  stage.onpointermove = e => {
    if (pointerId !== e.pointerId || held) return;
    if (!onHorse(e)) {
      previous = null;
      return;
    }
    const b = stage.getBoundingClientRect();
    const x = ((e.clientX - b.left) * 100) / b.width;
    const y = ((e.clientY - b.top) * 100) / b.height;
    if (previous && (e.clientX !== previous.clientX || e.clientY !== previous.clientY)) {
      // Sparse mouse events still count, but resuming after a rest cannot bank idle time.
      const interval = e.timeStamp - previous.timeStamp;
      stroke(x, y, interval <= 250 ? Math.max(0, interval) : 0);
    }
    previous = e;
  };
  stage.onlostpointercapture =
    stage.onpointerup =
    stage.onpointercancel =
      e => {
        if (pointerId !== e.pointerId) return;
        pointerId = null;
        stage.classList.remove('petting-hover');
      };
  let timer;
  function tick() {
    if (!held || done || root.hidden || !stage.isConnected || document.activeElement !== stage) {
      held = false;
      return;
    }
    const now = performance.now();
    stroke(42, 46, Math.min(110, now - lastKeyTick));
    lastKeyTick = now;
    timer = setTimeout(tick, 32);
  }
  stage.onkeydown = e => {
    if (![' ', 'Enter'].includes(e.key) && e.code !== 'Space') return;
    e.preventDefault();
    if (!held && !e.repeat) {
      held = true;
      lastKeyTick = performance.now();
      previous = null;
      tick();
    }
  };
  stage.onblur = stage.onkeyup = () => {
    clearTimeout(timer);
    held = false;
    previous = null;
  };
  paint();
}
