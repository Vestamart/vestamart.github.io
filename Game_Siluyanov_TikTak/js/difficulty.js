const difficultyLabels = { easy: "Легко", medium: "Средне", hard: "Сложно" };

const readDifficulty = (value) => Object.hasOwn(difficultyLabels, value) ? value : "medium";

const addDifficultyOptions = (select) => {
  for (const [value, label] of Object.entries(difficultyLabels)) {
    select.add(new Option(label, value));
  }
};
