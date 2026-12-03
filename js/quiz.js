const questions = [
  {
    text: 'А голос у него был не такой, как у почтальона Печкина, дохленький. У Гаврюши голосище был, как у электрички. Он _____ _____ на ноги поднимал.',
    answers: ['Пол деревни, за раз', 'Полдеревни, зараз', 'Пол-деревни, за раз'],
    correct: [1],
    explanation: '«Полдеревни» пишется слитно. Если между «пол» и существительным стоит определение, написание раздельное: пол большой деревни. «Зараз» означает «одним махом» и пишется слитно.'
  },
  {
    text: 'А эти слова как пишутся?',
    answers: ['Капуччино и эспрессо', 'Каппуччино и экспресо', 'Капучино и эспрессо'],
    correct: [2],
    explanation: 'Нормативное написание — «капучино» и «эспрессо».'
  },
  {
    text: 'Как нужно писать?',
    answers: ['Черезчур', 'Черес-чур', 'Чересчур'],
    correct: [2],
    explanation: 'Слово произошло от сочетания «через» и «чур» («граница»). Современное написание — «чересчур».'
  },
  {
    text: 'Где допущена ошибка?',
    answers: ['Аккордеон', 'Белиберда', 'Эпелепсия'],
    correct: [2],
    explanation: 'Правильное написание — «эпилепсия».'
  },
  {
    text: 'В каких предложениях слово «одевать» употреблено правильно с точки зрения литературной нормы?',
    answers: [
      'Мама одевает ребёнка перед прогулкой.',
      'Он одевает пальто и выходит на улицу.',
      'Стилист одевает клиента перед фотосессией.',
      'Она одевает шапку и бежит на работу.'
    ],
    correct: [0, 2],
    explanation: 'Одевают кого-то, например ребёнка или клиента. Надевают что-то, например пальто или шапку.'
  }
];

const questionList = document.querySelector('#questions');
const result = document.querySelector('#quiz-status');
const restart = document.querySelector('#restart');
let order = [];
let cards = [];
let score = 0;

function makeElement(tag, className, text = '') {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  if (tag === 'button') element.type = 'button';
  return element;
}

function randomizeOrder(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function showArea(card, visible) {
  card.area.hidden = !visible;
  card.button.setAttribute('aria-expanded', String(visible));
}

function addQuestion() {
  const index = cards.length;
  const question = order[index];
  const article = makeElement('article', 'question');
  const button = makeElement('button', 'question-button');
  const number = makeElement('span', 'question-number', 'Вопрос ' + (index + 1));
  const marker = makeElement('span', 'marker');
  marker.setAttribute('aria-live', 'polite');
  number.append(marker);
  button.append(number, question.text);

  const area = makeElement('div', 'answer-area');
  area.id = 'answers-' + (index + 1);
  button.setAttribute('aria-controls', area.id);
  article.append(button, area);
  questionList.append(article);

  const card = { question, button, marker, area };
  cards.push(card);
  showArea(card, false);
  button.addEventListener('click', () => {
    if (!restart.hidden) showReview(card);
    else if (area.hidden) showAnswers(card);
  });
  return button;
}

function showAnswers(card) {
  const { question, area } = card;
  const multiple = question.correct.length > 1;
  const options = randomizeOrder(question.answers.map((text, index) => ({ text, index })));
  const confirm = multiple ? makeElement('button', 'primary', 'Ответить') : null;

  if (confirm) {
    confirm.disabled = true;
    area.append(makeElement('p', 'hint', 'Отметьте все подходящие предложения и нажмите «Ответить».'));
  }
  for (const option of options) {
    const block = makeElement(multiple ? 'label' : 'button', 'answer');
    option.block = block;
    option.control = block;
    if (multiple) {
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      option.control = checkbox;
      block.append(checkbox, option.text);
      checkbox.addEventListener('change', () => {
        confirm.disabled = !options.some(answer => answer.control.checked);
      });
    } else {
      block.textContent = option.text;
      block.addEventListener('click', () => grade(card, options, [option]));
    }
    area.append(block);
  }
  if (confirm) {
    area.append(confirm);
    confirm.addEventListener('click', () => {
      grade(card, options, options.filter(option => option.control.checked));
      confirm.remove();
    });
  }
  showArea(card, true);
  options[0].control.focus();
}

function grade(card, options, selected) {
  const { correct, explanation } = card.question;
  const passed = selected.length === correct.length
    && selected.every(option => correct.includes(option.index));

  for (const option of options) option.control.disabled = true;
  for (const option of selected) option.block.classList.add('selected');
  if (passed) {
    score++;
    for (const option of selected) option.block.classList.add('expanded');
    selected[0].block.append(makeElement('span', 'explanation', explanation));
  }

  setTimeout(() => {
    card.marker.textContent = passed ? '✓' : '✕';
    card.marker.classList.add(passed ? 'correct' : 'incorrect');
    card.marker.setAttribute('aria-label', passed ? 'Верно' : 'Неверно');

    const departing = passed ? options.filter(option => !selected.includes(option)) : options;
    // Правильные ответы начинают движение после ухода остальных.
    const lastWrongEnd = (departing.length - 1) * 130 + 350;
    let animationEnd = lastWrongEnd;
    for (const [index, option] of departing.entries()) {
      animateDown(option.block, index * 130);
    }
    if (passed) {
      for (const [index, option] of selected.entries()) {
        animateDown(option.block, lastWrongEnd + index * 130);
      }
      animationEnd += (selected.length - 1) * 130 + 350;
    }
    setTimeout(() => finishQuestion(card), animationEnd);
  }, 2000);
}

function animateDown(block, delay) {
  block.style.animationDelay = delay + 'ms';
  block.classList.add('departing');
}

function finishQuestion(card) {
  showArea(card, false);
  card.area.replaceChildren();
  if (cards.length < order.length) {
    card.button.disabled = true;
    addQuestion().focus();
    return;
  }

  result.textContent = 'Вопросы закончились. Правильных ответов: ' + score + ' из ' + order.length + '.';
  for (const item of cards) item.button.disabled = false;
  restart.hidden = false;
  card.button.focus();
}

function showReview(card) {
  const open = card.area.hidden;
  for (const item of cards) showArea(item, false);
  if (!open) return;

  const { answers, correct, explanation } = card.question;
  const review = makeElement('div', 'review');
  review.append(makeElement('strong', '', correct.length === 1 ? 'Правильный ответ' : 'Правильные ответы'));
  for (const index of correct) review.append(makeElement('p', '', answers[index]));
  review.append(makeElement('p', '', explanation));
  card.area.replaceChildren(review);
  showArea(card, true);
}

function startQuiz() {
  order = randomizeOrder(questions);
  cards = [];
  score = 0;
  result.textContent = '';
  restart.hidden = true;
  questionList.replaceChildren();
  return addQuestion();
}

restart.addEventListener('click', () => startQuiz().focus());
startQuiz();
