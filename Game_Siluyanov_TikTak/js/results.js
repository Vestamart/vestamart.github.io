(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  let last = null;
  let results = [];
  try {
    last = JSON.parse(sessionStorage.getItem("tiktak-last-result") || "null");
    const raw = JSON.parse(localStorage.getItem("tiktak-results") || "[]");
    results = Array.isArray(raw)
      ? raw.filter((item) => item.mode === "ranked" || (!item.mode && !item.game))
      : [];
  } catch (e) {
    results = [];
  }
  const group = (difficulty) => Object.hasOwn(difficultyLabels, difficulty) ? difficulty : "legacy";
  const lastGroup = last && group(last.difficulty);
  if (last) {
    const difficultyText = lastGroup === "legacy" ? "" : ` Сложность — «${difficultyLabels[lastGroup]}».`;
    const games = ["Точный момент", "Световой код", "Мышь и норка"];
    const stage = last.game ? `Игра «${games[last.game - 1]}».` : `Достигнут уровень ${last.level}.`;
    $("result-message").textContent =
      `${last.name}, ${last.reason.toLowerCase()}. ${stage}${difficultyText}`;
    $("result-score").textContent = last.score;
    $("result-summary").hidden = false;
  }
  const list = $("ranking-list");
  const filter = $("ranking-difficulty");
  addDifficultyOptions(filter);
  if (lastGroup === "legacy" || results.some((item) => group(item.difficulty) === "legacy")) {
    filter.add(new Option("Прежние результаты", "legacy"));
  }
  const requested = new URLSearchParams(location.search).get("difficulty");
  filter.value = requested === null ? lastGroup || "medium" : readDifficulty(requested);
  results.sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
  const renderRow = (item, index) => {
    const row = document.createElement("div");
    row.className = "ranking-row";
    const who = document.createElement("div");
    who.className = "who";
    const rank = document.createElement("span");
    rank.className = "rank-number";
    rank.textContent = String(index + 1);
    const identity = document.createElement("span");
    const name = document.createElement("span");
    name.textContent = String(item.name || "Игрок");
    name.title = name.textContent;
    const date = document.createElement("span");
    date.className = "date";
    const d = new Date(item.date);
    date.textContent = Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("ru-RU");
    identity.append(name, date);
    who.append(rank, identity);
    const level = document.createElement("span");
    level.textContent = item.game ? `Игра ${item.game}` : `Ур. ${item.level || 1}`;
    const score = document.createElement("strong");
    score.textContent = String(item.score || 0);
    row.append(who, level, score);
    return row;
  };
  let entries = [];
  let first = 0;
  let pageSize = 1;
  const renderPage = () => {
    const end = Math.min(first + pageSize, entries.length);
    list.replaceChildren(...entries.slice(first, end).map((item, i) => renderRow(item, first + i)));
    $("range").textContent = `${first + 1}–${end} из ${entries.length}`;
    $("prev").disabled = first === 0;
    $("next").disabled = end === entries.length;
  };

  const fitPages = () => {
    if (!entries.length) return;
    // Measure the full list area before reserving room for navigation.
    $("pages").hidden = true;
    const rowHeight = list.firstElementChild.getBoundingClientRect().height;
    $("pages").hidden = entries.length * rowHeight <= list.clientHeight;
    pageSize = Math.max(1, Math.floor(list.clientHeight / rowHeight));
    first = Math.floor(first / pageSize) * pageSize;
    renderPage();
  };
  $("prev").onclick = () => { first -= pageSize; renderPage(); };
  $("next").onclick = () => { first += pageSize; renderPage(); };
  const showRanking = () => {
    first = 0;
    entries = results.filter((item) => group(item.difficulty) === filter.value).slice(0, 20);
    document.querySelectorAll('a[href^="../index.html"]').forEach((link) => {
      link.href = `../index.html?difficulty=${readDifficulty(filter.value)}`;
    });
    if (entries.length) {
      list.replaceChildren(renderRow(entries[0], 0));
      fitPages();
    } else {
      $("pages").hidden = true;
      const empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = "Здесь пока нет результатов.";
      list.replaceChildren(empty);
    }
  };
  filter.addEventListener("change", showRanking);
  showRanking();
  new ResizeObserver(fitPages).observe(document.querySelector(".ranking"));
})();
