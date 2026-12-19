/* Concrete - storefront behaviour. No dependencies, no build step. */
(() => {
  'use strict';

  const body = document.body;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- drawer plumbing ---------- */
  const focusable = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

  class Drawer extends HTMLElement {
    connectedCallback() {
      this.overlay = this.querySelector('[data-drawer-overlay]');
      this.panel = this.querySelector('[data-drawer-panel]');
      this.overlay?.addEventListener('click', () => this.close());
      this.querySelectorAll('[data-drawer-close]').forEach((button) => {
        button.addEventListener('click', () => this.close());
      });
      this.addEventListener('keydown', (event) => this.onKeydown(event));
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && this.isOpen()) this.close();
      });
    }

    isOpen() {
      return this.classList.contains('is-open');
    }

    open(trigger) {
      this.returnFocusTo = trigger || document.activeElement;
      this.classList.add('is-open');
      this.removeAttribute('hidden');
      this.returnFocusTo?.setAttribute?.('aria-expanded', 'true');
      body.classList.add('drawer-open');
      const target = this.querySelector('[data-drawer-autofocus]') || this.panel?.querySelector(focusable);
      window.requestAnimationFrame(() => target?.focus({ preventScroll: true }));
      this.dispatchEvent(new CustomEvent('drawer:open', { bubbles: true }));
    }

    close() {
      if (!this.isOpen()) return;
      this.classList.remove('is-open');
      this.setAttribute('hidden', '');
      if (!document.querySelector('.drawer.is-open')) body.classList.remove('drawer-open');
      this.returnFocusTo?.setAttribute?.('aria-expanded', 'false');
      this.returnFocusTo?.focus?.({ preventScroll: true });
      this.dispatchEvent(new CustomEvent('drawer:close', { bubbles: true }));
    }

    onKeydown(event) {
      if (event.key !== 'Tab' || !this.isOpen()) return;
      const items = [...this.panel.querySelectorAll(focusable)].filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }
  customElements.define('theme-drawer', Drawer);

  document.addEventListener('click', (event) => {
    const opener = event.target.closest('[data-drawer-open]');
    if (!opener) return;
    const drawer = document.getElementById(opener.dataset.drawerOpen);
    if (!drawer) return;
    event.preventDefault();
    drawer.open(opener);
  });

  /* ---------- cart ---------- */
  const cartUrl = (window.Shopify?.routes?.root || '/') + 'cart';

  const requestJSON = async (url, options = {}) => {
    const response = await fetch(url, {
      ...options,
      headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', ...(options.headers || {}) },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.description || data.message || 'Something went wrong.');
    return data;
  };

  const formatMoney = (cents) => {
    const format = window.Shopify?.moneyFormat || '{{amount}}';
    const amount = (Number(cents) / 100).toFixed(2);
    return format
      .replace(/\{\{\s*amount\s*\}\}/, amount)
      .replace(/\{\{\s*amount_no_decimals\s*\}\}/, Math.round(Number(cents) / 100).toString())
      .replace(/\{\{\s*amount_with_comma_separator\s*\}\}/, amount.replace('.', ','))
      .replace(/\{\{\s*amount_no_decimals_with_comma_separator\s*\}\}/, Math.round(Number(cents) / 100).toString());
  };

  const fetchCartDrawer = async () => {
    const root = window.Shopify?.routes?.root || '/';
    const response = await fetch(`${root}?sections=cart-drawer`, { headers: { Accept: 'application/json' } });
    if (!response.ok) return;
    const sections = await response.json();
    const parsed = new DOMParser().parseFromString(sections['cart-drawer'] || '', 'text/html');
    const fresh = parsed.querySelector('[data-cart-drawer-content]');
    const live = document.querySelector('cart-drawer [data-cart-drawer-content]');
    if (fresh && live) live.innerHTML = fresh.innerHTML;
  };

  const updateCartCount = async () => {
    try {
      const root = window.Shopify?.routes?.root || '/';
      const response = await fetch(`${root}cart.js`, { headers: { Accept: 'application/json' } });
      if (!response.ok) return;
      const cart = await response.json();
      document.querySelectorAll('[data-cart-count]').forEach((node) => {
        node.textContent = cart.item_count;
      });
    } catch (error) {
      /* the count is cosmetic */
    }
  };

  const refreshCart = async () => {
    await Promise.all([fetchCartDrawer(), updateCartCount()]);
  };

  class CartDrawer extends Drawer {
    open(trigger) {
      super.open(trigger);
      this.refresh();
    }

    async refresh() {
      if (!this.querySelector('[data-cart-drawer-content]')) return;
      try {
        await fetchCartDrawer();
      } catch (error) {
        /* leave the server-rendered content in place */
      }
    }
  }
  if (!customElements.get('cart-drawer')) customElements.define('cart-drawer', CartDrawer);

  const setButtonLoading = (button, loading) => {
    if (!button) return;
    button.toggleAttribute('aria-busy', loading);
    button.disabled = loading;
  };

  const showError = (form, message) => {
    const slot = form.querySelector('[data-cart-error]');
    if (!slot) return;
    slot.textContent = message;
    slot.hidden = false;
  };

  class ProductForm extends HTMLElement {
    connectedCallback() {
      this.form = this.querySelector('form[data-product-form]');
      if (!this.form) return;
      this.form.addEventListener('submit', (event) => this.onSubmit(event));
      const idInput = this.querySelector('[data-variant-id-input]');
      if (idInput) idInput.disabled = false;
      this.variantData = this.querySelector('[data-variant-json]');
      if (this.variantData) {
        this.addEventListener('change', (event) => {
          if (event.target.matches('input[data-variant-option]')) this.onVariantChange(event);
        });
      }
    }

    async onSubmit(event) {
      if (!window.fetch || this.form.dataset.cartType !== 'drawer') return;
      event.preventDefault();
      const button = this.form.querySelector('[type=submit]');
      setButtonLoading(button, true);
      const errorSlot = this.form.querySelector('[data-cart-error]');
      if (errorSlot) errorSlot.hidden = true;
      try {
        await requestJSON(this.form.action, {
          method: 'POST',
          body: new FormData(this.form),
          headers: { Accept: 'application/json' },
        });
        await refreshCart();
        const drawer = document.querySelector('cart-drawer');
        if (drawer) drawer.open(button);
        else window.location.assign(cartUrl);
      } catch (error) {
        showError(this.form, error.message);
      } finally {
        setButtonLoading(button, false);
      }
    }

    onVariantChange(event) {
      const form = this.form;
      const selected = [...this.querySelectorAll('input[data-variant-option]:checked')].map((input) => input.value);
      const variants = JSON.parse(this.variantData.textContent);
      const variant = variants.find((candidate) => candidate.options.every((option, index) => option === selected[index]));
      if (!variant) return;
      const idInput = form.querySelector('[data-variant-id-input]');
      if (idInput) idInput.value = variant.id;
      const button = form.querySelector('[data-add-to-cart]');
      const label = button?.querySelector('[data-add-to-cart-text]');
      if (button && label) {
        button.disabled = !variant.available;
        label.textContent = variant.available ? label.dataset.addLabel : label.dataset.soldOutLabel;
      }
      const priceSlot = this.querySelector('[data-product-price]');
      if (priceSlot && variant.price !== undefined) {
        const price = priceSlot.querySelector('.price');
        const onSale = variant.compare_at_price > variant.price;
        if (price) {
          price.classList.toggle('price--on-sale', onSale);
          price.classList.toggle('price--sold-out', !variant.available);
          price.innerHTML =
            '<span class="price__amount">' + formatMoney(variant.price) + '</span>' +
            (onSale ? '<s class="price__compare">' + formatMoney(variant.compare_at_price) + '</s>' : '');
        }
      }
      const url = new URL(window.location.href);
      url.searchParams.set('variant', variant.id);
      window.history.replaceState({}, '', url.toString());
      event.target.closest('.variant-picker')?.dispatchEvent(new CustomEvent('variant:selected', { bubbles: true }));
    }
  }
  customElements.define('product-form', ProductForm);

  /* quantity steppers */
  document.addEventListener('click', async (event) => {
    const stepper = event.target.closest('[data-quantity-button]');
    if (!stepper) return;
    event.preventDefault();
    const input = stepper.closest('.quantity')?.querySelector('input');
    if (!input) return;
    const step = Number(stepper.dataset.quantityButton) || 1;
    const next = Math.max(Number(input.min || 0), Number(input.value || 0) + step);
    input.value = next;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    const line = stepper.closest('[data-cart-line]');
    if (line) {
      await updateLine(line.dataset.cartLine, next);
    }
  });

  const updateLine = async (key, quantity) => {
    try {
      await requestJSON(`${window.Shopify?.routes?.root || '/'}cart/change.js`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ id: key, quantity }),
      });
      await refreshCart();
      const drawer = document.querySelector('cart-drawer');
      if (document.querySelector('.cart-page')) {
        window.location.reload();
      } else if (drawer && drawer.isOpen()) {
        drawer.refresh();
      }
    } catch (error) {
      window.location.reload();
    }
  };

  document.addEventListener('change', (event) => {
    const input = event.target.closest('[data-cart-quantity]');
    if (!input) return;
    const line = input.closest('[data-cart-line]');
    if (!line) return;
    updateLine(line.dataset.cartLine, Math.max(0, Number(input.value) || 0));
  });

  /* ---------- predictive search ---------- */
  class PredictiveSearch extends HTMLElement {
    connectedCallback() {
      this.input = this.querySelector('input[type=search]');
      this.results = this.querySelector('[data-predictive-results]');
      this.endpoint = this.dataset.endpoint;
      this.timer = null;
      if (!this.input || !this.results) return;
      this.input.addEventListener('input', () => this.onInput());
      this.input.addEventListener('focus', () => {
        if (this.results.childElementCount) this.results.hidden = false;
      });
      document.addEventListener('click', (event) => {
        if (!this.contains(event.target)) this.results.hidden = true;
      });
      this.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') this.results.hidden = true;
      });
    }

    onInput() {
      window.clearTimeout(this.timer);
      const term = this.input.value.trim();
      if (term.length < 2) {
        this.results.hidden = true;
        return;
      }
      this.timer = window.setTimeout(() => this.search(term), 220);
    }

    async search(term) {
      const url = new URL(this.endpoint, window.location.origin);
      url.searchParams.set('q', term);
      url.searchParams.set('resources[type]', this.dataset.resources || 'product');
      url.searchParams.set('resources[limit]', this.dataset.limit || '4');
      url.searchParams.set('section_id', 'predictive-search');
      try {
        const response = await fetch(url.toString());
        if (!response.ok) throw new Error('search failed');
        const html = await response.text();
        const parsed = new DOMParser().parseFromString(html, 'text/html');
        const fresh = parsed.querySelector('[data-predictive-results]');
        if (fresh) {
          this.results.innerHTML = fresh.innerHTML;
          this.results.hidden = false;
        }
      } catch (error) {
        this.results.hidden = true;
      }
    }
  }
  customElements.define('predictive-search', PredictiveSearch);

  /* ---------- facets ---------- */
  document.addEventListener('change', (event) => {
    const target = event.target;
    if (!target.matches('input, select')) return;
    const form = target.form && target.form.matches('[data-facets-form]') ? target.form : target.closest('form[data-facets-form]');
    if (!form) return;
    form.dispatchEvent(new CustomEvent('facets:submit', { bubbles: true }));
    form.submit();
  });

  /* ---------- reveal on scroll ---------- */
  const revealables = document.querySelectorAll('.reveal');
  if (revealables.length && !reduceMotion.matches && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    revealables.forEach((element) => observer.observe(element));
  } else {
    revealables.forEach((element) => element.classList.add('is-visible'));
  }

  /* ---------- sticky header shadow ---------- */
  const header = document.querySelector('[data-header]');
  if (header && !header.classList.contains('header--transparent')) {
    const onScroll = () => {
      header.classList.toggle('is-scrolled', window.scrollY > 8);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ---------- variant availability on cards (quick add) ---------- */
  document.addEventListener('submit', async (event) => {
    const form = event.target.closest('form[data-quick-add]');
    if (!form) return;
    event.preventDefault();
    const button = form.querySelector('[type=submit]');
    setButtonLoading(button, true);
    try {
      const data = await requestJSON(`${window.Shopify?.routes?.root || '/'}cart/add.js`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ items: [{ id: Number(form.dataset.variantId), quantity: 1 }] }),
      });
      await refreshCart();
      const drawer = document.querySelector('cart-drawer');
      if (drawer) drawer.open(button);
      else window.location.assign(cartUrl);
    } catch (error) {
      window.location.assign(form.dataset.productUrl || cartUrl);
    } finally {
      setButtonLoading(button, false);
    }
  });
})();

/* Concrete additions: sticky add to cart, quick add popover. Progressive: without JS nothing here runs and the base behaviour stays. */
(() => {
  const sticky = document.querySelector('[data-sticky-atc]');
  const mainButton = document.querySelector('[data-add-to-cart]');
  if (sticky && mainButton && 'IntersectionObserver' in window) {
    sticky.hidden = false;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const scrolledPast = !e.isIntersecting && e.boundingClientRect.top < 0;
        sticky.classList.toggle('is-visible', scrolledPast);
      }
    }, { threshold: 0 });
    io.observe(mainButton);
    const submit = sticky.querySelector('[data-sticky-submit]');
    if (submit) {
      submit.addEventListener('click', () => {
        const form = mainButton.closest('form');
        if (!form) return;
        if (form.requestSubmit) form.requestSubmit(mainButton); else form.submit();
      });
    }
    document.addEventListener('variant:selected', () => {
      const price = document.querySelector('[data-product-price] .price__amount');
      const target = sticky.querySelector('[data-sticky-price]');
      if (price && target) target.textContent = price.textContent.trim();
      const sBtn = sticky.querySelector('[data-sticky-submit]');
      if (sBtn) {
        sBtn.disabled = mainButton.disabled;
        sBtn.textContent = mainButton.textContent.trim();
      }
    });
  }

  const closeAll = () => document.querySelectorAll('.quick-add-popover.is-open').forEach((p) => p.classList.remove('is-open'));
  document.addEventListener('click', async (event) => {
    const opener = event.target.closest('[data-quick-add-open]');
    if (opener) {
      const wrap = opener.closest('[data-quick-add-wrap]');
      const dataEl = wrap && wrap.querySelector('[data-quick-add-variants]');
      if (!dataEl) return;
      event.preventDefault();
      let variants = [];
      try { variants = JSON.parse(dataEl.textContent); } catch (error) { return; }
      let pop = wrap.querySelector('.quick-add-popover');
      if (!pop) {
        pop = document.createElement('div');
        pop.className = 'quick-add-popover';
        pop.setAttribute('role', 'dialog');
        pop.setAttribute('aria-label', 'Choose an option');
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'quick-add-popover__close';
        close.setAttribute('aria-label', 'Close');
        close.textContent = '\u00d7';
        const list = document.createElement('div');
        list.className = 'quick-add-popover__list';
        variants.forEach((variant) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'quick-add-popover__option';
          button.textContent = variant.title;
          button.disabled = !variant.available;
          button.dataset.variantId = variant.id;
          list.appendChild(button);
        });
        pop.append(close, list);
        wrap.appendChild(pop);
        close.addEventListener('click', closeAll);
      }
      const isOpen = pop.classList.contains('is-open');
      closeAll();
      if (!isOpen) pop.classList.add('is-open');
      return;
    }
    const option = event.target.closest('.quick-add-popover__option');
    if (option) {
      event.preventDefault();
      const root = (window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/';
      try {
        await fetch(root + 'cart/add.js', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ items: [{ id: Number(option.dataset.variantId), quantity: 1 }] })
        });
        const response = await fetch(root + 'cart.js', { headers: { Accept: 'application/json' } });
        const cart = await response.json();
        document.querySelectorAll('[data-cart-count]').forEach((node) => { node.textContent = cart.item_count; });
        closeAll();
        const drawer = document.querySelector('cart-drawer');
        if (drawer) drawer.open(option); else window.location.assign(root + 'cart');
      } catch (error) {
        window.location.assign(option.closest('[data-quick-add-wrap]').querySelector('a').href);
      }
      return;
    }
    if (!event.target.closest('.quick-add-popover')) closeAll();
  });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeAll(); });
})();
