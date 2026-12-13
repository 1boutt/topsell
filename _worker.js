export default {
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request);
    const type = response.headers.get("content-type") || "";
    const path = new URL(request.url).pathname;
    if (!type.includes("text/html") || path.startsWith("/admin/")) return response;
    const html = await response.text();
    if (html.includes("/assets/topsell-routing.js")) return response;
    const injected = html.replace(/<\/body>/i, '<script defer src="/assets/topsell-routing.js"></script></body>');
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    headers.delete("content-encoding");
    headers.delete("etag");
    return new Response(injected, { status: response.status, statusText: response.statusText, headers });
  }
};