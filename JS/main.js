const CART_KEY = "ustepup_cart";
const DEFAULT_CART_IMAGE = "../IMG/store.jpg";
const IMAGE_REPLACEMENTS = [
  "../IMG/shoes1.jpg",
  "../IMG/shoes2.webp",
  "../IMG/shoes3.jpg",
  "../IMG/shoes4.jpg",
  "../IMG/shoes5.webp",
  "../IMG/shoes6.jpg",
];

const formatMoney = (value) => {
  const number = Number(value || 0);
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(number);
};

const getProducts = () => window.USTEPUP_PRODUCTS || [];

const findProductById = (id) => getProducts().find((item) => item.id === id);

const stripDiacritics = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d");

const normalizeText = (value) =>
  stripDiacritics(value)
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const getActiveSize = (card) => {
  if (!card) return "";
  const activeButton = card.querySelector("[data-size-option].active");
  return activeButton?.textContent?.trim() || card.dataset.selectedSize || "";
};

const getActiveColor = (card) => {
  if (!card) return "";
  const activeButton = card.querySelector("[data-color-option].active");
  return activeButton?.textContent?.trim() || card.dataset.selectedColor || "";
};

const getCartItemKey = (item) => `${item.id}::${item.size || ""}`;

const getProductIdFromUrl = () => {
  const params = new URLSearchParams(window.location.search);
  return params.get("id");
};

const resolveImagePath = (value, fallback) => {
  const trimmed = String(value || "").trim();
  if (!trimmed) return fallback;
  const legacyMatch = trimmed.match(/shoe-(\d)\.svg$/);
  if (legacyMatch)
    return IMAGE_REPLACEMENTS[Number(legacyMatch[1]) - 1] || fallback;
  return trimmed;
};

const getCartImageSources = (item) => {
  const product = findProductById(item?.id);
  const fallback =
    product?.placeholder || product?.images?.[0] || DEFAULT_CART_IMAGE;
  const src = resolveImagePath(item?.image, fallback);
  return { src, fallback };
};

const normalizeCartItems = (items) => {
  let changed = false;
  const normalized = items.map((item) => {
    const { src } = getCartImageSources(item);
    if (src !== item.image) {
      changed = true;
      return { ...item, image: src };
    }
    return item;
  });

  if (changed) {
    saveCart(normalized);
  }

  return normalized;
};

const loadCart = () => {
  try {
    const items = JSON.parse(localStorage.getItem(CART_KEY)) || [];
    return normalizeCartItems(items);
  } catch (err) {
    return [];
  }
};

const saveCart = (items) => {
  localStorage.setItem(CART_KEY, JSON.stringify(items));
};

const updateCartBadge = () => {
  const badge = document.querySelector("[data-cart-count]");
  if (!badge) return;
  const items = loadCart();
  const total = items.reduce((sum, item) => sum + item.qty, 0);
  badge.textContent = total;
};

const addToCart = (payload) => {
  const items = loadCart();
  const existing = items.find(
    (item) => getCartItemKey(item) === getCartItemKey(payload),
  );
  if (existing) {
    existing.qty += 1;
  } else {
    items.push({ ...payload, qty: 1 });
  }
  saveCart(items);
  updateCartBadge();
};

const bindAddToCart = () => {
  document.querySelectorAll("[data-add-to-cart]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const card = button.closest("[data-product]");
      if (!card) return;
      const payload = {
        id: card.dataset.id,
        name: card.dataset.name,
        price: Number(card.dataset.price),
        image: card.dataset.image,
        size: getActiveSize(card),
        color: getActiveColor(card),
      };
      addToCart(payload);
      button.textContent = "Đã thêm";
      setTimeout(() => {
        button.textContent = "Thêm vào giỏ";
      }, 800);
    });
  });
};

const bindProductCards = () => {
  document.querySelectorAll("[data-product-card]").forEach((card) => {
    card.addEventListener("click", () => {
      const id = card.dataset.id;
      if (!id) return;
      window.location.href = `product.html?id=${id}`;
    });
  });
};

const bindProductFilters = () => {
  const $ = window.jQuery;
  const searchInput = document.querySelector("[data-filter-search]");
  const categorySelect = document.querySelector("[data-filter-category]");
  const minInput = document.querySelector("[data-filter-min]");
  const maxInput = document.querySelector("[data-filter-max]");
  const resetButton = document.querySelector("[data-filter-reset]");
  const sizeButtons = document.querySelectorAll(
    "[data-filter-size] [data-size]",
  );
  const colorButtons = document.querySelectorAll(
    "[data-filter-color] [data-color]",
  );
  const cards = document.querySelectorAll(
    "[data-products-grid] [data-product-card]",
  );

  if (
    !searchInput &&
    !categorySelect &&
    !minInput &&
    !maxInput &&
    !resetButton &&
    !cards.length
  )
    return;

  const state = {
    search: "",
    category: "",
    size: "",
    color: "",
    minPrice: "",
    maxPrice: "",
  };

  const onEvent = (element, type, handler) => {
    if (!element) return;
    if ($) {
      $(element).on(type, handler);
    } else {
      element.addEventListener(type, handler);
    }
  };

  const getCardData = (card) => {
    const price = Number(card.dataset.price || 0);
    return {
      name: normalizeText(card.dataset.name),
      tags: normalizeText(card.dataset.tags),
      category: normalizeText(card.dataset.category),
      sizes: normalizeText(card.dataset.sizes),
      colors: normalizeText(card.dataset.colors),
      price: Number.isFinite(price) ? price : 0,
    };
  };

  const applyFilters = () => {
    cards.forEach((card) => {
      const { name, tags, category, sizes, colors, price } =
        getCardData(card);

      const matchesSearch =
        !state.search ||
        name.includes(state.search) ||
        tags.includes(state.search) ||
        category.includes(state.search);
      const matchesCategory =
        !state.category || normalizeText(state.category) === category;
      const matchesSize =
        !state.size || sizes.includes(normalizeText(state.size));
      const matchesColor =
        !state.color || colors.includes(normalizeText(state.color));
      const matchesMin = !state.minPrice || price >= Number(state.minPrice);
      const matchesMax = !state.maxPrice || price <= Number(state.maxPrice);

      card.classList.toggle(
        "d-none",
        !(
          matchesSearch &&
          matchesCategory &&
          matchesSize &&
          matchesColor &&
          matchesMin &&
          matchesMax
        ),
      );
    });
  };

  onEvent(searchInput, "input", (event) => {
    state.search = normalizeText(event.target.value);
    applyFilters();
  });

  onEvent(categorySelect, "change", (event) => {
    state.category = event.target.value;
    applyFilters();
  });

  onEvent(minInput, "input", (event) => {
    state.minPrice = event.target.value;
    applyFilters();
  });

  onEvent(maxInput, "input", (event) => {
    state.maxPrice = event.target.value;
    applyFilters();
  });

  sizeButtons.forEach((button) => {
    onEvent(button, "click", () => {
      const nextSize = button.dataset.size || "";
      state.size = state.size === nextSize ? "" : nextSize;
      sizeButtons.forEach((item) => item.classList.remove("active"));
      if (state.size) button.classList.add("active");
      applyFilters();
    });
  });

  colorButtons.forEach((button) => {
    onEvent(button, "click", () => {
      const nextColor = button.dataset.color || "";
      state.color = state.color === nextColor ? "" : nextColor;
      colorButtons.forEach((item) => item.classList.remove("active"));
      if (state.color) button.classList.add("active");
      applyFilters();
    });
  });

  onEvent(resetButton, "click", () => {
    state.search = "";
    state.category = "";
    state.size = "";
    state.color = "";
    state.minPrice = "";
    state.maxPrice = "";

    if (searchInput) searchInput.value = "";
    if (categorySelect) categorySelect.value = "";
    if (minInput) minInput.value = "";
    if (maxInput) maxInput.value = "";
    sizeButtons.forEach((item) => item.classList.remove("active"));
    colorButtons.forEach((item) => item.classList.remove("active"));
    applyFilters();
    if ($) {
      $("html, body").animate({ scrollTop: 0 }, 200);
    }
  });

  if ($ && searchInput) {
    $(searchInput).on("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        searchInput.value = "";
        state.search = "";
        applyFilters();
      }
    });
  }

  applyFilters();
};

const setSelectedOption = (buttons, value) => {
  buttons.forEach((button) => {
    button.classList.toggle("active", button.textContent.trim() === value);
  });
};

const bindProductOptions = (detailRoot) => {
  const sizeButtons = detailRoot.querySelectorAll("[data-size-option]");
  sizeButtons.forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      sizeButtons.forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      detailRoot.dataset.selectedSize = button.textContent.trim();
    });
  });

  const colorButtons = detailRoot.querySelectorAll("[data-color-option]");
  colorButtons.forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      colorButtons.forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      detailRoot.dataset.selectedColor = button.textContent.trim();
    });
  });
};

const renderProductDetail = () => {
  const detailRoot = document.querySelector("[data-product-detail]");
  if (!detailRoot) return;

  const fallback = getProducts()[0];
  const product = findProductById(getProductIdFromUrl()) || fallback;
  if (!product) return;

  const name = detailRoot.querySelector("[data-product-name]");
  const subtitle = detailRoot.querySelector("[data-product-subtitle]");
  const desc = detailRoot.querySelector("[data-product-desc]");
  const price = detailRoot.querySelector("[data-product-price]");
  const oldPrice = detailRoot.querySelector("[data-product-old]");
  const stock = detailRoot.querySelector("[data-product-stock]");
  const views = detailRoot.querySelector("[data-product-views]");
  const category = detailRoot.querySelector("[data-product-category]");
  const features = detailRoot.querySelector("[data-product-features]");
  const sizes = detailRoot.querySelector("[data-product-sizes]");
  const colors = detailRoot.querySelector("[data-product-colors]");
  const carouselInner = document.querySelector("[data-carousel-inner]");
  const carouselIndicators = document.querySelector(
    "[data-carousel-indicators]",
  );

  if (name) name.textContent = product.name;
  if (subtitle) subtitle.textContent = product.subtitle;
  if (desc) desc.textContent = product.description;
  if (price) price.textContent = formatMoney(product.price);
  if (oldPrice) oldPrice.textContent = formatMoney(product.oldPrice);
  if (stock) stock.textContent = `Chỉ còn ${product.stock} đôi trong kho`;
  if (views) views.textContent = `${product.views} người đang xem`;
  if (category) category.textContent = product.category;

  if (features) {
    features.innerHTML = "";
    product.features.forEach((item) => {
      const li = document.createElement("li");
      li.textContent = item;
      features.appendChild(li);
    });
  }

  if (sizes) {
    sizes.innerHTML = "";
    product.sizes.forEach((size) => {
      const btn = document.createElement("button");
      btn.className = "btn btn-outline-dark btn-sm";
      btn.type = "button";
      btn.textContent = size;
      btn.dataset.sizeOption = "true";
      sizes.appendChild(btn);
    });
  }

  if (colors) {
    colors.innerHTML = "";
    product.colors.forEach((color) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-outline-dark btn-sm";
      btn.textContent = color;
      btn.dataset.colorOption = "true";
      colors.appendChild(btn);
    });
  }

  const sizeButtons = detailRoot.querySelectorAll("[data-size-option]");
  const colorButtons = detailRoot.querySelectorAll("[data-color-option]");

  if (sizeButtons.length) {
    const preferredSize = product.sizes[0] || "";
    detailRoot.dataset.selectedSize = preferredSize;
    if (preferredSize) {
      setSelectedOption(sizeButtons, preferredSize);
    }
  }

  if (colorButtons.length) {
    const preferredColor = product.colors[0] || "";
    detailRoot.dataset.selectedColor = preferredColor;
    if (preferredColor) {
      setSelectedOption(colorButtons, preferredColor);
    }
  }

  if (carouselInner && carouselIndicators) {
    carouselInner.innerHTML = "";
    carouselIndicators.innerHTML = "";
    const images = product.images.length
      ? product.images
      : [product.placeholder];

    images.forEach((src, index) => {
      const item = document.createElement("div");
      item.className = `carousel-item${index === 0 ? " active" : ""}`;
      item.innerHTML = `<img src="${src}" class="d-block w-100" alt="${product.name}" />`;
      carouselInner.appendChild(item);

      const indicator = document.createElement("button");
      indicator.type = "button";
      indicator.dataset.bsTarget = "#productCarousel";
      indicator.dataset.bsSlideTo = index;
      indicator.className = index === 0 ? "active" : "";
      indicator.innerHTML = `<img src="${src}" alt="${product.name} thumb" />`;
      carouselIndicators.appendChild(indicator);
    });
  }

  detailRoot.dataset.id = product.id;
  detailRoot.dataset.name = product.name;
  detailRoot.dataset.price = product.price;
  detailRoot.dataset.image = product.images[0] || product.placeholder;

  bindProductOptions(detailRoot);
};

const renderCart = () => {
  const tableBody = document.querySelector("[data-cart-body]");
  const summary = document.querySelector("[data-cart-summary]");
  if (!tableBody || !summary) return;

  const items = loadCart();
  tableBody.innerHTML = "";

  if (!items.length) {
    tableBody.innerHTML = `<tr><td colspan="5">Giỏ hàng trống.</td></tr>`;
    summary.textContent = formatMoney(0);
    return;
  }

  let total = 0;
  items.forEach((item) => {
    const line = item.price * item.qty;
    total += line;
    const cartKey = getCartItemKey(item);
    const { src, fallback } = getCartImageSources(item);
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>
        <img src="${src}" data-fallback="${fallback}" alt="${item.name}" width="60" height="60" class="me-2 rounded cart-thumb" loading="lazy" />
        ${item.name}
        ${item.size ? `<div class="small text-muted">Size: ${item.size}</div>` : ""}
      </td>
      <td>${formatMoney(item.price)}</td>
      <td>
        <input type="number" min="1" value="${item.qty}" data-qty="${cartKey}" class="form-control form-control-sm" style="width:80px" />
      </td>
      <td>${formatMoney(line)}</td>
      <td><button class="btn btn-sm btn-outline-dark" data-remove="${cartKey}">Xóa</button></td>
    `;
    tableBody.appendChild(row);
  });

  summary.textContent = formatMoney(total);

  tableBody.querySelectorAll("img[data-fallback]").forEach((img) => {
    img.addEventListener(
      "error",
      () => {
        const fallback = img.dataset.fallback;
        if (fallback) {
          img.src = fallback;
          img.removeAttribute("data-fallback");
        }
      },
      { once: true },
    );
  });

  tableBody.querySelectorAll("[data-qty]").forEach((input) => {
    input.addEventListener("change", (event) => {
      const next = loadCart();
      const target = next.find(
        (item) => getCartItemKey(item) === event.target.dataset.qty,
      );
      if (!target) return;
      target.qty = Math.max(1, Number(event.target.value || 1));
      saveCart(next);
      renderCart();
      updateCartBadge();
    });
  });

  tableBody.querySelectorAll("[data-remove]").forEach((button) => {
    button.addEventListener("click", () => {
      const next = loadCart().filter(
        (item) => getCartItemKey(item) !== button.dataset.remove,
      );
      saveCart(next);
      renderCart();
      updateCartBadge();
    });
  });
};

const renderCheckout = () => {
  const summary = document.querySelector("[data-checkout-summary]");
  if (!summary) return;
  const items = loadCart();
  summary.innerHTML = "";

  if (!items.length) {
    summary.innerHTML = "<p>Giỏ hàng trống.</p>";
    return;
  }

  let total = 0;
  items.forEach((item) => {
    const line = item.price * item.qty;
    total += line;
    const row = document.createElement("div");
    row.className = "d-flex justify-content-between mb-2 gap-3";
    row.innerHTML = `<span>${item.name}${item.size ? ` <span class="small text-muted">(${item.size})</span>` : ""} x${item.qty}</span><span>${formatMoney(line)}</span>`;
    summary.appendChild(row);
  });

  const totalRow = document.createElement("div");
  totalRow.className = "d-flex justify-content-between fw-bold mt-3";
  totalRow.innerHTML = `<span>Tổng cộng</span><span>${formatMoney(total)}</span>`;
  summary.appendChild(totalRow);
};

const setActiveNav = () => {
  const page = document.body.dataset.page;
  if (!page) return;
  const link = document.querySelector(`[data-nav="${page}"]`);
  if (link) link.classList.add("active");
};

document.addEventListener("DOMContentLoaded", () => {
  updateCartBadge();
  bindAddToCart();
  bindProductCards();
  bindProductFilters();
  renderProductDetail();
  renderCart();
  renderCheckout();
  setActiveNav();
});
