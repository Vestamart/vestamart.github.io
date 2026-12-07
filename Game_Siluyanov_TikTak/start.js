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
