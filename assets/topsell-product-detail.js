(async function () {
  const host = document.getElementById("product-detail");
  if (!host) return;
  try {
    const response = await fetch("/data/products.json", { cache: "no-store" });
    if (!response.ok) throw new Error("Katalog tidak dapat diakses");
    const data = await response.json();
    const products = Array.isArray(data) ? data : (Array.isArray(data.products) ? data.products : []);
    const normalize = value => {
      try {
        const pathname = new URL(String(value || ""), location.origin).pathname;
        return decodeURIComponent(pathname).replace(/\/+$/, "").split("/").filter(Boolean).pop() || "";
      } catch (_) {
        return decodeURIComponent(String(value || "")).replace(/\/+$/, "").split("/").filter(Boolean).pop() || "";
      }
    };
    const requestedSlug = normalize(location.pathname);
    const product = products.find(item =>
      normalize(item.slug) === requestedSlug ||
      normalize(item.product_url) === requestedSlug
    );
    if (!product) {
      host.textContent = "Produk tidak ditemukan atau sudah tidak tersedia.";
      return;
    }

    document.title = product.name + " | TopSell";
    const wrap = document.createElement("div");
    wrap.className = "product-detail";

    const img = document.createElement("img");
    img.src = product.image || "";
    img.alt = product.name || "Foto produk";

    const info = document.createElement("div");
    const heading = document.createElement("h1");
    heading.textContent = product.name || "Detail Produk";

    const price = document.createElement("p");
    price.className = "price";
    price.textContent = "Rp" + Number(product.price || 0).toLocaleString("id-ID");

    const description = document.createElement("p");
    description.textContent = product.description || "Produk resmi TopSell. Silakan tambahkan ke keranjang untuk melanjutkan.";

    const stock = document.createElement("p");
    stock.textContent = product.stock === undefined ? "" :
      Number(product.stock) > 0 ? "Stok tersedia: " + product.stock : "Stok belum tersedia";

    const button = document.createElement("button");
    button.className = "buy";
    button.textContent = "Tambah ke Keranjang";
    button.disabled = product.active === false || (product.stock !== undefined && Number(product.stock) === 0);
    button.addEventListener("click", () => {
      const key = "topsell_local_cart_v1";
      const cart = JSON.parse(localStorage.getItem(key) || "[]");
      const found = cart.find(item => String(item.id) === String(product.original_id));
      if (found) found.qty += 1;
      else cart.push({ id: String(product.original_id), qty: 1 });
      localStorage.setItem(key, JSON.stringify(cart));
      location.href = "/cart/";
    });

    info.append(heading, price, description, stock, button);
    wrap.append(img, info);
    host.replaceChildren(wrap);
  } catch (error) {
    host.textContent = "Produk belum dapat dimuat.";
  }
})();
