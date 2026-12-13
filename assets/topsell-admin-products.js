(function () {
  "use strict";
  const money = value => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value || 0));
  const clean = value => String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  function el(tag, cls, text) { const node = document.createElement(tag); if (cls) node.className = cls; if (text !== undefined) node.textContent = text; return node; }
  function categoryForPath(path) { const match = path.match(/\/product-category\/(.*?)(?:\/index\.html)?\/?$/); return match ? match[1].split("/").pop().toLowerCase() : ""; }
  function matchesCategory(product, route) {
    if (!route) return true;
    const category = clean(product.category);
    if (route === "handphone") return /iphone|samsung|xiaomi|infinix|oppo|vivo|realme|tecno|handphone/.test(category);
    if (route === "aksesoris-handphone") return /aksesoris|aksesories|tws|holder|powerbank|tempered|memori|converter/.test(category);
    return category === route || category.includes(route);
  }
  function setPrice(node, product) {
    if (!node) return;
    node.textContent = "";
    if (Number(product.compare_at_price) > Number(product.price)) {
      const oldPrice = el("del", "", money(product.compare_at_price));
      node.appendChild(oldPrice);
    }
    const current = el("ins", "", money(product.price));
    current.style.textDecoration = "none";
    node.appendChild(current);
  }
  function setStock(container, product) {
    if (product.stock === undefined || product.stock === null || product.stock === "") return;
    let note = container.querySelector(".topsell-admin-stock");
    if (!note) { note = el("p", "topsell-admin-stock"); container.appendChild(note); }
    note.textContent = Number(product.stock) > 0 ? "Stok tersedia: " + product.stock : "Stok habis";
  }
  function updateExistingCard(card, product) {
    if (product.active === false) { card.hidden = true; return; }
    card.hidden = false;
    const title = card.querySelector(".woocommerce-loop-product__title");
    if (title) title.textContent = product.name;
    const image = card.querySelector("img");
    if (image && product.image) { image.src = product.image; image.alt = product.name; image.removeAttribute("srcset"); }
    const price = card.querySelector(".price");
    setPrice(price, product);
    setStock(card, product);
    card.querySelectorAll("a").forEach(a => { if (a.classList.contains("woocommerce-LoopProduct-link") || a.classList.contains("custom-detail-btn")) { if (product.product_url) a.href = product.product_url; } });
  }
  function updateDetailPage(product) {
    if (product.active === false) {
      const notice = el("p", "topsell-admin-product-disabled", "Produk ini sedang tidak tersedia.");
      const summary = document.querySelector(".summary");
      if (summary && !summary.querySelector(".topsell-admin-product-disabled")) summary.prepend(notice);
      document.querySelectorAll(".single_add_to_cart_button, form.cart").forEach(node => { node.hidden = true; });
      return;
    }
    const title = document.querySelector("h1.product_title");
    if (title) title.textContent = product.name;
    const price = document.querySelector(".summary .price");
    setPrice(price, product);
    const description = document.querySelector(".woocommerce-product-details__short-description");
    if (description && product.description) description.textContent = product.description;
    const summary = document.querySelector(".summary");
    if (summary) setStock(summary, product);
    const image = document.querySelector(".woocommerce-product-gallery__image img");
    if (image && product.image) { image.src = product.image; image.alt = product.name; image.removeAttribute("srcset"); image.removeAttribute("data-large_image"); }
    document.title = product.name + " | TopSell";
  }
  function createNewCard(product, phone) {
    const item = el("li", "post-wrapper product topsell-admin-product");
    const link = el("a", "woocommerce-LoopProduct-link woocommerce-loop-product__link");
    link.href = product.product_url || (phone ? "https://wa.me/" + phone + "?text=" + encodeURIComponent("Halo TopSell, saya tertarik dengan " + product.name) : "#");
    const wrap = el("div", "woo-thumbnail-wrap");
    const img = document.createElement("img"); img.loading = "lazy"; img.alt = product.name; img.src = product.image;
    wrap.appendChild(img); link.appendChild(wrap); link.appendChild(el("h2", "woocommerce-loop-product__title", product.name)); link.appendChild(el("span", "price", money(product.price)));
    item.appendChild(link);
    if (product.description) item.appendChild(el("p", "topsell-admin-product__description", product.description));
    return item;
  }
  async function load() {
    try {
      const [catalogResponse, settingsResponse] = await Promise.all([fetch("/data/products.json", { cache: "no-store" }), fetch("/data/site-settings.json", { cache: "no-store" }).catch(() => null)]);
      if (!catalogResponse.ok) return;
      const catalog = await catalogResponse.json();
      const settings = settingsResponse && settingsResponse.ok ? await settingsResponse.json() : {};
      const products = Array.isArray(catalog.products) ? catalog.products : [];
      const byId = new Map(products.filter(p => p.original_id).map(p => [String(p.original_id), p]));
      const detailId = document.body.className.match(/postid-(\d+)/)?.[1];
      if (detailId && byId.has(detailId)) updateDetailPage(byId.get(detailId));
      const host = document.querySelector(".tcb-woo-shop");
      if (!host) return;
      const seen = new Set();
      host.querySelectorAll("li.product[class*='post-']").forEach(card => {
        const match = card.className.match(/(?:^|\s)post-(\d+)(?:\s|$)/);
        if (!match) return;
        const id = match[1], product = byId.get(id);
        if (!product) return;
        seen.add(id); updateExistingCard(card, product);
      });
      const route = categoryForPath(location.pathname);
      const newProducts = products.filter(p => p && p.active !== false && p.name && p.image && !seen.has(String(p.original_id || "")) && matchesCategory(p, route));
      if (!newProducts.length) return;
      const section = el("section", "topsell-admin-products");
      section.appendChild(el("h2", "topsell-admin-products__title", "Produk Pilihan TopSell"));
      const list = el("ul", "products columns-5 topsell-admin-products__list");
      const phone = String(settings.whatsapp || "").replace(/[^0-9]/g, "");
      newProducts.forEach(p => list.appendChild(createNewCard(p, phone)));
      section.appendChild(list); host.appendChild(section);
    } catch (error) { console.warn("TopSell: katalog Admin belum dapat dimuat.", error); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", load, { once: true }); else load();
})();
