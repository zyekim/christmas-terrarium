const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
const cardPath = /^\/card\/([A-Za-z0-9_-]{16})(\.png)?$/;
const maxCardBytes = 4 * 1024 * 1024;
const json = (value, status = 200) =>
  Response.json(value, {status, headers: {"cache-control": "no-store"}});

async function readPng(request) {
  if (
    request.headers.get("content-type") !== "image/png" ||
    Number(request.headers.get("content-length")) > maxCardBytes
  )
    return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks = [];
  let bytes = 0;
  while (true) {
    const {done, value} = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > maxCardBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const data = new Uint8Array(bytes);
  let offset = 0;
  for (const chunk of chunks) {
    data.set(chunk, offset);
    offset += chunk.length;
  }
  return pngSignature.every((n, i) => data[i] === n) ? data : null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const {pathname} = url;
    if (pathname === "/api/cards" && request.method === "POST") {
      if (!request.headers.get("oai-authenticated-user-id"))
        return json({error: "sign_in"}, 401);
      if (request.headers.get("origin") !== url.origin)
        return json({error: "origin"}, 403);
      const bytes = await readPng(request);
      if (!bytes) return json({error: "invalid_image"}, 400);
      const id = crypto.randomUUID().replaceAll("-", "").slice(0, 16);
      await env.BUCKET.put("cards/" + id, bytes, {
        httpMetadata: {contentType: "image/png"},
      });
      return json({path: "/card/" + id}, 201);
    }
    if (request.method !== "GET" && request.method !== "HEAD")
      return new Response(null, {status: 405});
    const card = pathname.match(cardPath);
    if (card) {
      const key = "cards/" + card[1];
      if (card[2]) {
        const file = await env.BUCKET.get(key);
        if (!file) return new Response("편지를 찾을 수 없어요.", {status: 404});
        return new Response(request.method === "HEAD" ? null : file.body, {
          headers: {
            "content-type": "image/png",
            "x-content-type-options": "nosniff",
            "cache-control": "public, max-age=3600",
          },
        });
      }
      if (!(await env.BUCKET.head(key)))
        return new Response("편지를 찾을 수 없어요.", {status: 404});
      const image = url.origin + pathname + ".png";
      const title = "유리병 속 첫눈 | 2027 크리스마스 편지";
      const page = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><meta name="description" content="겨울 숲에서 온 크리스마스 편지"><meta property="og:title" content="${title}"><meta property="og:description" content="겨울 숲에서 온 크리스마스 편지"><meta property="og:image" content="${url.origin}/og-card.png"><meta name="twitter:card" content="summary_large_image"><style>body{background:#172b28;color:#fff4de;font-family:system-ui;margin:0;padding:24px;display:grid;justify-items:center;gap:16px}img{display:block;max-width:min(100%,480px);height:auto}a{color:inherit;padding:8px}</style></head><body><img src="${pathname}.png" width="800" height="1000" alt="받은 크리스마스 편지"><nav><a href="${pathname}.png" download="christmas-card-2027.png">PNG 저장</a><a href="/">나도 편지 만들기</a></nav></body></html>`;
      return new Response(request.method === "HEAD" ? null : page, {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "referrer-policy": "no-referrer",
          "x-robots-tag": "noindex, nofollow",
          "cache-control": "no-store",
        },
      });
    }
    if (/^\/vision-wasm\/selfie_segmentation[\w.]+$/.test(pathname)) {
      return Response.redirect(
        "https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@0.1.1675465747/" +
          pathname.split("/").at(-1),
        302,
      );
    }
    const asset = assets[pathname];
    if (!asset) return new Response("Not found", {status: 404});
    return new Response(
      request.method === "HEAD"
        ? null
        : Uint8Array.from(atob(asset[1]), (c) => c.charCodeAt(0)),
      {
        headers: {
          "content-type": asset[0],
          "x-content-type-options": "nosniff",
          "cache-control": pathname.startsWith("/assets/")
            ? "public, max-age=31536000, immutable"
            : "no-cache",
        },
      },
    );
  },
};
