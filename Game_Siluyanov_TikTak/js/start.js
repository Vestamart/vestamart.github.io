const gamePicker = document.getElementById("game-picker");
const startParams = new URLSearchParams(location.search);
const difficultyPicker = document.getElementById("difficulty");
addDifficultyOptions(difficultyPicker);
difficultyPicker.value = readDifficulty(startParams.get("difficulty"));
const updateMode = () => {
  const practice = document.querySelector('input[name="mode"]:checked').value === "practice";
  gamePicker.hidden = !practice;
  gamePicker.disabled = !practice;
};
document.querySelectorAll('input[name="mode"]').forEach((input) => {
  input.addEventListener("change", updateMode);
});
if (startParams.get("mode") === "practice") {
  document.querySelector('input[name="mode"][value="practice"]').checked = true;
}
updateMode();

const startForm = document.getElementById("start-form");

document.getElementById("player").addEventListener("input", (event) => {
  event.target.setCustomValidity("");
});

startForm.addEventListener("submit", (event) => {
  const playerInput = document.getElementById("player");
  playerInput.value = playerInput.value.trim();

  if (playerInput.value.length < 2) {
    event.preventDefault();
    playerInput.setCustomValidity("Введите минимум 2 символа");
    playerInput.reportValidity();
    return;
  }

  playerInput.setCustomValidity("");
  sessionStorage.setItem("tiktak-player", playerInput.value);
});
