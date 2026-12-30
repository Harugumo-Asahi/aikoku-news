export async function onRequest(context) {
  const url = new URL(context.request.url);
  const articleId = url.searchParams.get("article") || "";
  const redirectUrl = articleId ? `${url.origin}/?article=${encodeURIComponent(articleId)}` : `${url.origin}/`;

  let title = "日本愛国新聞";
  let description = "日本愛国新聞の記事一覧";

  if (articleId) {
    try {
      const apiUrl = `https://firestore.googleapis.com/v1/projects/jp-aikoku-news-36420/databases/(default)/documents/articles/${encodeURIComponent(articleId)}`;
      const res = await fetch(apiUrl);
      if (res.ok) {
        const doc = await res.json();
        const f = doc.fields || {};
        if (f.title?.stringValue) title = `${f.title.stringValue} | 日本愛国新聞`;
        const body = (f.body?.stringValue || "").replace(/\s+/g, " ").trim();
        if (body) description = body.slice(0, 110);
      }
    } catch (_) {}
  }

  const esc = (s) => String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  const html = `<!DOCTYPE html><html lang="ja"><head><meta charset="UTF-8" /><title>${esc(title)}</title>
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta name="twitter:card" content="summary" />
<meta http-equiv="refresh" content="0;url=${esc(redirectUrl)}" /></head>
<body><script>location.replace(${JSON.stringify(redirectUrl)});</script></body></html>`;

  return new Response(html, { headers: { "content-type": "text/html; charset=UTF-8" } });
}
