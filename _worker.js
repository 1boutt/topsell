export default {
  async fetch(request, env) {
    const originalUrl = new URL(request.url);
    const path = originalUrl.pathname;
    let response;

    // Product detail URLs are dynamic. Always serve the dedicated product
    // template instead of allowing Pages' SPA fallback to return the homepage.
    if (request.method === "GET" && /^\/produk\/[^/]+\/?$/.test(path)) {
      const templateUrl = new URL("/produk/index.html", originalUrl.origin);
      response = await env.ASSETS.fetch(new Request(templateUrl.toString(), request));
    } else {
      response = await env.ASSETS.fetch(request);
    }

    if (request.method === "GET" && response.status === 404) {
      let fallback = null;
      if (path.startsWith("/produk/")) fallback = "/produk/index.html";
      else if (path.startsWith("/product-category/") || path.startsWith("/brand/") || path.startsWith("/category/") || path === "/shop" || path === "/shop/") fallback = "/kategori/index.html";
      if (fallback) {
        const fallbackUrl = new URL(fallback, originalUrl.origin);
        response = await env.ASSETS.fetch(new Request(fallbackUrl.toString(), request));
      }
    }

    const type = response.headers.get("content-type") || "";
    if (!type.includes("text/html") || path.startsWith("/admin/")) return response;
    const html = await response.text();
    if (html.includes("/assets/topsell-routing.js")) {
      return new Response(html, { status: response.status, statusText: response.statusText, headers: response.headers });
    }
    const injected = html.replace(/<\/body>/i, '<script defer src="/assets/topsell-routing.js"></script></body>');
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    headers.delete("content-encoding");
    headers.delete("etag");
    return new Response(injected, { status: response.status, statusText: response.statusText, headers });
  }
};
