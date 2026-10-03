/**
 * IRAHNI DECORS — LUXURY CLIENT-SIDE CART SYSTEM
 * Zero Firebase Dependency / Pure Vanilla JS + LocalStorage Persistence
 * 
 * Features:
 * - Persistent storage across page reloads & navigation (localStorage)
 * - Size-specific product uniqueness (same size increments qty, different size creates new item)
 * - Real-time total and badge count calculations
 * - Interactive slide-out cart drawer with luxury glassmorphic styling
 * - Quantity increment/decrement, single item removal, and full cart clearance
 * - Subtle luxury toast notifications on cart events
 */

(function () {
  'use strict';

  const STORAGE_KEY = 'irahni_cart';
  const WHATSAPP_PHONE = '919087781312';

  // State
  let cart = [];

  /**
   * Load cart from localStorage
   */
  function loadCart() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      cart = stored ? JSON.parse(stored) : [];
      if (!Array.isArray(cart)) cart = [];
    } catch (e) {
      console.warn('Failed to load cart from localStorage:', e);
      cart = [];
    }
  }

  /**
   * Save cart to localStorage and broadcast change
   */
  function saveCart() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch (e) {
      console.warn('Failed to save cart to localStorage:', e);
    }
    updateCartUI();
    document.dispatchEvent(new CustomEvent('cartUpdated', { detail: { cart } }));
  }

  /**
   * Calculate totals: total items count and total price
   */
  function getCartTotals() {
    let totalCount = 0;
    let totalPrice = 0;

    cart.forEach(item => {
      const qty = Number(item.quantity) || 1;
      const price = Number(item.price) || 0;
      totalCount += qty;
      totalPrice += price * qty;
    });

    return { totalCount, totalPrice };
  }

  /**
   * Format Indian Rupee currency string
   */
  function formatCurrency(amount) {
    return `\u20B9${Number(amount || 0).toLocaleString('en-IN')}`;
  }

  /**
   * Escape HTML helper
   */
  function escapeHTML(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  /**
   * Add item to cart
   * @param {Object} item - { id, name, size, price, image }
   */
  function addToCart(item) {
    if (!item || !item.name) return;

    const id = item.id || ('prod_' + Date.now());
    const size = (item.size && String(item.size).trim()) || 'Standard';
    const key = `${id}:::${size}`;
    const price = Number(item.price) || 0;
    const name = String(item.name).trim();
    const image = item.image || 'hero.jpg';

    const existingIndex = cart.findIndex(i => i.key === key);

    if (existingIndex > -1) {
      // Increase quantity of same product with same size
      cart[existingIndex].quantity = (Number(cart[existingIndex].quantity) || 1) + 1;
      showToast(`Updated "${name}" (${size}) quantity to ${cart[existingIndex].quantity}`);
    } else {
      // Add as new cart item
      cart.push({
        id,
        key,
        name,
        size,
        price,
        image,
        quantity: 1
      });
      showToast(`Added "${name}" (${size}) to Cart`);
    }

    saveCart();
    animateCartBadge();
  }

  /**
   * Update quantity of a cart item
   * @param {string} key 
   * @param {number} newQty 
   */
  function updateQuantity(key, newQty) {
    const index = cart.findIndex(i => i.key === key);
    if (index === -1) return;

    if (newQty <= 0) {
      removeFromCart(key);
      return;
    }

    cart[index].quantity = Math.max(1, Math.floor(newQty));
    saveCart();
  }

  /**
   * Remove single item from cart
   * @param {string} key 
   */
  function removeFromCart(key) {
    const item = cart.find(i => i.key === key);
    const itemName = item ? item.name : 'Item';
    cart = cart.filter(i => i.key !== key);
    saveCart();
    showToast(`Removed "${itemName}" from Cart`);
  }

  /**
   * Clear all items in cart
   */
  function clearCart() {
    if (cart.length === 0) return;
    cart = [];
    saveCart();
    showToast('Cart cleared');
  }

  /**
   * Generates formatted WhatsApp order enquiry message
   * matching exact phase 2 specification
   */
  function buildWhatsAppCartMessage() {
    if (!cart || cart.length === 0) return '';

    const { totalCount, totalPrice } = getCartTotals();

    const itemsText = cart.map((item, idx) => {
      const unitPrice = Number(item.price) || 0;
      const qty = Number(item.quantity) || 1;
      const itemTotal = unitPrice * qty;

      return `${idx + 1}. ${item.name}
   Size: ${item.size}
   Quantity: ${qty}
   Unit Price: \u20B9${unitPrice.toLocaleString('en-IN')}
   Total: \u20B9${itemTotal.toLocaleString('en-IN')}`;
    }).join('\n\n');

    return `Hello, I would like to enquire/order the following products:

${itemsText}

--------------------------------
Total Items: ${totalCount}
Grand Total: \u20B9${totalPrice.toLocaleString('en-IN')}
--------------------------------

Please share the availability and further details.

Thank you.`;
  }

  /**
   * Opens WhatsApp with compiled cart order
   */
  function orderThroughWhatsApp() {
    if (!cart || cart.length === 0) {
      showToast('Your cart is empty');
      return;
    }

    const message = buildWhatsAppCartMessage();
    const url = `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  /**
   * Open the Cart Drawer
   */
  function openCart() {
    loadCart();
    const drawer = document.getElementById('cart-drawer');
    const backdrop = document.getElementById('cart-backdrop');
    if (!drawer) return;

    drawer.classList.add('is-open');
    if (backdrop) backdrop.classList.add('is-open');
    document.body.classList.add('cart-open');
    renderCartDrawerContent();
  }

  /**
   * Close the Cart Drawer
   */
  function closeCart() {
    const drawer = document.getElementById('cart-drawer');
    const backdrop = document.getElementById('cart-backdrop');
    if (!drawer) return;

    drawer.classList.remove('is-open');
    if (backdrop) backdrop.classList.remove('is-open');
    document.body.classList.remove('cart-open');
  }

  /**
   * Toggle the Cart Drawer
   */
  function toggleCart() {
    const drawer = document.getElementById('cart-drawer');
    if (drawer && drawer.classList.contains('is-open')) {
      closeCart();
    } else {
      openCart();
    }
  }

  /**
   * Micro-animation for navigation cart badge
   */
  function animateCartBadge() {
    const badges = document.querySelectorAll('.cart-count-badge, .mobile-cart-count');
    badges.forEach(badge => {
      badge.classList.remove('bump');
      // trigger reflow
      void badge.offsetWidth;
      badge.classList.add('bump');
    });
  }

  /**
   * Display toast notification
   */
  function showToast(message) {
    let toast = document.querySelector('.cart-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'cart-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.remove('visible');
    void toast.offsetWidth;
    toast.classList.add('visible');

    if (toast._timeout) clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => {
      toast.classList.remove('visible');
    }, 2400);
  }

  /**
   * Render badge counts across header and mobile nav
   */
  function updateCartUI() {
    loadCart();
    const { totalCount, totalPrice } = getCartTotals();

    // Update Badges
    const badgeElements = document.querySelectorAll('.cart-count-badge');
    badgeElements.forEach(badge => {
      badge.textContent = totalCount;
      badge.classList.toggle('has-items', totalCount > 0);
    });

    const mobileCountElements = document.querySelectorAll('.mobile-cart-count');
    mobileCountElements.forEach(el => {
      el.textContent = totalCount;
    });

    // Update Drawer if open
    renderCartDrawerContent();
  }

  /**
   * Render inside of Cart Drawer
   */
  function renderCartDrawerContent() {
    loadCart();
    const itemsContainer = document.getElementById('cart-items-list');
    const totalCountEl = document.getElementById('cart-header-count');
    const totalPriceEl = document.getElementById('cart-total-price');
    const emptyStateEl = document.getElementById('cart-empty-state');
    const footerEl = document.getElementById('cart-drawer-footer');

    const { totalCount, totalPrice } = getCartTotals();

    if (totalCountEl) {
      totalCountEl.textContent = `(${totalCount} ${totalCount === 1 ? 'item' : 'items'})`;
    }

    if (totalPriceEl) {
      totalPriceEl.textContent = formatCurrency(totalPrice);
    }

    if (cart.length === 0) {
      if (emptyStateEl) {
        emptyStateEl.style.display = 'flex';
        emptyStateEl.removeAttribute('hidden');
      }
      if (itemsContainer) {
        itemsContainer.innerHTML = '';
        itemsContainer.style.display = 'none';
      }
      if (footerEl) {
        footerEl.style.display = 'none';
        footerEl.setAttribute('hidden', '');
      }
      return;
    }

    if (emptyStateEl) {
      emptyStateEl.style.display = 'none';
      emptyStateEl.setAttribute('hidden', '');
    }
    if (itemsContainer) {
      itemsContainer.style.display = 'flex';
    }
    if (footerEl) {
      footerEl.style.display = 'flex';
      footerEl.removeAttribute('hidden');
    }

    if (!itemsContainer) return;

    itemsContainer.innerHTML = cart.map(item => {
      const itemSubtotal = (Number(item.price) || 0) * (Number(item.quantity) || 1);
      const safeKey = escapeHTML(item.key);

      return `
        <article class="cart-item" data-key="${safeKey}">
          <div class="cart-item-thumb">
            <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.name)}" onerror="this.src='hero.jpg'" loading="lazy">
          </div>
          <div class="cart-item-details">
            <div class="cart-item-header">
              <h4 class="cart-item-title">${escapeHTML(item.name)}</h4>
              <button type="button" class="btn-cart-remove" data-action="remove" data-key="${safeKey}" aria-label="Remove ${escapeHTML(item.name)} from cart" title="Remove item">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>

            <div class="cart-item-specs">
              <span class="cart-item-size-badge">Size: <strong>${escapeHTML(item.size)}</strong></span>
              <span class="cart-item-unit-price">${formatCurrency(item.price)} each</span>
            </div>

            <div class="cart-item-bottom">
              <div class="cart-item-qty-control" role="group" aria-label="Quantity for ${escapeHTML(item.name)}">
                <button type="button" class="btn-qty btn-qty-minus" data-action="decrement" data-key="${safeKey}" aria-label="Decrease quantity">
                  &minus;
                </button>
                <span class="cart-item-qty-value">${item.quantity}</span>
                <button type="button" class="btn-qty btn-qty-plus" data-action="increment" data-key="${safeKey}" aria-label="Increase quantity">
                  &#43;
                </button>
              </div>

              <div class="cart-item-subtotal">
                <span class="cart-subtotal-label">Total:</span>
                <span class="cart-subtotal-val">${formatCurrency(itemSubtotal)}</span>
              </div>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  /**
   * Set up drawer DOM event listeners
   */
  function initCartEvents() {
    // Nav Cart Button Toggle
    document.addEventListener('click', (e) => {
      const toggleBtn = e.target.closest('#btn-cart-toggle, .btn-cart-nav, #mobile-nav-cart-link');
      if (toggleBtn) {
        e.preventDefault();
        // If mobile nav drawer is open, close it first
        const mainNav = document.querySelector('.main-nav');
        const mobileToggle = document.querySelector('.mobile-toggle');
        if (mainNav && mainNav.classList.contains('is-open')) {
          mainNav.classList.remove('is-open');
          if (mobileToggle) mobileToggle.classList.remove('active');
          document.body.style.overflow = '';
        }
        openCart();
      }

      // Close Button
      if (e.target.closest('#btn-close-cart, .btn-close-cart')) {
        closeCart();
      }

      // Backdrop click
      if (e.target.id === 'cart-backdrop' || e.target.classList.contains('cart-backdrop')) {
        closeCart();
      }

      // Quantity controls & Remove inside Cart
      const actionBtn = e.target.closest('[data-action]');
      if (actionBtn && actionBtn.closest('#cart-drawer')) {
        const action = actionBtn.dataset.action;
        const key = actionBtn.dataset.key;
        if (!key) return;

        const currentItem = cart.find(i => i.key === key);
        if (!currentItem) return;

        if (action === 'increment') {
          updateQuantity(key, currentItem.quantity + 1);
        } else if (action === 'decrement') {
          updateQuantity(key, currentItem.quantity - 1);
        } else if (action === 'remove') {
          removeFromCart(key);
        }
      }

      // Order Through WhatsApp Button
      if (e.target.closest('#btn-cart-whatsapp, .btn-cart-whatsapp')) {
        e.preventDefault();
        orderThroughWhatsApp();
      }

      // Clear Cart Button
      if (e.target.closest('#btn-clear-cart')) {
        clearCart();
      }

      // Continue Shopping Button (Empty State)
      if (e.target.closest('#btn-cart-continue-shopping')) {
        closeCart();
      }
    });

    // Escape Key to Close Cart
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const drawer = document.getElementById('cart-drawer');
        if (drawer && drawer.classList.contains('is-open')) {
          closeCart();
        }
      }
    });
  }

  // Initialization
  loadCart();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initCartEvents();
      updateCartUI();
    });
  } else {
    initCartEvents();
    updateCartUI();
  }

  // Public API attached to window
  window.IrahniCart = {
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    openCart,
    closeCart,
    toggleCart,
    getCart: () => [...cart],
    getTotals: getCartTotals,
    buildWhatsAppCartMessage,
    orderThroughWhatsApp
  };

})();
