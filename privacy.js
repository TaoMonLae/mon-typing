const controls = $("deleteControls");
const status = $("deleteStatus");

function showQuestion(asking) {
  $("askDelete").hidden = asking;
  $("confirmDelete").hidden = $("cancelDelete").hidden = !asking;
}

$("askDelete").onclick = () => {
  status.textContent = "";
  showQuestion(true);
  $("cancelDelete").focus();
};
$("cancelDelete").onclick = () => {
  showQuestion(false);
  $("askDelete").focus();
};
$("confirmDelete").onclick = () => {
  status.textContent = deletePracticeData()
    ? "Deleted. This browser holds no practice data now."
    : "Your browser did not allow this. Clear this website’s data in the browser settings instead.";
  showQuestion(false);
  $("askDelete").focus();
};
controls.hidden = false;
