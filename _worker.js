export default {
  async fetch(request, env) {
    const originalUrl = new URL(request.url);
    let response = await env.ASSETS.fetch(request);
    if (request.method === "GET" && response.status === 404) {
      let fallback = null;
      if (originalUrl.pathname.startsWith("/produk/")) fallback = "/produk/index.html";
      else if (originalUrl.pathname.startsWith("/product-category/") || originalUrl.pathname.startsWith("/brand/") || originalUrl.pathname.startsWith("/category/") || originalUrl.pathname === "/shop" || originalUrl.pathname === "/shop/") fallback = "/kategori/index.html";
      if (fallback) {
        const fallbackUrl = new URL(fallback, originalUrl.origin);
        response = await env.ASSETS.fetch(new Request(fallbackUrl.toString(), request));
      }
    }
    const type = response.headers.get("content-type") || "";
    const path = originalUrl.pathname;
    if (!type.includes("text/html") || path.startsWith("/admin/")) return response;
    const html = await response.text();
    if (html.includes("/assets/topsell-routing.js")) return response;
    const injected = html.replace(/<\\/body>/i, '<script defer src="/assets/topsell-routing.js"></script></body>');
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    headers.delete("content-encoding");
    headers.delete("etag");
    return new Response(injected, { status: response.status, statusText: response.statusText, headers });
  }
};
