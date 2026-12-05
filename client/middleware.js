const BOT =
  /googlebot|google-inspectiontool|bingbot|slurp|duckduckbot|baiduspider|yandex|facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|telegrambot|whatsapp|pinterest|discordbot|applebot/i;

export const config = {
  matcher: ["/", "/index.html"],
};

/**
 * Proxy homepage SSR HTML from Render for crawlers.
 *
 * Important: Edge `fetch()` may decompress an upstream `br`/`gzip` body while
 * leaving `Content-Encoding` + compressed `Content-Length` intact. Returning
 * that Response truncates HTML (first ~compressed-size bytes) and makes Google
 * Search Console Live Test report "Server invalid response".
 */
export default async function middleware(request) {
  const ua = request.headers.get("user-agent") || "";
  if (!BOT.test(ua)) return;

  const upstream = await fetch("https://retro-store.onrender.com/", {
    headers: {
      "user-agent": ua,
      accept: request.headers.get("accept") || "text/html",
      // Ask origin/CDN for uncompressed bytes when possible.
      "accept-encoding": "identity",
    },
  });

  const headers = new Headers(upstream.headers);
  headers.delete("content-encoding");
  headers.delete("content-length");
  headers.delete("transfer-encoding");

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers,
  });
}
