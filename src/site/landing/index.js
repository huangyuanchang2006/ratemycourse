import { getAuth, getContributorWall } from "../../identity/index.js";
import { createSavedCourses } from "../../catalog/index.js";
import {
  renderBayHero,
  updateBayHeroCopy,
  renderBayCredits,
  mountBayScroll,
} from "./bay-hero.js";
import { COURSE_PREVIEWS } from "./previews.js";

const FEATURED_WALL_IDS = Object.freeze([
  "f6669b7c-2104-4dcb-ba10-decd41fc130f", // Chambers
  "d56cca0a-787e-413d-8b96-9a513beaf322", // Cindy
  "dcd6262c-bbd0-442d-b639-9b39ad564cf7", // Richard
  "6b81c480-22c4-431f-abef-4e3d43b8fcc9", // Star
]);

const BOOKMARK_ICON = `<svg class="save-icon" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" focusable="false"><path d="M5 3.5h10a.5.5 0 0 1 .5.5v12.8a.4.4 0 0 1-.66.3L10 13.1l-4.84 4a.4.4 0 0 1-.66-.3V4a.5.5 0 0 1 .5-.5Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`;

const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c],
  );

function deepActiveElement() {
  let el = document.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return el;
}

const LANG_OPTIONS = Object.freeze([
  { code: "en", short: "EN", label: "English" },
  { code: "ja", short: "日本語", label: "日本語" },
  { code: "zh", short: "中文", label: "中文" },
]);

function detectLandingLanguage() {
  try {
    const saved = localStorage.getItem("odyssey-community-language");
    if (["en", "ja", "zh"].includes(saved)) return saved;
  } catch {
    // Storage can be restricted in private browsing contexts.
  }
  const nav = (navigator.language || "").toLowerCase();
  if (nav.startsWith("zh")) return "zh";
  if (nav.startsWith("ja")) return "ja";
  return "en";
}

export function mountLanding() {
  const app = document.querySelector("#app");
  const modal = document.querySelector("#modal");
  const toastNode = document.querySelector("#toast");
  if (!app || !modal) return;

  const $ = (selector, root = document) => root.querySelector(selector);
  const controller = new AbortController();
  const listen = (el, type, fn, options = {}) =>
    el.addEventListener(type, fn, { ...options, signal: controller.signal });

  let lang = detectLandingLanguage();
  let langMenuOpen = false;
  let langMenuMode = null;
  let langOpenTimer = 0;
  let langLeaveTimer = 0;

  let authClient = null;
  let savedCourses = null;
  let currentSession = null;
  let activeCourseIndex = 0;
  let allowedWallIds = new Set();
  let wallPending = false;
  let signingIn = false;
  let destroyed = false;
  let returnFocus = null;
  let target = "./#/browse";
  let pendingSaveCourseId = "";
  let toastTimer = 0;
  let stopHero = () => {};
  let studentCarousel = { setLang() {}, unmount() {} };
  let studentMountToken = 0;
  let swipeStart = null;
  let scrollFrame = 0;

  const zh = () => lang === "zh";
  const ja = () => lang === "ja";
  const t = (en, cn, jp = en) => (zh() ? cn : ja() ? jp : en);
  const htmlLang = () => (zh() ? "zh-CN" : ja() ? "ja" : "en");
  const currentLangShort = () =>
    LANG_OPTIONS.find((item) => item.code === lang)?.short || "EN";

  function showToast(message) {
    if (!toastNode || !message) return;
    toastNode.textContent = message;
    toastNode.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastNode.classList.remove("is-visible");
    }, 3600);
  }

  function showSaveFlash(flash) {
    if (!flash) return;
    if (flash.saved) {
      showToast(
        flash.alreadySaved
          ? t(
              "Already in My semester.",
              "这门课已在「我的学期」中。",
              "すでに「マイセメスター」に保存されています。",
            )
          : t(
              "Saved to My semester.",
              "已加入「我的学期」。",
              "「マイセメスター」に保存しました。",
            ),
      );
    } else if (flash.error) {
      showToast(
        t(
          "Could not save course: ",
          "保存课程失败：",
          "科目を保存できませんでした：",
        ) + flash.error,
      );
    }
  }

  async function syncSavedForSession(nextSession, { force = false } = {}) {
    if (!savedCourses) return;
    if (!nextSession) {
      savedCourses.reset();
      updateCourseCarousel();
      return;
    }
    try {
      await savedCourses.load(nextSession, { force });
    } catch {
      // Leave unsaved state truthfully if load fails.
    }
    if (!destroyed) updateCourseCarousel();
  }

  function syncAuthButton(nextSession) {
    currentSession = nextSession || null;
  }

  const authPromise = getAuth()
    .then(async (auth) => {
      authClient = auth;
      savedCourses = createSavedCourses(auth.client);
      syncAuthButton(auth.session);
      await auth.ready;
      if (destroyed) return auth;
      syncAuthButton(auth.session);
      showSaveFlash(auth.consumeSaveFlash?.());
      await syncSavedForSession(auth.session);
      return auth;
    })
    .catch(() => null);

  function setLangMenuOpen(
    nextOpen,
    { restoreFocus = false, mode = "click" } = {},
  ) {
    clearTimeout(langOpenTimer);
    clearTimeout(langLeaveTimer);
    langOpenTimer = 0;
    langLeaveTimer = 0;
    langMenuOpen = Boolean(nextOpen);
    langMenuMode = langMenuOpen ? mode : null;
    const wrap = $("[data-lang-menu]", app);
    const trigger = $("[data-action='lang-toggle']", app);
    const menu = $("#landing-lang-popover", app);
    if (!wrap || !trigger || !menu) return;
    wrap.classList.toggle("is-open", langMenuOpen);
    trigger.setAttribute("aria-expanded", String(langMenuOpen));
    menu.hidden = !langMenuOpen;
    if (!langMenuOpen && restoreFocus) {
      trigger.focus({ preventScroll: true });
    }
  }

  function syncScrollHeader() {
    const headerEl = $(".site-header", app);
    if (!headerEl) return;
    const scrolled = window.scrollY > 80;
    headerEl.classList.toggle("is-scrolled", scrolled);

    const libraryLink = $('[data-nav-slot="library"]', app);
    if (libraryLink) {
      const heroCta = $(".bay-cta", app);
      const heroParent = $(".hero-parent", app);
      let pastHeroCta = window.scrollY > window.innerHeight * 0.45;
      if (heroCta) {
        const rect = heroCta.getBoundingClientRect();
        const hiddenFirstStage =
          Boolean(heroParent?.inert) ||
          heroParent?.getAttribute("aria-hidden") === "true";
        pastHeroCta = hiddenFirstStage || rect.bottom < 64;
      }
      libraryLink.classList.toggle("is-cta-active", pastHeroCta);
    }
  }

  function header() {
    return `<header class="site-header">
      <nav class="site-nav" aria-label="${t("Main navigation", "主导航", "メインナビゲーション")}">
        <a href="./#/browse" data-gate="./#/browse" data-nav-slot="library"><span class="nav-link-inner">${t("Course library", "课程库", "授業一覧")}</span></a>
        <a href="guide.html" data-nav-slot="guide">${t("Course guide", "选课指南", "履修ガイド")}</a>
        <a href="./#/about" data-nav-slot="about">${t("About", "关于", "概要")}</a>
        <div class="lang-menu" data-lang-menu>
          <button class="lang" type="button" data-action="lang-toggle" aria-haspopup="menu" aria-expanded="false" aria-controls="landing-lang-popover" aria-label="${t("Choose language", "选择语言", "言語を選択")}">
            <span class="lang-current">${esc(currentLangShort())}</span><span class="lang-caret" aria-hidden="true">▾</span>
          </button>
          <div class="lang-popover" id="landing-lang-popover" role="menu" aria-label="${t("Interface language", "界面语言", "表示言語")}" hidden>
            ${LANG_OPTIONS.map(
              (item) =>
                `<button class="lang-option${lang === item.code ? " is-active" : ""}" type="button" role="menuitemradio" aria-checked="${lang === item.code}" data-action="lang-select" data-lang="${item.code}"><span>${esc(item.label)}</span></button>`,
            ).join("")}
          </div>
        </div>
      </nav>
    </header>`;
  }

  function renderQuote(review) {
    const destination = `./#/course/${encodeURIComponent(review.courseId)}`;
    const body = zh()
      ? `<p lang="${review.originalLang}">${esc(review.original)}</p>`
      : `<p lang="en">${esc(review.translationEn)}</p>
         <details class="quote-original">
           <summary>${t("Translated from Chinese original · Read original", "查看原文", "中国語原文からの英訳 · 原文を読む")}</summary>
           <p lang="${review.originalLang}">${esc(review.original)}</p>
         </details>`;
    return `<blockquote>
      ${body}
      <div class="quote-footer">
        <cite>${esc(review.author)}</cite>
        <a class="quote-link" href="${destination}" data-gate="${destination}">${t("Read full review", "查看完整评价", "レビュー全文を読む")} ↗</a>
      </div>
    </blockquote>`;
  }

  function renderVoicesPanel() {
    const course = COURSE_PREVIEWS[activeCourseIndex];
    const title = zh()
      ? course.titleZh
      : ja()
        ? course.titleJa || course.titleEn
        : course.titleEn;
    const courseLang = zh()
      ? course.languageZh
      : ja()
        ? course.languageJa || course.languageEn
        : course.languageEn;
    const destination = `./#/course/${encodeURIComponent(course.courseId)}`;
    const ctaLabel =
      course.reviews.length > 1
        ? t("Read full reviews", "查看完整评价", "レビュー全文を読む")
        : t("Read full review", "查看完整评价", "レビュー全文を読む");
    const isSaved = Boolean(currentSession && savedCourses?.has(course.courseId));
    const isBusy = Boolean(savedCourses?.isBusy(course.courseId));
    const saveLabel = isSaved
      ? t("Saved", "已保存", "保存済み")
      : t("Save to My semester", "加入我的学期", "マイセメスターに保存");
    return `<div class="bay-review-course">
        <p class="course-meta">${esc(course.provider)} · ${esc(courseLang)}</p>
        <h3 id="review-course-title">${esc(title)}</h3>
      </div>
      <div class="quotes">${course.reviews.map(renderQuote).join("")}</div>
      <div class="course-actions">
        <a class="button" href="${destination}" data-gate="${destination}">${ctaLabel} ↗</a>
        <button class="save-button${isSaved ? " is-saved" : ""}" type="button" data-action="save-course" data-course-id="${esc(course.courseId)}" aria-pressed="${isSaved}" ${isBusy ? "disabled" : ""}>${BOOKMARK_ICON}<span>${esc(saveLabel)}</span></button>
        <a class="detail-link" href="./#/browse" data-gate="./#/browse">${t("Browse all courses", "浏览全部课程", "すべての科目を見る")}</a>
      </div>`;
  }

  function voicesSection() {
    const total = COURSE_PREVIEWS.length;
    return `<section class="voices" id="preview" aria-labelledby="voices-title">
      <div class="voices-head">
        <h2 id="voices-title">${t("What students remember", "这门课，上过才知道", "履修して初めてわかること")}</h2>
        <div class="carousel-tools">
          <span class="counter" aria-live="polite">${activeCourseIndex + 1} / ${total}</span>
          <button class="circle" type="button" data-action="prev" aria-label="${t("Previous course", "上一门课", "前の科目")}" aria-disabled="${activeCourseIndex === 0}">←</button>
          <button class="circle" type="button" data-action="next" aria-label="${t("Next course", "下一门课", "次の科目")}" aria-disabled="${activeCourseIndex === total - 1}">→</button>
        </div>
      </div>
      <article class="voice-panel" aria-labelledby="review-course-title" data-course-key="${COURSE_PREVIEWS[activeCourseIndex].key}">
        ${renderVoicesPanel()}
      </article>
    </section>`;
  }

  function catalogEntry() {
    return `<section class="official-band" aria-labelledby="catalog-entry-title">
      <h2 id="catalog-entry-title">${t("Find your next course", "找到你的下一门课", "次の授業を見つけよう")}</h2>
      <a class="button" href="./#/browse" data-gate="./#/browse">${t("Explore courses", "探索课程", "授業を探す")}</a>
    </section>`;
  }

  function footerInner() {
    return `<p class="bay-footer-journey">${t("A university journey.", "一段大学旅程。", "大学という航海。")}<br>${t("A community along the way.", "一路同行的社区。", "ともに歩むコミュニティ。")}</p>
      <p class="bay-footer-wordmark" lang="en">RateMyCourse</p>
      <div class="bay-footer-meta">
        <span>© 2026 RateMyCourse · WaseCrew</span>
        <span>${t("Built around student perspectives.", "从学生的真实视角出发。", "学生自身のリアルな視点から。")}</span>
        <a href="./#/about">${t("About", "关于", "概要")}</a>
        <a href="guide.html">${t("Course guide", "选课指南", "履修ガイド")}</a>
        <details class="bay-footer-credits">
          <summary>${t("Artwork credits", "素材署名", "素材クレジット")}</summary>
          ${renderBayCredits(t)}
        </details>
      </div>`;
  }

  function footer() {
    return `<footer class="bay-footer"><div class="bay-footer-inner">${footerInner()}</div></footer>`;
  }

  function syncStudentCarousel() {
    const section = $("#community");
    const host = $(".student-carousel-mount");
    studentCarousel.unmount();
    studentCarousel = { setLang() {}, unmount() {} };
    const token = ++studentMountToken;

    if (!section || !host) return;
    if (!allowedWallIds.size) {
      section.hidden = true;
      window.ScrollTrigger?.refresh();
      return;
    }

    section.hidden = false;
    import("./student-carousel/index.js")
      .then(({ mountStudentCarousel }) => {
        if (destroyed || token !== studentMountToken || !host.isConnected) return;
        studentCarousel = mountStudentCarousel(host, {
          lang,
          allowedIds: allowedWallIds,
          onSelectPerson(person) {
            void gate(`./#/browse?author=${encodeURIComponent(person.profileId)}`);
          },
        });
        window.ScrollTrigger?.refresh();
      })
      .catch(() => {
        if (destroyed || token !== studentMountToken || !section.isConnected)
          return;
        section.hidden = true;
        window.ScrollTrigger?.refresh();
      });
  }

  function updateCourseCarousel() {
    const panel = $(".voice-panel");
    if (!panel) return;
    const total = COURSE_PREVIEWS.length;
    panel.dataset.courseKey = COURSE_PREVIEWS[activeCourseIndex].key;
    panel.innerHTML = renderVoicesPanel();
    const counter = $(".voices .counter");
    if (counter) counter.textContent = `${activeCourseIndex + 1} / ${total}`;
    const prev = $('.voices [data-action="prev"]');
    const next = $('.voices [data-action="next"]');
    prev?.setAttribute("aria-disabled", String(activeCourseIndex === 0));
    next?.setAttribute("aria-disabled", String(activeCourseIndex === total - 1));
  }

  function stepCourse(delta) {
    const next = Math.max(
      0,
      Math.min(COURSE_PREVIEWS.length - 1, activeCourseIndex + delta),
    );
    if (next === activeCourseIndex) return;
    activeCourseIndex = next;
    updateCourseCarousel();
  }

  // Update copy in place on language toggle so scroll position, GSAP ScrollTrigger,
  // focus on the language button, and the 3D carousel remain undisturbed.
  function updateLanguageInPlace() {
    document.documentElement.lang = htmlLang();

    const skip = document.querySelector(".skip");
    if (skip)
      skip.textContent = t(
        "Skip to content",
        "跳到主要内容",
        "本文へスキップ",
      );

    const nav = $(".site-nav", app);
    if (nav) {
      nav.setAttribute(
        "aria-label",
        t("Main navigation", "主导航", "メインナビゲーション"),
      );
      const coursesInner = $('[data-nav-slot="library"] .nav-link-inner', nav);
      if (coursesInner)
        coursesInner.textContent = t("Course library", "课程库", "授業一覧");
      const guideLink = $('[data-nav-slot="guide"]', nav);
      if (guideLink)
        guideLink.textContent = t("Course guide", "选课指南", "履修ガイド");
      const aboutLink = $('[data-nav-slot="about"]', nav);
      if (aboutLink) aboutLink.textContent = t("About", "关于", "概要");
      const langTrigger = $('[data-action="lang-toggle"]', nav);
      if (langTrigger) {
        langTrigger.setAttribute(
          "aria-label",
          t("Choose language", "选择语言", "言語を選択"),
        );
        const cur = $(".lang-current", langTrigger);
        if (cur) cur.textContent = currentLangShort();
      }
      const langMenuEl = $("#landing-lang-popover", nav);
      if (langMenuEl) {
        langMenuEl.setAttribute(
          "aria-label",
          t("Interface language", "界面语言", "表示言語"),
        );
        langMenuEl
          .querySelectorAll('[data-action="lang-select"]')
          .forEach((opt) => {
            const active = opt.dataset.lang === lang;
            opt.classList.toggle("is-active", active);
            opt.setAttribute("aria-checked", String(active));
          });
      }
    }

    updateBayHeroCopy($(".bay-hero", app), t);
    studentCarousel.setLang(lang);

    const voicesTitle = $("#voices-title", app);
    if (voicesTitle)
      voicesTitle.textContent = t(
        "What students remember",
        "这门课，上过才知道",
        "履修して初めてわかること",
      );
    $('.voices [data-action="prev"]', app)?.setAttribute(
      "aria-label",
      t("Previous course", "上一门课", "前の科目"),
    );
    $('.voices [data-action="next"]', app)?.setAttribute(
      "aria-label",
      t("Next course", "下一门课", "次の科目"),
    );
    updateCourseCarousel();

    const catalogTitle = $("#catalog-entry-title", app);
    if (catalogTitle)
      catalogTitle.textContent = t(
        "Find your next course",
        "找到你的下一门课",
        "次の授業を見つけよう",
      );
    const catalogBtn = $(".official-band .button", app);
    if (catalogBtn)
      catalogBtn.textContent = t("Explore courses", "探索课程", "授業を探す");

    const footerContent = $(".bay-footer-inner", app);
    if (footerContent) footerContent.innerHTML = footerInner();
  }

  function render() {
    stopHero();
    stopHero = () => {};
    studentCarousel.unmount();
    studentCarousel = { setLang() {}, unmount() {} };

    document.documentElement.lang = htmlLang();
    document.title = "RateMyCourse · Chart your own course.";
    const skip = document.querySelector(".skip");
    if (skip)
      skip.textContent = t(
        "Skip to content",
        "跳到主要内容",
        "本文へスキップ",
      );
    app.className = "bay-landing";
    app.innerHTML = `${header()}<main id="main" tabindex="-1">${renderBayHero(t)}<section class="student-carousel-section" id="community" hidden><div class="student-carousel-mount"></div></section>${voicesSection()}${catalogEntry()}</main>${footer()}`;

    stopHero = mountBayScroll($(".bay-hero", app));
    syncScrollHeader();
    syncStudentCarousel();
  }

  function showAuthDialog({ saving = false } = {}) {
    returnFocus = deepActiveElement();
    modal.className = "bay-dialog";
    const heading = saving
      ? t(
          "Save this course to My semester.",
          "登录并自动加入「我的学期」。",
          "ログインして「マイセメスター」に保存。",
        )
      : t(
          "Welcome to the community.",
          "欢迎加入社区。",
          "コミュニティへようこそ。",
        );
    const subtitle = saving
      ? t(
          "Sign in with Google and we will save this course automatically right after you return.",
          "使用 Google 登录后，系统会自动为你保存这门课，无需重新搜索。",
          "Google でログインすると、戻った直後にこの科目が自動保存されます。",
        )
      : t(
          "Sign in with Google to continue to the course community.",
          "使用 Google 登录，继续进入课程社区。",
          "Google でログインして、履修レビューコミュニティへ進みましょう。",
        );
    modal.innerHTML = `<div class="dialog-head">
        <h2 id="dialog-title" lang="en">RateMyCourse</h2>
        <button class="dialog-close" type="button" data-action="close" aria-label="${t("Close", "关闭", "閉じる")}">×</button>
      </div>
      <div class="dialog-body">
        <div class="auth-layout">
          <div class="auth-story">
            <h3>${t("A community<br>along the way.", "一路同行的社区。", "ともに歩む<br>コミュニティ。")}</h3>
            <p>${t("Read real course experiences. Get to know the people who shared them.", "阅读真实修课经历，认识分享经历的人。", "リアルな履修体験を読み、それを書いた学生の視点を知る。")}</p>
          </div>
          <div class="auth-form">
            <h4>${heading}</h4>
            <p class="muted">${subtitle}</p>
            <button class="google-button" type="button" data-action="google">
              <span class="google-letter" aria-hidden="true">G</span>
              ${t("Continue with Google", "使用 Google 继续", "Google で続行")}
            </button>
            <p class="form-error" id="auth-error" role="alert"></p>
            <p class="auth-note">${t("Your profile and each review have their own visibility settings.", "个人资料与每条评价均可分别选择公开方式。", "プロフィールと各レビューの公開範囲は個別に設定できます。")}</p>
          </div>
        </div>
      </div>`;
    if (!modal.open) modal.showModal();
    document.body.classList.add("dialog-open");
    requestAnimationFrame(() =>
      modal.querySelector(".google-button,.dialog-close")?.focus(),
    );
  }

  function closeDialog() {
    if (modal.open) modal.close();
  }

  function navigate(destination) {
    closeDialog();
    try {
      sessionStorage.setItem("rmc-bridge-day", "1");
    } catch {}
    location.assign(destination);
  }

  async function resolveAuth() {
    const auth = await authPromise;
    if (!auth)
      throw new Error(
        t(
          "Sign-in is unavailable. Please reload and try again.",
          "登录暂不可用，请刷新后重试。",
          "ログインを準備できませんでした。再読み込みしてお試しください。",
        ),
      );
    return auth;
  }

  async function gate(destination = "./#/browse", { saveCourseId = "" } = {}) {
    target = destination;
    pendingSaveCourseId = saveCourseId;
    const hadSession = Boolean(currentSession || authClient?.session);
    if (!hadSession) showAuthDialog({ saving: Boolean(saveCourseId) });
    try {
      const client = await resolveAuth();
      await client.ready;
      if (destroyed) return;
      if (!hadSession && !modal.open) return;
      if (client.session) {
        if (saveCourseId) {
          closeDialog();
          await handleSignedInSave(saveCourseId);
        } else {
          navigate(target);
        }
      }
    } catch (error) {
      const box = $("#auth-error", modal);
      if (box) box.textContent = error.message;
    }
  }

  async function handleSignedInSave(courseId) {
    try {
      const client = await resolveAuth();
      await client.ready;
      if (destroyed || !client.session || !savedCourses) return;
      const task = savedCourses.toggle(courseId);
      updateCourseCarousel();
      const result = await task;
      if (destroyed) return;
      updateCourseCarousel();
      if (result.saved) {
        showToast(
          result.already_saved
            ? t(
                "Already in My semester.",
                "这门课已在「我的学期」中。",
                "すでに「マイセメスター」に保存されています。",
              )
            : t(
                "Saved to My semester.",
                "已加入「我的学期」。",
                "「マイセメスター」に保存しました。",
              ),
        );
      } else {
        showToast(
          t(
            "Removed from My semester.",
            "已从「我的学期」移除。",
            "「マイセメスター」から削除しました。",
          ),
        );
      }
    } catch (error) {
      if (!destroyed) {
        updateCourseCarousel();
        showToast(
          t(
            "Could not update saved course: ",
            "保存操作失败：",
            "保存状態を更新できませんでした：",
          ) +
            (error?.message ||
              t("Please try again.", "请稍后重试。", "もう一度お試しください。")),
        );
      }
    }
  }

  async function signInWithGoogle() {
    if (signingIn) return;
    const button = $('[data-action="google"]', modal);
    const errorBox = $("#auth-error", modal);
    if (!button || !errorBox) return;

    signingIn = true;
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    errorBox.textContent = "";
    try {
      const client = await resolveAuth();
      await client.ready;
      if (!client?.signInWithGoogle)
        throw new Error(
          t(
            "Sign-in is unavailable. Please reload and try again.",
            "登录暂不可用，请刷新后重试。",
            "ログインを準備できませんでした。再読み込みしてお試しください。",
          ),
        );
      try {
        sessionStorage.setItem("rmc-bridge-day", "1");
      } catch {}
      await client.signInWithGoogle(
        "community" + new URL(target, location.href).hash,
        { saveCourseId: pendingSaveCourseId },
      );
    } catch (error) {
      if (errorBox.isConnected)
        errorBox.textContent =
          error?.message ||
          t(
            "Could not start Google sign-in. Try again.",
            "未能启动 Google 登录，请重试。",
            "Google ログインを開始できませんでした。もう一度お試しください。",
          );
    } finally {
      signingIn = false;
      if (button.isConnected) {
        button.disabled = false;
        button.removeAttribute("aria-busy");
      }
    }
  }

  function applyWallVisibility(nextIds) {
    const prevKey = [...allowedWallIds].sort().join(",");
    const nextKey = [...nextIds].sort().join(",");
    if (prevKey === nextKey) return;
    allowedWallIds = nextIds;
    syncStudentCarousel();
  }

  async function refreshWall() {
    if (destroyed || wallPending || document.visibilityState !== "visible")
      return;
    wallPending = true;
    try {
      const data = await getContributorWall();
      if (destroyed) return;
      const liveIds = new Set((data?.people || []).map((p) => p.id));
      applyWallVisibility(
        new Set(FEATURED_WALL_IDS.filter((id) => liveIds.has(id))),
      );
    } catch {
      // Fail closed: never display opted-out or unverified contributors on read failure.
      if (!destroyed) applyWallVisibility(new Set());
    } finally {
      wallPending = false;
    }
  }

  listen(app, "pointerdown", (event) => {
    if (event.target.closest("[data-action='lang-toggle']")) {
      clearTimeout(langOpenTimer);
      clearTimeout(langLeaveTimer);
      langOpenTimer = 0;
      langLeaveTimer = 0;
    }
  });

  listen(document, "pointerdown", (event) => {
    const wrap = $("[data-lang-menu]", app);
    if (langMenuOpen && (!wrap || !wrap.contains(event.target))) {
      setLangMenuOpen(false);
    }
  });

  listen(document, "click", (event) => {
    const wrap = $("[data-lang-menu]", app);
    if (langMenuOpen && (!wrap || !wrap.contains(event.target))) {
      setLangMenuOpen(false);
    }
  });

  listen(app, "pointerover", (event) => {
    if (event.pointerType && event.pointerType !== "mouse") return;
    if (!window.matchMedia?.("(hover: hover) and (pointer: fine)").matches)
      return;
    if (event.target.closest("[data-lang-menu]")) {
      clearTimeout(langLeaveTimer);
      langLeaveTimer = 0;
      if (!langMenuOpen && !langOpenTimer) {
        langOpenTimer = window.setTimeout(() => {
          langOpenTimer = 0;
          if (!langMenuOpen) setLangMenuOpen(true, { mode: "hover" });
        }, 90);
      }
    }
  });

  listen(app, "pointerout", (event) => {
    if (event.pointerType && event.pointerType !== "mouse") return;
    if (!window.matchMedia?.("(hover: hover) and (pointer: fine)").matches)
      return;
    const menuWrap = event.target.closest("[data-lang-menu]");
    if (menuWrap && !menuWrap.contains(event.relatedTarget)) {
      clearTimeout(langOpenTimer);
      langOpenTimer = 0;
      if (langMenuOpen && langMenuMode === "hover") {
        clearTimeout(langLeaveTimer);
        langLeaveTimer = window.setTimeout(() => {
          langLeaveTimer = 0;
          if (langMenuMode === "hover") setLangMenuOpen(false);
        }, 160);
      }
    }
  });

  listen(document, "keydown", (event) => {
    if (!langMenuOpen) return;
    if (event.key === "Escape") {
      event.preventDefault();
      setLangMenuOpen(false, { restoreFocus: true });
      return;
    }
    if (["ArrowDown", "ArrowUp"].includes(event.key)) {
      const items = [
        ...app.querySelectorAll('#landing-lang-popover [role="menuitemradio"]'),
      ];
      if (!items.length) return;
      event.preventDefault();
      const idx = items.indexOf(document.activeElement);
      const delta = event.key === "ArrowDown" ? 1 : -1;
      const nextIdx =
        idx < 0
          ? delta > 0
            ? 0
            : items.length - 1
          : (idx + delta + items.length) % items.length;
      items[nextIdx]?.focus({ preventScroll: true });
    }
  });

  const scheduleScrollSync = () => {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      if (!destroyed) syncScrollHeader();
    });
  };
  listen(window, "scroll", scheduleScrollSync, { passive: true });
  listen(window, "resize", scheduleScrollSync, { passive: true });

  listen(document, "click", (event) => {
    const aboutDirect = event.target.closest('a[href*="#/"]');
    if (aboutDirect && !aboutDirect.dataset.gate && app.contains(aboutDirect)) {
      try {
        sessionStorage.setItem("rmc-bridge-day", "1");
      } catch {}
    }

    const el = event.target.closest("[data-action],[data-gate]");
    if (!el || (!app.contains(el) && !modal.contains(el))) return;

    if (el.dataset.gate) {
      event.preventDefault();
      setLangMenuOpen(false);
      void gate(el.dataset.gate);
      return;
    }

    const action = el.dataset.action;
    if (action === "close") {
      event.preventDefault();
      closeDialog();
    } else if (action === "save-course") {
      event.preventDefault();
      const courseId = el.dataset.courseId || "";
      if (!courseId) return;
      if (currentSession || authClient?.session) {
        void handleSignedInSave(courseId);
      } else {
        void gate(`./#/course/${encodeURIComponent(courseId)}`, {
          saveCourseId: courseId,
        });
      }
    } else if (action === "google") {
      event.preventDefault();
      void signInWithGoogle();
    } else if (action === "lang-toggle") {
      event.preventDefault();
      event.stopPropagation();
      const shouldClose = langMenuOpen && langMenuMode !== "hover";
      const next = !shouldClose;
      setLangMenuOpen(next, { mode: "click" });
      if (next && event.detail === 0) {
        app
          .querySelector(
            '#landing-lang-popover [aria-checked="true"], #landing-lang-popover button',
          )
          ?.focus({ preventScroll: true });
      }
    } else if (action === "lang-select") {
      event.preventDefault();
      const chosen = el.dataset.lang;
      const fromKeyboard = event.detail === 0;
      if (["en", "ja", "zh"].includes(chosen) && chosen !== lang) {
        lang = chosen;
        try {
          localStorage.setItem("odyssey-community-language", lang);
        } catch {}
        updateLanguageInPlace();
      }
      setLangMenuOpen(false, { restoreFocus: fromKeyboard });
    } else if (action === "prev") {
      event.preventDefault();
      stepCourse(-1);
    } else if (action === "next") {
      event.preventDefault();
      stepCourse(1);
    }
  });

  // Touch/pen swipe on course review panel; leave mouse drag free for text selection.
  listen(app, "pointerdown", (event) => {
    if (event.pointerType === "mouse") return;
    if (!event.target.closest(".voice-panel")) return;
    swipeStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });

  listen(app, "pointercancel", (event) => {
    if (swipeStart?.id === event.pointerId) swipeStart = null;
  });

  listen(app, "pointerup", (event) => {
    if (!swipeStart || swipeStart.id !== event.pointerId) return;
    const dx = event.clientX - swipeStart.x;
    const dy = event.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      stepCourse(dx < 0 ? 1 : -1);
    }
  });

  listen(modal, "click", (event) => {
    if (event.target === modal) closeDialog();
  });

  listen(modal, "close", () => {
    document.body.classList.remove("dialog-open");
    pendingSaveCourseId = "";
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
  });

  listen(window, "sils:auth", (event) => {
    const nextSession = event.detail?.session ?? authClient?.session ?? null;
    syncAuthButton(nextSession);
    void syncSavedForSession(nextSession);
  });

  listen(window, "rmc:saved-change", (event) => {
    authClient?.consumeSaveFlash?.();
    showSaveFlash(event.detail);
    if (currentSession) void syncSavedForSession(currentSession, { force: true });
  });

  const wallInterval = setInterval(() => {
    if (document.visibilityState === "visible") void refreshWall();
  }, 60000);
  listen(window, "focus", () => void refreshWall());
  listen(document, "visibilitychange", () => {
    if (document.visibilityState === "visible") void refreshWall();
  });

  render();
  void refreshWall();

  return {
    destroy() {
      destroyed = true;
      clearInterval(wallInterval);
      clearTimeout(toastTimer);
      clearTimeout(langOpenTimer);
      clearTimeout(langLeaveTimer);
      cancelAnimationFrame(scrollFrame);
      controller.abort();
      stopHero();
      studentCarousel.unmount();
      if (modal.open) modal.close();
      document.body.classList.remove("dialog-open");
    },
  };
}
