import { photos } from "./photos.js";

export const wallPresentation = (() => {
  "use strict";
  const escape = (value) =>
    String(value ?? "").replace(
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
  const legacy = [
    {
      key: "richard",
      name: "Richard",
      term: "SILS 25Fall",
      image: "richard-portrait-web.jpg",
      zh: "人文历史方向，跨学科课程体验",
      ja: "人文学・歴史・学際系科目の履修体験",
      en: "Humanities, history, and interdisciplinary courses",
      wechat: "KatsuragiZakura",
      instagram: "katsuragizakura",
    },
    {
      key: "chambers",
      name: "Chambers",
      term: "SILS 26Spring",
      image: "chambers-portrait-web.jpg",
      zh: "商业、经济课程，小组合作与选课工具",
      ja: "ビジネス・経済系科目、グループワーク、履修計画ツール",
      en: "Business, Economics, group work, and course-planning tools",
      wechat: "Chambers0603",
      instagram: "chambers_s_s",
      xhs: true,
      author: true,
    },
    {
      key: "cindy",
      name: "Cindy",
      term: "SILS 26Spring",
      image: "cindy-portrait-web.png",
      zh: "商科、国际关系课程；人际交往、环境适应能力",
      ja: "ビジネス・国際関係科目、対人スキルと新しい環境への適応",
      en: "Business, International Relations, people skills, and adapting to new environments",
      wechat: "im_Cccccindyyyyy",
      instagram: "im_ccccindyyyyyyy",
    },
  ];
  function buildPeople(data = {}, language = "en", assetBase = "./assets/") {
    const zh = language === "zh",
      ja = language === "ja",
      replaced = new Set(data.replaced_legacy_keys || []),
      seen = new Set();
    const people = legacy
      .filter((p) => !replaced.has(p.key))
      .map((p) => ({
        ...p,
        wallKey: `legacy:${p.key}`,
        focus: p[language] || p.en,
        imageUrl: assetBase + p.image,
        reviewIds: data.legacy_review_ids?.[p.key] || [],
      }));
    for (const profile of data.people || []) {
      if (
        !/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(profile.id || "") ||
        !String(profile.display_name || "").trim() ||
        seen.has(profile.id)
      )
        continue;
      seen.add(profile.id);
      const previous =
        legacy.find((p) => p.key === profile.legacy_author_key) || {};
      const old = people.findIndex((p) => p.key === profile.legacy_author_key);
      if (old >= 0) people.splice(old, 1);
      // Cindy's approved historical presentation stays separate from her account identity.
      const display =
        previous.key === "cindy"
          ? {
              name: previous.name,
              term: previous.term,
              focus: previous[language] || previous.en,
              imageUrl: assetBase + previous.image,
            }
          : {
              name: profile.display_name,
              term: [profile.programme, profile.study_year]
                .filter(Boolean)
                .join(" · "),
              focus:
                profile.bio ||
                (zh
                  ? "作者尚未填写简介。"
                  : ja
                    ? "自己紹介はまだ入力されていません。"
                    : "This contributor has not added a bio yet."),
              imageUrl:
                profile.avatar_url ||
                (profile.avatar_path && previous.image
                  ? assetBase + previous.image
                  : ""),
              photoCrop: profile.photo_crops?.wall,
            };
      people.push({
        ...previous,
        ...display,
        wallKey: `profile:${profile.id}`,
        profileId: profile.id,
        reviewIds: [...new Set(profile.review_ids || [])],
      });
    }
    return people;
  }
  function mount(
    host,
    {
      language = "en",
      assetBase = "./assets/",
      data = {},
      onCourses = () => {},
    } = {},
  ) {
    const zh = language === "zh",
      ja = language === "ja",
      say = (en, cn, jp) => (zh ? cn : ja ? jp : en),
      people = buildPeople(data, language, assetBase);
    const card = (p) => {
      const name = escape(p.name),
        initial = escape(Array.from(p.name)[0]?.toUpperCase() || "?");
      const profileUrl = p.profileId
        ? `./#/people/${encodeURIComponent(p.profileId)}`
        : "";
      const cropStyle = p.photoCrop
        ? (photos || globalThis.SILS_PHOTO)?.style(p.photoCrop, "wall") || ""
        : "";
      const photo = p.imageUrl
        ? `<img src="${escape(p.imageUrl)}" alt="${name}" width="344" height="208" loading="eager" decoding="sync"${cropStyle ? ` style="${escape(cropStyle)}"` : ""}>`
        : "";
      const contacts = [
        p.wechat
          ? `<button type="button" data-wechat="${escape(p.wechat)}" aria-label="${say("Copy", "复制", "コピー")} ${name} WeChat">${say("WeChat", "微信", "WeChat")}</button>`
          : "",
        p.instagram
          ? `<a href="https://www.instagram.com/${encodeURIComponent(p.instagram)}/" target="_blank" rel="noreferrer">Instagram ↗</a>`
          : "",
        p.xhs
          ? `<a href="https://www.xiaohongshu.com/search_result?keyword=Chambers%E5%9C%A8%E4%B8%9C%E4%BA%AC" target="_blank" rel="noreferrer">${say("Xiaohongshu", "小红书", "小紅書")} ↗</a>`
          : "",
      ].join("");
      const portraitFrame = photo
        ? `<div class="namecard__portrait${p.photoCrop ? " namecard__portrait--framed" : ""}">${photo}</div>`
        : "";
      return `<article class="namecard${p.author ? " namecard--author" : ""}${photo ? "" : " namecard--no-photo"}" data-wall-key="${escape(p.wallKey)}">${portraitFrame}<div class="namecard__body"><div class="namecard__header"><span class="namecard__monogram" aria-hidden="true">${initial}</span><div class="namecard__heading"><p class="namecard__role">${p.author ? say("Website creator", "网站作者", "サイト制作者") : say("Course contributor", "课程分享者", "レビュー投稿者")}</p><h3>${profileUrl ? `<a href="${profileUrl}">${name}</a>` : name}</h3>${p.term ? `<p class="namecard__term">${escape(p.term)}</p>` : ""}</div></div><p class="namecard__focus">${escape(p.focus)}</p>${profileUrl ? `<a class="text-link namecard__profile" href="${profileUrl}">${say("View profile card", "查看公开名片", "プロフィールを見る")} ↗</a>` : ""}${contacts ? `<div class="namecard__contacts">${contacts}</div>` : ""}${!p.profileId || p.reviewIds.length ? `<button class="namecard__action" type="button" data-wall-courses="${escape(p.wallKey)}"><span>${say("Explore course experiences", "查看课程体验", "履修体験を見る")}${p.profileId ? ` · ${p.reviewIds.length}` : ""}</span><span aria-hidden="true">↗</span></button>` : `<p class="small">${say("No attributed public experiences yet", "暂无署名公开体验", "署名付きの公開レビューはまだありません")}</p>`}</div></article>`;
    };
    function collapseBrokenPortrait(image) {
      const cardEl = image?.closest(".namecard");
      if (!cardEl) return false;
      const key = cardEl.dataset.wallKey;
      const targets = key
        ? [...host.querySelectorAll(".namecard")].filter(
            (node) => node.dataset.wallKey === key,
          )
        : [cardEl];
      targets.forEach((node) => {
        node.classList.add("namecard--no-photo");
        const frame = node.querySelector(".namecard__portrait");
        if (frame) frame.hidden = true;
      });
      return true;
    }
    function imageError(event) {
      const image = event.target;
      if (image?.tagName === "IMG" && image.closest(".namecard__portrait")) {
        if (collapseBrokenPortrait(image)) setup();
      }
    }
    host.addEventListener("error", imageError, true);
    host.className = "namecard-wall";
    host.innerHTML = `<div class="namecard-wall__head"><div><h2>${say("Meet the people behind the perspectives", "看见体验背后的人", "レビューの向こうにいる学生たち")}</h2><p class="namecard-wall__intro">${say("Different backgrounds, interests, and goals shape every course experience.", "不同的基础、兴趣和选课目标，带来不同的课程体验。", "それぞれの専攻・関心・履修目的が、授業の見え方を形づくります。")}</p></div><button class="namecard-wall__toggle" type="button" aria-pressed="false">${say("Pause motion", "暂停滚动", "自動スクロール停止")}</button></div><div class="namecard-wall__viewport" tabindex="0" role="region" aria-label="${say("Course contributors, scroll horizontally", "课程分享者名片，可横向滚动", "投稿者カード一覧（横スクロール可）")}"><div class="namecard-wall__track">${people.map(card).join("")}</div></div>${people.length ? "" : `<p class="namecard-wall__status">${say("No contributor cards are currently on display.", "暂时没有公开展示的名片。", "現在公開中のカードはありません。")}</p>`}<p class="namecard-wall__status" aria-live="polite"></p>`;
    const viewport = host.querySelector(".namecard-wall__viewport"),
      track = host.querySelector(".namecard-wall__track"),
      toggle = host.querySelector(".namecard-wall__toggle"),
      status = host.querySelector("[aria-live]");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)"),
      mobile = matchMedia("(max-width: 640px), (pointer: coarse)");
    let paused = host.dataset.motionPaused === "true",
      hovered = false,
      focused = false,
      visible = false,
      frame = 0,
      previous = 0,
      span = 0,
      position = 0,
      destroyed = false;
    const originals = [...track.children];
    const clones =
      originals.length > 1
        ? [...originals, ...originals].map((el) => {
            const clone = el.cloneNode(true);
            clone.dataset.wallClone = "";
            clone.setAttribute("aria-hidden", "true");
            clone
              .querySelectorAll("a,button")
              .forEach((a) => (a.tabIndex = -1));
            track.append(clone);
            return clone;
          })
        : [];
    host.querySelectorAll(".namecard__portrait img").forEach((img) => {
      img.loading = "eager";
      img.decoding = "sync";
      if (img.complete && img.naturalWidth === 0) collapseBrokenPortrait(img);
      img.decode?.().catch(() => {});
    });
    function setup() {
      const manual = mobile.matches || reduced.matches || originals.length < 2;
      clones.forEach((c) => (c.hidden = manual));
      span = manual
        ? 0
        : track.children[originals.length].offsetLeft -
          track.children[0].offsetLeft;
      toggle.hidden = manual;
      if (manual) viewport.scrollLeft = 0;
      else if (!focused) viewport.scrollLeft = span;
      resume();
    }
    function active() {
      return (
        !destroyed &&
        span > 0 &&
        !paused &&
        !hovered &&
        !focused &&
        visible &&
        !document.hidden &&
        !mobile.matches &&
        !reduced.matches
      );
    }
    function resume() {
      if (active() && !frame) {
        previous = 0;
        position = viewport.scrollLeft;
        frame = requestAnimationFrame(tick);
      }
    }
    function tick(time) {
      frame = 0;
      if (!active()) return;
      const dt = Math.min(time - (previous || time), 50);
      previous = time;
      position -= dt * 0.018;
      if (position <= 0) position += span;
      viewport.scrollLeft = position;
      frame = requestAnimationFrame(tick);
    }
    function over() {
      hovered = true;
    }
    function out() {
      hovered = false;
      resume();
    }
    function focus() {
      focused = true;
    }
    function blur(event) {
      focused = viewport.contains(event.relatedTarget);
      resume();
    }
    function updatePause() {
      host.dataset.motionPaused = String(paused);
      toggle.setAttribute("aria-pressed", String(paused));
      toggle.textContent = paused
        ? say("Resume motion", "继续滚动", "スクロール再開")
        : say("Pause motion", "暂停滚动", "自動スクロール停止");
    }
    function pause() {
      paused = !paused;
      updatePause();
      resume();
    }
    async function click(event) {
      const button = event.target.closest("[data-wechat],[data-wall-courses]");
      if (!button) return;
      if (button.dataset.wallCourses) {
        const person = people.find(
          (p) => p.wallKey === button.dataset.wallCourses,
        );
        if (person) onCourses(person);
        return;
      }
      try {
        await navigator.clipboard.writeText(button.dataset.wechat);
        status.textContent =
          say("WeChat ID copied: ", "已复制微信号：", "WeChat ID をコピーしました：") +
          button.dataset.wechat;
      } catch {
        status.textContent =
          say("Copy this WeChat ID: ", "请手动复制微信号：", "WeChat ID をコピーしてください：") +
          button.dataset.wechat;
      }
    }
    viewport.addEventListener("mouseenter", over);
    viewport.addEventListener("mouseleave", out);
    viewport.addEventListener("focusin", focus);
    viewport.addEventListener("focusout", blur);
    toggle.addEventListener("click", pause);
    host.addEventListener("click", click);
    updatePause();
    const observer = new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      resume();
    });
    observer.observe(host);
    const resize = new ResizeObserver(setup);
    resize.observe(viewport);
    reduced.addEventListener("change", setup);
    mobile.addEventListener("change", setup);
    document.addEventListener("visibilitychange", resume);
    setup();
    return () => {
      destroyed = true;
      cancelAnimationFrame(frame);
      host.removeEventListener("click", click);
      host.removeEventListener("error", imageError, true);
      document.removeEventListener("visibilitychange", resume);
      observer.disconnect();
      resize.disconnect();
      reduced.removeEventListener("change", setup);
      mobile.removeEventListener("change", setup);
      host.replaceChildren();
    };
  }
  return Object.freeze({ buildPeople, mount });
})();
