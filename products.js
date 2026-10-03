/**
 * IRAHNI DECORS — FIRESTORE DYNAMIC PRODUCT LOADER
 * Fetches product catalog from Firestore database and renders into DOM.
 * Fallback to static sample collection if database is unconfigured.
 */

import { db, collection, getDocs, onSnapshot, addDoc } from './firebase.js';

// Fallback Sample Products (Curated catalog for immediate offline / pre-configured display)
const fallbackProducts = [
  {
    id: "propeller-vintage-blade",
    name: "Aircraft Propeller",
    category: "propeller",
    imageUrl: "hero_propeller.png",
    description: "Authentic vintage decommissioned aircraft propeller blade restored with hand-polished mirror finish and solid walnut base.",
    sizes: ["4 Feet", "4.5 Feet", "5 Feet", "5.5 Feet", "6 Feet"],
    prices: {
      "4 Feet": 16000,
      "4.5 Feet": 16000,
      "5 Feet": 29999,
      "5.5 Feet": 29999,
      "6 Feet": 34999
    },
    badge: "Limited Edition"
  },
  {
    id: "lamp-walnut-artisan",
    name: "Handmade Wooden Lamp",
    category: "lamp",
    imageUrl: "hero_lamp.png",
    description: "Bespoke handcrafted architectural table lamp sculpted from solid black walnut with warm 2700K ambient museum LED glow.",
    sizes: ["Small", "Medium", "Large"],
    prices: {
      "Small": 8999,
      "Medium": 11999,
      "Large": 14999
    },
    badge: "Artisan Handcrafted"
  },
  {
    id: "propeller-radial-sculpture",
    name: "Radial Aero Sculpture",
    category: "propeller",
    imageUrl: "hero.jpg",
    description: "Rare historical alloy propeller blade mounted on CNC-machined pedestal with integrated warm touch-dimmable light.",
    sizes: ["4 Feet", "4.5 Feet", "5 Feet", "5.5 Feet", "6 Feet"],
    prices: {
      "4 Feet": 18500,
      "4.5 Feet": 18500,
      "5 Feet": 32000,
      "5.5 Feet": 32000,
      "6 Feet": 36500
    },
    badge: "Numbered Edition"
  }
];

let allProducts = [];
let currentFilter = 'all';

// Gallery State
const galleryData = new WeakMap();   // .gallery-stage DOM node → images[]
const productGalleryMap = new Map(); // productId (string) → images[]
let galleriesInitialized = false;
let zoomActiveStage = null;          // the .gallery-stage currently open in zoom

// Initialize Product Fetching on DOM Load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}

function updateFilterButtonsUI() {
  const buttons = document.querySelectorAll('.filter-btn');
  buttons.forEach(btn => {
    if (btn.dataset.filter === currentFilter) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
}

function initApp() {
  const savedCategory = sessionStorage.getItem('irahni_category');
  if (savedCategory === 'lamp' || savedCategory === 'propeller' || savedCategory === 'custom') {
    currentFilter = savedCategory;
  }
  updateFilterButtonsUI();
  fetchProductsFromFirestore();
  fetchReviewsFromFirestore();
  initFilterButtons();
  updateGeneralContactLinks();
  initCustomDesignForm();
  initReviewSubmissionForm();
}

// Listen for dynamic category switcher events
document.addEventListener('categoryFilterChanged', () => {
  const savedCategory = sessionStorage.getItem('irahni_category');
  currentFilter = savedCategory || 'all';

  sessionStorage.removeItem('irahni_selected_product_name');
  sessionStorage.removeItem('irahni_selected_product_size');
  sessionStorage.removeItem('irahni_selected_product_category');

  updateFilterButtonsUI();
  filterAndRender();
  updateGeneralContactLinks();
});

function getProductCategory(p) {
  if (p.category) {
    const cat = p.category.toLowerCase().trim();
    if (cat === 'custom' || cat === 'custom projects' || cat === 'custom project' || cat === 'unique editions') return 'custom';
    if (cat === 'propeller' || cat === 'aircraft propeller' || cat === 'aircraft propellers') return 'propeller';
    if (cat === 'lamp' || cat === 'handmade lamp' || cat === 'handmade lamps') return 'lamp';
    return cat;
  }
  const img  = (p.imageUrl   || '').toLowerCase();
  const name = (p.name       || '').toLowerCase();
  const desc = (p.description|| '').toLowerCase();
  if (name.includes('custom') || desc.includes('custom')) {
    return 'custom';
  }
  if (img.includes('propeller') || name.includes('propeller') || desc.includes('propeller')) {
    return 'propeller';
  }
  return 'lamp';
}

/**
 * Returns an ordered image gallery array for a product.
 * Falls back to repeating the product's single imageUrl with standard view labels.
 */
function getGalleryImages(p) {
  if (p.images && Array.isArray(p.images) && p.images.length > 0) {
    return p.images;
  }
  const base = p.imageUrl || 'hero.jpg';
  return [
    { url: base, label: 'Front View' },
    { url: base, label: 'Back View' },
    { url: base, label: 'Side View' },
    { url: base, label: 'Top View' },
    { url: base, label: 'Detail View' }
  ];
}

function filterAndRender() {
  const container = document.querySelector('.product-grid');
  if (!container) return;

  let filtered = allProducts.filter(p => !p.hidden);
  if (currentFilter !== 'all') {
    filtered = filtered.filter(p => getProductCategory(p) === currentFilter);
  }
  renderProducts(filtered, container);
}

function initFilterButtons() {
  const buttons = document.querySelectorAll('.filter-btn');
  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      const newFilter = btn.dataset.filter;
      if (newFilter === currentFilter) return;
      currentFilter = newFilter;

      if (currentFilter === 'lamp' || currentFilter === 'propeller' || currentFilter === 'custom') {
        sessionStorage.setItem('irahni_category', currentFilter);
        document.body.classList.remove('filter-lamp', 'filter-propeller', 'filter-custom');
        document.body.classList.add('filter-' + currentFilter);
        history.pushState({ view: 'collection', category: currentFilter }, '', window.location.pathname + `?category=${currentFilter}`);
      } else {
        sessionStorage.removeItem('irahni_category');
        document.body.classList.remove('filter-lamp', 'filter-propeller', 'filter-custom');
        history.pushState({ view: 'collection', category: 'all' }, '', window.location.pathname);
      }
      updateFilterButtonsUI();
      filterAndRender();
      updateGeneralContactLinks();
    });
  });
  updateFilterButtonsUI();
}

/**
 * Real-time or One-time Fetch from Firestore 'products' collection
 */
async function fetchProductsFromFirestore() {
  const container = document.querySelector('.product-grid');
  if (!container) return;

  const getLocalProducts = () => {
    try {
      return JSON.parse(localStorage.getItem('irahni_products') || '[]');
    } catch (e) {
      return [];
    }
  };

  try {
    const productsRef = collection(db, 'products');

    onSnapshot(productsRef, (snapshot) => {
      const firestoreItems = [];
      if (!snapshot.empty) {
        snapshot.forEach(doc => {
          firestoreItems.push({ id: doc.id, ...doc.data() });
        });
      }
      if (firestoreItems.length > 0) {
        allProducts = firestoreItems;
      } else {
        const localItems = getLocalProducts();
        allProducts = localItems.length > 0 ? localItems : fallbackProducts;
      }
      filterAndRender();
    }, (error) => {
      console.warn("Firestore access note:", error.message);
      const localItems = getLocalProducts();
      allProducts = localItems.length > 0 ? localItems : fallbackProducts;
      filterAndRender();
    });

  } catch (err) {
    console.warn("Firestore initialization error, rendering local dataset:", err);
    const localItems = getLocalProducts();
    allProducts = localItems.length > 0 ? localItems : fallbackProducts;
    filterAndRender();
  }
}

// Propeller Main Sizes and Available Sub-size options
const PROPELLER_SIZE_OPTIONS = {
  '4 Feet': ['4 Feet', '4.5 Feet'],
  '5 Feet': ['5 Feet', '5.5 Feet'],
  '6 Feet': ['6 Feet']
};

/**
 * Generates HTML buttons for propeller sub-size options
 */
function getPropellerSubSizesHtml(mainSize, activeExactSize) {
  const options = PROPELLER_SIZE_OPTIONS[mainSize] || [mainSize];
  const activeOption = options.includes(activeExactSize) ? activeExactSize : options[0];
  return options.map(size => {
    const activeClass = size === activeOption ? 'active' : '';
    return `<button class="size-btn size-sub-btn ${activeClass}" data-size="${size}" aria-label="Select size ${size}">${size}</button>`;
  }).join('');
}

/**
 * Price Mapper based on Category, Size, and Product Configuration
 */
function getProductPrice(category, size, product) {
  // 1. If product has explicit price mapping for sizes:
  if (product) {
    if (product.prices && product.prices[size] !== undefined) {
      return Number(product.prices[size]);
    }
    if (product.sizePrices && product.sizePrices[size] !== undefined) {
      return Number(product.sizePrices[size]);
    }
    // 2. If product has an explicit base price:
    if (product.price !== undefined && product.price !== null && !isNaN(Number(product.price)) && Number(product.price) > 0) {
      return Number(product.price);
    }
  }

  // 3. Fallback category/size price defaults (only when product has no pricing info):
  if (category === 'propeller') {
    if (size === '4 Feet' || size === '4.5 Feet') return 24999;
    if (size === '5 Feet' || size === '5.5 Feet') return 29999;
    if (size === '6 Feet') return 34999;
    return 24999;
  } else if (category === 'lamp') {
    if (size === 'Small')  return 8999;
    if (size === 'Medium') return 11999;
    if (size === 'Large')  return 14999;
    return 11999;
  }

  return 24999;
}

/**
 * Formats a standardized enquiry message
 */
function buildEnquiryMessage(productName, selectedSize, category, price) {
  if (category === 'custom') {
    const priceText = price ? `Starting at ₹${Number(price).toLocaleString('en-IN')}` : 'Custom Pricing';
    return `Hi Irahni Decors,\n\nI would like to request a Custom Project:\n\nCustom Project:\n${productName}\n\nDisplay Price:\n${priceText}\n\nCategory:\nCustom Handcrafted Project\n\nPlease share details regarding customization options, materials, dimensions, complexity, and finishing requirements.`;
  }

  let categoryLabel = 'Wooden Table Lamp';
  if (category === 'propeller') {
    categoryLabel = 'Vintage Aircraft Propeller';
  }
  const isGeneral = productName === categoryLabel || productName === 'Aircraft Propeller/Lamp';
  const priceText = price ? `\n\nPrice:\n₹${Number(price).toLocaleString('en-IN')}` : '';

  if (isGeneral) {
    return `Hi Irahni Decors,\n\nI'm interested in:\n\nProduct:\n${productName}\n\nSize:\n${selectedSize}${priceText}\n\nPlease share more details.`;
  } else {
    return `Hi Irahni Decors,\n\nI'm interested in:\n\nProduct:\n${productName}\n\nSize:\n${selectedSize}${priceText}\n\nCategory:\n${categoryLabel}\n\nPlease share more details.`;
  }
}

/**
 * Helper to generate a structured WhatsApp order URL
 */
function buildWhatsAppOrderUrl(productName, selectedSize, category, price) {
  const phoneNumber = "919087781312";
  const message = buildEnquiryMessage(productName, selectedSize, category, price);
  return `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
}

/**
 * Render Product Array into HTML DOM Cards (with gallery)
 */
function renderProducts(products, container) {
  if (!products || products.length === 0) {
    container.innerHTML = `
      <div class="empty-state-card" style="grid-column: 1 / -1; text-align: center; padding: 4.5rem 2rem; background: var(--color-surface-card, rgba(26,26,30,0.6)); border: 1px dashed var(--color-glass-border, rgba(255,255,255,0.1)); border-radius: var(--radius-lg, 16px); margin: 1rem 0;">
        <p style="font-family: var(--font-heading, 'Cinzel', serif); font-size: 1.25rem; color: var(--color-text-secondary, #a0a0a5); margin-bottom: 0.5rem; letter-spacing: 0.05em;">No products available yet.</p>
        <p style="font-size: 0.875rem; color: var(--color-text-muted, #707075); margin: 0;">New bespoke editions and handcrafted designs will appear here once published.</p>
      </div>
    `;
    document.dispatchEvent(new CustomEvent('productsRendered'));
    return;
  }

  container.innerHTML = products.map(p => {
    const category    = getProductCategory(p);
    const isCustom    = category === 'custom';
    const isPropeller = category === 'propeller';
    let defaultSize = '4 Feet';
    let sizeSelectorHtml = '';

    if (!isCustom) {
      if (isPropeller) {
        defaultSize = '4 Feet';
        const mainSizes = ['4 Feet', '5 Feet', '6 Feet'];
        const mainButtonsHtml = mainSizes.map(mSize => {
          const activeClass = mSize === '4 Feet' ? 'active' : '';
          return `<button class="size-btn size-main-btn ${activeClass}" data-main-size="${mSize}" aria-label="Select size ${mSize}">${mSize}</button>`;
        }).join('');

        const subButtonsHtml = getPropellerSubSizesHtml('4 Feet', '4 Feet');

        sizeSelectorHtml = `
        <div class="product-size-selector" data-category="propeller">
          <span class="size-selector-label">Select Size</span>
          <div class="size-buttons size-main-buttons">
            ${mainButtonsHtml}
          </div>
          <div class="size-sub-options">
            <div class="size-buttons size-sub-buttons">
              ${subButtonsHtml}
            </div>
          </div>
        </div>`;
      } else {
        const sizes = (p.sizes && Array.isArray(p.sizes) && p.sizes.length > 0)
          ? p.sizes
          : ['Small', 'Medium', 'Large'];
        defaultSize = sizes.includes('Medium') ? 'Medium' : (sizes[0] || 'Medium');

        const sizeButtonsHtml = sizes.map(size => {
          const activeClass = size === defaultSize ? 'active' : '';
          return `<button class="size-btn ${activeClass}" data-size="${size}" aria-label="Select size ${size}">${size}</button>`;
        }).join('');

        sizeSelectorHtml = `
        <div class="product-size-selector">
          <span class="size-selector-label">Select Size</span>
          <div class="size-buttons">
            ${sizeButtonsHtml}
          </div>
        </div>`;
      }
    } else {
      defaultSize = 'Custom';
    }

    const price = isCustom ? (p.price || 0) : getProductPrice(category, defaultSize, p);

    // Build gallery images array and register in map
    const galleryImages = getGalleryImages(p);
    productGalleryMap.set(p.id, galleryImages);

    const thumbsHtml = galleryImages.map((img, idx) => `
      <button class="thumb-btn ${idx === 0 ? 'active' : ''}" data-index="${idx}" aria-label="${escapeHTML(img.label)}">
        <img src="${escapeHTML(img.url)}" alt="${escapeHTML(img.label)}" loading="lazy" decoding="async">
      </button>`
    ).join('');

    const defaultBadge = isCustom ? 'Bespoke Custom Project' : 'Limited Edition';

    let customDetailsHtml = '';
    if (isCustom) {
      const projectType  = p.projectType || 'Custom Design';
      const materials    = p.materials || '';
      const finish       = p.finish || '';
      const customDetails= p.customDetails || '';
      const availability = p.availability || 'Custom Order — Handcrafted to Request';

      let metaSpecsHtml = '';
      if (materials || finish || projectType || p.specifications || customDetails || p.dimensions) {
        metaSpecsHtml = `
        <div class="product-specs-box">
          <span class="specs-title">Project Details &amp; Specifications</span>
          ${projectType ? `<p class="specs-line" style="margin-bottom: 0.25rem; font-size: 0.8125rem;"><strong>Type:</strong> ${escapeHTML(projectType)}</p>` : ''}
          ${p.dimensions ? `<p class="specs-line" style="margin-bottom: 0.25rem; font-size: 0.8125rem;"><strong>Dimensions:</strong> ${escapeHTML(p.dimensions)}</p>` : ''}
          ${materials ? `<p class="specs-line" style="margin-bottom: 0.25rem; font-size: 0.8125rem;"><strong>Materials:</strong> ${escapeHTML(materials)}</p>` : ''}
          ${finish ? `<p class="specs-line" style="margin-bottom: 0.25rem; font-size: 0.8125rem;"><strong>Finish:</strong> ${escapeHTML(finish)}</p>` : ''}
          ${p.specifications ? `<p class="specs-line" style="margin-bottom: 0.25rem; font-size: 0.8125rem;"><strong>Specifications:</strong> ${escapeHTML(p.specifications)}</p>` : ''}
          ${customDetails ? `<p class="specs-line" style="margin-bottom: 0.25rem; font-size: 0.8125rem;"><strong>Custom Options:</strong> ${escapeHTML(customDetails)}</p>` : ''}
        </div>`;
      }

      customDetailsHtml = `
        ${metaSpecsHtml}

        <div class="custom-project-info-block">
          <span class="availability-badge"><span class="availability-dot"></span> ${escapeHTML(availability)}</span>
          <p class="custom-project-notice">Custom designs can vary based on materials, dimensions, complexity and finishing requirements.</p>
        </div>`;
    }

    return `
    <article class="product-card ${isCustom ? 'custom-project-card' : ''}" id="product-${p.id}"
             data-id="${p.id}"
             data-name="${escapeHTML(p.name)}"
             data-category="${category}"
             data-selected-size="${escapeHTML(defaultSize)}"
             data-price="${price}"
             data-image="${escapeHTML(galleryImages[0].url)}">

      <!-- Gallery Stage -->
      <div class="gallery-stage" data-index="0" data-total="${galleryImages.length}">
        <img src="${escapeHTML(galleryImages[0].url)}"
             alt="${escapeHTML(p.name)} — ${escapeHTML(galleryImages[0].label)}"
             class="gallery-main-img"
             loading="lazy" decoding="async">
        <span class="product-badge">${escapeHTML(p.badge || defaultBadge)}</span>
        <button class="gallery-arrow gallery-arrow-prev" aria-label="Previous image">&#8249;</button>
        <button class="gallery-arrow gallery-arrow-next" aria-label="Next image">&#8250;</button>
        <span class="gallery-view-label">${escapeHTML(galleryImages[0].label)}</span>
      </div>

      <!-- Thumbnail Strip -->
      <div class="gallery-thumbs" role="group" aria-label="Image views">
        ${thumbsHtml}
      </div>

      <!-- Product Body -->
      <div class="product-body">
        <h3 class="product-title">${escapeHTML(p.name)}</h3>
        <p class="product-description">${escapeHTML(p.description)}</p>

        ${isCustom ? customDetailsHtml : sizeSelectorHtml}

        <div class="product-footer">
          ${isCustom ? `
          <div class="price-wrapper">
            <span class="price-starting-label">Starting Price</span>
            <data value="${price}" class="product-price">&#8377;${Number(price).toLocaleString('en-IN')}</data>
          </div>
          <button type="button" class="btn btn-add-to-cart" data-id="${p.id}" aria-label="Add ${escapeHTML(p.name)} to Cart">
            <svg class="cart-btn-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="9" cy="21" r="1"></circle>
              <circle cx="20" cy="21" r="1"></circle>
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
            </svg>
            Add to Cart
          </button>
          <a href="${buildWhatsAppOrderUrl(p.name, defaultSize, category, price)}" class="btn btn-card-order btn-custom-enquiry" target="_blank" rel="noopener noreferrer">
            Request Custom Project
          </a>` : `
          <data value="${price}" class="product-price">&#8377;${Number(price).toLocaleString('en-IN')}</data>
          <button type="button" class="btn btn-add-to-cart" data-id="${p.id}" aria-label="Add ${escapeHTML(p.name)} to Cart">
            <svg class="cart-btn-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="9" cy="21" r="1"></circle>
              <circle cx="20" cy="21" r="1"></circle>
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
            </svg>
            Add to Cart
          </button>
          <a href="${buildWhatsAppOrderUrl(p.name, defaultSize, category, price)}" class="btn btn-card-order" target="_blank" rel="noopener noreferrer">
            Order on WhatsApp
          </a>`}
        </div>
      </div>
    </article>`;
  }).join('');

  // Attach gallery image data to newly rendered stages
  initGalleries();

  // Trigger scroll reveal observer (app.js)
  document.dispatchEvent(new CustomEvent('productsRendered'));
}

/* ==========================================================================
   GALLERY CONTROLLER
   ========================================================================== */

/**
 * Ensures the shared fullscreen zoom overlay exists in the DOM (created once).
 */
function ensureZoomOverlay() {
  if (document.getElementById('gallery-zoom-overlay')) return;

  const overlay = document.createElement('div');
  overlay.id = 'gallery-zoom-overlay';
  overlay.className = 'gallery-zoom-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Product image zoom');
  overlay.innerHTML = `
    <div class="gallery-zoom-backdrop"></div>
    <div class="gallery-zoom-content">
      <img id="gallery-zoom-img" class="gallery-zoom-img" src="" alt="" loading="eager">
      <span id="gallery-zoom-label" class="gallery-zoom-label"></span>
      <button class="gallery-zoom-close" aria-label="Close zoom">&#10005;</button>
      <button class="gallery-zoom-arrow gallery-zoom-prev" aria-label="Previous image">&#8249;</button>
      <button class="gallery-zoom-arrow gallery-zoom-next" aria-label="Next image">&#8250;</button>
    </div>`;
  document.body.appendChild(overlay);

  overlay.querySelector('.gallery-zoom-backdrop').addEventListener('click', () => closeZoom(true));
  overlay.querySelector('.gallery-zoom-close').addEventListener('click', () => closeZoom(true));
  overlay.querySelector('.gallery-zoom-prev').addEventListener('click', () => navigateZoom(-1));
  overlay.querySelector('.gallery-zoom-next').addEventListener('click', () => navigateZoom(1));
}

/**
 * Attaches images to each rendered .gallery-stage via WeakMap, then
 * sets up delegated event listeners on the product grid (once only).
 */
function initGalleries() {
  ensureZoomOverlay();

  // Wire up each stage node in the freshly rendered DOM
  document.querySelectorAll('.gallery-stage').forEach(stage => {
    const card = stage.closest('.product-card');
    if (!card) return;
    const productId = card.id.replace('product-', '');
    const images = productGalleryMap.get(productId);
    if (images) galleryData.set(stage, images);
  });

  // Event listeners are registered once on the container (delegation)
  if (galleriesInitialized) return;
  galleriesInitialized = true;

  const grid = document.querySelector('.product-grid');
  if (!grid) return;

  // Thumbnail clicks
  grid.addEventListener('click', e => {
    const thumb = e.target.closest('.thumb-btn');
    if (!thumb) return;
    const stage = thumb.closest('.product-card').querySelector('.gallery-stage');
    switchImage(stage, parseInt(thumb.dataset.index, 10));
  });

  // Arrow navigation
  grid.addEventListener('click', e => {
    const prev = e.target.closest('.gallery-arrow-prev');
    const next = e.target.closest('.gallery-arrow-next');
    if (prev) {
      const stage = prev.closest('.gallery-stage');
      switchImage(stage, parseInt(stage.dataset.index, 10) - 1);
    }
    if (next) {
      const stage = next.closest('.gallery-stage');
      switchImage(stage, parseInt(stage.dataset.index, 10) + 1);
    }
  });

  // Click main image → open zoom
  grid.addEventListener('click', e => {
    const img = e.target.closest('.gallery-main-img');
    if (!img) return;
    openZoom(img.closest('.gallery-stage'));
  });

  // Touch swipe (horizontal) for product gallery cards
  let touchStartX = 0;
  let touchStartY = 0;
  grid.addEventListener('touchstart', e => {
    const stage = e.target.closest('.gallery-stage');
    if (stage && e.touches.length === 1) {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }
  }, { passive: true });

  grid.addEventListener('touchend', e => {
    const stage = e.target.closest('.gallery-stage');
    if (!stage || !e.changedTouches || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    // Ensure predominantly horizontal swipe
    if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) {
      switchImage(stage, parseInt(stage.dataset.index, 10) + (dx < 0 ? 1 : -1));
    }
  }, { passive: true });

  // Touch swipe support for fullscreen zoom overlay
  const zoomOverlay = document.getElementById('gallery-zoom-overlay');
  if (zoomOverlay) {
    let zoomTouchStartX = 0;
    let zoomTouchStartY = 0;
    zoomOverlay.addEventListener('touchstart', e => {
      if (e.touches.length === 1) {
        zoomTouchStartX = e.touches[0].clientX;
        zoomTouchStartY = e.touches[0].clientY;
      }
    }, { passive: true });

    zoomOverlay.addEventListener('touchend', e => {
      if (!zoomOverlay.classList.contains('open') || !e.changedTouches || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - zoomTouchStartX;
      const dy = e.changedTouches[0].clientY - zoomTouchStartY;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        navigateZoom(dx < 0 ? 1 : -1);
      }
    }, { passive: true });
  }

  // Keyboard: close zoom / navigate while zoom is open
  document.addEventListener('keydown', e => {
    const overlay = document.getElementById('gallery-zoom-overlay');
    if (!overlay || !overlay.classList.contains('open')) return;
    if (e.key === 'Escape')      { e.preventDefault(); closeZoom(true); }
    if (e.key === 'ArrowLeft')   { e.preventDefault(); navigateZoom(-1); }
    if (e.key === 'ArrowRight')  { e.preventDefault(); navigateZoom(1); }
  });
}

/**
 * Cross-fades the gallery stage to a new image index. Wraps around.
 */
function switchImage(stage, newIndex) {
  if (!stage) return;
  const images = galleryData.get(stage);
  if (!images || images.length === 0) return;

  const total = images.length;
  newIndex = ((newIndex % total) + total) % total;

  const mainImg  = stage.querySelector('.gallery-main-img');
  const viewLabel = stage.querySelector('.gallery-view-label');
  const card     = stage.closest('.product-card');
  const thumbs   = card ? card.querySelectorAll('.thumb-btn') : [];

  // Fade out → swap → fade in
  mainImg.style.opacity = '0';
  setTimeout(() => {
    mainImg.src = images[newIndex].url;
    const baseName = mainImg.alt.split('—')[0].trim();
    mainImg.alt = `${baseName} — ${images[newIndex].label}`;
    mainImg.style.opacity = '1';
  }, 220);

  if (viewLabel) viewLabel.textContent = images[newIndex].label;
  thumbs.forEach((t, i) => t.classList.toggle('active', i === newIndex));
  stage.dataset.index = newIndex;
}

/**
 * Opens the fullscreen zoom overlay for the given gallery stage.
 */
function openZoom(stage) {
  if (!stage) return;
  const images = galleryData.get(stage);
  if (!images) return;

  zoomActiveStage = stage;
  const idx = parseInt(stage.dataset.index, 10) || 0;

  const overlay  = document.getElementById('gallery-zoom-overlay');
  const zoomImg  = document.getElementById('gallery-zoom-img');
  const zoomLabel = document.getElementById('gallery-zoom-label');

  zoomImg.src = images[idx].url;
  zoomImg.alt = images[idx].label;
  if (zoomLabel) zoomLabel.textContent = images[idx].label;

  overlay.classList.add('open');
  document.body.style.overflow = 'hidden';

  // Push zoom view state so browser back button closes the zoom modal
  history.pushState({ view: 'zoom' }, '', window.location.href);
}

/**
 * Closes the fullscreen zoom overlay.
 * @param {boolean} shouldPopHistory If true, pops the history state
 */
function closeZoom(shouldPopHistory = false) {
  const overlay = document.getElementById('gallery-zoom-overlay');
  if (overlay) overlay.classList.remove('open');
  document.body.style.overflow = '';
  zoomActiveStage = null;

  if (shouldPopHistory && history.state && history.state.view === 'zoom') {
    history.back();
  }
}

// Expose direct close without history manipulation for popstate event handler
window.closeZoomDirect = () => closeZoom(false);

/**
 * Navigates the zoom overlay forward or backward. Keeps card gallery in sync.
 */
function navigateZoom(direction) {
  if (!zoomActiveStage) return;
  const images = galleryData.get(zoomActiveStage);
  if (!images) return;

  const currentIdx = parseInt(zoomActiveStage.dataset.index, 10) || 0;
  const newIdx = ((currentIdx + direction) % images.length + images.length) % images.length;

  const zoomImg   = document.getElementById('gallery-zoom-img');
  const zoomLabel = document.getElementById('gallery-zoom-label');

  if (zoomImg) {
    zoomImg.style.opacity = '0';
    setTimeout(() => {
      zoomImg.src = images[newIdx].url;
      zoomImg.alt = images[newIdx].label;
      zoomImg.style.opacity = '1';
    }, 200);
  }
  if (zoomLabel) zoomLabel.textContent = images[newIdx].label;

  // Keep the card stage in sync
  switchImage(zoomActiveStage, newIdx);
}

/* ==========================================================================
   SIZE SELECTOR
   ========================================================================== */

document.addEventListener('click', e => {
  const sizeBtn = e.target.closest('.size-btn');
  if (!sizeBtn) return;

  const card = sizeBtn.closest('.product-card');
  if (!card) return;

  const selector = sizeBtn.closest('.product-size-selector');
  if (!selector) return;

  const orderBtn    = card.querySelector('.btn-card-order');
  const priceEl     = card.querySelector('.product-price');
  const productName = card.querySelector('.product-title').textContent.trim();
  const product     = (typeof allProducts !== 'undefined' && Array.isArray(allProducts))
    ? allProducts.find(p => p.name === productName || p.id === card.id || ('product-' + p.id) === card.id)
    : null;
  const category    = getProductCategory(product || { name: productName });
  const isPropeller = selector.dataset.category === 'propeller' ||
                      selector.querySelector('.size-main-buttons') !== null ||
                      category === 'propeller';

  let selectedSize = '';

  if (isPropeller && (sizeBtn.classList.contains('size-main-btn') || sizeBtn.closest('.size-main-buttons'))) {
    // 1. Clicked a Propeller MAIN size button (e.g. 4 Feet, 5 Feet, 6 Feet)
    const mainButtons = selector.querySelectorAll('.size-main-btn, .size-main-buttons .size-btn');
    mainButtons.forEach(btn => btn.classList.remove('active'));
    sizeBtn.classList.add('active');

    const chosenMainSize = sizeBtn.dataset.mainSize || sizeBtn.dataset.size || sizeBtn.textContent.trim();
    const subContainer = selector.querySelector('.size-sub-buttons');

    // Default exact size when main size is selected
    selectedSize = chosenMainSize;

    if (subContainer) {
      subContainer.innerHTML = getPropellerSubSizesHtml(chosenMainSize, selectedSize);
    }
  } else if (isPropeller && (sizeBtn.classList.contains('size-sub-btn') || sizeBtn.closest('.size-sub-buttons'))) {
    // 2. Clicked a Propeller SUB/EXACT size button (e.g. 4 Feet, 4.5 Feet, 5 Feet, 5.5 Feet, 6 Feet)
    const subButtons = selector.querySelectorAll('.size-sub-btn, .size-sub-buttons .size-btn');
    subButtons.forEach(btn => btn.classList.remove('active'));
    sizeBtn.classList.add('active');

    selectedSize = sizeBtn.dataset.size || sizeBtn.textContent.trim();
  } else {
    // 3. Regular size selector (Lamps, etc.)
    const buttons = selector.querySelectorAll('.size-btn');
    buttons.forEach(btn => btn.classList.remove('active'));
    sizeBtn.classList.add('active');

    selectedSize = sizeBtn.dataset.size || sizeBtn.textContent.trim();
  }

  const newPrice = getProductPrice(category, selectedSize, product);

  // Keep card dataset synchronized with selected size and updated price
  card.dataset.selectedSize = selectedSize;
  card.dataset.price = newPrice;

  if (priceEl) {
    priceEl.setAttribute('value', newPrice);
    priceEl.textContent = `\u20B9${Number(newPrice).toLocaleString('en-IN')}`;
  }

  if (orderBtn) {
    orderBtn.href = buildWhatsAppOrderUrl(productName, selectedSize, category, newPrice);
  }

  sessionStorage.setItem('irahni_selected_product_name',     productName);
  sessionStorage.setItem('irahni_selected_product_size',     selectedSize);
  sessionStorage.setItem('irahni_selected_product_category', category);
  sessionStorage.setItem('irahni_selected_product_price',    newPrice);

  updateGeneralContactLinks();
});

/* ==========================================================================
   ADD TO CART CONTROLLER
   ========================================================================== */

document.addEventListener('click', e => {
  const addBtn = e.target.closest('.btn-add-to-cart');
  if (!addBtn) return;

  const card = addBtn.closest('.product-card');
  if (!card) return;

  const id = card.dataset.id || addBtn.dataset.id || card.id.replace('product-', '');
  const name = card.dataset.name || card.querySelector('.product-title')?.textContent.trim() || 'Product';
  const size = card.dataset.selectedSize || 'Standard';
  const price = Number(card.dataset.price) || Number(card.querySelector('.product-price')?.getAttribute('value')) || 0;
  const imgEl = card.querySelector('.gallery-main-img');
  const image = card.dataset.image || (imgEl ? imgEl.src : 'hero.jpg');

  if (window.IrahniCart && typeof window.IrahniCart.addToCart === 'function') {
    window.IrahniCart.addToCart({
      id,
      name,
      size,
      price,
      image
    });
  } else {
    console.warn('IrahniCart module not initialized');
  }
});

/* ==========================================================================
   GENERAL CONTACT LINKS
   ========================================================================== */

function updateGeneralContactLinks() {
  let productName  = sessionStorage.getItem('irahni_selected_product_name');
  let selectedSize = sessionStorage.getItem('irahni_selected_product_size');
  let category     = sessionStorage.getItem('irahni_selected_product_category');
  let price        = sessionStorage.getItem('irahni_selected_product_price');

  if (!productName) {
    const activeCategory = sessionStorage.getItem('irahni_category');
    if (activeCategory === 'propeller') {
      category = 'propeller'; productName = 'Vintage Aircraft Propeller'; selectedSize = '4 Feet'; price = 24999;
    } else if (activeCategory === 'lamp') {
      category = 'lamp'; productName = 'Wooden Table Lamp'; selectedSize = 'Medium'; price = 11999;
    } else {
      const phoneNumber = "919087781312";
      const message = buildEnquiryMessage('Aircraft Propeller/Lamp', 'Custom', 'none');
      const defaultUrl = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
      [
        document.querySelector('.btn-nav-cta'),
        document.querySelector('#hero .btn-secondary'),
        document.querySelector('#contact .btn-whatsapp-large')
      ].forEach(link => { if (link) link.href = defaultUrl; });
      return;
    }
  }

  const url = buildWhatsAppOrderUrl(productName, selectedSize, category, price);
  [
    document.querySelector('.btn-nav-cta'),
    document.querySelector('#hero .btn-secondary'),
    document.querySelector('#contact .btn-whatsapp-large')
  ].forEach(link => { if (link) link.href = url; });
}

/* ==========================================================================
   INSTAGRAM CLIPBOARD COPY
   ========================================================================== */

function copyInstagramDetailsToClipboard(productName, selectedSize, category) {
  const message = buildEnquiryMessage(productName, selectedSize, category);
  navigator.clipboard.writeText(message).then(() => {
    showToastNotification("Enquiry details copied to clipboard!");
  }).catch(err => {
    console.warn("Clipboard copy failed:", err);
  });
}

function showToastNotification(message) {
  let toast = document.querySelector('.premium-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'premium-toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.offsetHeight; // force reflow
  toast.classList.add('visible');
  setTimeout(() => toast.classList.remove('visible'), 2500);
}

document.addEventListener('click', e => {
  const instaLink = e.target.closest('a[href*="instagram.com"]');
  if (!instaLink) return;

  let productName  = sessionStorage.getItem('irahni_selected_product_name');
  let selectedSize = sessionStorage.getItem('irahni_selected_product_size');
  let category     = sessionStorage.getItem('irahni_selected_product_category');

  if (!productName) {
    const activeCategory = sessionStorage.getItem('irahni_category');
    if (activeCategory === 'propeller') {
      category = 'propeller'; productName = 'Vintage Aircraft Propeller'; selectedSize = '4 Feet';
    } else if (activeCategory === 'lamp') {
      category = 'lamp'; productName = 'Wooden Table Lamp'; selectedSize = 'Medium';
    } else {
      category = 'none'; productName = 'Aircraft Propeller/Lamp'; selectedSize = 'Custom';
    }
  }

  copyInstagramDetailsToClipboard(productName, selectedSize, category);
});

/* ==========================================================================
   UTILITIES
   ========================================================================== */

function escapeHTML(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g,  '&amp;')
    .replace(/</g,  '&lt;')
    .replace(/>/g,  '&gt;')
    .replace(/"/g,  '&quot;')
    .replace(/'/g,  '&#039;');
}

/* ==========================================================================
   CUSTOM DESIGN FORM
   ========================================================================== */

function initCustomDesignForm() {
  const customForm = document.getElementById('custom-design-form');
  if (!customForm) return;

  const updateFormCategory = () => {
    const activeCat = sessionStorage.getItem('irahni_category');
    const catSelect = document.getElementById('custom-category');
    const catGroup = catSelect ? catSelect.closest('.form-group-custom') : null;
    if (catSelect) {
      if (activeCat === 'propeller') {
        catSelect.value = "Aircraft Propeller";
        if (catGroup) catGroup.style.display = 'none';
      } else if (activeCat === 'lamp') {
        catSelect.value = "Handmade Lamp";
        if (catGroup) catGroup.style.display = 'none';
      } else {
        catSelect.value = "";
        if (catGroup) catGroup.style.display = 'block';
      }
    }
  };

  updateFormCategory();
  document.addEventListener('categoryFilterChanged', updateFormCategory);

  customForm.addEventListener('submit', e => {
    e.preventDefault();

    const name         = document.getElementById('custom-name').value.trim();
    const phone        = document.getElementById('custom-phone').value.trim();
    const category     = document.getElementById('custom-category').value;
    const requirements = document.getElementById('custom-requirements').value.trim();

    const phoneNumber = "919087781312";
    const message =
`Hi Irahni Decors,

I would like to request a Custom Design:

Name:
${name}

Phone:
${phone}

Category:
${category}

Requirements:
${requirements}`;

    const waUrl = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  });
}

/* ==========================================================================
   CUSTOMER REVIEWS LOADER & SUBMISSION SYSTEM
   ========================================================================== */

const fallbackReviews = [
  {
    id: "review-default-1",
    name: "Marcello V.",
    authorTitle: "Principal Architect, Studio V (Zurich)",
    category: "propeller",
    review: "Not merely a restored blade — a museum-grade aviation sculpture that commands the room with quiet authority.",
    rating: 5,
    status: "approved",
    createdAt: "2026-01-15T10:00:00.000Z"
  },
  {
    id: "review-default-2",
    name: "Julian H.",
    authorTitle: "Private Aviation Collector (London)",
    category: "propeller",
    review: "The precision of vintage aluminum joined with walnut rivals Bang & Olufsen. Extraordinary.",
    rating: 5,
    status: "approved",
    createdAt: "2026-02-10T14:30:00.000Z"
  },
  {
    id: "review-default-3",
    name: "Elena R.",
    authorTitle: "Interior Design Director (Dubai)",
    category: "lamp",
    review: "Seamless from inquiry to delivery. The exquisite natural walnut grain and hand-polished brass details make it truly one-of-a-kind.",
    rating: 5,
    status: "approved",
    createdAt: "2026-03-01T09:15:00.000Z"
  }
];

/**
 * Real-time or Local Fetch for Public Approved Customer Reviews
 */
function fetchReviewsFromFirestore() {
  const container = document.getElementById('testimonials-grid');
  if (!container) return;

  const getLocalReviews = () => {
    try {
      return JSON.parse(localStorage.getItem('irahni_reviews') || '[]');
    } catch (e) {
      return [];
    }
  };

  const renderReviewsList = (reviewsList) => {
    // Filter strictly for approved == true and visible == true reviews
    const approvedReviews = reviewsList.filter(r => r && (
      (r.approved === true && r.visible === true) ||
      (r.status === 'approved' && r.visible !== false)
    ));
    
    // Sort latest first
    approvedReviews.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    
    // Supplement with fallback reviews if fewer than 3 approved in DB
    let displayReviews = [...approvedReviews];
    if (displayReviews.length < 3) {
      fallbackReviews.forEach(fb => {
        if (!displayReviews.some(r => r.name === fb.name && r.review === fb.review)) {
          displayReviews.push(fb);
        }
      });
    }

    // Strictly limit public display to 3 reviews
    displayReviews = displayReviews.slice(0, 3);

    container.innerHTML = displayReviews.map(r => {
      const rating = Math.min(5, Math.max(1, Number(r.rating) || 5));
      const stars = '★'.repeat(rating) + '☆'.repeat(5 - rating);
      const authorTitle = r.authorTitle || 'Verified Collector';
      const categoryClass = r.category ? `category-${r.category}` : '';

      return `
      <article class="testimonial-card ${categoryClass}">
        <div class="testimonial-stars" aria-label="${rating} out of 5 stars">${stars}</div>
        <blockquote class="testimonial-quote">
          <p>"${escapeHTML(r.review)}"</p>
        </blockquote>
        <footer class="testimonial-author">
          <cite class="author-name">${escapeHTML(r.name)}</cite>
          <span class="author-title">${escapeHTML(authorTitle)}</span>
        </footer>
      </article>`;
    }).join('');

    document.dispatchEvent(new CustomEvent('reviewsRendered'));
  };

  try {
    const reviewsRef = collection(db, 'reviews');
    onSnapshot(reviewsRef, (snapshot) => {
      let dbReviews = [];
      if (!snapshot.empty) {
        snapshot.forEach(docSnap => {
          dbReviews.push({ id: docSnap.id, ...docSnap.data() });
        });
      }
      if (dbReviews.length > 0) {
        renderReviewsList(dbReviews);
      } else {
        const localReviews = getLocalReviews();
        renderReviewsList(localReviews.length > 0 ? localReviews : fallbackReviews);
      }
    }, (err) => {
      console.warn("Firestore reviews sync notice, using local storage/fallback:", err);
      const localReviews = getLocalReviews();
      renderReviewsList(localReviews.length > 0 ? localReviews : fallbackReviews);
    });
  } catch (err) {
    console.warn("Firestore reviews init error, rendering local fallback:", err);
    const localReviews = getLocalReviews();
    renderReviewsList(localReviews.length > 0 ? localReviews : fallbackReviews);
  }
}

/**
 * Initializes interactive 1-5 star selector and review submission
 */
function initReviewSubmissionForm() {
  const form = document.getElementById('customer-review-form');
  if (!form) return;

  const starButtons = form.querySelectorAll('.star-btn');
  const ratingInput = document.getElementById('review-rating');

  const setRating = (val) => {
    if (ratingInput) ratingInput.value = val;
    starButtons.forEach(btn => {
      const btnVal = parseInt(btn.dataset.rating, 10);
      btn.classList.toggle('active', btnVal <= val);
    });
  };

  starButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const val = parseInt(btn.dataset.rating, 10);
      setRating(val);
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = document.getElementById('review-name').value.trim();
    const review = document.getElementById('review-text').value.trim();
    const rating = ratingInput ? (parseInt(ratingInput.value, 10) || 5) : 5;
    const statusEl = document.getElementById('review-form-feedback');
    const submitBtn = document.getElementById('btn-submit-review');

    // 1. Form validation
    if (!name || !review) {
      if (statusEl) {
        statusEl.className = 'review-form-feedback error';
        statusEl.textContent = 'Please enter both your name and review feedback.';
        statusEl.hidden = false;
      }
      return;
    }

    // 2. Show Submitting state
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting...';
    }

    // 3. Prepare review payload for Firestore
    const reviewData = {
      name,
      review,
      rating,
      approved: false,  // Requires admin approval before public view
      visible: false,   // Hidden from public view until approved
      status: 'pending',
      createdAt: new Date().toISOString()
    };

    try {
      // 4. Add review to Firestore 'reviews' collection
      try {
        await addDoc(collection(db, 'reviews'), reviewData);
      } catch (err) {
        console.warn("Firestore live addDoc fallback to local storage:", err);
      }

      // Save to local storage for offline / preview support
      const localReviews = JSON.parse(localStorage.getItem('irahni_reviews') || '[]');
      localReviews.push({ id: 'local-' + Date.now(), ...reviewData });
      localStorage.setItem('irahni_reviews', JSON.stringify(localReviews));

      // 5. Successful submission feedback
      if (statusEl) {
        statusEl.className = 'review-form-feedback success';
        statusEl.textContent = 'Review submitted successfully. It will appear publicly once approved by our atelier.';
        statusEl.hidden = false;
      }

      form.reset();
      setRating(5);
    } catch (err) {
      // Submission failure handler
      if (statusEl) {
        statusEl.className = 'review-form-feedback error';
        statusEl.textContent = 'Unable to submit review at this time. Please try again.';
        statusEl.hidden = false;
      }
    } finally {
      // Stop submitting state
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Review';
      }
    }
  });
}

