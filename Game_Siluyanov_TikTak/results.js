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
  if (last) {
    $("result-title").innerHTML = last.completed
      ? "Время тебе<br><em>подвластно.</em>"
      : "Каждая секунда<br><em>на счету.</em>";
    $("result-message").textContent =
      `${last.name}, ${last.reason.toLowerCase()}. ${last.game ? "Игра «" + ["Точный момент", "Световой сигнал", "Мышь и норка"][last.game - 1] + "»." : "Достигнут уровень " + last.level + "."} Твой счёт: ${last.score} очков.`;
    $("result-score").textContent = last.score;
  }
  const list = $("ranking-list");
  if (!results.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "Пока нет результатов. Сыграй первым!";
    list.append(empty);
    return;
  }
  results.sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
  results.slice(0, 20).forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "ranking-row";
    const who = document.createElement("div");
    who.className = "who";
    const rank = document.createElement("span");
    rank.className = "rank-number";
    rank.textContent = String(index + 1).padStart(2, "0");
    const identity = document.createElement("span");
    const name = document.createElement("span");
    name.textContent = String(item.name || "Игрок");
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
    list.append(row);
  });
})();
