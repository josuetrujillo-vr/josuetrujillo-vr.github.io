import { locate, localProgress } from './scene/timeline.mjs';
import { loadContributions, summarize, months } from './contributions.mjs';

const root = document.documentElement;
const canvas = document.querySelector('.scene-canvas');
const pause = document.querySelector('.motion-toggle');
const portrait = document.querySelector('.portrait');
let slots = [...document.querySelectorAll('[data-scene-slot]')];
const steps = [...document.querySelectorAll('[data-step]')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const compactScreen = matchMedia('(max-width: 860px), (pointer: coarse)');
const hover = matchMedia('(hover: hover) and (pointer: fine)');

/* Contributions: data published every day, with a copy inside the site. */
const DATA = ['https://raw.githubusercontent.com/josuetrujillo-vr/josuetrujillo-vr.github.io/output/contributions.json', 'assets/data/contributions.json'];
const longDate = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const longMonth = new Intl.DateTimeFormat('es-MX', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const number = new Intl.NumberFormat('es-MX');
const readDate = (format, text) => format.format(new Date(`${text}T00:00:00Z`));
const amount = count => `${number.format(count)} ${count === 1 ? 'contribución' : 'contribuciones'}`;
const contributions = loadContributions(DATA);

contributions.then(data => {
  if (!data) return;
  const figures = document.querySelector('[data-figures]'), block = document.querySelector('[data-calendar]');
  const { total, active, streak } = summarize(data);
  for (const node of document.querySelectorAll('[data-total]')) node.textContent = number.format(total);
  figures.querySelector('[data-active]').textContent = number.format(active);
  figures.querySelector('[data-streak]').textContent = `${streak} ${streak === 1 ? 'día' : 'días'}`;
  const calendar = block.querySelector('.calendar'), label = block.querySelector('[data-day]');
  data.days.forEach((day, index) => {
    const cell = document.createElement('i');
    cell.dataset.level = day.level;
    cell.dataset.index = index;
    if (!index) cell.style.gridRowStart = new Date(`${day.date}T00:00:00Z`).getUTCDay() + 1;
    calendar.append(cell);
  });
  const show = event => {
    const day = data.days[event.target.dataset?.index];
    if (day) label.textContent = `${readDate(longDate, day.date)}: ${amount(day.count)}`;
  };
  calendar.addEventListener('pointerover', show);
  calendar.addEventListener('click', show);
  const fill = (table, rows) => {
    for (const [name, count] of rows) {
      const row = table.tBodies[0].insertRow(), head = document.createElement('th');
      head.scope = 'row';
      head.textContent = name;
      row.append(head);
      row.insertCell().textContent = number.format(count);
    }
  };
  fill(block.querySelector('[data-months]'), months(data).map(({ month, count }) => [readDate(longMonth, `${month}-01`), count]));
  fill(block.querySelector('[data-days]'), data.days.filter(day => day.count).reverse().map(day => [readDate(longDate, day.date), day.count]));
  block.querySelector('[data-updated]').textContent = readDate(longDate, data.updated);
  figures.hidden = block.hidden = false;
  const scroller = block.querySelector('.calendar-scroll');
  scroller.scrollLeft = scroller.scrollWidth;
});

/* Project details. */
for (const button of document.querySelectorAll('[data-dialog]')) {
  const dialog = document.getElementById(button.dataset.dialog);
  button.addEventListener('click', () => { dialog.showModal(); dialog.scrollTop = 0; });
  dialog.addEventListener('click', event => {
    const box = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) dialog.close();
  });
}

/* Scene. */
let stage = null, attempt = 0, request = 0, previous = null, time = 0, paused = false, dirty = true;
let stages = [], step = -1, restAt = 0;
const pointer = { x: 0, y: 0 }, aim = { x: 0, y: 0 }, progress = {}, elements = new Map(slots.map(slot => [slot.dataset.sceneSlot, slot]));

function measure() {
  const limit = Math.max(0, root.scrollHeight - innerHeight);
  let last = 0;
  stages = slots.map((slot, index) => {
    const track = slot.closest('[data-scene-track]'), sticky = track && getComputedStyle(slot.parentElement).position === 'sticky';
    const box = (sticky ? track : slot).getBoundingClientRect(), top = box.top + scrollY;
    const middle = top + box.height / 2 - innerHeight / 2, hold = innerHeight * .16;
    let start = sticky ? top : middle - hold, end = sticky ? top + box.height - innerHeight : middle + hold;
    if (!index) { start = 0; end = Math.max(0, Math.min(end, innerHeight * .06)); }
    start = Math.max(last, Math.min(limit, start));
    end = last = Math.max(start, Math.min(limit, end));
    // The portrait starts to come apart with the first scroll, however far the next model is.
    return { name: slot.dataset.sceneSlot, start, end, ...(index === 1 && { reach: Infinity }) };
  });
  stage.resize(canvas.clientWidth, canvas.clientHeight, devicePixelRatio);
  dirty = false;
}

function activeStep() {
  let best = -1, distance = innerHeight * .5;
  steps.forEach((step, index) => {
    const box = step.getBoundingClientRect(), gap = Math.abs(box.top + box.height / 2 - innerHeight / 2);
    if (gap < distance) { best = index; distance = gap; }
  });
  steps.forEach((step, index) => step.classList.toggle('is-active', index === best));
  return best;
}

const visible = box => box.bottom > -80 && box.top < innerHeight + 80;

function draw(now) {
  request = 0;
  if (!stage || document.hidden) return;
  try {
    canvas.hidden = false;
    if (dirty) measure();
    const elapsed = previous === null ? 16 : Math.min(64, now - previous), ease = 1 - Math.exp(-elapsed / 110);
    previous = now;
    if (!paused) time += elapsed / 1000;
    const frame = locate(scrollY, stages, innerHeight * 1.25), rects = {};
    let settling = false, onScreen = false;
    for (const name of new Set([frame.from, frame.to])) {
      const goal = localProgress(scrollY, stages.find(item => item.name === name), innerHeight);
      const box = rects[name] = elements.get(name).getBoundingClientRect();
      // The pose follows the scroll with a little inertia; the position never lags behind the page.
      const current = progress[name] ?? goal;
      progress[name] = Math.abs(goal - current) < .0005 ? goal : current + (goal - current) * ease;
      settling ||= progress[name] !== goal;
      onScreen ||= visible(box);
    }
    for (const axis of ['x', 'y']) {
      pointer[axis] += (aim[axis] - pointer[axis]) * ease;
      settling ||= Math.abs(aim[axis] - pointer[axis]) > .002;
    }
    const active = frame.from === 'pcb' || frame.to === 'pcb' ? activeStep() : -1;
    // A chip takes a moment to rise after its step becomes active, also while paused.
    if (active !== step) { step = active; restAt = now + 1200; }
    stage.render({ frame, rects, progress, time, pointer, active });
    root.classList.add('scene-ready');
    pause.hidden = false;
    // Between two models the filaments are always on screen.
    if (settling || (!paused && (onScreen || frame.from !== frame.to)) || now < restAt) schedule(); else previous = null;
  } catch (error) { console.error(error); release(); }
}

function schedule() {
  if (stage && !request && !document.hidden) request = requestAnimationFrame(draw);
}

function release() {
  attempt++;
  cancelAnimationFrame(request);
  request = 0;
  previous = null;
  stage?.dispose();
  stage = null;
  canvas.hidden = true;
  pause.hidden = true;
  root.classList.remove('scene-ready');
}

async function start() {
  release();
  if (reduced.matches) return;
  const current = attempt;
  try {
    const [{ createStage }, data] = await Promise.all([import('./scene/stage.mjs'), contributions, portrait.decode()]);
    if (current !== attempt) return;
    if (!data) {
      // Without data there is no city to build: keep its still image.
      slots = slots.filter(slot => slot.dataset.sceneSlot !== 'city');
      elements.get('city').dataset.still = '';
    }
    stage = createStage(canvas, { names: slots.map(slot => slot.dataset.sceneSlot), portrait, data: { city: data || undefined }, compact: compactScreen.matches });
    if (!stage) return;
    dirty = true;
    schedule();
    // Build the remaining models while the visitor reads, one per idle moment.
    const idle = window.requestIdleCallback || (callback => setTimeout(callback, 120));
    const build = () => { if (current === attempt && stage?.prepareNext()) idle(build, { timeout: 1500 }); };
    idle(build, { timeout: 1500 });
  } catch (error) {
    console.error(error);
    if (current === attempt) release();
  }
}

pause.addEventListener('click', () => {
  paused = !paused;
  pause.setAttribute('aria-pressed', String(paused));
  pause.textContent = paused ? 'Reanudar movimiento' : 'Pausar movimiento';
  if (paused) aim.x = aim.y = 0;
  schedule();
});
const remeasure = () => { dirty = true; schedule(); };
addEventListener('scroll', schedule, { passive: true });
addEventListener('resize', remeasure);
new ResizeObserver(remeasure).observe(document.body);
addEventListener('pointermove', event => {
  if (paused || !hover.matches || event.pointerType === 'touch') return;
  aim.x = event.clientX / innerWidth * 2 - 1;
  aim.y = event.clientY / innerHeight * 2 - 1;
  schedule();
}, { passive: true });
document.addEventListener('visibilitychange', () => { previous = null; schedule(); });
canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); release(); });
canvas.addEventListener('webglcontextrestored', start);
reduced.addEventListener('change', start);
start();
