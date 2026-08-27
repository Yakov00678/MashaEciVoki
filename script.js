// Конфигурация цветов команд
const TEAM_COLORS = ['#e4572e', '#2878b5', '#2a9d8f', '#d99524', '#8064a2'];

// Динамические массивы для вытягивания карточек без повторов
let availableMainDeck = [];
let availableSpecDeck = [];
const excludedSpecCardIds = new Set([
  4, 7, 9, 10, 13, 14, 16, 17,
  ...Array.from({ length: 5 }, (_, index) => index + 19),
  29,
  ...Array.from({ length: 10 }, (_, index) => index + 31),
  ...Array.from({ length: 3 }, (_, index) => index + 43),
  ...Array.from({ length: 7 }, (_, index) => index + 49),
  ...Array.from({ length: 17 }, (_, index) => index + 57),
  ...Array.from({ length: 27 }, (_, index) => index + 75),
  ...Array.from({ length: 18 }, (_, index) => index + 103),
  ...Array.from({ length: 19 }, (_, index) => index + 122),
  ...Array.from({ length: 61 }, (_, index) => index + 141),
  ...Array.from({ length: 38 }, (_, index) => index + 203)
]);

// Состояние игры
let teams = [];
let currentTeamIndex = 0;

// DOM элементы
const setupPanel = document.getElementById('setup-panel');
const gamePanel = document.getElementById('game-panel');
const teamCountSelect = document.getElementById('team-count');
const teamNamesInputs = document.getElementById('team-names-inputs');
const startGameBtn = document.getElementById('start-game-btn');

const scoreboard = document.getElementById('scoreboard');
const currentTeamName = document.getElementById('current-team-name');
const rollDiceBtn = document.getElementById('roll-dice-btn');
const diceResult = document.getElementById('dice-result');
const deckIndicator = document.getElementById('deck-indicator');
const mainDeckVisual = document.getElementById('main-deck-visual');
const specDeckVisual = document.getElementById('spec-deck-visual');

const cardDisplay = document.getElementById('card-display');
const cardDeckBadge = document.getElementById('card-deck-badge');
const cardWord = document.getElementById('card-word');
const taskDescription = document.getElementById('task-description');

const addPointBtn = document.getElementById('add-point-btn');
const subPointBtn = document.getElementById('sub-point-btn');
const nextTurnBtn = document.getElementById('next-turn-btn');

function hideTask() {
  cardWord.classList.add('is-blurred');
  cardWord.setAttribute('aria-label', 'Показать слово');
}

function parseCsvLine(line) {
  const cells = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (character === '"' && line[index + 1] === '"' && quoted) {
      cell += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === ';' && !quoted) {
      cells.push(cell.trim());
      cell = '';
    } else {
      cell += character;
    }
  }
  cells.push(cell.trim());
  return cells;
}

function parseDeck(exportedData, excludedIds = new Set()) {
  const table = exportedData.find((item) => item.id === 'txt1')?.value;
  if (!table) return [];
  const rows = table.split(/\r?\n/).filter(Boolean).map(parseCsvLine);
  const headers = rows[1];
  return rows.slice(2).map((row) => Object.fromEntries(
    headers.map((header, index) => [header, row[index] || ''])
  )).filter((card) => !excludedIds.has(Number(card['№'])));
}

// Генерация полей ввода имён команд при выборе количества
function renderTeamInputs() {
  const count = parseInt(teamCountSelect.value);
  teamNamesInputs.innerHTML = '';
  
  for (let i = 0; i < count; i++) {
    const group = document.createElement('label');
    group.className = 'team-input-group';
    group.innerHTML = `
      <span class="color-dot" style="background-color: ${TEAM_COLORS[i]}"></span>
      <span class="team-input-label">Команда ${i + 1}</span>
      <input type="text" id="team-name-${i}" value="Команда ${i + 1}" placeholder="Имя команды ${i + 1}">
    `;
    teamNamesInputs.appendChild(group);
  }
}

teamCountSelect.addEventListener('change', renderTeamInputs);

// Нажатие кнопки "Начать игру"
startGameBtn.addEventListener('click', () => {
  const mainDeck = parseDeck(window.oneDeckExport || []);
  const specDeck = parseDeck(window.twoDeckExport || [], excludedSpecCardIds);
  if (!mainDeck.length || !specDeck.length) {
    alert('Не удалось загрузить карточки. Проверьте файлы в папке cart.');
    return;
  }

  const count = parseInt(teamCountSelect.value);
  teams = [];
  
  for (let i = 0; i < count; i++) {
    const nameInput = document.getElementById(`team-name-${i}`);
    teams.push({
      name: nameInput.value.trim() || `Команда ${i + 1}`,
      color: TEAM_COLORS[i],
      score: 0
    });
  }

  availableMainDeck = [...mainDeck];
  availableSpecDeck = [...specDeck];
  currentTeamIndex = 0;
  mainDeckVisual.classList.remove('selected');
  specDeckVisual.classList.remove('selected');

  setupPanel.classList.add('hidden');
  gamePanel.classList.remove('hidden');
  
  updateScoreboard();
});

// Обновление табло с баллами
function updateScoreboard() {
  scoreboard.innerHTML = '';
  teams.forEach((team, index) => {
    const card = document.createElement('div');
    card.className = `team-card ${index === currentTeamIndex ? 'active' : ''}`;
    card.style.borderLeftColor = team.color;
    card.innerHTML = `
      <div class="team-name" style="color: ${team.color}; font-weight: bold;"></div>
      <div class="score">${team.score} б.</div>
    `;
    card.querySelector('.team-name').textContent = team.name;
    scoreboard.appendChild(card);
  });
  currentTeamName.textContent = teams[currentTeamIndex].name;
}

// Бросок кубика
rollDiceBtn.addEventListener('click', () => {
  const diceValue = Math.floor(Math.random() * 6) + 1;
  diceResult.textContent = diceValue;

  const isSpecial = diceValue === 6;
  const deckName = isSpecial ? 'Спецколода (6)' : 'Основа (1-5)';
  const selectedDeck = isSpecial ? availableSpecDeck : availableMainDeck;

  mainDeckVisual.classList.toggle('selected', !isSpecial);
  specDeckVisual.classList.toggle('selected', isSpecial);

  if (selectedDeck.length === 0) {
    alert(`В колоде «${deckName}» закончились карточки.`);
    return;
  }

  const randomIndex = Math.floor(Math.random() * selectedDeck.length);
  const card = selectedDeck.splice(randomIndex, 1)[0];

  deckIndicator.textContent = `Выпало: ${diceValue} -> ${deckName}`;
  cardDeckBadge.textContent = deckName;
  cardWord.textContent = card['Слово'] || card['Понятие'] || 'Без названия';

  if (!isSpecial) {
    const taskColumns = ['Жесты', 'Рисунок', 'Звуки', 'Данетка', 'Перевёртыш'];
    taskDescription.textContent = card[taskColumns[diceValue - 1]] || 'Задание не найдено.';
  } else {
    taskDescription.textContent = `${card['Формат'] || 'Спецзадание'}: ${card['Задание'] || 'Задание не найдено.'} ${card['Ограничение'] || ''}`.trim();
  }

  hideTask();
  cardDisplay.classList.remove('hidden');
});

cardWord.addEventListener('click', () => {
  cardWord.classList.remove('is-blurred');
  cardWord.setAttribute('aria-label', 'Слово показано');
});

// Начисление / Списание баллов
addPointBtn.addEventListener('click', () => {
  teams[currentTeamIndex].score += 1;
  updateScoreboard();
});

subPointBtn.addEventListener('click', () => {
  teams[currentTeamIndex].score = Math.max(0, teams[currentTeamIndex].score - 1);
  updateScoreboard();
});

// Следующий ход
nextTurnBtn.addEventListener('click', () => {
  if (!teams.length) return;
  currentTeamIndex = (currentTeamIndex + 1) % teams.length;
  diceResult.textContent = '?';
  deckIndicator.textContent = 'Бросьте кубик для выбора колоды';
  mainDeckVisual.classList.remove('selected');
  specDeckVisual.classList.remove('selected');
  hideTask();
  cardDisplay.classList.add('hidden');
  updateScoreboard();
});

// Запуск при старте страницы
renderTeamInputs();