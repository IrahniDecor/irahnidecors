/**
 * IRAHNI DECORS — LIGHTWEIGHT VANILLA JAVASCRIPT
 * Zero Dependencies / Pure Vanilla JS
 * 
 * Features:
 * 1. Navbar Scroll Shrink & Glass Intensity
 * 2. IntersectionObserver Fade-In on Scroll
 * 3. Smooth Anchor Link Scrolling
 * 4. Responsive Mobile Nav Drawer Toggle
 * 5. Subtle Magnetic & Glow Button Hover Effects
 * 6. Premium Landing Selection Overlay Controller
 */

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}

function initApp() {
  initNavbarScroll();
  initScrollFadeIn();
  initSmoothScroll();
  initMobileMenu();
  initButtonHoverEffects();
  initLandingOverlay();
}

/* --------------------------------------------------------------------------
   1. NAVBAR SCROLL ANIMATION
   -------------------------------------------------------------------------- */
function initNavbarScroll() {
  const header = document.querySelector('.header');
  if (!header) return;

  window.addEventListener('scroll', () => {
    if (window.scrollY > 50) {
      header.classList.add('scrolled');
    } else {
      header.classList.remove('scrolled');
    }
  }, { passive: true });
}

/* --------------------------------------------------------------------------
   2. FADE-IN ON SCROLL (IntersectionObserver)
   -------------------------------------------------------------------------- */
function initScrollFadeIn() {
  const targets = document.querySelectorAll(
    '.section-title, .section-subtitle, .product-card, .step-card, .testimonial-card, .insta-item, .about-visual, .about-text-content'
  );

  targets.forEach(el => {
    el.classList.add('reveal-on-scroll');
  });

  const observerOptions = {
    root: null,
    rootMargin: '0px 0px -50px 0px',
    threshold: 0.12
  };

  const observer = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        obs.unobserve(entry.target);
      }
    });
  }, observerOptions);

  targets.forEach(el => observer.observe(el));

  // Re-observe if products or reviews are rendered dynamically via Firestore
  document.addEventListener('productsRendered', () => {
    const newCards = document.querySelectorAll('.product-card:not(.reveal-on-scroll)');
    newCards.forEach(card => {
      card.classList.add('reveal-on-scroll');
      observer.observe(card);
    });
  });

  document.addEventListener('reviewsRendered', () => {
    const newTestimonials = document.querySelectorAll('.testimonial-card:not(.reveal-on-scroll)');
    newTestimonials.forEach(card => {
      card.classList.add('reveal-on-scroll');
      observer.observe(card);
    });
  });
}


/* --------------------------------------------------------------------------
   3. SMOOTH SCROLLING FOR NAV LINKS
   -------------------------------------------------------------------------- */
function initSmoothScroll() {
  const links = document.querySelectorAll('a[href^="#"]');
  
  links.forEach(link => {
    link.addEventListener('click', (e) => {
      const targetId = link.getAttribute('href');
      if (targetId === '#' || !targetId) return;

      const targetEl = document.querySelector(targetId);
      if (targetEl) {
        e.preventDefault();

        // Close mobile menu if open
        const mainNav = document.querySelector('.main-nav');
        const toggleBtn = document.querySelector('.mobile-toggle');
        if (mainNav && mainNav.classList.contains('is-open')) {
          mainNav.classList.remove('is-open');
          if (toggleBtn) toggleBtn.classList.remove('active');
          document.body.style.overflow = '';
        }

        const headerOffset = 100;
        const elementPosition = targetEl.getBoundingClientRect().top;
        const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

        window.scrollTo({
          top: offsetPosition,
          behavior: 'smooth'
        });
      }
    });
  });
}

/* --------------------------------------------------------------------------
   4. RESPONSIVE MOBILE MENU TOGGLE
   -------------------------------------------------------------------------- */
function initMobileMenu() {
  const headerContainer = document.querySelector('.header-container');
  const mainNav = document.querySelector('.main-nav');
  if (!headerContainer || !mainNav) return;

  let toggleBtn = document.querySelector('.mobile-toggle');
  if (!toggleBtn) {
    toggleBtn = document.createElement('button');
    toggleBtn.className = 'mobile-toggle';
    toggleBtn.setAttribute('aria-label', 'Toggle Navigation Menu');
    toggleBtn.innerHTML = '<span></span><span></span><span></span>';
    headerContainer.insertBefore(toggleBtn, headerContainer.children[1] || null);
  }

  const closeMenu = () => {
    mainNav.classList.remove('is-open');
    toggleBtn.classList.remove('active');
    document.body.style.overflow = '';
  };

  toggleBtn.addEventListener('click', () => {
    const isOpen = mainNav.classList.toggle('is-open');
    toggleBtn.classList.toggle('active', isOpen);
    document.body.style.overflow = isOpen ? 'hidden' : '';
  });

  // Close menu on nav link click or button click inside nav
  mainNav.addEventListener('click', (e) => {
    if (e.target.closest('.nav-link') || e.target.closest('.btn-change-collection') || e.target === mainNav) {
      closeMenu();
    }
  });

  // Close menu on Escape key press
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mainNav.classList.contains('is-open')) {
      closeMenu();
    }
  });
}

/* --------------------------------------------------------------------------
   5. LIGHTWEIGHT MAGNETIC BUTTON HOVER EFFECTS
   -------------------------------------------------------------------------- */
function initButtonHoverEffects() {
  const buttons = document.querySelectorAll('.btn');

  buttons.forEach(btn => {
    btn.addEventListener('mousemove', (e) => {
      const rect = btn.getBoundingClientRect();
      const x = e.clientX - rect.left - rect.width / 2;
      const y = e.clientY - rect.top - rect.height / 2;

      btn.style.transform = `translate(${x * 0.08}px, ${y * 0.08 - 2}px)`;
    });

    btn.addEventListener('mouseleave', () => {
      btn.style.transform = '';
    });
  });
}

/* --------------------------------------------------------------------------
   6. PREMIUM LANDING SELECTION OVERLAY CONTROLLER WITH BROWSER BACK NAVIGATION
   -------------------------------------------------------------------------- */
function initLandingOverlay() {
  const overlay = document.getElementById('landing-overlay');
  if (!overlay) return;

  let isTransitioning = false;

  // Determine initial category from URL parameters or session storage
  const getInitialCategory = () => {
    const urlParams = new URLSearchParams(window.location.search);
    const catFromUrl = urlParams.get('category');
    if (catFromUrl === 'lamp' || catFromUrl === 'propeller' || catFromUrl === 'custom' || catFromUrl === 'all') {
      return catFromUrl;
    }
    const savedCategory = sessionStorage.getItem('irahni_category');
    if (savedCategory === 'lamp' || savedCategory === 'propeller' || savedCategory === 'custom') {
      return savedCategory;
    }
    return null;
  };

  /**
   * Smoothly displays the Initial Collection Selection Page
   * @param {boolean} pushHistory Whether to push a new entry to browser history
   */
  const showLandingOverlay = (pushHistory = false) => {
    isTransitioning = false;

    if (pushHistory) {
      history.pushState({ view: 'landing' }, '', window.location.pathname);
    }

    sessionStorage.removeItem('irahni_category');

    // Reset overlay layout and classes
    overlay.style.display = 'flex';
    overlay.style.pointerEvents = 'auto';
    overlay.classList.remove('fade-out', 'is-transitioning');

    const panels = overlay.querySelectorAll('.landing-panel');
    panels.forEach(p => {
      p.classList.remove('selected');
      p.style.pointerEvents = 'auto';
    });

    // Force browser reflow so transition is primed cleanly for next click
    void overlay.offsetHeight;

    document.body.classList.add('landing-active');
    document.body.classList.remove('filter-lamp', 'filter-propeller', 'filter-custom');

    // Notify products loader to reset collection
    document.dispatchEvent(new CustomEvent('categoryFilterChanged', { detail: { category: 'all' } }));
  };

  /**
   * Smoothly executes the rolling/slide transition and activates the chosen collection
   * @param {string} targetCategory Target category ('lamp' | 'propeller' | 'custom' | 'all')
   * @param {boolean} pushHistory Whether to push a new entry to browser history
   * @param {HTMLElement|null} clickedPanel The panel element clicked
   */
  const handleSelection = (targetCategory, pushHistory = false, clickedPanel = null) => {
    if (isTransitioning) return;
    isTransitioning = true;

    // Immediately disable pointer events on overlay to block repeated/rapid clicks
    overlay.style.pointerEvents = 'none';
    const panels = overlay.querySelectorAll('.landing-panel');
    panels.forEach(p => p.style.pointerEvents = 'none');

    // Identify target panel if not provided
    if (!clickedPanel && targetCategory) {
      if (targetCategory === 'lamp') clickedPanel = overlay.querySelector('.left-panel');
      else if (targetCategory === 'propeller') clickedPanel = overlay.querySelector('.right-panel');
      else if (targetCategory === 'custom') clickedPanel = overlay.querySelector('.custom-panel');
    }

    if (clickedPanel) {
      clickedPanel.classList.add('selected');
    }
    overlay.classList.add('is-transitioning');

    if (pushHistory) {
      const targetUrl = window.location.pathname + (targetCategory && targetCategory !== 'all' ? `?category=${targetCategory}` : '');
      history.pushState({ view: 'collection', category: targetCategory }, '', targetUrl);
    }

    sessionStorage.setItem('irahni_category', targetCategory);
    document.body.classList.remove('filter-lamp', 'filter-propeller', 'filter-custom');
    if (targetCategory && targetCategory !== 'all') {
      document.body.classList.add('filter-' + targetCategory);
    }

    // Two-frame requestAnimationFrame guarantees starting style is painted before transition fires
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        overlay.classList.add('fade-out');
      });
    });

    // Wait for the full transition duration before removing overlay & scrolling
    setTimeout(() => {
      overlay.style.display = 'none';
      overlay.classList.remove('fade-out', 'is-transitioning');
      panels.forEach(p => {
        p.classList.remove('selected');
        p.style.pointerEvents = 'auto';
      });
      overlay.style.pointerEvents = 'auto';
      document.body.classList.remove('landing-active');

      // Notify products loader to filter catalog dynamically
      document.dispatchEvent(new CustomEvent('categoryFilterChanged', { detail: { category: targetCategory } }));

      // Navigate smoothly to the collection section
      const collectionSection = document.getElementById('collection');
      if (collectionSection) {
        const headerOffset = 100;
        const elementPosition = collectionSection.getBoundingClientRect().top;
        const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

        window.scrollTo({
          top: offsetPosition,
          behavior: 'smooth'
        });
      }

      // Re-enable interaction lock
      isTransitioning = false;
    }, 850); // matches CSS transition timing
  };

  // Setup Initial Page / History State
  const initialCategory = getInitialCategory();
  if (initialCategory) {
    overlay.style.display = 'none';
    overlay.classList.add('fade-out');
    document.body.classList.remove('landing-active');
    if (initialCategory !== 'all') {
      document.body.classList.add('filter-' + initialCategory);
    }
    history.replaceState({ view: 'collection', category: initialCategory }, '', window.location.href);
  } else {
    document.body.classList.add('landing-active');
    history.replaceState({ view: 'landing' }, '', window.location.pathname);
  }

  // Header "Change Collection" switcher button (desktop + mobile)
  const setupChangeCollectionListener = () => {
    // Desktop button
    const btn = document.getElementById('btn-change-collection');
    if (btn) {
      // De-duplicate listeners by cloning
      const newBtn = btn.cloneNode(true);
      btn.parentNode.replaceChild(newBtn, btn);
      newBtn.addEventListener('click', () => {
        showLandingOverlay(true);
      });
    }

    // Mobile nav drawer button
    const mobileBtn = document.getElementById('mobile-btn-change-collection');
    if (mobileBtn) {
      const newMobileBtn = mobileBtn.cloneNode(true);
      mobileBtn.parentNode.replaceChild(newMobileBtn, mobileBtn);
      newMobileBtn.addEventListener('click', () => {
        // Close mobile nav drawer first
        const mainNav = document.querySelector('.main-nav');
        const toggleBtn = document.querySelector('.mobile-toggle');
        if (mainNav && mainNav.classList.contains('is-open')) {
          mainNav.classList.remove('is-open');
          if (toggleBtn) toggleBtn.classList.remove('active');
          document.body.style.overflow = '';
        }
        showLandingOverlay(true);
      });
    }
  };
  setupChangeCollectionListener();

  // Unified panel click & keyboard event handlers (prevents bubbling double-triggers)
  const panels = overlay.querySelectorAll('.landing-panel');
  panels.forEach(panel => {
    panel.addEventListener('click', (e) => {
      if (isTransitioning) return;
      const exploreBtn = panel.querySelector('.explore-btn');
      const target = (e.target.closest('.explore-btn') || exploreBtn)?.dataset.target;
      if (target) {
        handleSelection(target, true, panel);
      }
    });

    panel.addEventListener('keydown', (e) => {
      if (isTransitioning) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const exploreBtn = panel.querySelector('.explore-btn');
        const target = exploreBtn?.dataset.target;
        if (target) {
          handleSelection(target, true, panel);
        }
      }
    });
  });

  // Browser Back / Forward Navigation Handler (popstate)
  window.addEventListener('popstate', (e) => {
    const state = e.state;

    // 1. If Fullscreen Zoom modal is open, close it on back
    const zoomOverlay = document.getElementById('gallery-zoom-overlay');
    if (zoomOverlay && zoomOverlay.classList.contains('open')) {
      if (typeof window.closeZoomDirect === 'function') {
        window.closeZoomDirect();
      } else {
        zoomOverlay.classList.remove('open');
        document.body.style.overflow = '';
      }
      // If we popped from zoom back to collection, remain on collection
      if (state && state.view === 'collection') {
        return;
      }
    }

    // 2. Handle Landing vs Collection Navigation
    if (!state || state.view === 'landing') {
      // Return to Initial Collection Selection Page
      showLandingOverlay(false);
    } else if (state.view === 'collection') {
      const cat = state.category || 'all';
      if (overlay.style.display !== 'none' && !overlay.classList.contains('fade-out')) {
        handleSelection(cat, false);
      } else {
        // Overlay already hidden: update active filter & notify
        sessionStorage.setItem('irahni_category', cat);
        document.body.classList.remove('filter-lamp', 'filter-propeller', 'filter-custom');
        if (cat !== 'all') {
          document.body.classList.add('filter-' + cat);
        }
        document.dispatchEvent(new CustomEvent('categoryFilterChanged', { detail: { category: cat } }));
      }
    }
  });
}
