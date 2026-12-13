(function () {
  "use strict";
  const ORIGINAL_HOSTS = new Set(["topsellbelanja.com","www.topsellbelanja.com","store.topsellbelanja.com","topsell.netlify.app"]);
  const CART_KEY = "topsell_local_cart_v1";
  function localUrl(value) {
    try {
      const u = new URL(value, location.href);
      if (!ORIGINAL_HOSTS.has(u.hostname.toLowerCase())) return null;
      if (u.hostname.toLowerCase() === "store.topsellbelanja.com" && u.pathname.replace(/\/$/,"") === "/add-to-cart") {
        return { cart: true, url: new URL("/cart/", location.origin) };
      }
      return { cart: false, url: new URL(u.pathname + u.search + u.hash, location.origin) };
    } catch (_) { return null; }
  }
  function saveCartFromUrl(url) {
    try {
      const raw = url.searchParams.get("items");
      if (!raw) return;
      const decoded = atob(decodeURIComponent(raw));
      const matches = [...decoded.matchAll(/productId\s*:\s*(\d+)\s*,\s*qty\s*:\s*(\d+)/g)];
      if (!matches.length) return;
      const cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      matches.forEach(m => {
        const id = String(m[1]), qty = Math.max(1, Number(m[2]) || 1);
        const existing = cart.find(x => String(x.id) === id);
        if (existing) existing.qty += qty; else cart.push({ id, qty });
      });
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch (e) { console.warn("TopSell: item keranjang tidak dapat dibaca.", e); }
  }
  function rewrite(root) {
    (root || document).querySelectorAll("a[href],area[href],form[action]").forEach(el => {
      const attr = el.tagName === "FORM" ? "action" : "href";
      const target = localUrl(el.getAttribute(attr));
      if (!target) return;
      if (target.cart) {
        const old = new URL(el.getAttribute(attr), location.href);
        el.setAttribute(attr, "/cart/");
        el.dataset.topsellCartItems = old.searchParams.get("items") || "";
      } else el.setAttribute(attr, target.url.pathname + target.url.search + target.url.hash);
    });
  }
  document.addEventListener("click", function (event) {
    const a = event.target && event.target.closest ? event.target.closest("a[href]") : null;
    if (!a) return;
    const queuedItems = a.dataset.topsellCartItems;
    if (queuedItems) {
      event.preventDefault();
      saveCartFromUrl(new URL("/cart/?items=" + encodeURIComponent(queuedItems), location.origin));
      delete a.dataset.topsellCartItems;
      location.assign("/cart/");
      return;
    }
    const target = localUrl(a.href);
    if (!target) return;
    event.preventDefault();
    if (target.cart) saveCartFromUrl(new URL(a.href));
    location.assign(target.url.href);
  }, true);
  document.addEventListener("submit", function (event) {
    const form = event.target;
    if (!form || !form.action) return;
    const queuedItems = form.dataset.topsellCartItems;
    if (queuedItems) {
      event.preventDefault();
      saveCartFromUrl(new URL("/cart/?items=" + encodeURIComponent(queuedItems), location.origin));
      location.assign("/cart/");
      return;
    }
    const target = localUrl(form.action);
    if (!target) return;
    event.preventDefault();
    location.assign(target.url.href);
  }, true);
  rewrite(document);
  if (window.MutationObserver) new MutationObserver(records => records.forEach(r => r.addedNodes.forEach(n => { if (n.nodeType === 1) rewrite(n); }))).observe(document.documentElement, { childList:true, subtree:true });
  window.TopSellRouting = { localUrl, saveCartFromUrl, cartKey:CART_KEY };
})();