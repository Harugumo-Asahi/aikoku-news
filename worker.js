const PROJECT_ID = "jp-aikoku-news-36420";
const DEFAULT_TITLE = "日本愛国新聞";
const DEFAULT_DESC = "日本愛国新聞 — 最新ニュース・論説・特集";

function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function pickString(fields, key) {
  const v = fields?.[key];
  if (!v) return "";
  return v.stringValue ?? "";
}

async function fetchArticleFromFirestore(articleId) {
  if (!articleId || !/^[A-Za-z0-9_-]{1,128}$/.test(articleId)) return null;
  const endpoint =
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/articles/${encodeURIComponent(articleId)}`;

  const res = await fetch(endpoint, {
    cf: { cacheTtl: 300, cacheEverything: true }
  });
  if (!res.ok) return null;

  const json = await res.json();
  const fields = json.fields;
  if (!fields) return null;

  const title = pickString(fields, "title") || DEFAULT_TITLE;
  const body = pickString(fields, "body") || pickString(fields, "summary") || DEFAULT_DESC;
  const category = pickString(fields, "category");
  const description = body.replace(/\s+/g, " ").trim().slice(0, 140) || DEFAULT_DESC;

  return {
    title: category ? `【${category}】${title}` : title,
    description
  };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/share") {
      const articleId = url.searchParams.get("article") || "";
      const target = new URL("/", url.origin);
      if (articleId) target.searchParams.set("article", articleId);

      const cache = caches.default;
      const cacheKey = new Request(url.toString(), { method: "GET" });
      const cached = await cache.match(cacheKey);
      if (cached) return cached;

      const article = await fetchArticleFromFirestore(articleId);
      const title = escapeHtml(article?.title || DEFAULT_TITLE);
      const description = escapeHtml(article?.description || DEFAULT_DESC);
      const shareUrl = escapeHtml(url.toString());
      const targetUrl = escapeHtml(target.toString());

      const html = `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title} | ${escapeHtml(DEFAULT_TITLE)}</title>
  <meta name="description" content="${description}" />
  <meta property="og:site_name" content="${escapeHtml(DEFAULT_TITLE)}" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${description}" />
  <meta property="og:url" content="${shareUrl}" />
  <meta name="twitter:card" content="summary" />
  <meta name="twitter:title" content="${title}" />
  <meta name="twitter:description" content="${description}" />
  <meta http-equiv="refresh" content="0;url=${targetUrl}" />
</head>
<body>
  <p>記事へ移動しています… <a href="${targetUrl}">こちら</a></p>
  <script>location.replace(${JSON.stringify(target.toString())});</script>
</body>
</html>`;

      const response = new Response(html, {
        status: 200,
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "public, max-age=300, s-maxage=300"
        }
      });
      ctx.waitUntil(cache.put(cacheKey, response.clone()));
      return response;
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response("Not Found", { status: 404 });
  }
};
