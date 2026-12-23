(() => {
  "use strict";
  const params = new URLSearchParams(location.search);
  const practice = params.get("mode") === "practice";
  const difficulty = readDifficulty(params.get("difficulty"));
  const difficultyLabel = difficultyLabels[difficulty];
  const rules = {
    easy: {
      tolerance: 1,
      codeLength: 2,
      codeTime: 8,
      routeTime: 11.5,
      halfTrack: 34,
      gateTime: 1350,
      points: [160, 200, 240],
    },
    medium: {
      tolerance: 0.75,
      codeLength: 3,
      codeTime: 6,
      routeTime: 9,
      halfTrack: 28,
      gateTime: 1100,
      points: [200, 250, 300],
    },
    hard: {
      tolerance: 0.5,
      codeLength: 4,
      codeTime: 5,
      routeTime: 8,
      halfTrack: 24,
      gateTime: 950,
      points: [240, 300, 360],
    },
  }[difficulty];
  const toleranceLabel = rules.tolerance.toLocaleString("ru-RU");
  const homeUrl = `../index.html?difficulty=${difficulty}`;
  const ratingUrl = `results.html?difficulty=${difficulty}`;
  const player =
    sessionStorage.getItem("tiktak-player") || new URLSearchParams(location.search).get("player");
  if (!player || player.trim().length < 2) {
    location.replace("../index.html");
    return;
  }
  sessionStorage.setItem("tiktak-player", player.trim().slice(0, 24));
  const $ = (id) => {
    return document.getElementById(id);
  };
  const arena = $("arena");
  const narrowTouchScreen = matchMedia("(pointer: coarse) and (max-width: 700px)");
  let disposeRound = null;
  const state = {
    player: player.trim().slice(0, 24),
    level: practice && /^[123]$/.test(params.get("game")) ? Number(params.get("game")) - 1 : 0,
    round: 0,
    score: 0,
    successes: 0,
    seconds: 150,
    running: true,
    started: false,
    usedTimes: [],
    outcomes: [],
    timers: [],
    tick: null,
    locked: false,
  };
  const targetTimes = [2.0, 2.4, 2.8, 3.2, 3.6, 4.0];
  const rand = (a, b) => {
    return Math.random() * (b - a) + a;
  };
  const smoothstep = (t) => {
    return t * t * (3 - 2 * t);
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
    disposeRound?.();
    disposeRound = null;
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
    text("level-tag", `ИГРА ${state.level + 1} / 3 · ${difficultyLabel}`);
    text("round-tag", `ВОПРОС ${Math.min(state.round + (state.locked ? 0 : 1), 4)} / 4`);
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
    arena.dispatchEvent(new CustomEvent("round-result", { detail: { correct } }));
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
    if (state.level === 0) {
      const seconds = pick(targetTimes.filter((value) => !state.usedTimes.includes(value)));
      state.usedTimes.push(seconds);
      levelOne(seconds);
    }
    if (state.level === 1) {
      levelTwo();
    }
    if (state.level === 2) {
      levelThree(rules.routeTime - state.round * 0.5);
    }
  };
  const levelOne = (seconds) => {
    text("challenge-title", `Удерживай кнопку ${seconds.toFixed(1)} сек.`);
    text(
      "challenge-description",
      `Зажми кнопку и отпусти через заданное время. Допуск ±${toleranceLabel} сек.`,
    );
    const display = document.createElement("div");
    display.className = "countdown easy-clock";
    display.textContent = "0.0";
    arena.append(display);
    const target = document.createElement("button");
    target.type = "button";
    target.className = "game-target";
    target.textContent = "Зажми";
    target.setAttribute("aria-label", "Удерживай кнопку до указанного времени");
    arena.append(target);
    let active = null;
    let start;
    const begin = (id) => {
      active = id;
      start = performance.now();
      target.classList.add("holding");
      target.textContent = "Держи";
      state.timers.push(setInterval(() => {
        display.textContent = ((performance.now() - start) / 1000).toFixed(1);
      }, 50));
      later(() => finishRound(false, "Время вышло."), (seconds + 1.8) * 1000);
    };
    const release = (id) => {
      if (id !== active) return;
      active = null;
      const elapsed = (performance.now() - start) / 1000;
      // Compare whole milliseconds so both edges of the tolerance are inclusive.
      const diff = Math.abs(Math.round(elapsed * 1000) - Math.round(seconds * 1000)) / 1000;
      finishRound(
        diff <= rules.tolerance,
        `Удержание ${elapsed.toFixed(3)} с. Отклонение ${diff.toFixed(3)} с.`,
        performancePoints(diff, rules.tolerance, rules.points[0]),
      );
    };
    target.addEventListener("pointerdown", (event) => {
      if (active !== null || event.button !== 0 || !event.isPrimary) return;
      target.setPointerCapture(event.pointerId);
      begin(event.pointerId);
    });
    target.addEventListener("pointerup", (event) => release(event.pointerId));
    target.addEventListener("lostpointercapture", (event) => {
      if (active === event.pointerId) finishRound(false, "Удержание прервано.");
    });
    target.addEventListener("contextmenu", (event) => event.preventDefault());
    target.addEventListener("keydown", (event) => {
      if (event.code !== "Space" && event.code !== "Enter") return;
      event.preventDefault();
      if (!event.repeat && active === null) begin(event.code);
    });
    target.addEventListener("keyup", (event) => release(event.code));
    target.addEventListener("blur", () => {
      if (typeof active === "string") finishRound(false, "Удержание прервано.");
    });
  };
  const levelTwo = () => {
    const length = rules.codeLength + state.round;
    const choices = [
      { key: "ArrowLeft", symbol: "←", label: "Короткая", duration: 250 },
      { key: "ArrowRight", symbol: "→", label: "Длинная", duration: 900 },
    ];
    const sequence = Math.floor(rand(1, 2 ** length - 1))
      .toString(2)
      .padStart(length, "0")
      .split("")
      .map((digit) => choices[Number(digit)]);
    const limit = rules.codeTime;
    const flashCount = `${length} ${length < 5 ? "вспышки" : "вспышек"}`;
    text("challenge-title", "Запомни световой код");
    text(
      "challenge-description",
      `Запомни ${flashCount} по порядку. После сигнала введи код за ${limit} сек.: ← короткая, → длинная.`,
    );
    const panel = document.createElement("div");
    panel.className = "light-code";
    const status = document.createElement("p");
    status.className = "arena-sub light-code-status";
    status.setAttribute("role", "status");
    status.textContent = "Смотри на лампу";
    const timer = document.createElement("span");
    timer.className = "light-code-timer";
    timer.hidden = true;
    const lamp = document.createElement("div");
    lamp.className = "code-lamp";
    lamp.textContent = "💡";
    lamp.setAttribute("aria-hidden", "true");

    const code = document.createElement("div");
    code.className = "light-code-progress";
    code.setAttribute("aria-hidden", "true");
    const slots = sequence.map(() => {
      const slot = document.createElement("span");
      slot.textContent = "·";
      code.append(slot);
      return slot;
    });
    const controls = document.createElement("div");
    controls.className = "light-code-controls";
    const buttons = choices.map((choice) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "outline-button";
      button.textContent = `${choice.symbol} ${choice.label}`;
      button.disabled = true;
      button.addEventListener("click", () => submit(choice));
      controls.append(button);
      return button;
    });
    panel.append(status, timer, lamp, code, controls);
    arena.append(panel);

    let inputStartedAt = null;
    let entered = 0;
    const timeOut = () => finishRound(false, `Время вышло. Введено ${entered} из ${length}.`);
    const submit = (choice) => {
      if (inputStartedAt === null || state.locked || !state.running) {
        return;
      }
      const elapsed = (performance.now() - inputStartedAt) / 1000;
      if (elapsed >= limit) {
        timeOut();
        return;
      }
      if (choice !== sequence[entered]) {
        finishRound(false, `В позиции ${entered + 1} нужна ${sequence[entered].label.toLowerCase()} вспышка.`);
        return;
      }
      slots[entered].textContent = choice.symbol;
      slots[entered].classList.add("entered");
      entered++;
      if (entered === length) {
        finishRound(
          true,
          `Код введён за ${elapsed.toFixed(2)} сек.`,
          performancePoints(elapsed, limit, rules.points[1]),
        );
      } else {
        status.textContent = `Введено ${entered} из ${length}`;
      }
    };
    const keyboard = new AbortController();
    disposeRound = () => keyboard.abort();
    window.addEventListener("keydown", (event) => {
      const choice = choices.find(({ key }) => key === event.key);
      if (!choice || event.altKey || event.ctrlKey || event.metaKey) {
        return;
      }
      event.preventDefault();
      if (!event.repeat) {
        submit(choice);
      }
    }, { signal: keyboard.signal });
    const startInput = () => {
      inputStartedAt = performance.now();
      status.textContent = "Вводи код";
      timer.hidden = false;
      timer.textContent = limit.toFixed(1);
      buttons.forEach((button) => {
        button.disabled = false;
      });
      state.timers.push(setInterval(() => {
        timer.textContent = Math.max(0, limit - (performance.now() - inputStartedAt) / 1000).toFixed(1);
      }, 50));
      later(timeOut, limit * 1000);
    };
    let delay = rand(500, 800);
    for (const flash of sequence) {
      later(() => lamp.classList.add("lit"), delay);
      delay += flash.duration;
      later(() => lamp.classList.remove("lit"), delay);
      delay += 330;
    }
    later(startInput, delay);
  };
  const levelThree = (limit) => {
    const touchRoute = narrowTouchScreen.matches;
    text("challenge-title", "Проведи мышку к норке");
    text(
      "challenge-description",
      touchRoute
        ? `Возьми мышку за кружок и веди вверх через две точки. У ворот дождись открытия. На маршрут — ${limit.toFixed(1)} сек.`
        : `Держись дорожки, пройди точки 1 и 2 и дождись открытия ворот. На маршрут — ${limit.toFixed(1)} сек.`,
    );
    const fieldWidth = arena.clientWidth;
    const fieldHeight = arena.clientHeight;
    // In portrait, the route's forward axis points up the screen.
    const width = touchRoute ? fieldHeight : fieldWidth;
    const height = touchRoute ? fieldWidth : fieldHeight;
    const halfTrack = rules.halfTrack - state.round * 2 + (touchRoute ? 10 : 0);
    const inset = touchRoute ? 64 : 26;
    const routeX = (fraction) => inset + (width - 2 * inset) * fraction;
    const gateY = rand(height * 0.51, height * 0.61);
    const high = rand(height * (touchRoute ? 0.36 : 0.30), height * (touchRoute ? 0.43 : 0.38));
    const low = rand(height * (touchRoute ? 0.65 : 0.70), height * (touchRoute ? 0.72 : 0.80));
    const [firstBend, secondBend] = Math.random() < 0.5 ? [high, low] : [low, high];
    const nodes = [
      { x: routeX(0), y: rand(height * 0.48, height * 0.63) },
      { x: routeX(rand(0.16, 0.22)), y: firstBend },
      { x: routeX(0.42), y: gateY },
      { x: routeX(0.58), y: gateY },
      { x: routeX(rand(0.78, 0.84)), y: secondBend },
      { x: routeX(1), y: rand(height * 0.48, height * 0.63) },
    ];
    const start = nodes[0];
    const end = nodes[nodes.length - 1];
    const checkpoints = [nodes[1], nodes[4]];
    const routeY = (x) => {
      if (x <= start.x || x >= end.x) {
        return x <= start.x ? start.y : end.y;
      }
      const endIndex = nodes.findIndex((node) => x <= node.x);
      const right = nodes[endIndex];
      const left = nodes[endIndex - 1];
      const t = Math.max(0, Math.min(1, (x - left.x) / (right.x - left.x)));
      return left.y + (right.y - left.y) * smoothstep(t);
    };

    const track = document.createElement("canvas");
    track.className = "route-track";
    track.setAttribute("aria-hidden", "true");
    const scale = window.devicePixelRatio || 1;
    track.width = Math.round(fieldWidth * scale);
    track.height = Math.round(fieldHeight * scale);
    const paint = track.getContext("2d");
    paint.scale(scale, scale);
    if (touchRoute) {
      paint.translate(0, fieldHeight);
      paint.rotate(-Math.PI / 2);
    }
    paint.beginPath();
    for (let x = start.x; x <= end.x; x++) {
      paint.lineTo(x, routeY(x) - halfTrack);
    }
    for (let x = end.x; x >= start.x; x--) {
      paint.lineTo(x, routeY(x) + halfTrack);
    }
    paint.closePath();
    paint.fillStyle = "#e0e9db";
    paint.fill();
    paint.strokeStyle = "#73917b";
    paint.stroke();
    paint.beginPath();
    for (let x = start.x; x <= end.x; x++) {
      paint.lineTo(x, routeY(x));
    }
    paint.setLineDash([3, 5]);
    paint.strokeStyle = "#8ca394";
    paint.stroke();
    arena.append(track);

    const place = (element, { x, y }) => {
      element.style.left = `${touchRoute ? (100 * y) / height : (100 * x) / width}%`;
      const top = touchRoute ? 100 - (100 * x) / width : (100 * y) / height;
      // Preserve the grip's pixel offset when the viewport changes mid-round.
      element.style.top = element.classList.contains("route-grip")
        ? `min(calc(${top}% + 38px), 100% - 24px)`
        : `${top}%`;
    };
    const routeElement = (className, label, position) => {
      const element = document.createElement("div");
      element.className = className;
      element.textContent = label;
      place(element, position);
      arena.append(element);
      return element;
    };
    const mouse = routeElement("mouse", "🐭", start);
    mouse.setAttribute("role", "img");
    mouse.setAttribute("aria-label", "Мышка");
    const grip = touchRoute
      ? routeElement("route-grip", "⠿", start)
      : null;
    grip?.setAttribute("aria-label", "Возьми мышку за кружок");
    const hole = routeElement("hole", "🕳️", end);
    hole.setAttribute("role", "img");
    hole.setAttribute("aria-label", "Норка");
    const markers = checkpoints.map((point, index) =>
      routeElement("waypoint", String(index + 1), point),
    );
    const gateX = routeX(rand(0.47, 0.53));
    const gate = routeElement("route-gate", "", { x: gateX, y: gateY });
    gate.classList.toggle("horizontal", touchRoute);
    gate.style[touchRoute ? "width" : "height"] = `${(200 * halfTrack) / height}%`;
    gate.setAttribute("aria-hidden", "true");
    const note = document.createElement("p");
    note.className = "arena-sub route-hint";
    const gateStatus = document.createElement("span");
    gateStatus.className = "route-gate-status";
    const timer = document.createElement("div");
    timer.className = "countdown route-timer";
    arena.append(note, gateStatus, timer);

    let startedAt = null;
    const gatePeriod = 1800;
    const openTime = rules.gateTime - state.round * 120 + (touchRoute ? 240 : 0);
    const gateIsOpen = (elapsed) => elapsed % gatePeriod >= gatePeriod - openTime;
    const updateClock = () => {
      const elapsed = startedAt === null ? 0 : performance.now() - startedAt;
      const open = gateIsOpen(elapsed);
      gate.classList.toggle("open", open);
      gateStatus.textContent = open ? "Ворота открыты" : "Ворота закрыты";
      timer.textContent = Math.max(0, limit - elapsed / 1000).toFixed(1);
    };
    updateClock();
    const startRoute = () => {
      startedAt = performance.now();
      state.timers.push(setInterval(updateClock, 35));
      later(() => finishRound(false, "Мышка не успела."), limit * 1000);
    };
    if (!touchRoute) {
      startRoute();
    }

    const hitPenalty = 25;
    let hits = 0;
    let nextPoint = 0;
    let position = start;
    let pointerId = null;
    let offsetX = 0;
    let offsetY = 0;
    const placeMouse = () => {
      place(mouse, position);
      if (grip) {
        place(grip, position);
      }
    };
    const updateNote = (message = "") => {
      const target = nextPoint < checkpoints.length ? `Цель: точка ${nextPoint + 1}` : "Цель: норка";
      note.textContent = message || `${target} · Ошибки: ${hits}`;
    };
    updateNote(touchRoute ? "Возьми мышку за кружок" : "");
    const pointerPosition = (event) => {
      const area = arena.getBoundingClientRect();
      const x = ((event.clientX - area.left - arena.clientLeft) * fieldWidth) / arena.clientWidth;
      const y = ((event.clientY - area.top - arena.clientTop) * fieldHeight) / arena.clientHeight;
      return touchRoute ? { x: fieldHeight - y, y: x } : { x, y };
    };
    const stopDrag = () => {
      const activePointer = pointerId;
      pointerId = null;
      mouse.classList.remove("dragging");
      if (activePointer !== null && arena.hasPointerCapture(activePointer)) {
        arena.releasePointerCapture(activePointer);
      }
    };
    const dragEvents = new AbortController();
    disposeRound = () => {
      dragEvents.abort();
      stopDrag();
    };
    const collide = (message) => {
      hits++;
      position = checkpoints[nextPoint - 1] || start;
      placeMouse();
      updateNote(`${message} Захвати мышку снова.`);
      stopDrag();
    };
    const startDrag = (event) => {
      if (pointerId !== null || event.button !== 0 || state.locked) {
        return;
      }
      event.preventDefault();
      const pointer = pointerPosition(event);
      offsetX = pointer.x - position.x;
      offsetY = pointer.y - position.y;
      pointerId = event.pointerId;
      arena.setPointerCapture(pointerId);
      if (startedAt === null) {
        startRoute();
      }
      mouse.classList.add("dragging");
      updateNote();
    };
    mouse.addEventListener("pointerdown", startDrag);
    grip?.addEventListener("pointerdown", startDrag);
    arena.addEventListener("pointermove", (event) => {
      if (event.pointerId !== pointerId || state.locked) {
        return;
      }
      const elapsed = performance.now() - startedAt;
      if (elapsed >= limit * 1000) {
        finishRound(false, "Мышка не успела.");
        return;
      }
      const pointer = pointerPosition(event);
      const destination = { x: pointer.x - offsetX, y: pointer.y - offsetY };
      const origin = position;
      const dx = destination.x - origin.x;
      const dy = destination.y - origin.y;
      // Check the full movement so a fast drag cannot jump across a bend or the gate.
      const steps = Math.ceil(Math.hypot(dx, dy) / 3);
      for (let step = 1; step <= steps; step++) {
        const x = origin.x + (dx * step) / steps;
        const y = origin.y + (dy * step) / steps;
        if (x < start.x - 10 || x > end.x + 10 || Math.abs(y - routeY(x)) > halfTrack) {
          collide("Мышка сошла с дорожки.");
          return;
        }
        if (position.x < gateX && x >= gateX && !gateIsOpen(elapsed)) {
          if (touchRoute) {
            offsetX = pointer.x - position.x;
            offsetY = pointer.y - position.y;
            placeMouse();
            updateNote("Подожди, пока ворота откроются");
            return;
          }
          collide("Ворота закрыты.");
          return;
        }
        position = { x, y };
        if (nextPoint < checkpoints.length && x >= checkpoints[nextPoint].x) {
          markers[nextPoint].classList.add("done");
          nextPoint++;
          updateNote();
        }
        if (nextPoint === checkpoints.length && Math.hypot(x - end.x, y - end.y) <= 17) {
          const seconds = elapsed / 1000;
          const points = Math.max(0, performancePoints(seconds, limit, rules.points[2]) - hitPenalty * hits);
          finishRound(true, `Время: ${seconds.toFixed(2)} сек. Ошибки: ${hits}.`, points);
          return;
        }
      }
      placeMouse();
      if (touchRoute) {
        updateNote();
      }
    }, { signal: dragEvents.signal });
    for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) {
      arena.addEventListener(eventName, (event) => {
        if (event.pointerId === pointerId) {
          stopDrag();
        }
      }, { signal: dragEvents.signal });
    }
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
      difficulty,
      ...(practice ? { game: state.level + 1 } : {}),
      date: new Date().toISOString(),
      reason: title,
      scoringVersion: 5,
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
      canRetry ? restartRun : () => (location.href = ratingUrl),
    );
    if (entry.completed) $("transition").dispatchEvent(new Event("victory"));
    text("transition-alternative", practice ? "Выбрать другую игру →" : "Смотреть рейтинг →");
    $("transition-alternative").href = practice ? `${homeUrl}&mode=practice` : ratingUrl;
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
      usedTimes: [],
      outcomes: [],
      locked: false,
    });
    $("transition").classList.add("hidden");
    $("transition-alternative").hidden = true;
    document.querySelector(".game-layout").inert = false;
    startClock();
    startRound();
    (arena.querySelector("button") || $("finish-level")).focus({ preventScroll: state.level === 2 });
  };
  startClock();
  const showInstructions = () => {
    const touch = narrowTouchScreen.matches;
    const [title, rulesText] = [
      ["Точный момент", `Зажми кнопку в центре поля. Секундомер запустится. Отпусти кнопку через заданное время. Допуск ±${toleranceLabel} с.`],
      ["Световой код", `Запомни вспышки. После показа повтори код за ${rules.codeTime} с клавишами или кнопками. Короткая — ←, длинная — →. Чем быстрее верный ответ, тем лучше.`],
      ["Мышь и норка", touch
        ? "Веди мышку за кружок через точки 1 и 2 к норке. Время идёт с первого захвата. Перед воротами дождись открытия. Сход с пути возвращает к точке и стоит 25 очков."
        : "Веди мышку через точки 1 и 2 к норке. Время идёт с появления поля. За сход с пути или удар о ворота — возврат к точке и −25 очков. Захвати мышку снова."],
    ][state.level];
    update();
    text("challenge-title", title);
    text("challenge-description", "Прочитай правила и нажми «Начать игру», когда будешь готов.");
    showModal(
      `${practice ? "ТРЕНИРОВКА" : "НА РЕЙТИНГ"} · ${difficultyLabel}`,
      title,
      rulesText + (practice
        ? " 4 попытки за 150 с без рейтинга. Для победы нужны 2 успеха."
        : " На 3 игры — 150 с. Для перехода нужны 2 успеха из 4.") +
        ` За попытку до ${rules.points[state.level]} очков, промах −35. Таймер на паузе.`,
      "Начать игру →",
      () => {
        $("transition").classList.add("hidden");
        document.querySelector(".game-layout").inert = false;
        state.started = true;
        startRound();
        $("finish-level").focus({ preventScroll: state.level === 2 });
      },
    );
  };
  text("mode-label", practice ? "ТРЕНИРОВКА" : "НА РЕЙТИНГ");
  text("finish-level", practice ? "Завершить тренировку →" : "Завершить этап →");
  document.querySelectorAll('a[href="../index.html"]').forEach((link) => {
    link.href = homeUrl;
  });
  if (practice) {
    document.querySelectorAll(".level-list a").forEach((link) => {
      link.href += `&difficulty=${difficulty}`;
    });
  }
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
