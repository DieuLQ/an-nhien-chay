/* An Nhiên Chay — Storefront interactivity */
(() => {
  const STORAGE_KEYS = {
    cart: 'an_nhien_cart_v1',
    wishlist: 'an_nhien_wishlist_v1',
  };

  const state = {
    category: 'all',
    diet: 'all',
    sort: 'featured',
    query: '',
    wishlistOnly: false,
    promoCode: null,
    cart: loadJSON(STORAGE_KEYS.cart, []),
    wishlist: loadJSON(STORAGE_KEYS.wishlist, []),
  };

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(state.cart));
      localStorage.setItem(STORAGE_KEYS.wishlist, JSON.stringify(state.wishlist));
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }

  const vnd = (n) => new Intl.NumberFormat('vi-VN').format(Math.round(n)) + 'đ';

  const normalizeText = (s) =>
    (s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd');

  const escapeHtml = (str) =>
    String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const $ = (sel, root = document) => root.querySelector(sel);

  function showToast(msg) {
    const region = $('#toast-region');
    if (!region) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    region.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 2400);
  }

  function getCategoryLabel(id) {
    return CATEGORIES.find((c) => c.id === id)?.label || '';
  }

  function getDietLabel(id) {
    return DIET_TAGS.find((d) => d.id === id)?.label || id;
  }

  /* ---------- Cart Helpers ---------- */
  function getCartItemQty(productId, variantLabel) {
    return state.cart
      .filter((i) => i.productId === productId && (!variantLabel || i.variant === variantLabel))
      .reduce((sum, i) => sum + i.qty, 0);
  }

  function getTotalCartCount() {
    return state.cart.reduce((sum, i) => sum + i.qty, 0);
  }

  function getCartPricing() {
    const subtotal = state.cart.reduce((sum, i) => sum + i.price * i.qty, 0);
    let discount = 0;
    let freeByPromo = false;

    if (state.promoCode && PROMO_CODES[state.promoCode]) {
      const rule = PROMO_CODES[state.promoCode];
      if (rule.type === 'percent') {
        discount = Math.round((subtotal * rule.value) / 100);
      } else if (rule.type === 'fixed') {
        discount = Math.min(rule.value, subtotal);
      } else if (rule.type === 'freeship') {
        freeByPromo = true;
      }
    }

    const afterDiscount = Math.max(0, subtotal - discount);
    const shipping = subtotal === 0 || subtotal >= FREE_SHIP_THRESHOLD || freeByPromo ? 0 : BASE_SHIPPING_FEE;
    return {
      subtotal,
      discount,
      shipping,
      total: afterDiscount + shipping,
      freeByPromo,
    };
  }

  function addToCart(productId, variantIndex = 0, qty = 1) {
    const p = PRODUCTS.find((item) => item.id === productId);
    if (!p) return;
    const variant = p.variants[variantIndex] || p.variants[0];
    const existing = state.cart.find(
      (i) => i.productId === p.id && i.variant === variant.label
    );
    if (existing) {
      existing.qty += qty;
    } else {
      state.cart.push({
        productId: p.id,
        name: p.name,
        image: p.image,
        variant: variant.label,
        price: variant.price,
        qty,
      });
    }
    saveState();
    renderProducts();
    renderCart();
    showToast(`Đã thêm “${p.name}” vào giỏ hàng`);
  }

  function updateCartQty(productId, variantLabel, delta) {
    const idx = state.cart.findIndex(
      (i) => i.productId === productId && i.variant === variantLabel
    );
    if (idx === -1) return;
    state.cart[idx].qty += delta;
    if (state.cart[idx].qty <= 0) {
      state.cart.splice(idx, 1);
    }
    saveState();
    renderProducts();
    renderCart();
  }

  function removeFromCart(productId, variantLabel) {
    state.cart = state.cart.filter(
      (i) => !(i.productId === productId && i.variant === variantLabel)
    );
    saveState();
    renderProducts();
    renderCart();
  }

  function toggleWishlist(productId) {
    const idx = state.wishlist.indexOf(productId);
    const p = PRODUCTS.find((x) => x.id === productId);
    if (idx === -1) {
      state.wishlist.push(productId);
      showToast(`Đã lưu “${p?.name || 'sản phẩm'}” vào yêu thích`);
    } else {
      state.wishlist.splice(idx, 1);
      showToast('Đã bỏ khỏi danh sách yêu thích');
    }
    saveState();
    renderHeaderBadges();
    renderProducts();
  }

  /* ---------- Filtering & Sorting ---------- */
  function getFilteredProducts() {
    const q = normalizeText(state.query.trim());
    const list = PRODUCTS.filter((p) => {
      if (state.wishlistOnly && !state.wishlist.includes(p.id)) return false;
      if (state.category !== 'all' && p.category !== state.category) return false;
      if (state.diet !== 'all' && !p.tags.includes(state.diet)) return false;
      if (q) {
        const hay = normalizeText(
          `${p.name} ${p.shortDesc} ${p.ingredients} ${getCategoryLabel(p.category)}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (state.sort === 'price-asc') {
      list.sort((a, b) => a.price - b.price);
    } else if (state.sort === 'price-desc') {
      list.sort((a, b) => b.price - a.price);
    } else if (state.sort === 'rating') {
      list.sort((a, b) => b.rating - a.rating || b.reviews - a.reviews);
    } else {
      list.sort((a, b) => b.popularity - a.popularity);
    }
    return list;
  }

  /* ---------- Rendering ---------- */
  function renderHeaderBadges() {
    const wlCount = $('#wishlist-count');
    const wlBtn = $('#wishlist-filter-btn');
    if (wlCount) {
      wlCount.textContent = state.wishlist.length;
      wlCount.hidden = state.wishlist.length === 0;
    }
    if (wlBtn) {
      wlBtn.classList.toggle('is-active', state.wishlistOnly);
    }
    const cartCount = $('#cart-count');
    if (cartCount) cartCount.textContent = getTotalCartCount();
  }

  function renderCategories() {
    const wrap = $('#category-tabs');
    if (!wrap) return;
    wrap.innerHTML = CATEGORIES.map((c) => {
      const count = c.id === 'all' ? PRODUCTS.length : PRODUCTS.filter((p) => p.category === c.id).length;
      const active = state.category === c.id ? 'is-active' : '';
      return `<button type="button" class="cat-tab ${active}" role="tab" aria-selected="${state.category === c.id}" data-category="${c.id}">
        ${escapeHtml(c.label)} <span class="cat-count">(${count})</span>
      </button>`;
    }).join('');
  }

  function renderDietChips() {
    const wrap = $('#diet-chips');
    if (!wrap) return;
    wrap.innerHTML = DIET_TAGS.map((d) => {
      const active = state.diet === d.id ? 'is-active' : '';
      return `<button type="button" class="diet-chip ${active}" data-diet="${d.id}">${escapeHtml(d.label)}</button>`;
    }).join('');
  }

  function renderProducts() {
    const grid = $('#product-grid');
    if (!grid) return;
    const list = getFilteredProducts();

    const rc = $('#result-count');
    if (rc) rc.textContent = `${list.length} sản phẩm`;

    const banner = $('#active-filter-banner');
    const bannerText = $('#active-filter-text');
    const hasActive =
      state.wishlistOnly ||
      state.category !== 'all' ||
      state.diet !== 'all' ||
      state.query.trim() !== '';

    if (banner && bannerText) {
      if (hasActive) {
        const parts = [];
        if (state.wishlistOnly) parts.push('Yêu thích');
        if (state.category !== 'all') parts.push(getCategoryLabel(state.category));
        if (state.diet !== 'all') parts.push(getDietLabel(state.diet));
        if (state.query.trim()) parts.push(`Từ khóa: “${state.query.trim()}”`);
        bannerText.textContent = `Đang lọc theo: ${parts.join(' · ')}`;
        banner.hidden = false;
      } else {
        banner.hidden = true;
      }
    }

    if (list.length === 0) {
      grid.innerHTML = `<div class="empty-state">
        <h3>Không tìm thấy sản phẩm phù hợp</h3>
        <p>Thử bỏ bớt bộ lọc hoặc tìm với từ khóa khác như “nấm”, “đậu hũ”, “chả lụa”.</p>
        <button type="button" class="btn btn-outline" id="empty-reset-btn">Xem tất cả sản phẩm</button>
      </div>`;
      $('#empty-reset-btn')?.addEventListener('click', resetFilters);
      return;
    }

    grid.innerHTML = list.map((p) => {
      const defaultVariant = p.variants[0];
      const qtyInCart = getCartItemQty(p.id, defaultVariant.label);
      const isFav = state.wishlist.includes(p.id);
      const badgeCls =
        p.badgeType === 'sale' ? 'is-sale' : p.badgeType === 'new' ? 'is-new' : '';

      const ctaHtml =
        qtyInCart > 0
          ? `<div class="card-qty-stepper" aria-label="Điều chỉnh số lượng ${escapeHtml(p.name)}">
               <button type="button" data-card-dec="${p.id}" data-variant="${escapeHtml(defaultVariant.label)}" aria-label="Giảm">−</button>
               <span>${qtyInCart} trong giỏ</span>
               <button type="button" data-card-inc="${p.id}" data-variant="${escapeHtml(defaultVariant.label)}" aria-label="Tăng">+</button>
             </div>`
          : `<button type="button" class="btn btn-primary btn-block" data-add-cart="${p.id}">Thêm vào giỏ</button>`;

      return `<article class="product-card">
        <div class="product-media" data-quick-view="${p.id}">
          <img src="${p.image}" alt="${escapeHtml(p.name)}" loading="lazy" />
          ${p.badge ? `<span class="product-badge ${badgeCls}">${escapeHtml(p.badge)}</span>` : ''}
          <button type="button" class="wishlist-btn ${isFav ? 'is-active' : ''}" data-wishlist="${p.id}" aria-label="${isFav ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'}">
            <svg viewBox="0 0 24 24" fill="${isFav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8"><path d="M12 20s-7.5-4.7-9.5-9A5.4 5.4 0 0 1 12 6.8 5.4 5.4 0 0 1 21.5 11c-2 4.3-9.5 9-9.5 9Z"/></svg>
          </button>
        </div>
        <div class="product-body">
          <div class="product-meta">
            <span>${escapeHtml(getCategoryLabel(p.category))}</span>
            <span class="product-rating"><span class="star">★</span> ${p.rating.toFixed(1)} (${p.reviews})</span>
          </div>
          <h3 class="product-title" data-quick-view="${p.id}">${escapeHtml(p.name)}</h3>
          <p class="product-desc">${escapeHtml(p.shortDesc)}</p>
          <div class="product-foot">
            <div class="product-price-row">
              <span class="price-now">${vnd(p.price)}</span>
              ${p.oldPrice ? `<span class="price-old">${vnd(p.oldPrice)}</span>` : ''}
              <span class="unit-label">${escapeHtml(p.unit)}</span>
            </div>
            ${ctaHtml}
          </div>
        </div>
      </article>`;
    }).join('');
  }

  function renderCart() {
    renderHeaderBadges();
    const container = $('#cart-items-container');
    const footer = $('#cart-footer');
    const progressText = $('#shipping-progress-text');
    const progressBar = $('#shipping-progress-bar');
    if (!container || !footer) return;

    const pricing = getCartPricing();
    const pct = Math.min(100, Math.round((pricing.subtotal / FREE_SHIP_THRESHOLD) * 100));
    if (progressBar) progressBar.style.width = `${pct}%`;
    if (progressText) {
      if (pricing.subtotal >= FREE_SHIP_THRESHOLD || pricing.freeByPromo) {
        progressText.innerHTML = 'Bạn đã được <strong>miễn phí giao hàng lạnh</strong> 🎉';
      } else {
        const remain = FREE_SHIP_THRESHOLD - pricing.subtotal;
        progressText.innerHTML = `Mua thêm <strong>${vnd(remain)}</strong> để được miễn phí giao hàng lạnh`;
      }
    }

    if (state.cart.length === 0) {
      container.innerHTML = `<div class="cart-empty">
        <p><strong>Giỏ hàng đang trống</strong></p>
        <p>Khám phá các món nấm kho tiêu, đậu hũ non hữu cơ hoặc combo bữa chay gia đình.</p>
        <button type="button" class="btn btn-outline btn-sm" id="cart-browse-btn">Tiếp tục chọn món</button>
      </div>`;
      footer.hidden = true;
      $('#cart-browse-btn')?.addEventListener('click', closeCart);
      return;
    }

    footer.hidden = false;
    container.innerHTML = state.cart.map((item) => `
      <div class="cart-item">
        <img src="${item.image}" alt="${escapeHtml(item.name)}" />
        <div class="cart-item-info">
          <div class="cart-item-top">
            <strong>${escapeHtml(item.name)}</strong>
            <button type="button" class="cart-remove-btn" data-remove-id="${item.productId}" data-remove-var="${escapeHtml(item.variant)}">Xóa</button>
          </div>
          <span class="cart-item-variant">${escapeHtml(item.variant)}</span>
          <div class="cart-item-bottom">
            <div class="mini-stepper">
              <button type="button" data-cart-dec="${item.productId}" data-cart-var="${escapeHtml(item.variant)}" aria-label="Giảm">−</button>
              <span>${item.qty}</span>
              <button type="button" data-cart-inc="${item.productId}" data-cart-var="${escapeHtml(item.variant)}" aria-label="Tăng">+</button>
            </div>
            <strong>${vnd(item.price * item.qty)}</strong>
          </div>
        </div>
      </div>
    `).join('');

    $('#cart-subtotal').textContent = vnd(pricing.subtotal);
    const discRow = $('#cart-discount-row');
    if (pricing.discount > 0) {
      discRow.hidden = false;
      $('#cart-discount').textContent = `-${vnd(pricing.discount)}`;
    } else {
      discRow.hidden = true;
    }
    $('#cart-shipping').textContent = pricing.shipping === 0 ? 'Miễn phí' : vnd(pricing.shipping);
    $('#cart-total').textContent = vnd(pricing.total);
  }

  /* ---------- Modals & Drawer ---------- */
  function openCart() {
    $('#cart-backdrop').hidden = false;
    $('#cart-drawer').hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeCart() {
    $('#cart-backdrop').hidden = true;
    $('#cart-drawer').hidden = true;
    document.body.style.overflow = '';
  }

  function openProductModal(productId) {
    const p = PRODUCTS.find((x) => x.id === productId);
    if (!p) return;
    let selectedIdx = 0;
    let qty = 1;

    const backdrop = $('#product-modal-backdrop');
    const content = $('#product-modal-content');

    function draw() {
      const v = p.variants[selectedIdx];
      content.innerHTML = `<div class="pm-grid">
        <img class="pm-img" src="${p.image}" alt="${escapeHtml(p.name)}" />
        <div class="pm-info">
          <span class="mini-label">${escapeHtml(getCategoryLabel(p.category))}</span>
          <h2 id="pm-title">${escapeHtml(p.name)}</h2>
          <div class="product-rating"><span class="star">★</span> ${p.rating.toFixed(1)} · ${p.reviews} đánh giá</div>
          <div class="pm-tags">
            ${p.tags.map((t) => `<span class="tag-pill">${escapeHtml(getDietLabel(t))}</span>`).join('')}
          </div>
          <p style="margin:0 0 14px;color:var(--text-muted);font-size:14px">${escapeHtml(p.shortDesc)}</p>
          <div class="product-price-row" style="margin-bottom:14px">
            <span class="price-now" style="font-size:24px">${vnd(v.price)}</span>
            ${v.oldPrice ? `<span class="price-old">${vnd(v.oldPrice)}</span>` : ''}
          </div>
          <div style="font-size:12.5px;font-weight:600;color:var(--text-muted)">Chọn quy cách</div>
          <div class="variant-group">
            ${p.variants.map((item, idx) => `
              <button type="button" class="variant-btn ${idx === selectedIdx ? 'is-active' : ''}" data-v-idx="${idx}">${escapeHtml(item.label)}</button>
            `).join('')}
          </div>
          <div style="display:flex;gap:12px;align-items:center">
            <div class="mini-stepper" style="height:42px">
              <button type="button" id="pm-dec" style="width:36px">−</button>
              <span style="min-width:34px">${qty}</span>
              <button type="button" id="pm-inc" style="width:36px">+</button>
            </div>
            <button type="button" class="btn btn-primary" style="flex:1" id="pm-add-btn">Thêm vào giỏ · ${vnd(v.price * qty)}</button>
          </div>
          <div class="pm-details-list">
            <div><strong>Thành phần:</strong> ${escapeHtml(p.ingredients)}</div>
            <div><strong>Xuất xứ:</strong> ${escapeHtml(p.origin)}</div>
            <div><strong>Bảo quản:</strong> ${escapeHtml(p.storage)}</div>
          </div>
        </div>
      </div>`;

      content.querySelectorAll('[data-v-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedIdx = Number(btn.dataset.vIdx);
          draw();
        });
      });
      $('#pm-dec')?.addEventListener('click', () => {
        qty = Math.max(1, qty - 1);
        draw();
      });
      $('#pm-inc')?.addEventListener('click', () => {
        qty += 1;
        draw();
      });
      $('#pm-add-btn')?.addEventListener('click', () => {
        addToCart(p.id, selectedIdx, qty);
        backdrop.hidden = true;
        document.body.style.overflow = '';
      });
    }

    draw();
    backdrop.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeProductModal() {
    $('#product-modal-backdrop').hidden = true;
    document.body.style.overflow = '';
  }

  function openCheckoutModal() {
    if (state.cart.length === 0) return;
    closeCart();
    const pricing = getCartPricing();
    const backdrop = $('#checkout-modal-backdrop');
    const content = $('#checkout-modal-content');

    content.innerHTML = `
      <h2 class="co-title" id="co-title">Hoàn tất đơn hàng</h2>
      <p class="co-sub">Đây là luồng đặt hàng demo — không phát sinh giao dịch thật.</p>
      <div class="co-summary-box">
        <strong>Tóm tắt (${getTotalCartCount()} sản phẩm):</strong>
        <div style="margin-top:6px;display:flex;justify-content:space-between">
          <span>Tạm tính</span><span>${vnd(pricing.subtotal)}</span>
        </div>
        ${pricing.discount > 0 ? `<div style="display:flex;justify-content:space-between;color:var(--success)"><span>Giảm giá (${escapeHtml(state.promoCode)})</span><span>-${vnd(pricing.discount)}</span></div>` : ''}
        <div style="display:flex;justify-content:space-between">
          <span>Phí giao lạnh</span><span>${pricing.shipping === 0 ? 'Miễn phí' : vnd(pricing.shipping)}</span>
        </div>
        <div style="display:flex;justify-content:space-between;font-weight:700;font-size:15px;color:var(--primary);margin-top:6px;padding-top:6px;border-top:1px solid var(--border)">
          <span>Tổng cộng</span><span>${vnd(pricing.total)}</span>
        </div>
      </div>
      <form id="checkout-form">
        <div class="form-grid">
          <label class="form-field">Họ và tên *
            <input type="text" required placeholder="Nguyễn Minh Anh" name="name" />
          </label>
          <label class="form-field">Số điện thoại *
            <input type="tel" required placeholder="0901 234 567" name="phone" />
          </label>
          <label class="form-field full">Địa chỉ giao hàng *
            <input type="text" required placeholder="Số nhà, đường, phường/xã, quận/huyện" name="address" />
          </label>
          <label class="form-field">Khung giờ giao
            <select name="slot">
              <option>Giao lạnh nhanh trong 2 giờ</option>
              <option>Sáng mai (8:00 – 11:00)</option>
              <option>Chiều mai (14:00 – 17:00)</option>
            </select>
          </label>
          <label class="form-field">Ghi chú bếp
            <input type="text" name="note" placeholder="VD: Không dùng hành boa rô" />
          </label>
        </div>
        <div style="font-size:13px;font-weight:600">Phương thức thanh toán</div>
        <div class="payment-options">
          <label class="pay-card"><input type="radio" name="pay" value="COD" checked /> Tiền mặt</label>
          <label class="pay-card"><input type="radio" name="pay" value="VietQR" /> VietQR</label>
          <label class="pay-card"><input type="radio" name="pay" value="MoMo" /> Ví MoMo</label>
        </div>
        <button type="submit" class="btn btn-primary btn-block">Xác nhận đặt hàng · ${vnd(pricing.total)}</button>
      </form>
    `;

    $('#checkout-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const orderId = 'ANC' + Math.floor(100000 + Math.random() * 900000);
      const customerName = String(fd.get('name') || 'Quý khách');
      const slot = String(fd.get('slot') || '');
      const pay = String(fd.get('pay') || 'COD');

      state.cart = [];
      state.promoCode = null;
      saveState();
      renderProducts();
      renderCart();

      content.innerHTML = `<div class="order-success">
        <div class="success-circle">✓</div>
        <h2 class="co-title">Đặt hàng demo thành công!</h2>
        <p style="color:var(--text-muted);margin:0 0 16px">Cảm ơn <strong>${escapeHtml(customerName)}</strong>. Mã đơn của bạn là <strong>#${orderId}</strong>.</p>
        <div class="co-summary-box" style="text-align:left">
          <div><strong>Khung giờ:</strong> ${escapeHtml(slot)}</div>
          <div><strong>Thanh toán:</strong> ${escapeHtml(pay)}</div>
          <div><strong>Tổng giá trị:</strong> ${vnd(pricing.total)}</div>
        </div>
        <button type="button" class="btn btn-primary" id="co-done-btn">Quay lại cửa hàng</button>
      </div>`;
      $('#co-done-btn')?.addEventListener('click', closeCheckoutModal);
    });

    backdrop.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeCheckoutModal() {
    $('#checkout-modal-backdrop').hidden = true;
    document.body.style.overflow = '';
  }

  function resetFilters() {
    state.category = 'all';
    state.diet = 'all';
    state.query = '';
    state.wishlistOnly = false;
    const s1 = $('#search-input');
    const s2 = $('#mobile-search-input');
    if (s1) s1.value = '';
    if (s2) s2.value = '';
    renderCategories();
    renderDietChips();
    renderHeaderBadges();
    renderProducts();
  }

  /* ---------- Event Delegation ---------- */
  function bindEvents() {
    // Promo code copy in announcement bar
    document.querySelectorAll('.promo-copy-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const code = btn.dataset.code;
        navigator.clipboard?.writeText(code).catch(() => {});
        state.promoCode = code;
        const input = $('#promo-input');
        if (input) input.value = code;
        renderCart();
        showToast(`Đã áp dụng mã ${code} vào giỏ hàng`);
      });
    });

    // Mobile drawer toggle
    const mobileBtn = $('#mobile-menu-btn');
    const mobileDrawer = $('#mobile-drawer');
    mobileBtn?.addEventListener('click', () => {
      const open = mobileDrawer.hidden;
      mobileDrawer.hidden = !open;
      mobileBtn.setAttribute('aria-expanded', String(open));
    });
    mobileDrawer?.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        mobileDrawer.hidden = true;
        mobileBtn.setAttribute('aria-expanded', 'false');
      });
    });

    // Search
    const handleSearch = (val) => {
      state.query = val;
      renderProducts();
    };
    $('#search-input')?.addEventListener('input', (e) => handleSearch(e.target.value));
    $('#mobile-search-input')?.addEventListener('input', (e) => handleSearch(e.target.value));

    // Wishlist nav filter
    $('#wishlist-filter-btn')?.addEventListener('click', () => {
      state.wishlistOnly = !state.wishlistOnly;
      renderHeaderBadges();
      renderProducts();
      document.getElementById('san-pham')?.scrollIntoView({ behavior: 'smooth' });
    });

    // Category tabs
    $('#category-tabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-category]');
      if (!btn) return;
      state.category = btn.dataset.category;
      state.wishlistOnly = false;
      renderCategories();
      renderHeaderBadges();
      renderProducts();
    });

    // Diet chips
    $('#diet-chips')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-diet]');
      if (!btn) return;
      state.diet = btn.dataset.diet;
      renderDietChips();
      renderProducts();
    });

    // Sort select
    $('#sort-select')?.addEventListener('change', (e) => {
      state.sort = e.target.value;
      renderProducts();
    });

    $('#clear-filters-btn')?.addEventListener('click', resetFilters);

    // Product grid & hero quick-view clicks
    document.body.addEventListener('click', (e) => {
      const qv = e.target.closest('[data-quick-view]');
      if (qv && !e.target.closest('[data-wishlist]') && !e.target.closest('[data-add-cart]')) {
        openProductModal(qv.dataset.quickView);
        return;
      }
      const addBtn = e.target.closest('[data-add-cart]');
      if (addBtn) {
        addToCart(addBtn.dataset.addCart, 0, 1);
        return;
      }
      const favBtn = e.target.closest('[data-wishlist]');
      if (favBtn) {
        toggleWishlist(favBtn.dataset.wishlist);
        return;
      }
      const cardInc = e.target.closest('[data-card-inc]');
      if (cardInc) {
        updateCartQty(cardInc.dataset.cardInc, cardInc.dataset.variant, 1);
        return;
      }
      const cardDec = e.target.closest('[data-card-dec]');
      if (cardDec) {
        updateCartQty(cardDec.dataset.cardDec, cardDec.dataset.variant, -1);
      }
    });

    // Combo CTA buttons
    $('#hero-combo-btn')?.addEventListener('click', () => {
      addToCart('combo-gia-dinh', 0, 1);
      openCart();
    });
    $('#add-combo-main-btn')?.addEventListener('click', () => {
      addToCart('combo-gia-dinh', 0, 1);
      openCart();
    });

    // Cart Drawer controls
    $('#cart-open-btn')?.addEventListener('click', openCart);
    $('#cart-close-btn')?.addEventListener('click', closeCart);
    $('#cart-backdrop')?.addEventListener('click', closeCart);

    $('#cart-items-container')?.addEventListener('click', (e) => {
      const inc = e.target.closest('[data-cart-inc]');
      if (inc) {
        updateCartQty(inc.dataset.cartInc, inc.dataset.cartVar, 1);
        return;
      }
      const dec = e.target.closest('[data-cart-dec]');
      if (dec) {
        updateCartQty(dec.dataset.cartDec, dec.dataset.cartVar, -1);
        return;
      }
      const rem = e.target.closest('[data-remove-id]');
      if (rem) {
        removeFromCart(rem.dataset.removeId, rem.dataset.removeVar);
      }
    });

    // Promo code form
    $('#promo-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('#promo-input');
      const status = $('#promo-status');
      const code = (input.value || '').trim().toUpperCase();
      if (!code) return;
      if (PROMO_CODES[code]) {
        state.promoCode = code;
        status.hidden = false;
        status.classList.remove('is-error');
        status.textContent = `Đã áp dụng ${code}: ${PROMO_CODES[code].label}`;
        renderCart();
      } else {
        status.hidden = false;
        status.classList.add('is-error');
        status.textContent = 'Mã chưa hợp lệ. Thử ANNHIEN15, FREESHIP hoặc NGAYRAM.';
      }
    });

    // Modals close
    $('#pm-close-btn')?.addEventListener('click', closeProductModal);
    $('#product-modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) closeProductModal();
    });

    $('#checkout-open-btn')?.addEventListener('click', openCheckoutModal);
    $('#co-close-btn')?.addEventListener('click', closeCheckoutModal);
    $('#checkout-modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) closeCheckoutModal();
    });

    // Newsletter
    $('#newsletter-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      e.target.reset();
      showToast('Đăng ký thành công! Mã ANNHIEN15 đã sẵn sàng.');
    });

    // Esc key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeCart();
        closeProductModal();
        closeCheckoutModal();
      }
    });
  }

  /* ---------- Init ---------- */
  renderCategories();
  renderDietChips();
  renderProducts();
  renderCart();
  bindEvents();
})();
