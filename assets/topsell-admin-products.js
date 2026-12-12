(function () {
  "use strict";
  const money = value => new Intl.NumberFormat("id-ID", {
    style: "currency", currency: "IDR", maximumFractionDigits: 0
  }).format(Number(value || 0));

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  async function loadAdminProducts() {
    const host = document.querySelector(".tcb-woo-shop");
    if (!host) return;

    try {
      const [productsResponse, settingsResponse] = await Promise.all([
        fetch("/data/products.json", { cache: "no-store" }),
        fetch("/data/site-settings.json", { cache: "no-store" }).catch(() => null)
      ]);
      if (!productsResponse.ok) return;
      const catalog = await productsResponse.json();
      const settings = settingsResponse && settingsResponse.ok
        ? await settingsResponse.json() : {};
      const products = Array.isArray(catalog.products) ? catalog.products : [];
      const activeProducts = products.filter(p =>
        p && p.active !== false && p.name && p.image
      );
      if (!activeProducts.length) return;

      const section = element("section", "topsell-admin-products");
      section.setAttribute("aria-label", "Produk tambahan dari Admin");
      const title = element("h2", "topsell-admin-products__title", "Produk Pilihan TopSell");
      section.appendChild(title);

      const list = element("ul", "products columns-5 topsell-admin-products__list");
      activeProducts.forEach(product => {
        const item = element("li", "post-wrapper product topsell-admin-product");
        const imageWrap = element("div", "woo-thumbnail-wrap");
        const image = document.createElement("img");
        image.loading = "lazy";
        image.alt = product.name;
        image.src = product.image;
        image.onerror = () => { imageWrap.hidden = true; };
        imageWrap.appendChild(image);
        item.appendChild(imageWrap);

        const name = element("h3", "woocommerce-loop-product__title", product.name);
        item.appendChild(name);
        if (product.category) item.appendChild(element("p", "topsell-admin-product__category", product.category));

        const price = element("p", "price");
        if (product.compare_at_price && Number(product.compare_at_price) > Number(product.price)) {
          const oldPrice = element("del", "", money(product.compare_at_price));
          price.appendChild(oldPrice);
        }
        price.appendChild(element("ins", "", money(product.price)));
        item.appendChild(price);

        const stock = Number(product.stock || 0);
        item.appendChild(element("p", "topsell-admin-product__stock",
          stock > 0 ? "Stok tersedia: " + stock : "Stok habis"));

        if (product.description) {
          item.appendChild(element("p", "topsell-admin-product__description", product.description));
        }

        const phone = String(settings.whatsapp || "").replace(/[^0-9]/g, "");
        if (phone) {
          const button = element("a", "button topsell-admin-product__button", "Tanya via WhatsApp");
          button.href = "https://wa.me/" + phone + "?text=" +
            encodeURIComponent("Halo TopSell, saya tertarik dengan " + product.name);
          button.target = "_blank";
          button.rel = "noopener noreferrer";
          item.appendChild(button);
        }
        list.appendChild(item);
      });

      section.appendChild(list);
      host.appendChild(section);
    } catch (error) {
      console.warn("TopSell: katalog Admin belum dapat dimuat.", error);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", loadAdminProducts, { once: true });
  } else {
    loadAdminProducts();
  }
})();