const form = document.querySelector('#parse-form');
const phrase = document.querySelector('#phrase');
const error = document.querySelector('#parse-error');
const source = document.querySelector('#source');
const tokens = document.querySelector('#tokens');
const board = document.querySelector('#board');
const boardHint = document.querySelector('#board-hint');
const output = document.querySelector('#output');
const outputHint = output.firstElementChild;
const alphabet = new Intl.Collator('ru');
const items = [];
let drag;
let suppressClick = false;

function randomColor() {
  return 'hsl(' + Math.floor(Math.random() * 360) + ' 60% 36%)';
}

function differentColor(...excluded) {
  let next = randomColor();
  while (excluded.includes(next)) next = randomColor();
  return next;
}

let listColor = randomColor();
try {
  listColor = differentColor(sessionStorage.getItem('words-list-color'));
  sessionStorage.setItem('words-list-color', listColor);
} catch {
  // A local file can run with browser storage disabled.
}

function parseWords(input) {
  const groups = { a: [], b: [], n: [] };
  for (const word of input.split('-').map(part => part.trim()).filter(Boolean)) {
    if (/^\d+(?:[.,]\d+)?$/.test(word)) groups.n.push(word);
    else if (/^\p{Lu}/u.test(word)) groups.b.push(word);
    else groups.a.push(word);
  }
  groups.a.sort(alphabet.compare);
  groups.b.sort(alphabet.compare);
  groups.n.sort((a, b) => Number(a.replace(',', '.')) - Number(b.replace(',', '.')));
  return Object.entries(groups).flatMap(([prefix, words]) =>
    words.map((word, index) => ({ word, key: prefix + (index + 1) }))
  );
}

function position(item, x, y) {
  const { button } = item;
  item.x = Math.max(0, Math.min(x, board.clientWidth - button.offsetWidth));
  item.y = Math.max(0, Math.min(y, board.clientHeight - button.offsetHeight));
  button.style.left = item.x + 'px';
  button.style.top = item.y + 'px';
}

function updateHint() {
  boardHint.hidden = items.some(item => item.onBoard);
}

function moveToBoard(item, x, y) {
  if (!item.onBoard) {
    item.color = differentColor(listColor, item.color);
    item.button.style.setProperty('--color', item.color);
    item.button.style.borderColor = '';
    item.onBoard = true;
    board.append(item.button);
  }
  position(item, x, y);
  updateHint();
}

function returnToList(item) {
  item.onBoard = false;
  item.button.style.setProperty('--color', listColor);
  item.button.style.borderColor = item.color;
  const next = items.slice(items.indexOf(item) + 1).find(other => !other.onBoard);
  tokens.insertBefore(item.button, next?.button ?? null);
  updateHint();
}

function appendWord(item) {
  const word = document.createElement('span');
  word.textContent = item.word;
  word.style.color = item.color;
  outputHint.hidden = true;
  output.append(word);
}

function startDrag(event, item) {
  if (!event.isPrimary || event.button !== 0 || drag) return;
  suppressClick = false;
  const rect = item.button.getBoundingClientRect();
  drag = {
    item, pointer: event.pointerId, startX: event.clientX, startY: event.clientY,
    offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top, rect
  };
}

window.addEventListener('pointermove', event => {
  if (!drag || drag.pointer !== event.pointerId) return;
  if (!drag.preview) {
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 5) return;
    drag.preview = drag.item.button.cloneNode(true);
    drag.preview.classList.add('drag-preview');
    drag.preview.tabIndex = -1;
    drag.preview.setAttribute('aria-hidden', 'true');
    drag.preview.style.width = drag.rect.width + 'px';
    document.body.append(drag.preview);
    drag.item.button.classList.add('drag-source');
    drag.item.button.setPointerCapture(event.pointerId);
  }
  drag.preview.style.left = event.clientX - drag.offsetX + 'px';
  drag.preview.style.top = event.clientY - drag.offsetY + 'px';
});

function finishDrag(event) {
  if (!drag || drag.pointer !== event.pointerId) return;
  const { item, preview, offsetX, offsetY } = drag;
  drag = undefined;
  if (!preview) return;
  suppressClick = true;
  preview.remove();
  item.button.classList.remove('drag-source');
  if (event.type === 'pointercancel') return;
  const target = document.elementFromPoint(event.clientX, event.clientY);
  if (board.contains(target)) {
    const rect = board.getBoundingClientRect();
    moveToBoard(item, event.clientX - rect.left - offsetX - board.clientLeft,
      event.clientY - rect.top - offsetY - board.clientTop);
  } else if (source.contains(target) && item.onBoard) {
    returnToList(item);
  }
}

window.addEventListener('pointerup', finishDrag);
window.addEventListener('pointercancel', finishDrag);
new ResizeObserver(() => {
  for (const item of items) {
    if (item.onBoard) position(item, item.x, item.y);
  }
}).observe(board);

const arrowOffsets = {
  ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12]
};

function createToken(item) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'token';
  button.style.setProperty('--color', listColor);
  const key = document.createElement('small');
  key.textContent = item.key;
  button.append(key, item.word);
  item.button = button;
  button.addEventListener('pointerdown', event => startDrag(event, item));
  button.addEventListener('click', event => {
    if (item.onBoard && (!suppressClick || event.detail === 0)) appendWord(item);
  });
  button.addEventListener('keydown', event => {
    if (event.key === ' ') {
      event.preventDefault();
      if (event.repeat) return;
      if (item.onBoard) returnToList(item);
      else moveToBoard(item, 12, 12);
      button.focus();
    } else if (item.onBoard && Object.hasOwn(arrowOffsets, event.key)) {
      event.preventDefault();
      const [dx, dy] = arrowOffsets[event.key];
      position(item, item.x + dx, item.y + dy);
    }
  });
  return button;
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const parsed = parseWords(phrase.value);
  if (!parsed.length) {
    error.textContent = 'Введите хотя бы одно слово или число.';
    return;
  }
  error.textContent = '';
  for (const item of items) item.button.remove();
  items.splice(0, items.length, ...parsed);
  tokens.append(...items.map(createToken));
  output.replaceChildren(outputHint);
  outputHint.hidden = false;
  updateHint();
});
