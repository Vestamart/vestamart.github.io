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
const status = document.querySelector('#quiz-status');
const restart = document.querySelector('#restart');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
let cards = [];
let active = null;
let answered = 0;
let score = 0;

function shuffle(values) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function setExpanded(card, expanded) {
  card.button.setAttribute('aria-expanded', String(expanded));
  card.area.hidden = !expanded;
}

function showReview(card) {
  const wasOpen = !card.area.hidden;
  for (const other of cards) setExpanded(other, false);
  if (wasOpen) return;
  const review = document.createElement('div');
  review.className = 'review';
  const label = document.createElement('strong');
  label.textContent = card.question.correct.length === 1 ? 'Правильный ответ' : 'Правильные ответы';
  review.append(label);
  for (const index of card.question.correct) {
    const answer = document.createElement('p');
    answer.textContent = card.question.answers[index];
    review.append(answer);
  }
  const detail = document.createElement('p');
  detail.textContent = card.question.explanation;
  review.append(detail);
  card.area.replaceChildren(review);
  setExpanded(card, true);
}

async function selectAnswers(card, selected) {
  if (active !== card || card.answered || selected.length === 0) return;
  card.answered = true;
  const correct = selected.length === card.question.correct.length
    && selected.every(answer => card.question.correct.includes(answer.index));
  for (const answer of card.answers) answer.control.disabled = true;
  card.confirm?.remove();
  for (const answer of selected) answer.block.classList.add('selected');
  if (correct) {
    for (const answer of selected) answer.block.classList.add('expanded');
    const detail = document.createElement('span');
    detail.className = 'explanation';
    detail.textContent = card.question.explanation;
    selected[0].block.append(detail);
  }

  await wait(2000);
  card.marker.className = 'marker ' + (correct ? 'correct' : 'incorrect');
  card.marker.textContent = correct ? '✓' : '✕';
  card.marker.setAttribute('aria-label', correct ? 'Верно' : 'Неверно');
  const departing = card.answers.filter(answer => !correct || !selected.includes(answer));
  await departAnswers(departing);
  if (correct) {
    await departAnswers(selected);
    score++;
  }
  setExpanded(card, false);
  card.area.replaceChildren();
  active = null;
  answered++;
  const finished = answered === cards.length;
  if (finished) {
    status.textContent = 'Вопросы закончились. Правильных ответов: ' + score + ' из ' + cards.length + '.';
    restart.hidden = false;
    for (const other of cards) other.button.disabled = false;
    card.button.focus();
  } else {
    card.button.disabled = true;
    appendQuestion();
    cards[answered].button.focus();
  }
}

async function departAnswers(answers) {
  for (const answer of answers) {
    answer.block.classList.add('departing');
    await wait(130);
  }
  await wait(230);
}

function openQuestion(card) {
  if (answered === cards.length) {
    showReview(card);
    return;
  }
  if (active || card.answered) return;
  active = card;
  const multiple = card.question.correct.length > 1;
  card.answers = shuffle(card.question.answers.map((text, index) => ({ text, index })));
  if (multiple) {
    const instruction = document.createElement('p');
    instruction.className = 'hint';
    instruction.textContent = 'Отметьте все подходящие предложения и нажмите «Ответить».';
    card.area.append(instruction);
    card.confirm = document.createElement('button');
    card.confirm.type = 'button';
    card.confirm.className = 'primary';
    card.confirm.textContent = 'Ответить';
    card.confirm.disabled = true;
    card.confirm.addEventListener('click', () => selectAnswers(card, checkedAnswers()));
  }
  const checkedAnswers = () => card.answers.filter(answer => answer.control.checked);
  for (const answer of card.answers) {
    const block = document.createElement(multiple ? 'label' : 'button');
    block.className = 'answer';
    answer.block = block;
    if (multiple) {
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.addEventListener('change', () => {
        card.confirm.disabled = checkedAnswers().length === 0;
      });
      answer.control = checkbox;
      block.append(checkbox, answer.text);
    } else {
      block.type = 'button';
      block.textContent = answer.text;
      block.addEventListener('click', () => selectAnswers(card, [answer]));
      answer.control = block;
    }
    card.area.append(block);
  }
  if (multiple) card.area.append(card.confirm);
  setExpanded(card, true);
  card.answers[0].control.focus();
}

function createCard(question, index) {
  const article = document.createElement('article');
  article.className = 'question';
  const button = document.createElement('button');
  button.className = 'question-button';
  button.type = 'button';
  const number = document.createElement('span');
  number.className = 'question-number';
  number.textContent = 'Вопрос ' + (index + 1);
  const marker = document.createElement('span');
  marker.className = 'marker';
  marker.setAttribute('role', 'img');
  marker.setAttribute('aria-label', 'Без ответа');
  marker.setAttribute('aria-live', 'polite');
  number.append(marker);
  button.append(number, question.text);
  const area = document.createElement('div');
  area.id = 'answers-' + (index + 1);
  area.className = 'answer-area';
  button.setAttribute('aria-controls', area.id);
  const card = { question, article, button, marker, area, answered: false };
  setExpanded(card, false);
  button.addEventListener('click', () => openQuestion(card));
  article.append(button, area);
  return card;
}

function startQuiz() {
  active = null;
  answered = 0;
  score = 0;
  status.textContent = '';
  restart.hidden = true;
  cards = shuffle(questions).map(createCard);
  questionList.replaceChildren();
  appendQuestion();
}

function appendQuestion() {
  questionList.append(cards[answered].article);
}

restart.addEventListener('click', () => {
  startQuiz();
  cards[0].button.focus();
});
startQuiz();
