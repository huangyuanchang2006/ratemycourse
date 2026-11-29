(() => {
  "use strict";
  const header = document.querySelector(".site-header");
  if (!header) return;

  const navToggle = header.querySelector("[data-nav-toggle]");
  let langHoverOpenTimer = 0;
  let langHoverCloseTimer = 0;

  const clearLangTimers = () => {
    clearTimeout(langHoverOpenTimer);
    clearTimeout(langHoverCloseTimer);
    langHoverOpenTimer = 0;
    langHoverCloseTimer = 0;
  };

  const currentLang = () => {
    const raw = (document.documentElement.lang || "en").toLowerCase();
    if (raw.startsWith("zh")) return "zh";
    if (raw.startsWith("ja")) return "ja";
    return "en";
  };

  const syncToggleLabel = () => {
    if (!navToggle) return;
    const lang = currentLang();
    const open = header.hasAttribute("data-menu-open");
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.setAttribute(
      "aria-label",
      open
        ? lang === "zh"
          ? "关闭菜单"
          : lang === "ja"
            ? "メニューを閉じる"
            : "Close menu"
        : lang === "zh"
          ? "打开菜单"
          : lang === "ja"
            ? "メニューを開く"
            : "Open menu",
    );
  };

  const closeDropdown = (wrap, { restoreFocus = false } = {}) => {
    if (!wrap) return;
    wrap.classList.remove("is-open");
    delete wrap.dataset.openMode;
    const trigger = wrap.querySelector("[data-dropdown-trigger]");
    const popover = wrap.querySelector(".header-popover");
    trigger?.setAttribute("aria-expanded", "false");
    if (popover) popover.hidden = true;
    if (restoreFocus) trigger?.focus({ preventScroll: true });
  };

  const closeAllDropdowns = (except = null) => {
    clearLangTimers();
    header.querySelectorAll("[data-dropdown]").forEach((wrap) => {
      if (wrap !== except) closeDropdown(wrap);
    });
  };

  const openDropdown = (wrap, mode = "click") => {
    if (!wrap) return;
    closeAllDropdowns(wrap);
    wrap.classList.add("is-open");
    wrap.dataset.openMode = mode;
    const trigger = wrap.querySelector("[data-dropdown-trigger]");
    const popover = wrap.querySelector(".header-popover");
    trigger?.setAttribute("aria-expanded", "true");
    if (popover) popover.hidden = false;
  };

  const closeMobileDrawer = ({ restoreFocus = false } = {}) => {
    if (!header.hasAttribute("data-menu-open")) return;
    header.removeAttribute("data-menu-open");
    syncToggleLabel();
    if (restoreFocus) navToggle?.focus({ preventScroll: true });
  };

  navToggle?.addEventListener("click", () => {
    const next = !header.hasAttribute("data-menu-open");
    closeAllDropdowns();
    header.toggleAttribute("data-menu-open", next);
    syncToggleLabel();
  });

  header.addEventListener("pointerdown", (event) => {
    if (event.target.closest("[data-dropdown-trigger]")) {
      clearLangTimers();
    }
  });

  header.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-dropdown-trigger]");
    if (trigger) {
      event.preventDefault();
      event.stopPropagation();
      clearLangTimers();
      const wrap = trigger.closest("[data-dropdown]");
      const wasOpen = wrap?.classList.contains("is-open");
      const wasHoverOpened = wrap?.dataset.openMode === "hover";
      if (wasOpen && !wasHoverOpened) {
        closeDropdown(wrap);
      } else {
        openDropdown(wrap, "click");
        if (event.detail === 0) {
          wrap
            ?.querySelector(
              '.header-popover [aria-checked="true"], .header-popover a, .header-popover button',
            )
            ?.focus({ preventScroll: true });
        }
      }
      return;
    }

    if (event.target.closest("[data-lang-select]")) {
      const wrap = event.target.closest("[data-dropdown]");
      closeDropdown(wrap, { restoreFocus: event.detail === 0 });
      return;
    }

    if (
      event.target.closest(
        ".header-drawer a, #account-popover a, #account-popover button",
      )
    ) {
      closeAllDropdowns();
      closeMobileDrawer();
    }
  });

  // Desktop hover + ~160ms leave bridge on the language menu without racing click-to-open
  header.addEventListener("pointerover", (event) => {
    if (event.pointerType && event.pointerType !== "mouse") return;
    if (!window.matchMedia?.("(hover: hover) and (pointer: fine)").matches)
      return;
    const langWrap = event.target.closest('[data-dropdown="lang"]');
    if (langWrap) {
      clearTimeout(langHoverCloseTimer);
      langHoverCloseTimer = 0;
      if (!langWrap.classList.contains("is-open") && !langHoverOpenTimer) {
        langHoverOpenTimer = window.setTimeout(() => {
          langHoverOpenTimer = 0;
          if (!langWrap.classList.contains("is-open")) {
            openDropdown(langWrap, "hover");
          }
        }, 90);
      }
    }
  });

  header.addEventListener("pointerout", (event) => {
    if (event.pointerType && event.pointerType !== "mouse") return;
    if (!window.matchMedia?.("(hover: hover) and (pointer: fine)").matches)
      return;
    const langWrap = event.target.closest('[data-dropdown="lang"]');
    if (langWrap && !langWrap.contains(event.relatedTarget)) {
      clearTimeout(langHoverOpenTimer);
      langHoverOpenTimer = 0;
      if (langWrap.dataset.openMode === "hover") {
        clearTimeout(langHoverCloseTimer);
        langHoverCloseTimer = window.setTimeout(() => {
          langHoverCloseTimer = 0;
          if (langWrap.dataset.openMode === "hover") closeDropdown(langWrap);
        }, 160);
      }
    }
  });

  document.addEventListener("pointerdown", (event) => {
    const insideDropdown = event.target.closest(".site-header [data-dropdown]");
    if (!insideDropdown) closeAllDropdowns();
    if (
      header.hasAttribute("data-menu-open") &&
      !header.contains(event.target)
    ) {
      closeMobileDrawer();
    }
  });

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".site-header [data-dropdown]")) {
      closeAllDropdowns();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      const openWrap = header.querySelector("[data-dropdown].is-open");
      if (openWrap) {
        event.preventDefault();
        closeDropdown(openWrap, { restoreFocus: true });
        return;
      }
      if (header.hasAttribute("data-menu-open")) {
        event.preventDefault();
        closeMobileDrawer({ restoreFocus: true });
      }
      return;
    }

    if (["ArrowDown", "ArrowUp"].includes(event.key)) {
      const openWrap = header.querySelector("[data-dropdown].is-open");
      if (!openWrap) return;
      const items = [
        ...openWrap.querySelectorAll(
          '.header-popover [role="menuitemradio"], .header-popover [role="menuitem"]',
        ),
      ];
      if (!items.length) return;
      event.preventDefault();
      const idx = items.indexOf(document.activeElement);
      const delta = event.key === "ArrowDown" ? 1 : -1;
      const next =
        idx < 0
          ? delta > 0
            ? 0
            : items.length - 1
          : (idx + delta + items.length) % items.length;
      items[next]?.focus({ preventScroll: true });
    }
  });

  new MutationObserver(syncToggleLabel).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["lang"],
  });
  syncToggleLabel();

  const syncScrolled = () => {
    header.classList.toggle("is-scrolled", window.scrollY > 12);
  };
  syncScrolled();
  window.addEventListener("scroll", syncScrolled, { passive: true });

  const updateHeight = () =>
    document.documentElement.style.setProperty(
      "--site-header-height",
      `${Math.floor(header.getBoundingClientRect().height)}px`,
    );
  updateHeight();
  if (window.ResizeObserver) new ResizeObserver(updateHeight).observe(header);
  else window.addEventListener("resize", updateHeight, { passive: true });
})();
