const requestForm = document.getElementById("request-form");
const feedback = document.getElementById("form-feedback");
const confirmationCard = document.getElementById("confirmation-card");
const confirmationOptions = document.getElementById("confirmation-options");
const loadMoreResultsButton = document.getElementById("load-more-results");
const confirmSelectedButton = document.getElementById("confirm-selected");
const cancelConfirmationButton = document.getElementById("cancel-confirmation");
const selectedCounter = document.getElementById("selected-counter");

let pendingRequest = null;
let pendingResults = [];
let pendingPage = 1;
let pendingTotalPages = 1;

function resetConfirmation() {
  pendingRequest = null;
  pendingResults = [];
  pendingPage = 1;
  pendingTotalPages = 1;
  confirmationOptions.innerHTML = "";
  confirmationCard.classList.add("is-hidden");
  loadMoreResultsButton.classList.add("is-hidden");
  selectedCounter.textContent = "0 selecionados";
}

function updateSelectedCounter() {
  const selectedCount = confirmationOptions.querySelectorAll(".result-selector:checked").length;
  selectedCounter.textContent = `${selectedCount} selecionado${selectedCount === 1 ? "" : "s"}`;
}

function updateLoadMoreVisibility() {
  const hasMorePages = pendingPage < pendingTotalPages;
  loadMoreResultsButton.classList.toggle("is-hidden", !hasMorePages);
}

function createFallbackPoster(title) {
  return `data:image/svg+xml;charset=UTF-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='118' height='176'%3E%3Crect width='100%25' height='100%25' fill='%23e5eaf1'/%3E%3Ctext x='50%25' y='48%25' dominant-baseline='middle' text-anchor='middle' font-family='Arial' font-size='12' fill='%235f7085'%3ESem%20capa%3C/text%3E%3Ctext x='50%25' y='58%25' dominant-baseline='middle' text-anchor='middle' font-family='Arial' font-size='12' fill='%235f7085'%3E${encodeURIComponent(title).slice(0, 24)}%3C/text%3E%3C/svg%3E`;
}

function appendResults(results) {
  results.forEach((result, resultOffset) => {
    const index = pendingResults.length - results.length + resultOffset;
    const card = document.createElement("article");
    const poster = document.createElement("img");
    const content = document.createElement("div");
    const title = document.createElement("h3");
    const badges = document.createElement("div");
    const typeBadge = document.createElement("span");
    const yearBadge = document.createElement("span");
    const overview = document.createElement("p");
    const selector = document.createElement("label");
    const checkbox = document.createElement("input");
    const selectorText = document.createElement("span");
    const resolvedType = PedidosApp.resolveResultType(result, pendingRequest.type);
    const resolvedYear = PedidosApp.getResultYear(result, pendingRequest.type);

    card.className = "result-card";

    poster.className = "result-poster";
    poster.src = PedidosApp.getPosterUrl(result.poster_path) || createFallbackPoster(result.title || result.name || pendingRequest.name);
    poster.alt = `Capa de ${result.title || result.name || pendingRequest.name}`;

    content.className = "result-content";

    title.className = "result-title";
    title.textContent = result.title || result.name || pendingRequest.name;

    badges.className = "badge-row";

    typeBadge.className = "badge";
    typeBadge.textContent = resolvedType;

    yearBadge.className = "badge";
    yearBadge.textContent = resolvedYear;

    overview.className = "result-overview";
    overview.textContent = result.overview
      ? result.overview
      : "Sem sinopse disponível no TMDB para este item.";

    selector.className = "selection-toggle";

    checkbox.className = "result-selector";
    checkbox.type = "checkbox";
    checkbox.value = String(index);

    selectorText.textContent = "Selecionar";

    checkbox.addEventListener("change", () => {
      card.classList.toggle("is-selected", checkbox.checked);
      updateSelectedCounter();
    });

    badges.append(typeBadge, yearBadge);
    selector.append(checkbox, selectorText);
    content.append(title, badges, overview, selector);
    card.append(poster, content);
    confirmationOptions.appendChild(card);
  });

  updateLoadMoreVisibility();
  updateSelectedCounter();
}

async function handleSearch(event) {
  event.preventDefault();

  const formData = new FormData(requestForm);
  const request = {
    name: String(formData.get("name") ?? "").trim(),
    year: String(formData.get("year") ?? "").trim(),
    type: String(formData.get("type") ?? "").trim()
  };

  if (!request.name) {
    PedidosApp.setFeedback(feedback, "Preencha o nome do filme ou da série.", "error");
    return;
  }

  PedidosApp.setFeedback(feedback, "Buscando resultados no TMDB...", "info");
  resetConfirmation();

  try {
    const responseData = await PedidosApp.searchFirstEligiblePage(request);

    if (responseData.results.length === 0) {
      PedidosApp.setFeedback(
        feedback,
        "Nenhum resultado elegível foi encontrado. Itens futuros não entram na lista.",
        "error"
      );
      return;
    }

    pendingRequest = request;
    pendingResults = responseData.results.slice();
    pendingPage = responseData.page;
    pendingTotalPages = responseData.totalPages;

    appendResults(responseData.results);
    confirmationCard.classList.remove("is-hidden");
    PedidosApp.setFeedback(
      feedback,
      "Selecione uma ou mais opções corretas e confirme para salvar os pedidos.",
      "success"
    );
  } catch (error) {
    PedidosApp.setFeedback(
      feedback,
      error.message || "Não foi possível consultar o TMDB agora.",
      "error"
    );
  }
}

async function loadMoreResults() {
  if (!pendingRequest || pendingPage >= pendingTotalPages) {
    return;
  }

  loadMoreResultsButton.disabled = true;
  loadMoreResultsButton.textContent = "Carregando...";

  try {
    const responseData = await PedidosApp.searchNextEligiblePage(pendingRequest, pendingPage + 1);

    pendingPage = responseData.page;
    pendingTotalPages = responseData.totalPages;

    if (responseData.results.length === 0) {
      PedidosApp.setFeedback(
        feedback,
        "Não há mais resultados elegíveis para carregar.",
        "info"
      );
    } else {
      pendingResults = pendingResults.concat(responseData.results);
      appendResults(responseData.results);
      PedidosApp.setFeedback(feedback, "Mais resultados carregados.", "success");
    }
  } catch (error) {
    PedidosApp.setFeedback(
      feedback,
      error.message || "Não foi possível carregar mais resultados.",
      "error"
    );
  } finally {
    loadMoreResultsButton.disabled = false;
    loadMoreResultsButton.textContent = "Carregar mais resultados";
    updateLoadMoreVisibility();
  }
}

function confirmSelectedResults() {
  if (!pendingRequest || pendingResults.length === 0) {
    PedidosApp.setFeedback(feedback, "Busque um título antes de confirmar.", "error");
    return;
  }

  const selectedIndexes = Array.from(
    confirmationOptions.querySelectorAll(".result-selector:checked")
  ).map((checkbox) => Number(checkbox.value));

  if (selectedIndexes.length === 0) {
    PedidosApp.setFeedback(feedback, "Selecione pelo menos uma opção.", "error");
    return;
  }

  const requests = PedidosApp.loadRequests();

  selectedIndexes.forEach((index) => {
    const result = pendingResults[index];
    requests.push(PedidosApp.buildSavedRequestFromResult(pendingRequest, result));
  });

  PedidosApp.saveRequests(requests);
  requestForm.reset();
  resetConfirmation();
  PedidosApp.setFeedback(
    feedback,
    selectedIndexes.length === 1 ? "Pedido confirmado com sucesso." : "Pedidos confirmados com sucesso.",
    "success"
  );
}

function cancelConfirmation() {
  resetConfirmation();
  PedidosApp.setFeedback(feedback, "Seleção cancelada. Ajuste os dados e tente novamente.", "info");
}

requestForm.addEventListener("submit", handleSearch);
loadMoreResultsButton.addEventListener("click", loadMoreResults);
confirmSelectedButton.addEventListener("click", confirmSelectedResults);
cancelConfirmationButton.addEventListener("click", cancelConfirmation);
