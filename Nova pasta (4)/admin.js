const adminForm = document.getElementById("admin-form");
const adminPasswordInput = document.getElementById("admin-password");
const adminFeedback = document.getElementById("admin-feedback");
const adminActionFeedback = document.getElementById("admin-action-feedback");
const registerForm = document.getElementById("register-form");
const registerPasswordInput = document.getElementById("register-password");
const registerPasswordConfirmInput = document.getElementById("register-password-confirm");
const registerFeedback = document.getElementById("register-feedback");
const showRegisterFormButton = document.getElementById("show-register-form");
const showLoginFromRegisterButton = document.getElementById("show-login-from-register");
const cancelRegisterButton = document.getElementById("cancel-register");
const adminRegisterCard = document.getElementById("admin-register-card");
const adminRegisterFormCard = document.getElementById("admin-register-form-card");
const adminLoginCard = document.getElementById("admin-login-card");
const adminDashboard = document.getElementById("admin-dashboard");
const requestList = document.getElementById("request-list");
const searchInput = document.getElementById("search-requests");
const totalStat = document.getElementById("stat-total");
const movieStat = document.getElementById("stat-movies");
const seriesStat = document.getElementById("stat-series");
const exportButton = document.getElementById("export-requests");
const clearButton = document.getElementById("clear-requests");
const logoutButton = document.getElementById("logout-admin");

function renderStats(requests) {
  totalStat.textContent = String(requests.length);
  movieStat.textContent = String(requests.filter((request) => request.type === "Filme").length);
  seriesStat.textContent = String(requests.filter((request) => request.type === "Série").length);
}

function createRequestCard(request) {
  const article = document.createElement("article");
  const main = document.createElement("div");
  const title = document.createElement("h3");
  const meta = document.createElement("p");
  const badge = document.createElement("span");

  article.className = "request-card";
  main.className = "request-card-main";
  title.className = "request-title";
  meta.className = "request-meta";
  badge.className = "badge";

  title.textContent = request.name;
  meta.textContent = `${request.type} • ${request.year}`;
  badge.textContent = request.type;

  main.append(title, meta);
  article.append(main, badge);

  return article;
}

function renderRequests() {
  const query = searchInput.value.trim().toLocaleLowerCase("pt-BR");
  const requests = PedidosApp.loadRequests();
  const filteredRequests = requests.filter((request) => {
    if (!query) {
      return true;
    }

    return request.name.toLocaleLowerCase("pt-BR").includes(query);
  });

  renderStats(requests);
  requestList.innerHTML = "";

  if (filteredRequests.length === 0) {
    const emptyState = document.createElement("div");
    emptyState.className = "empty-state";
    emptyState.textContent = query
      ? "Nenhum pedido corresponde ao termo pesquisado."
      : "Nenhum pedido foi confirmado até agora.";
    requestList.appendChild(emptyState);
    return;
  }

  filteredRequests.forEach((request) => {
    requestList.appendChild(createRequestCard(request));
  });
}

function hideAccessPanels() {
  adminRegisterCard.classList.add("is-hidden");
  adminRegisterFormCard.classList.add("is-hidden");
  adminLoginCard.classList.add("is-hidden");
}

function showDashboard() {
  hideAccessPanels();
  adminDashboard.classList.remove("is-hidden");
  PedidosApp.clearFeedback(adminFeedback);
  PedidosApp.clearFeedback(registerFeedback);
  renderRequests();
}

function showRegisterPrompt() {
  adminDashboard.classList.add("is-hidden");
  hideAccessPanels();
  adminRegisterCard.classList.remove("is-hidden");
  registerForm.reset();
  adminForm.reset();
  searchInput.value = "";
  PedidosApp.clearFeedback(registerFeedback);
  PedidosApp.clearFeedback(adminFeedback);
  PedidosApp.clearFeedback(adminActionFeedback);
}

function showRegisterForm() {
  adminDashboard.classList.add("is-hidden");
  hideAccessPanels();
  adminRegisterFormCard.classList.remove("is-hidden");
  registerForm.reset();
  PedidosApp.clearFeedback(registerFeedback);
}

function showLogin(message = "", tone = "info") {
  adminDashboard.classList.add("is-hidden");
  hideAccessPanels();
  adminLoginCard.classList.remove("is-hidden");
  adminForm.reset();
  searchInput.value = "";

  if (message) {
    PedidosApp.setFeedback(adminFeedback, message, tone);
  } else {
    PedidosApp.clearFeedback(adminFeedback);
  }
}

function handleLogin(event) {
  event.preventDefault();

  if (!PedidosApp.isValidAdminPassword(adminPasswordInput.value)) {
    PedidosApp.setFeedback(adminFeedback, "Senha incorreta. Tente novamente.", "error");
    return;
  }

  PedidosApp.setAdminAuthenticated(true);
  PedidosApp.setFeedback(adminFeedback, "Acesso liberado.", "success");
  showDashboard();
}

function handleRegister(event) {
  event.preventDefault();

  const password = registerPasswordInput.value.trim();
  const confirmPassword = registerPasswordConfirmInput.value.trim();

  if (password.length < 4) {
    PedidosApp.setFeedback(registerFeedback, "Use uma senha com pelo menos 4 caracteres.", "error");
    return;
  }

  if (password !== confirmPassword) {
    PedidosApp.setFeedback(registerFeedback, "As senhas não coincidem.", "error");
    return;
  }

  PedidosApp.setAdminPassword(password);
  PedidosApp.setAdminAuthenticated(false);
  showLogin("Senha cadastrada com sucesso. Agora faça login.", "success");
}

function exportRequests() {
  const requests = PedidosApp.loadRequests();

  if (requests.length === 0) {
    PedidosApp.setFeedback(adminActionFeedback, "Não há pedidos para exportar.", "error");
    return;
  }

  const content = requests
    .map((request) => `${request.name}, ${request.year}`)
    .join("\n");
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "pedidos.txt";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  PedidosApp.setFeedback(adminActionFeedback, "Arquivo TXT gerado com sucesso.", "success");
}

function clearRequests() {
  const requests = PedidosApp.loadRequests();

  if (requests.length === 0) {
    PedidosApp.setFeedback(adminActionFeedback, "A lista já está vazia.", "info");
    return;
  }

  if (!window.confirm("Tem certeza de que deseja limpar todos os pedidos?")) {
    PedidosApp.setFeedback(adminActionFeedback, "A limpeza foi cancelada.", "info");
    return;
  }

  PedidosApp.saveRequests([]);
  renderRequests();
  PedidosApp.setFeedback(adminActionFeedback, "Todos os pedidos foram removidos.", "success");
}

function logoutAdmin() {
  PedidosApp.setAdminAuthenticated(false);
  PedidosApp.clearFeedback(adminActionFeedback);
  PedidosApp.clearFeedback(adminFeedback);
  if (PedidosApp.hasAdminPassword()) {
    showLogin();
    return;
  }

  showRegisterPrompt();
}

showRegisterFormButton.addEventListener("click", showRegisterForm);
showLoginFromRegisterButton.addEventListener("click", () => showLogin());
cancelRegisterButton.addEventListener("click", showRegisterPrompt);
registerForm.addEventListener("submit", handleRegister);
adminForm.addEventListener("submit", handleLogin);
searchInput.addEventListener("input", renderRequests);
exportButton.addEventListener("click", exportRequests);
clearButton.addEventListener("click", clearRequests);
logoutButton.addEventListener("click", logoutAdmin);

if (!PedidosApp.hasAdminPassword()) {
  showRegisterPrompt();
} else if (PedidosApp.isAdminAuthenticated()) {
  showDashboard();
} else {
  showLogin();
}
