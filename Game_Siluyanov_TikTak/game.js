(() => {
  "use strict";
  const params = new URLSearchParams(location.search);
  const practice = params.get("mode") === "practice";
  const player =
    sessionStorage.getItem("tiktak-player") || new URLSearchParams(location.search).get("player");
  if (!player || player.trim().length < 2) {
    location.replace("index.html");
    return;
  }
  sessionStorage.setItem("tiktak-player", player.trim().slice(0, 24));
  const $ = (id) => {
    return document.getElementById(id);
  };
  const arena = $("arena");
  const state = {
    player: player.trim().slice(0, 24),
    level: practice && /^[123]$/.test(params.get("game")) ? Number(params.get("game")) - 1 : 0,
    round: 0,
    score: 0,
    successes: 0,
    seconds: 150,
    running: true,
    started: false,
    challenge: null,
    used: [[], [], []],
    outcomes: [],
    timers: [],
    tick: null,
    locked: false,
  };
  const pools = [
    [2.0, 2.4, 2.8, 3.2, 3.6, 4.0],
    [1.0, 1.05, 1.1, 1.15, 1.2, 1.25],
    [6.0, 5.7, 5.4, 5.1, 4.8, 4.5],
  ];
  const rand = (a, b) => {
    return Math.random() * (b - a) + a;
  };
  const pick = (arr) => {
    return arr[Math.floor(Math.random() * arr.length)];
  };
  const later = (fn, ms) => {
    const id = setTimeout(fn, ms);
    state.timers.push(id);
    return id;
  };
  const clean = () => {
    state.timers.forEach(clearTimeout);
    state.timers = [];
    arena.replaceChildren();
  };
  const text = (id, value) => {
    $(id).textContent = value;
  };
  const format = (seconds) => {
    return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  };
  const update = () => {
    text("global-time", format(state.seconds));
    text("score", state.score);
    text("level-tag", `ИГРА ${state.level + 1} / 3`);
    text("round-tag", `ВОПРОС ${Math.min(state.round + 1, 4)} / 4`);
    for (let i = 1; i <= 3; i++) {
      $("level-indicator-" + i).classList.toggle("active", i === state.level + 1);
      const indicator = $("level-indicator-" + i);
      if (i === state.level + 1) {
        indicator.setAttribute("aria-current", "step");
      } else {
        indicator.removeAttribute("aria-current");
      }
    }
    $("progress").replaceChildren(
      ...Array.from({ length: 4 }, (_, i) => {
        const dot = document.createElement("span");
        if (i < state.round) {
          dot.className = state.outcomes[i] ? "good" : "bad";
        }
        return dot;
      }),
    );
  };
  const feedback = (message, good) => {
    const el = $("feedback");
    el.textContent = message;
    el.className = "feedback " + (good ? "good" : "bad");
  };
  const nextValue = () => {
    const options = pools[state.level].filter((v) => !state.used[state.level].includes(v));
    const value = pick(options);
    state.used[state.level].push(value);
    return value;
  };
  // Scale linearly from the maximum at zero deviation to zero at the limit.
  const performancePoints = (deviation, allowance, maximum) => {
    return Math.round(maximum * Math.max(0, Math.min(1, 1 - Math.abs(deviation) / allowance)));
  };
  const finishRound = (correct, detail, points = 0) => {
    if (state.locked || !state.running) {
      return;
    }
    state.locked = true;
    clean();
    if (correct) {
      state.successes++;
      state.score += points;
      feedback(`Верно! +${points} очков. ${detail}`, true);
    } else {
      state.score = Math.max(0, state.score - 35);
      feedback(`Промах. −35 очков. ${detail}`, false);
    }
    state.outcomes.push(correct);
    state.round++;
    update();
    later(() => {
      if (state.round >= 4) {
        endLevel();
      } else {
        startRound();
      }
    }, 1250);
  };
  const startRound = () => {
    if (!state.running) {
      return;
    }
    clean();
    state.locked = false;
    feedback("", true);
    update();
    const value = nextValue();
    state.challenge = value;
    if (state.level === 0) {
      levelOne(value);
    }
    if (state.level === 1) {
      levelTwo(value);
    }
    if (state.level === 2) {
      levelThree(value);
    }
  };
  const levelOne = (seconds) => {
    text("challenge-title", `Останови время на ${seconds.toFixed(1)} сек.`);
    text(
      "challenge-description",
      "Кнопка прыгает по полю. Нажми «СТОП» в нужную секунду. Допуск ±0,75 сек.",
    );
    const display = document.createElement("div");
    display.className = "countdown easy-clock";
    display.textContent = "0.0";
    arena.append(display);
    const target = document.createElement("button");
    target.type = "button";
    target.className = "game-target moving-target";
    target.textContent = "СТОП";
    target.setAttribute("aria-label", "Остановить секундомер");
    arena.append(target);
    const moveTarget = () => {
      const box = arena.getBoundingClientRect();
      target.style.left = `${rand(12, Math.max(13, box.width - 132))}px`;
      target.style.top = `${rand(Math.min(165, box.height - 125), Math.max(166, box.height - 125))}px`;
    };
    moveTarget();
    const movement = setInterval(moveTarget, 1100);
    state.timers.push(movement);
    const start = performance.now();
    const clock = setInterval(() => {
      if (!state.running || state.locked) {
        clearInterval(clock);
        return;
      }
      display.textContent = ((performance.now() - start) / 1000).toFixed(1);
    }, 50);
    state.timers.push(clock);
    target.addEventListener("click", () => {
      const elapsed = (performance.now() - start) / 1000;
      // Compare whole milliseconds so both edges of the tolerance are inclusive.
      const diff = Math.abs(Math.round(elapsed * 1000) - Math.round(seconds * 1000)) / 1000;
      finishRound(
        diff <= 0.75,
        `Отклонение: ${diff.toFixed(3)} сек.`,
        performancePoints(diff, 0.75, 200),
      );
    });
    later(() => finishRound(false, "Время вышло."), (seconds + 1.8) * 1000);
  };
  const levelTwo = (limit) => {
    text("challenge-title", "Найди загоревшуюся лампу");
    text(
      "challenge-description",
      `Три лампы меняют места. После вспышки дважды щёлкни по светящейся за ${limit.toFixed(2)} сек. Ошибка снимает очки.`,
    );
    const lamps = Array.from({ length: 3 }, (_, i) => {
      const lamp = document.createElement("button");
      lamp.type = "button";
      lamp.className = "lamp";
      lamp.textContent = "💡";
      lamp.setAttribute("aria-label", `Лампа ${i + 1}`);
      arena.append(lamp);
      return lamp;
    });
    const position = () => {
      const box = arena.getBoundingClientRect();
      const width = box.width;
      const height = box.height;
      const spots = [0.18, 0.5, 0.82];
      const shuffled = [...spots].sort(() => Math.random() - 0.5);
      lamps.forEach((lamp, i) => {
        lamp.style.left = `${Math.max(4, Math.min(width - 96, width * shuffled[i] - 45))}px`;
        lamp.style.top = `${Math.max(55, Math.min(height - 115, height * rand(0.35, 0.68) - 45))}px`;
      });
    };
    position();
    const movement = setInterval(position, 850);
    state.timers.push(movement);
    const hint = document.createElement("span");
    hint.className = "arena-sub lamp-hint";
    hint.textContent = "ЖДЁМ СИГНАЛ…";
    arena.append(hint);
    let litAt = 0;
    let active = null;
    lamps.forEach((lamp) =>
      lamp.addEventListener("dblclick", () => {
        if (!litAt) {
          finishRound(false, "Ты нажал до сигнала.");
          return;
        }
        if (lamp !== active) {
          finishRound(false, "Нужна светящаяся лампа.");
          return;
        }
        const reaction = (performance.now() - litAt) / 1000;
        finishRound(
          reaction <= limit,
          `Реакция: ${reaction.toFixed(2)} сек.`,
          performancePoints(reaction, limit, 250),
        );
      }),
    );
    later(
      () => {
        if (state.locked) {
          return;
        }
        clearInterval(movement);
        active = pick(lamps);
        litAt = performance.now();
        active.classList.add("lit");
        hint.textContent = "СЕЙЧАС! ДВОЙНОЙ КЛИК";
        later(() => finishRound(false, "Лампа погасла."), limit * 1000);
      },
      rand(1300, 2500),
    );
  };
  const levelThree = (limit) => {
    text("challenge-title", "Проведи мышку по маршруту");
    text(
      "challenge-description",
      `Перетащи мышку через точки 1 и 2 по порядку, затем в норку за ${limit.toFixed(1)} сек.`,
    );
    const mouse = document.createElement("div");
    mouse.className = "mouse";
    mouse.textContent = "🐭";
    mouse.setAttribute("role", "img");
    mouse.setAttribute("aria-label", "Мышка, перетащите через точки в норку");
    const hole = document.createElement("div");
    hole.className = "hole";
    hole.textContent = "🕳️";
    hole.setAttribute("aria-label", "Норка");
    const box = arena.getBoundingClientRect();
    const width = box.width;
    const height = box.height;
    const left = rand(12, Math.max(13, width * 0.14));
    const right = rand(Math.max(width * 0.7, width - 150), Math.max(width * 0.71, width - 105));
    let mx = left;
    let my = rand(height * 0.54, Math.max(height * 0.55, height - 100));
    const hx = Math.min(width - 90, right);
    const hy = rand(105, Math.max(106, height * 0.38));
    mouse.style.left = mx + "px";
    mouse.style.top = my + "px";
    hole.style.left = hx + "px";
    hole.style.top = hy + "px";
    arena.append(mouse, hole);
    const pointPosition = (top, previous) => {
      const minY = top ? 88 : height * 0.58;
      const maxY = top ? height * 0.38 : height - 70;
      let best = null;
      let bestDistance = -1;
      for (let attempt = 0; attempt < 40; attempt++) {
        const x = rand(45, Math.max(46, width - 65));
        const y = rand(minY, Math.max(minY + 1, maxY));
        const distance = Math.min(
          Math.hypot(x - mx, y - my),
          Math.hypot(x - hx, y - hy),
          previous ? Math.hypot(x - previous.x, y - previous.y) : Infinity,
        );
        if (distance > bestDistance) {
          best = { x, y };
          bestDistance = distance;
        }
        if (distance >= 95) {
          return { x, y };
        }
      }
      return best;
    };
    const firstTop = Math.random() < 0.5;
    const positions = [pointPosition(firstTop, null)];
    positions.push(pointPosition(!firstTop, positions[0]));
    const points = positions.map(({ x, y }, i) => {
      const marker = document.createElement("div");
      marker.className = "waypoint";
      marker.textContent = i + 1;
      marker.setAttribute("aria-label", `Контрольная точка ${i + 1}`);
      marker.style.left = x + "px";
      marker.style.top = y + "px";
      arena.append(marker);
      return { element: marker, x, y };
    });
    const note = document.createElement("span");
    note.className = "arena-sub route-hint";
    note.textContent = "СНАЧАЛА ТОЧКА 1";
    arena.append(note);
    const timer = document.createElement("div");
    timer.className = "countdown route-timer";
    arena.append(timer);
    const start = performance.now();
    const countdown = setInterval(() => {
      timer.textContent = Math.max(0, limit - (performance.now() - start) / 1000).toFixed(1);
    }, 50);
    state.timers.push(countdown);
    let dragging = false;
    let offsetX = 0;
    let offsetY = 0;
    let nextPoint = 0;
    mouse.addEventListener("pointerdown", (e) => {
      dragging = true;
      offsetX = e.clientX - mouse.getBoundingClientRect().left;
      offsetY = e.clientY - mouse.getBoundingClientRect().top;
      mouse.setPointerCapture(e.pointerId);
    });
    mouse.addEventListener("pointermove", (e) => {
      if (!dragging || state.locked) {
        return;
      }
      const area = arena.getBoundingClientRect();
      mx = Math.max(0, Math.min(area.width - 90, e.clientX - area.left - offsetX));
      my = Math.max(0, Math.min(area.height - 90, e.clientY - area.top - offsetY));
      mouse.style.left = mx + "px";
      mouse.style.top = my + "px";
      if (
        nextPoint < points.length &&
        Math.hypot(mx - points[nextPoint].x, my - points[nextPoint].y) < 42
      ) {
        points[nextPoint].element.classList.add("done");
        nextPoint++;
        note.textContent = nextPoint < 2 ? "ТЕПЕРЬ ТОЧКА 2" : "ТЕПЕРЬ В НОРКУ";
      }
      if (nextPoint === 2 && Math.hypot(mx - hx, my - hy) < 62) {
        const elapsed = (performance.now() - start) / 1000;
        finishRound(
          elapsed <= limit,
          `Время маршрута: ${elapsed.toFixed(2)} сек.`,
          performancePoints(elapsed, limit, 300),
        );
      }
    });
    mouse.addEventListener("pointerup", () => {
      dragging = false;
    });
    mouse.addEventListener("pointercancel", () => {
      dragging = false;
    });
    later(() => finishRound(false, "Мышка не успела."), limit * 1000);
  };
  const showModal = (eyebrow, title, description, button, action) => {
    text("transition-eyebrow", eyebrow);
    text("transition-title", title);
    text("transition-text", description);
    text("transition-button", button);
    $("transition-alternative").hidden = true;
    $("transition").classList.remove("hidden");
    document.querySelector(".game-layout").inert = true;
    $("transition-button").onclick = action;
    $("transition-button").focus();
  };
  const endLevel = () => {
    clean();
    if (!practice && state.successes >= 2 && state.level < 2) {
      state.level++;
      state.round = 0;
      state.successes = 0;
      state.outcomes = [];
      showInstructions();
      return;
    }
    endGame(
      state.successes >= 2
        ? practice
          ? "Игра пройдена"
          : "Все игры пройдены"
        : "Попробуй ещё раз",
      `Успешных попыток: ${state.successes} из ${state.round}. Для победы нужно минимум две. ${practice ? "Попробуй ещё раз или выбери другую игру." : "Результат прохождения сохранён в рейтинге."}`,
    );
  };
  const endGame = (title, description) => {
    if (!state.running) {
      return;
    }
    state.running = false;
    clean();
    clearInterval(state.tick);
    const entry = {
      name: state.player,
      score: state.score,
      level: state.level + 1,
      completed: title === "Игра пройдена" || title === "Все игры пройдены",
      mode: practice ? "practice" : "ranked",
      ...(practice ? { game: state.level + 1 } : {}),
      date: new Date().toISOString(),
      reason: title,
      scoringVersion: 3,
    };
    if (!practice) {
      try {
        const old = JSON.parse(localStorage.getItem("tiktak-results") || "[]");
        const results = Array.isArray(old) ? old : [];
        results.push(entry);
        localStorage.setItem("tiktak-results", JSON.stringify(results.slice(-100)));
      } catch (e) {
        console.warn("Результат не удалось записать", e);
      }
      sessionStorage.setItem("tiktak-last-result", JSON.stringify(entry));
    }
    const canRetry = practice || !entry.completed;
    showModal(
      practice ? "ТРЕНИРОВКА ЗАВЕРШЕНА" : "ИГРА ЗАВЕРШЕНА",
      title,
      description + ` Итог: ${state.score} очков.`,
      canRetry ? "Попробовать ещё раз" : "Смотреть рейтинг →",
      canRetry ? restartRun : () => (location.href = "results.html"),
    );
    text("transition-alternative", practice ? "Выбрать другую игру →" : "Смотреть рейтинг →");
    $("transition-alternative").href = practice ? "index.html?mode=practice" : "results.html";
    $("transition-alternative").hidden = !canRetry;
  };
  $("finish-level").addEventListener("click", () => {
    if (!state.running) {
      return;
    }
    endLevel();
  });
  text("player-label", state.player);
  const startClock = () => {
    clearInterval(state.tick);
    state.tick = setInterval(() => {
      if (!state.running || !state.started || !$("transition").classList.contains("hidden")) {
        return;
      }
      state.seconds--;
      update();
      if (state.seconds <= 0) {
        endGame("Время вышло", "Общее время игры истекло.");
      }
    }, 1000);
  };
  const restartRun = () => {
    clean();
    Object.assign(state, {
      level: practice ? state.level : 0,
      round: 0,
      score: 0,
      successes: 0,
      seconds: 150,
      running: true,
      started: true,
      challenge: null,
      used: [[], [], []],
      outcomes: [],
      locked: false,
    });
    $("transition").classList.add("hidden");
    $("transition-alternative").hidden = true;
    document.querySelector(".game-layout").inert = false;
    startClock();
    startRound();
    (arena.querySelector("button") || $("finish-level")).focus();
  };
  startClock();
  const instructions = [
    [
      "Точный момент",
      "На экране появится целевое время и секундомер. Нажми прыгающую кнопку «СТОП» как можно ближе к цели. Допустимое отклонение — ±0,75 секунды.",
    ],
    [
      "Световой сигнал",
      "Дождись, пока одна из трёх ламп загорится. Дважды быстро нажми именно на неё. После вспышки у тебя будет от 1 до 1,25 секунды. Не нажимай заранее.",
    ],
    [
      "Мышь и норка",
      "Зажми мышку пальцем или указателем и перетащи её через точки 1 и 2 по порядку, затем в норку. На маршрут даётся от 4,5 до 6 секунд.",
    ],
  ];
  const showInstructions = () => {
    update();
    text("challenge-title", instructions[state.level][0]);
    text("challenge-description", "Прочитай правила и нажми «Начать игру», когда будешь готов.");
    showModal(
      (practice ? "ТРЕНИРОВКА" : "НА РЕЙТИНГ") + " · ИГРА " + (state.level + 1),
      instructions[state.level][0],
      instructions[state.level][1] +
        (practice
          ? " Четыре попытки и 150 секунд на эту игру. Результат не попадёт в рейтинг."
          : " Пройди игры 1 → 2 → 3. На всё прохождение — 150 секунд, по 4 попытки в каждой игре. Для перехода нужны 2 успеха.") +
        ` Очки плавно уменьшаются от ${[200, 250, 300][state.level]} до 0: ${state.level === 0 ? "чем меньше модуль отклонения от цели, тем больше очков" : state.level === 1 ? "чем меньше задержка после вспышки, тем больше очков" : "чем быстрее пройден маршрут с момента появления поля, тем больше очков"}.` +
        " Промах: −35 (счёт не ниже нуля). Сейчас таймер стоит.",
      "Начать игру →",
      () => {
        $("transition").classList.add("hidden");
        document.querySelector(".game-layout").inert = false;
        state.started = true;
        startRound();
        $("finish-level").focus();
      },
    );
  };
  text("mode-label", practice ? "ТРЕНИРОВКА" : "НА РЕЙТИНГ");
  text("finish-level", practice ? "Завершить тренировку →" : "Завершить этап →");
  if (!practice) {
    document.querySelector(".level-list").setAttribute("aria-label", "Порядок игр");
    for (let i = 1; i <= 3; i++) {
      const link = $("level-indicator-" + i);
      const step = document.createElement("span");
      step.id = link.id;
      step.className = "level-step";
      step.innerHTML = link.innerHTML;
      link.replaceWith(step);
    }
  }
  showInstructions();
})();
