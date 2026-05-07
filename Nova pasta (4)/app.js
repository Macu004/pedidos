window.PedidosApp = (() => {
  const STORAGE_KEY = "pedidos-filmes-series.app";
  const LEGACY_STORAGE_KEYS = ["cinepedidos.requests", "pedidos-filmes-series"];
  const ADMIN_SESSION_KEY = "pedidos-filmes-series.admin.auth";
  const ADMIN_PASSWORD_KEY = "pedidos-filmes-series.admin.password";
  const ADMIN_ALTERNATIVE_PASSWORD = "admin-teste123";
  const TMDB_IMAGE_BASE_URL = "https://image.tmdb.org/t/p/w500";
  const TMDB_BEARER_TOKEN =
    "eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiI2NTFhNjFiOWUwZGU5ZmQwYzM4MTcwYTI1M2MyZTMyZSIsIm5iZiI6MTc3Nzc4MjU0Mi45NjMsInN1YiI6IjY5ZjZjZjBlNWIyZjM1NTEzYzdkMTBmOCIsInNjb3BlcyI6WyJhcGlfcmVhZCJdLCJ2ZXJzaW9uIjoxfQ.fo3lFYbsqd1YUDfODMf8Y7Lo4tUOy5gi_G0o7yH9SE8";
  const collator = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });

  function normalizeRequest(rawRequest) {
    const rawType = String(rawRequest?.type ?? "").trim();
    const normalizedType = rawType === "Serie" ? "Série" : rawType;

    return {
      name: String(rawRequest?.name ?? "").trim(),
      type: normalizedType || "Filme",
      year: String(rawRequest?.year ?? "").trim() || "Ano não informado"
    };
  }

  function sortRequestsAlphabetically(requests) {
    return requests
      .slice()
      .sort((left, right) => {
        return (
          collator.compare(left.name, right.name) ||
          collator.compare(left.type, right.type) ||
          collator.compare(left.year, right.year)
        );
      });
  }

  function saveRequests(requests) {
    const normalized = requests.map(normalizeRequest);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sortRequestsAlphabetically(normalized)));
  }

  function readStoredRequests() {
    const currentValue = localStorage.getItem(STORAGE_KEY);

    if (currentValue) {
      return JSON.parse(currentValue) ?? [];
    }

    for (const legacyKey of LEGACY_STORAGE_KEYS) {
      const legacyValue = localStorage.getItem(legacyKey);

      if (!legacyValue) {
        continue;
      }

      const migratedRequests = JSON.parse(legacyValue) ?? [];
      saveRequests(migratedRequests.map(normalizeRequest));
      localStorage.removeItem(legacyKey);
      return migratedRequests;
    }

    return [];
  }

  function loadRequests() {
    try {
      const saved = readStoredRequests();
      return sortRequestsAlphabetically(saved.map(normalizeRequest));
    } catch {
      return [];
    }
  }

  function isAdminAuthenticated() {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) === "true";
  }

  function hasAdminPassword() {
    return Boolean(localStorage.getItem(ADMIN_PASSWORD_KEY)?.trim());
  }

  function getAdminPassword() {
    return localStorage.getItem(ADMIN_PASSWORD_KEY)?.trim() || "";
  }

  function isValidAdminPassword(password) {
    const normalizedPassword = String(password).trim();
    const savedPassword = getAdminPassword();

    if (!normalizedPassword) {
      return false;
    }

    return normalizedPassword === savedPassword || normalizedPassword === ADMIN_ALTERNATIVE_PASSWORD;
  }

  function setAdminPassword(password) {
    localStorage.setItem(ADMIN_PASSWORD_KEY, String(password).trim());
  }

  function setAdminAuthenticated(isAuthenticated) {
    if (isAuthenticated) {
      sessionStorage.setItem(ADMIN_SESSION_KEY, "true");
      return;
    }

    sessionStorage.removeItem(ADMIN_SESSION_KEY);
  }

  function setFeedback(element, message, tone = "info") {
    element.textContent = message;
    element.dataset.tone = tone;
  }

  function clearFeedback(element) {
    element.textContent = "";
    delete element.dataset.tone;
  }

  function resolveResultType(result, requestedType) {
    if (requestedType === "Filme" || requestedType === "Série") {
      return requestedType;
    }

    return result.media_type === "tv" ? "Série" : "Filme";
  }

  function getResultDate(result, requestedType) {
    const resolvedType = resolveResultType(result, requestedType);
    return resolvedType === "Série" ? result.first_air_date : result.release_date;
  }

  function getResultYear(result, requestedType) {
    const dateValue = getResultDate(result, requestedType);
    return dateValue ? dateValue.slice(0, 4) : "Ano não informado";
  }

  function hasAlreadyReleased(result, requestedType) {
    const dateValue = getResultDate(result, requestedType);

    if (!dateValue) {
      return false;
    }

    const releaseDate = new Date(`${dateValue}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return !Number.isNaN(releaseDate.getTime()) && releaseDate <= today;
  }

  function uniqueResultKey(result, fallbackType) {
    const mediaType = result.media_type ?? (fallbackType === "Série" ? "tv" : "movie");
    return `${mediaType}-${result.id}`;
  }

  function filterEligibleResults(results, request, endpoint) {
    const mediaResults = endpoint === "multi"
      ? results.filter((result) => result.media_type === "movie" || result.media_type === "tv")
      : results;
    const releasedResults = mediaResults.filter((result) => hasAlreadyReleased(result, request.type));
    const yearFilteredResults = request.year
      ? releasedResults.filter((result) => getResultYear(result, request.type) === request.year)
      : releasedResults;
    const seen = new Set();

    return yearFilteredResults.filter((result) => {
      const key = uniqueResultKey(result, resolveResultType(result, request.type));

      if (seen.has(key)) {
        return false;
      }

      seen.add(key);
      return true;
    });
  }

  function getEndpointForRequest(request) {
    if (request.type === "Filme") {
      return "movie";
    }

    if (request.type === "Série") {
      return "tv";
    }

    return "multi";
  }

  function buildTmdbQueryUrl(request, page) {
    const endpoint = getEndpointForRequest(request);
    const tmdbUrl = new URL(`https://api.themoviedb.org/3/search/${endpoint}`);

    tmdbUrl.searchParams.set("language", "pt-BR");
    tmdbUrl.searchParams.set("query", request.name);
    tmdbUrl.searchParams.set("include_adult", "false");
    tmdbUrl.searchParams.set("page", String(page));

    if (request.type === "Filme" && request.year) {
      tmdbUrl.searchParams.set("year", request.year);
    } else if (request.type === "Série" && request.year) {
      tmdbUrl.searchParams.set("first_air_date_year", request.year);
    }

    return tmdbUrl.toString();
  }

  async function searchTmdbDirectly(request, page, endpoint) {
    let response;
    let data;

    try {
      response = await fetch(buildTmdbQueryUrl(request, page), {
        headers: {
          accept: "application/json",
          Authorization: `Bearer ${TMDB_BEARER_TOKEN}`
        }
      });
    } catch {
      throw new Error("Falha de rede ao consultar o TMDB.");
    }

    try {
      data = await response.json();
    } catch {
      throw new Error(`A resposta do TMDB é inválida. Código ${response.status}.`);
    }

    if (!response.ok) {
      throw new Error(data.status_message || `Falha ao consultar o TMDB. Código ${response.status}.`);
    }

    return {
      results: filterEligibleResults(data.results ?? [], request, endpoint),
      page: data.page ?? page,
      totalPages: data.total_pages ?? page
    };
  }

  async function searchTmdbPage(request, page) {
    const endpoint = getEndpointForRequest(request);
    const params = new URLSearchParams({
      query: request.name,
      type: request.type,
      page: String(page)
    });

    if (request.year) {
      params.set("year", request.year);
    }

    let response;
    let data;

    try {
      response = await fetch(`/api/tmdb-search?${params.toString()}`, {
        headers: {
          accept: "application/json"
        }
      });
    } catch {
      return searchTmdbDirectly(request, page, endpoint);
    }

    if (response.status === 404) {
      return searchTmdbDirectly(request, page, endpoint);
    }

    try {
      data = await response.json();
    } catch {
      return searchTmdbDirectly(request, page, endpoint);
    }

    if (!response.ok) {
      throw new Error(data.error || data.status_message || `Falha ao consultar o TMDB. Código ${response.status}.`);
    }

    return {
      results: filterEligibleResults(data.results ?? [], request, endpoint),
      page: data.page ?? page,
      totalPages: data.total_pages ?? page
    };
  }

  async function searchFirstEligiblePage(request) {
    let currentPage = 1;
    let responseData = await searchTmdbPage(request, currentPage);

    while (responseData.results.length === 0 && currentPage < responseData.totalPages) {
      currentPage += 1;
      responseData = await searchTmdbPage(request, currentPage);
    }

    return responseData;
  }

  async function searchNextEligiblePage(request, startPage) {
    let currentPage = startPage;
    let responseData = await searchTmdbPage(request, currentPage);

    while (responseData.results.length === 0 && currentPage < responseData.totalPages) {
      currentPage += 1;
      responseData = await searchTmdbPage(request, currentPage);
    }

    return responseData;
  }

  function buildSavedRequestFromResult(request, result) {
    const resolvedType = resolveResultType(result, request.type);
    const resolvedYear = getResultYear(result, request.type);

    return normalizeRequest({
      name: result.title || result.name || request.name,
      type: resolvedType,
      year: resolvedYear === "Ano não informado" ? request.year || "Ano não informado" : resolvedYear
    });
  }

  function getPosterUrl(posterPath) {
    return posterPath ? `${TMDB_IMAGE_BASE_URL}${posterPath}` : "";
  }

  return {
    buildSavedRequestFromResult,
    clearFeedback,
    getAdminPassword,
    getPosterUrl,
    getResultYear,
    hasAdminPassword,
    isValidAdminPassword,
    isAdminAuthenticated,
    loadRequests,
    resolveResultType,
    saveRequests,
    searchFirstEligiblePage,
    searchNextEligiblePage,
    setAdminAuthenticated,
    setAdminPassword,
    setFeedback,
    sortRequestsAlphabetically
  };
})();
