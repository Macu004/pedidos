const LEGACY_TMDB_BEARER_TOKEN =
  "eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiI2NTFhNjFiOWUwZGU5ZmQwYzM4MTcwYTI1M2MyZTMyZSIsIm5iZiI6MTc3Nzc4MjU0Mi45NjMsInN1YiI6IjY5ZjZjZjBlNWIyZjM1NTEzYzdkMTBmOCIsInNjb3BlcyI6WyJhcGlfcmVhZCJdLCJ2ZXJzaW9uIjoxfQ.fo3lFYbsqd1YUDfODMf8Y7Lo4tUOy5gi_G0o7yH9SE8";

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const query = (url.searchParams.get("query") || "").trim();
  const year = (url.searchParams.get("year") || "").trim();
  const type = (url.searchParams.get("type") || "").trim();
  const page = (url.searchParams.get("page") || "1").trim();
  const bearerToken = env.TMDB_BEARER_TOKEN || LEGACY_TMDB_BEARER_TOKEN;

  if (!query) {
    return Response.json({ error: "O parâmetro query é obrigatório." }, { status: 400 });
  }

  if (!bearerToken) {
    return Response.json(
      { error: "Nenhuma credencial do TMDB foi configurada para a função de busca." },
      { status: 500 }
    );
  }

  let endpoint = "multi";

  if (type === "Filme") {
    endpoint = "movie";
  } else if (type === "Série") {
    endpoint = "tv";
  }

  const tmdbUrl = new URL(`https://api.themoviedb.org/3/search/${endpoint}`);
  tmdbUrl.searchParams.set("language", "pt-BR");
  tmdbUrl.searchParams.set("query", query);
  tmdbUrl.searchParams.set("include_adult", "false");
  tmdbUrl.searchParams.set("page", page);

  if (type === "Filme" && year) {
    tmdbUrl.searchParams.set("year", year);
  } else if (type === "Série" && year) {
    tmdbUrl.searchParams.set("first_air_date_year", year);
  }

  let tmdbResponse;

  try {
    tmdbResponse = await fetch(tmdbUrl.toString(), {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${bearerToken}`
      }
    });
  } catch {
    return Response.json(
      { error: "Não foi possível conectar ao TMDB a partir da função do servidor." },
      { status: 502 }
    );
  }

  let data;

  try {
    data = await tmdbResponse.json();
  } catch {
    return Response.json(
      { error: "O TMDB retornou uma resposta inválida para esta consulta." },
      { status: 502 }
    );
  }

  if (!tmdbResponse.ok) {
    return Response.json(
      { error: data.status_message || `Falha ao consultar o TMDB. Código ${tmdbResponse.status}.` },
      { status: tmdbResponse.status }
    );
  }

  return Response.json(data, {
    status: 200,
    headers: {
      "Cache-Control": "public, max-age=300"
    }
  });
}
