import "./navigation.js";
import { getPlatform } from "../platform/index.js";
import { getAuth, createIdentity } from "../identity/index.js";
import { createCatalog } from "../catalog/index.js";
import { createContributions } from "../contributions/index.js";
import { createAdminAccess } from "../admin/index.js";
import { copy, sourceLanguages } from "./copy.js";
import { renderAbout } from "./about.js";
import {
  $,
  escapeHtml,
  safeUrl,
  link,
  button,
  toast,
  gated,
} from "../platform/index.js";

function detectLanguage() {
  try {
    const saved = localStorage.getItem("odyssey-community-language");
    if (["en", "ja", "zh"].includes(saved)) return saved;
  } catch {}
  const nav = (navigator.language || "").toLowerCase();
  if (nav.startsWith("zh")) return "zh";
  if (nav.startsWith("ja")) return "ja";
  return "en";
}

function skeletonMarkup(path, loadingLabel) {
  const sr = `<span class="visually-hidden">${escapeHtml(loadingLabel)}</span>`;
  if (path === "course") {
    return `<div class="skeleton-wrap" role="status">${sr}
      <div class="sk-line sk-crumb"></div>
      <div class="sk-card sk-detail-head">
        <div class="sk-chips"><span class="sk-pill"></span><span class="sk-pill"></span><span class="sk-pill"></span></div>
        <div class="sk-line sk-h1"></div>
        <div class="sk-line sk-sub"></div>
      </div>
      <div class="sk-review-list">
        ${[0, 1]
          .map(
            () => `<div class="sk-review-item">
            <span class="sk-avatar"></span>
            <div class="sk-review-body">
              <div class="sk-line sk-author"></div>
              <div class="sk-chips"><span class="sk-pill"></span><span class="sk-pill"></span><span class="sk-pill"></span><span class="sk-pill"></span></div>
              <div class="sk-line"></div>
              <div class="sk-line"></div>
              <div class="sk-line sk-short"></div>
            </div>
          </div>`,
          )
          .join("")}
      </div>
    </div>`;
  }
  if (path === "share" || path === "mine") {
    return `<div class="skeleton-wrap" role="status">${sr}
      <div class="sk-line sk-h1"></div>
      <div class="sk-card sk-panel"><div class="sk-line"></div><div class="sk-line sk-short"></div></div>
    </div>`;
  }
  return `<div class="skeleton-wrap" role="status">${sr}
    <div class="sk-chips"><span class="sk-pill"></span><span class="sk-pill"></span><span class="sk-pill"></span><span class="sk-pill"></span></div>
    <div class="sk-search-capsule"></div>
    <div class="course-grid sk-grid">
      ${[0, 1, 2, 3]
        .map(
          () => `<div class="sk-card">
          <div class="sk-chips"><span class="sk-pill"></span><span class="sk-pill"></span></div>
          <div class="sk-line sk-title"></div>
          <div class="sk-line sk-sub"></div>
          <div class="sk-line sk-short"></div>
        </div>`,
        )
        .join("")}
    </div>
  </div>`;
}

async function mountWorkspace() {
  const { client, metrics } = await getPlatform(),
    auth = await getAuth(),
    main = $("#main");
  const lifecycle = new AbortController(),
    listen = (target, event, fn, options = {}) =>
      target.addEventListener(event, fn, {
        ...options,
        signal: lifecycle.signal,
      });
  let language = detectLanguage();
  const L = (en, zh, ja) =>
    language === "zh" ? zh : language === "ja" ? ja : en;
  const langShort = { en: "EN", ja: "日本語", zh: "中文" };
  const langCode = { en: "EN", ja: "JA", zh: "ZH" };
  const narrowLangMedia = window.matchMedia?.("(max-width: 480px)");
  const activeLangBadge = () =>
    (narrowLangMedia?.matches ? langCode : langShort)[language] || "EN";

  let renderVersion = 0,
    browseScrollY = 0,
    activePath = "browse";
  const t = (key) =>
    (copy[language] || copy.en)[key === "published" ? "approved" : key];
  const route = () => {
    const raw = window.location.hash.replace(/^#\/?/, "");
    const [routePath = "browse", search = ""] = raw.split("?");
    const [path = "browse", ...parts] = routePath.split("/");
    return {
      path: path || "browse",
      id: parts.join("/"),
      params: new URLSearchParams(search),
    };
  };
  const view = {
    $,
    main,
    t,
    escapeHtml,
    safeUrl,
    link,
    button,
    toast,
    route,
    signal: lifecycle.signal,
    get language() {
      return language;
    },
    get version() {
      return renderVersion;
    },
    gated: (title, description) => gated(view, title, description),
    requestRender: () => render(),
    requestHeader: () => renderHeader(),
    onAuthor: (key) => {
      catalog.selectAuthor(key);
      renderHeader();
    },
    onProfileSaved: () => {
      catalog.invalidate();
    },
    onAccountChange: () => {
      contributions.reset();
      catalog.reset();
    },
    fail: (error) =>
      toast(t("serverError") + (error?.message || t("notReady"))),
  };
  const identity = createIdentity({ client, auth, view }),
    catalog = createCatalog({ client, view, identity }),
    contributions = createContributions({
      client,
      view,
      identity,
      catalog,
      sourceLanguages,
    }),
    access = createAdminAccess(client, renderHeader);

  function showSaveFlash(flash) {
    if (!flash) return;
    if (flash.saved) {
      toast(flash.alreadySaved ? t("courseAlreadySaved") : t("courseSaved"));
    } else if (flash.error) {
      toast(t("serverError") + flash.error);
    }
  }

  function renderHeader() {
    document.documentElement.lang =
      language === "zh" ? "zh-CN" : language === "ja" ? "ja" : "en";
    $(".brand")?.setAttribute(
      "aria-label",
      L("RateMyCourse home", "RateMyCourse 首页", "RateMyCourse ホーム"),
    );
    $(".header-nav")?.setAttribute(
      "aria-label",
      L(
        "RateMyCourse navigation",
        "RateMyCourse 导航",
        "RateMyCourse ナビゲーション",
      ),
    );
    const skip = $(".skip");
    if (skip)
      skip.textContent = L(
        "Skip to main content",
        "跳到主要内容",
        "本文へスキップ",
      );

    // School pill & popover
    const schoolShort = $("[data-school-short]");
    if (schoolShort) schoolShort.textContent = L("Waseda", "早稻田", "早稲田");
    const schoolEyebrow = $("[data-school-eyebrow]");
    if (schoolEyebrow)
      schoolEyebrow.textContent = L(
        "ACTIVE CAMPUS",
        "当前上线院校",
        "対象大学",
      );
    const schoolName = $("[data-school-name]");
    if (schoolName)
      schoolName.textContent = L(
        "Waseda University",
        "早稻田大学",
        "早稲田大学",
      );
    const schoolLive = $("[data-school-live]");
    if (schoolLive) schoolLive.textContent = L("Live", "已上线", "公開中");
    const schoolNote = $("[data-school-note]");
    if (schoolNote)
      schoolNote.textContent = L(
        "All 13 undergraduate schools, GEC Open Courses, CJL & JCulP. Planned expansion to Japan SGU Type A universities in 2027.",
        "已覆盖早大全部 13 个本科学部、GEC 全校开放课、CJL 与 JCulP；计划于 2027 年扩展至日本 SGU A 类高校。",
        "全13学部・GEC全学オープン科目・CJL・JCulPに対応。2027年に日本のSGUタイプA大学への拡大を予定しています。",
      );

    // Language dropdown
    const langCur = $("[data-lang-current]");
    if (langCur) langCur.textContent = activeLangBadge();
    $("#language-toggle")?.setAttribute(
      "aria-label",
      L("Choose language", "选择语言", "言語を選択"),
    );
    $("#workspace-lang-popover")?.setAttribute(
      "aria-label",
      L("Interface language", "界面语言", "表示言語"),
    );
    document.querySelectorAll("[data-lang-select]").forEach((btn) => {
      const active = btn.dataset.langSelect === language;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-checked", String(active));
    });

    // Center nav & Write a review CTA
    const labels = {
      browse: t("browse"),
      saved: t("saved"),
      about: t("about"),
      guide: t("guide"),
    };
    const currentPath = route().path;
    document.querySelectorAll("[data-nav]").forEach((anchor) => {
      anchor.textContent = labels[anchor.dataset.nav] || anchor.textContent;
      anchor.setAttribute(
        "aria-current",
        currentPath === anchor.dataset.nav ? "page" : "false",
      );
    });
    const writeBtn = $("[data-nav-write]");
    if (writeBtn) {
      writeBtn.textContent = t("writeReview");
      writeBtn.setAttribute(
        "aria-current",
        currentPath === "share" ? "page" : "false",
      );
    }

    // Footer & Login dialog
    const footerBrand = $("#footer-brand") || $("footer>span:first-child");
    if (footerBrand)
      footerBrand.textContent = L(
        "RateMyCourse · Waseda University",
        "RateMyCourse · 早稻田大学选课社区",
        "RateMyCourse · 早稲田大学 履修コミュニティ",
      );
    const authNotice = $("#auth-notice");
    if (authNotice)
      authNotice.textContent = L(
        "Google sign-in establishes account ownership; it does not verify student status or course attendance.",
        "Google 登录仅用于账户与投稿归属，不代表学籍或修课经历已验证。",
        "Google ログインはアカウント管理および投稿者の紐付けにのみ使用され、学籍や履修事実を証明するものではありません。",
      );
    const loginTitle = $("#login-title");
    if (loginTitle)
      loginTitle.textContent = L(
        "Continue with Google",
        "使用 Google 继续",
        "Google で続行",
      );
    const loginDesc = $("#login-description");
    if (loginDesc)
      loginDesc.textContent = L(
        "Browse the official course catalog freely. Sign in to save courses to My semester, unlock full student experiences, and contribute your own.",
        "免费浏览官方课程目录；登录后可将课程加入「我的学期」、解锁完整同学评价并分享自己的体验。",
        "公式科目カタログは無料で閲覧できます。ログインすると「マイセメスター」への保存、全レビューの閲覧、体験談の投稿が可能になります。",
      );
    const loginPrivacy = $("#login-privacy");
    if (loginPrivacy)
      loginPrivacy.textContent = L(
        "Your login email is not shown on reviews or profile cards. Sign-in does not read Gmail or verify student status.",
        "登录邮箱不会显示在评价或个人名片中。此登录不读取 Gmail 邮件，也不会验证学籍。",
        "ログイン用メールアドレスがレビューやプロフィールに表示されることはありません。Gmail の読み取りや学籍確認も行いません。",
      );
    $("[data-close-login]")?.setAttribute(
      "aria-label",
      L("Close", "关闭", "閉じる"),
    );
    const modalSignIn = $("#login [data-community-signin]");
    if (modalSignIn) modalSignIn.textContent = t("signIn");

    document.title = L(
      "RateMyCourse · Find the courses that fit you",
      "RateMyCourse · 找到适合你的课程",
      "RateMyCourse · 自分に合った授業を見つける",
    );

    // Account slot
    const slot = $("#account-nav");
    if (!slot) return;
    if (identity.session) {
      const rawName =
        identity.profile?.display_name?.trim() ||
        identity.session.user?.email?.split("@")[0] ||
        L("Account", "账号", "アカウント");
      const initial = Array.from(rawName)[0]?.toUpperCase() || "U";
      const wasOpen = slot
        .querySelector("[data-dropdown='account']")
        ?.classList.contains("is-open");
      slot.innerHTML = `<div class="header-dropdown account-switcher${wasOpen ? " is-open" : ""}" data-dropdown="account">
        <button class="account-pill" type="button" data-dropdown-trigger="account" aria-haspopup="menu" aria-expanded="${Boolean(wasOpen)}" aria-controls="account-popover">
          <span class="account-avatar-mini" aria-hidden="true">${escapeHtml(initial)}</span>
          <span class="account-pill-label">${escapeHtml(rawName)}</span>
          <span class="dropdown-caret" aria-hidden="true">▾</span>
        </button>
        <div class="header-popover account-popover" id="account-popover" role="menu" ${wasOpen ? "" : "hidden"}>
          <a class="popover-item" role="menuitem" href="./#/profile" ${currentPath === "profile" ? 'aria-current="page"' : ""}>${escapeHtml(t("myProfile"))}</a>
          <a class="popover-item" role="menuitem" href="./#/mine" ${currentPath === "mine" ? 'aria-current="page"' : ""}>${escapeHtml(t("mine"))}</a>
          ${access.allowed ? `<a class="popover-item" role="menuitem" href="analytics.html">${escapeHtml(t("analytics"))}</a>` : ""}
          <hr class="popover-divider">
          <button class="popover-item is-danger" role="menuitem" type="button" data-auth-signout>${escapeHtml(t("signOut"))}</button>
        </div>
      </div>`;
    } else {
      slot.innerHTML = `<button class="button secondary compact pill-btn" type="button" data-community-signin>${escapeHtml(t("signInShort"))}</button>`;
    }
  }

  function capture() {
    identity.capture();
    contributions.capture();
  }

  async function render() {
    capture();
    const version = ++renderVersion;
    access.refresh(identity.session);
    renderHeader();
    identity.beforeRender();
    contributions.beforeRender();
    const current = route();

    if (current.path === "about") {
      main.removeAttribute("aria-busy");
      renderAbout(view);
      identity.afterRender(current);
      contributions.afterRender(current);
      renderHeader();
      identity.syncContributorWall();
      return;
    }

    main.setAttribute("aria-busy", "true");
    const needsCatalog = [
      "browse",
      "course",
      "share",
      "mine",
      "saved",
    ].includes(current.path);
    const showedSkeleton = !catalog.loaded && needsCatalog;
    if (showedSkeleton) {
      main.innerHTML = skeletonMarkup(current.path, t("loading"));
    }
    try {
      if (needsCatalog)
        await catalog.load({
          forceSaved: current.path === "saved",
          strictSaved: current.path === "saved",
        });
      if (["browse", "people"].includes(current.path))
        await identity.loadContributors();
      if (version !== renderVersion) return;
      if (current.path === "course")
        await catalog.renderCourse(decodeURIComponent(current.id), version);
      else if (current.path === "saved") await catalog.renderSaved(version);
      else if (current.path === "share")
        await contributions.renderShare(
          current.params.get("edit") || "",
          version,
        );
      else if (current.path === "mine") await contributions.renderMine(version);
      else if (current.path === "profile")
        await identity.renderProfile(version);
      else if (current.path === "people")
        await identity.renderPerson(decodeURIComponent(current.id), version);
      else {
        catalog.enter(current);
        catalog.renderBrowse();
      }
      if (version !== renderVersion) return;
      if (
        showedSkeleton &&
        !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
      ) {
        main.classList.add("is-skeleton-resolved");
        window.setTimeout(
          () => main.classList.remove("is-skeleton-resolved"),
          220,
        );
      }
      identity.afterRender(current);
      contributions.afterRender(current);
      renderHeader();
      identity.syncContributorWall();
      const metricPage = {
        browse: "browse",
        course: "course",
        share: "share",
        mine: "mine",
        profile: "profile",
        people: "person",
      }[current.path];
      if (metricPage) {
        metrics.page({
          page: metricPage,
          courseId:
            metricPage === "course" ? catalog.canonical(current.id) : null,
          viewKey: metricPage === "person" ? current.id : null,
        });
      }
      if (route().params.get("section") === "contributors")
        $("#contributors-wall")?.scrollIntoView({
          block: "start",
          behavior: "instant",
        });
      main.removeAttribute("aria-busy");
    } catch (error) {
      if (version !== renderVersion) return;
      main.removeAttribute("aria-busy");
      console.error("RateMyCourse community page failed", error);
      main.innerHTML = `<div class="empty-state"><h2>${escapeHtml(t("notReady"))}</h2><p>${escapeHtml(error?.message || "")}</p><button class="button" type="button" data-action="retry">${L("Try again", "重试", "再試行")}</button></div>`;
    }
  }

  listen(document, "click", async (event) => {
    const langBtn = event.target.closest("[data-lang-select]");
    if (langBtn) {
      event.preventDefault();
      const chosen = langBtn.dataset.langSelect;
      if (["en", "ja", "zh"].includes(chosen) && chosen !== language) {
        capture();
        language = chosen;
        try {
          localStorage.setItem("odyssey-community-language", language);
        } catch {}
        await render();
      }
      return;
    }

    if (activePath === "browse" && event.target.closest('a[href*="#/course/"]'))
      browseScrollY = scrollY;
    if (await identity.handleClick(event)) return;
    if (contributions.handleClick(event) || catalog.handleClick(event)) return;
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "share") {
      if (!identity.session) {
        identity.login("community#/share");
        return;
      }
      location.hash = "/share";
    }
    if (action === "retry") await render();
  });
  listen(document, "input", (event) => identity.handleInput(event), {
    capture: true,
  });
  listen(document, "input", (event) => {
    contributions.handleInput(event);
    catalog.handleInput(event);
  });
  listen(document, "change", (event) => {
    identity.capture();
    contributions.handleChange(event);
    catalog.handleChange(event);
  });
  listen(document, "keydown", (event) => {
    if (
      event.target.matches("#course-filter") &&
      event.key === "Enter" &&
      !event.isComposing
    ) {
      event.preventDefault();
      return;
    }
    if (
      event.target.matches("#course-search, #teacher-search") &&
      event.key === "Enter" &&
      !event.isComposing
    ) {
      event.preventDefault();
      $(".results-meta")?.scrollIntoView({
        block: "start",
        behavior: "instant",
      });
    }
  });
  listen(document, "submit", async (event) => {
    if (catalog.handleSubmit(event)) return;
    const form = event.target;
    if (form.id === "profile-form") {
      event.preventDefault();
      await identity.submit(form);
    } else if (
      form.id === "review-form" ||
      form.matches("[data-review-appeal]")
    ) {
      event.preventDefault();
      await contributions.submit(form);
    }
  });
  listen(window, "hashchange", async () => {
    const next = route().path,
      prev = activePath,
      returning = next === "browse" && prev !== "browse";
    activePath = next;

    const swap = async () => {
      await render();
      if (route().params.get("section") === "contributors")
        $("#contributors-wall")?.scrollIntoView({
          block: "start",
          behavior: "instant",
        });
      else if (route().path === "course" && route().params.get("review")) {
        const revEl = document.getElementById(
          `review-${route().params.get("review")}`,
        );
        if (revEl) revEl.scrollIntoView({ block: "center", behavior: "instant" });
        else scrollTo({ top: 0, behavior: "instant" });
      } else {
        scrollTo({ top: returning ? browseScrollY : 0, behavior: "instant" });
      }
    };

    const canTransition =
      typeof document.startViewTransition === "function" &&
      !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches &&
      prev !== next &&
      ["browse", "course", "about", "saved"].includes(next);

    if (canTransition) {
      try {
        const vt = document.startViewTransition(swap);
        await vt.finished.catch(() => {});
      } catch {
        await swap();
      }
    } else {
      await swap();
    }
  });
  listen(window, "beforeunload", (event) => {
    if (!identity.dirty && !contributions.dirty) return;
    event.preventDefault();
    event.returnValue = "";
  });
  if (narrowLangMedia) {
    listen(narrowLangMedia, "change", renderHeader);
  }
  listen(window, "resize", catalog.syncFilterPanel, { passive: true });
  listen(document, "toggle", catalog.toggle, { capture: true });
  listen(window, "sils:auth-error", () => toast(t("authError")));
  listen(window, "rmc:saved-change", (event) => {
    auth.consumeSaveFlash?.();
    showSaveFlash(event.detail);
    void catalog.refreshSaved?.();
  });
  const wallTimer = setInterval(async () => {
    if (!document.hidden && route().path === "browse") {
      await identity.loadContributors(true);
      identity.syncContributorWall();
    }
  }, 60000);
  listen(
    window,
    "pagehide",
    () => {
      clearInterval(wallTimer);
      catalog.destroy?.();
      identity.destroy();
      lifecycle.abort();
    },
    { once: true },
  );

  // Dark-to-light bridge fallback when entering courses-shell.html directly from Landing
  try {
    if (
      sessionStorage.getItem("rmc-bridge-day") === "1" &&
      !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      sessionStorage.removeItem("rmc-bridge-day");
      document.body.classList.add("is-day-entering");
      window.setTimeout(
        () => document.body.classList.remove("is-day-entering"),
        340,
      );
    }
  } catch {}

  activePath = route().path;
  renderHeader();
  if (activePath === "about") {
    await render();
    void identity.ready.then(() => {
      showSaveFlash(auth.consumeSaveFlash?.());
      renderHeader();
    });
  } else {
    await identity.ready;
    showSaveFlash(auth.consumeSaveFlash?.());
    await render();
  }
}
void mountWorkspace().catch((error) => {
  const main = $("#main");
  main.textContent = error.message;
  main.setAttribute("role", "alert");
});
