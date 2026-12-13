(async function () {
  const host = document.getElementById("product-detail");
  if (!host) return;
  const slugOf = value => {
    try {
      const path = new URL(String(value || ""), location.origin).pathname;
      return decodeURIComponent(path).replace(/\/+$/, "").split("/").filter(Boolean).pop().toLowerCase();
    } catch (_) {
      return decodeURIComponent(String(value || "")).replace(/\/+$/, "").split("/").filter(Boolean).pop().toLowerCase();
    }
  };
  const addText = (parent, tag, text, className) => {
    const el = document.createElement(tag);
    el.textContent = text == null ? "" : String(text);
    if (className) el.className = className;
    parent.appendChild(el);
    return el;
  };
  try {
    const response = await fetch("/data/products.json?v=20261213-2", { cache: "no-store" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const data = await response.json();
    const products = Array.isArray(data) ? data : (Array.isArray(data.products) ? data.products : []);
    const requested = slugOf(location.pathname);
    const product = products.find(item =>
      slugOf(item.slug) === requested || slugOf(item.product_url) === requested
    );
    if (!product) {
      host.textContent = "Produk tidak ditemukan di katalog. Silakan kembali ke daftar produk.";
      return;
    }

    document.title = (product.name || "Detail Produk") + " | TopSell";
    const wrap = document.createElement("div");
    wrap.className = "product-detail";
    const image = document.createElement("img");
    image.src = product.image || "";
    image.alt = product.name || "Foto produk";
    image.loading = "eager";
    const info = document.createElement("div");
    addText(info, "h1", product.name || "Detail Produk");
    addText(info, "p", "Rp" + Number(product.price || 0).toLocaleString("id-ID"), "price");
    addText(info, "p", product.description || "Produk resmi TopSell. Periksa informasi produk di bawah sebelum melakukan pembelian.");
    if (product.category) addText(info, "p", "Kategori: " + product.category);
    if (product.sku || product.original_id) addText(info, "p", "Kode produk: " + (product.sku || product.original_id));
    if (product.stock !== undefined) addText(info, "p", Number(product.stock) > 0 ? "Stok tersedia: " + product.stock : "Stok belum tersedia");

    const specsSection = document.createElement("section");
    specsSection.className = "product-specifications";
    addText(specsSection, "h2", "Spesifikasi Produk");
    const specs = product.specifications || product.specs || product.attributes || null;
    if (Array.isArray(specs) && specs.length) {
      const list = document.createElement("ul");
      specs.forEach(item => {
        if (item && typeof item === "object") {
          const key = item.name || item.label || item.key || "Informasi";
          const value = item.value || item.text || "";
          addText(list, "li", key + ": " + value);
        } else addText(list, "li", item);
      });
      specsSection.appendChild(list);
    } else if (specs && typeof specs === "object") {
      const table = document.createElement("div");
      Object.entries(specs).forEach(([key, value]) => {
        const row = document.createElement("p");
        row.textContent = key + ": " + (typeof value === "object" ? JSON.stringify(value) : String(value));
        table.appendChild(row);
      });
      specsSection.appendChild(table);
    } else {
      addText(specsSection, "p", "Spesifikasi teknis lengkap belum tersedia pada data katalog untuk produk ini.");
    }

    const button = document.createElement("button");
    button.className = "buy";
    button.textContent = "Tambah ke Keranjang";
    button.disabled = product.active === false || (product.stock !== undefined && Number(product.stock) === 0);
    button.addEventListener("click", () => {
      const key = "topsell_local_cart_v1";
      const cart = JSON.parse(localStorage.getItem(key) || "[]");
      const id = String(product.original_id || product.sku || requested);
      const found = cart.find(item => String(item.id) === id);
      if (found) found.qty = Number(found.qty || 0) + 1;
      else cart.push({ id, qty: 1 });
      localStorage.setItem(key, JSON.stringify(cart));
      location.href = "/cart/";
    });

    info.appendChild(specsSection);
    info.appendChild(button);
    wrap.append(image, info);
    host.replaceChildren(wrap);
  } catch (error) {
    host.textContent = "Produk belum dapat dimuat. Silakan coba muat ulang halaman.";
  }
})();
