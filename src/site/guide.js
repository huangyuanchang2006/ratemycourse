import "./navigation.js";
import { providerCatalog } from "../catalog/index.js";
import { getMetrics } from "../platform/index.js";
(() => {
  "use strict";
  const key = "odyssey-community-language";
  const detectLang = () => {
    try {
      const saved = localStorage.getItem(key);
      if (["en", "ja", "zh"].includes(saved)) return saved;
    } catch (_) {}
    const nav = (navigator.language || "").toLowerCase();
    if (nav.startsWith("zh")) return "zh";
    if (nav.startsWith("ja")) return "ja";
    return "en";
  };
  let language = detectLang();
  const langShort = { en: "EN", ja: "日本語", zh: "中文" };

  function render() {
    const directory = document.getElementById("school-directory");
    const escapeHtml = (value) =>
      String(value).replace(
        /[&<>"']/g,
        (char) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[char],
      );
    const kindLabel = (kind) => {
      if (kind === "school") {
        return language === "zh"
          ? "本科学部"
          : language === "ja"
            ? "学部"
            : "UNDERGRADUATE SCHOOL";
      }
      return language === "zh"
        ? "项目／中心"
        : language === "ja"
          ? "プログラム・センター"
          : "PROGRAMME / CENTRE";
    };
    const officialText =
      language === "zh"
        ? "官方资料"
        : language === "ja"
          ? "公式サイト"
          : "Official website";
    const browseText =
      language === "zh"
        ? "浏览课程与评价"
        : language === "ja"
          ? "授業とレビューを見る"
          : "Browse courses & reviews";
    const shareListedText =
      language === "zh"
        ? "为已收录开放课写评价"
        : language === "ja"
          ? "掲載済みのオープン科目にレビューを書く"
          : "Write a review for a listed course";
    const shareAddText =
      language === "zh"
        ? "添加课程并写评价"
        : language === "ja"
          ? "科目を追加してレビューを書く"
          : "Add a course & write a review";

    directory.innerHTML = providerCatalog
      .map(
        (item) => `<article>
      <div class="chips"><span class="pill mono">${escapeHtml(item.id)}</span><span class="pill">${escapeHtml(kindLabel(item.kind))}</span></div>
      <h3>${escapeHtml(item[language] || item.en)}</h3>${language === "zh" && item.zh !== item.ja ? `<p class="small">${escapeHtml(item.ja)}</p>` : language === "en" && item.ja ? `<p class="small">${escapeHtml(item.ja)}</p>` : ""}
      <ul class="guide-links">
        <li><a class="text-link" href="${escapeHtml(item.url)}" target="_blank" rel="noreferrer">${escapeHtml(officialText)} ↗</a></li>
        <li><a class="text-link" href="./#/browse?provider=${encodeURIComponent(item.id)}">${escapeHtml(browseText)}</a></li>
        ${item.submittable === false ? `<li><a class="text-link" href="./#/share">${escapeHtml(shareListedText)} →</a></li>` : `<li><a class="text-link" href="./#/share?provider=${encodeURIComponent(item.id)}">${escapeHtml(shareAddText)} →</a></li>`}
      </ul></article>`,
      )
      .join("");

    document.documentElement.lang =
      language === "zh" ? "zh-CN" : language === "ja" ? "ja" : "en";
    document.title =
      language === "zh"
        ? "选课指南 · RateMyCourse"
        : language === "ja"
          ? "履修ガイド · RateMyCourse"
          : "Registration guide · RateMyCourse";

    document.querySelectorAll("[data-en]").forEach((node) => {
      const next = node.dataset[language] || node.dataset.en;
      if (next) node.textContent = next;
    });

    const curBadge = document.querySelector("[data-lang-current]");
    if (curBadge) curBadge.textContent = langShort[language] || "EN";
    document.querySelectorAll("[data-lang-select]").forEach((btn) => {
      const active = btn.dataset.langSelect === language;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-checked", String(active));
    });
  }

  document.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-lang-select]");
    if (!btn) return;
    const chosen = btn.dataset.langSelect;
    if (["en", "ja", "zh"].includes(chosen) && chosen !== language) {
      language = chosen;
      try {
        localStorage.setItem(key, language);
      } catch (_) {}
      render();
    }
  });

  render();
  getMetrics().page({ page: "guide" });
})();
