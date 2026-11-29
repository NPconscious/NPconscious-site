const CALM_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
const cleanups: Array<() => void> = [];

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function cleanupMotion(): void {
  while (cleanups.length > 0) {
    const stop = cleanups.pop();
    if (stop) stop();
  }
}

function initScrollHeader(): void {
  const nav = document.getElementById("site-nav-pill");
  if (!nav) return;

  const update = () => {
    if (window.scrollY > 12) {
      nav.classList.add("is-scrolled");
    } else {
      nav.classList.remove("is-scrolled");
    }
  };

  update();
  window.addEventListener("scroll", update, { passive: true });
  cleanups.push(() => window.removeEventListener("scroll", update));
}

function initMobileMenu(): void {
  const toggleBtn = document.getElementById("mobile-nav-toggle");
  const closeBtn = document.getElementById("mobile-nav-close");
  const drawer = document.getElementById("mobile-navigation");
  const overlay = document.getElementById("mobile-nav-overlay");

  if (!toggleBtn || !drawer || !overlay) return;

  const openMenu = () => {
    toggleBtn.setAttribute("aria-expanded", "true");
    drawer.classList.add("is-open");
    overlay.classList.add("is-open");
    document.body.style.overflow = "hidden";
    closeBtn?.focus();
  };

  const closeMenu = () => {
    toggleBtn.setAttribute("aria-expanded", "false");
    drawer.classList.remove("is-open");
    overlay.classList.remove("is-open");
    document.body.style.overflow = "";
  };

  const onToggle = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
    const isOpen = toggleBtn.getAttribute("aria-expanded") === "true";
    if (isOpen) closeMenu();
    else openMenu();
  };

  const onClose = (e: Event) => {
    e.preventDefault();
    closeMenu();
    toggleBtn.focus();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && toggleBtn.getAttribute("aria-expanded") === "true") {
      closeMenu();
      toggleBtn.focus();
    }
  };

  toggleBtn.addEventListener("click", onToggle);
  closeBtn?.addEventListener("click", onClose);
  overlay.addEventListener("click", onClose);
  document.addEventListener("keydown", onKeyDown);

  const drawerLinks = Array.from(drawer.querySelectorAll("a"));
  drawerLinks.forEach((link) => link.addEventListener("click", closeMenu));

  cleanups.push(() => {
    toggleBtn.removeEventListener("click", onToggle);
    closeBtn?.removeEventListener("click", onClose);
    overlay.removeEventListener("click", onClose);
    document.removeEventListener("keydown", onKeyDown);
    drawerLinks.forEach((link) => link.removeEventListener("click", closeMenu));
    document.body.style.overflow = "";
  });
}

function initHeroEntrance(): void {
  const heroItems = Array.from(document.querySelectorAll<HTMLElement>("[data-hero-reveal]"));
  if (heroItems.length === 0) return;

  if (prefersReducedMotion()) {
    heroItems.forEach((el) => {
      el.style.opacity = "1";
      el.style.transform = "none";
    });
    return;
  }

  // Animate from a visible baseline (small vertical settle only, never hiding content)
  heroItems.forEach((el, idx) => {
    if (typeof el.animate !== "function") return;
    const anim = el.animate(
      [
        { opacity: 0.85, transform: "translateY(8px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      {
        duration: 450,
        delay: idx * 50,
        easing: CALM_EASING,
        fill: "both",
      }
    );
    cleanups.push(() => anim.cancel());
  });
}

function getEffectiveTheme(): "light" | "dark" {
  const explicit = document.documentElement.dataset.theme;
  if (explicit === "light" || explicit === "dark") {
    return explicit;
  }
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function syncThemeToggleLabel(btn: HTMLElement): void {
  const effective = getEffectiveTheme();
  btn.setAttribute(
    "aria-label",
    effective === "dark" ? "Switch to light mode" : "Switch to dark mode"
  );
}

function initThemeToggle(): void {
  const btn = document.getElementById("theme-toggle");
  if (!btn) return;

  syncThemeToggleLabel(btn);

  const onClick = () => {
    const next = getEffectiveTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {
      // ignore storage failures
    }
    syncThemeToggleLabel(btn);
  };

  btn.addEventListener("click", onClick);

  const mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  const onSystemChange = () => syncThemeToggleLabel(btn);
  mq?.addEventListener("change", onSystemChange);

  cleanups.push(() => {
    btn.removeEventListener("click", onClick);
    mq?.removeEventListener("change", onSystemChange);
  });
}

function initSanctuary(): void {
  cleanupMotion();
  initThemeToggle();
  initScrollHeader();
  initMobileMenu();
  initHeroEntrance();
}

document.addEventListener("astro:before-swap", (ev: Event) => {
  cleanupMotion();
  const swapEvent = ev as Event & { newDocument?: Document };
  if (swapEvent.newDocument) {
    try {
      const saved = localStorage.getItem("theme");
      if (saved === "light" || saved === "dark") {
        swapEvent.newDocument.documentElement.dataset.theme = saved;
      } else {
        delete swapEvent.newDocument.documentElement.dataset.theme;
      }
    } catch {
      const current = document.documentElement.dataset.theme;
      if (current === "light" || current === "dark") {
        swapEvent.newDocument.documentElement.dataset.theme = current;
      }
    }
  }
});
document.addEventListener("astro:page-load", initSanctuary);
