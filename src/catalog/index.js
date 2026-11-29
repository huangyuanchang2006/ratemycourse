import * as rules from "./rules.js";
import { translations } from "./translations.js";
import { createCatalogStore } from "./store.js";
import { createSavedCourses } from "./saved.js";
export {
  providerCatalog,
  providerInfo,
  providerLabel,
  providerMatches,
  providers,
  browseProviders,
  groups,
  contentLanguages,
  terms,
  normalizeTerm,
  termLabel,
  filterCatalog,
} from "./rules.js";
export { createCatalogStore } from "./store.js";
export { createSavedCourses } from "./saved.js";

const BOOKMARK_ICON = `<svg class="save-icon" viewBox="0 0 20 20" width="15" height="15" aria-hidden="true" focusable="false"><path d="M5 3.5h10a.5.5 0 0 1 .5.5v12.8a.4.4 0 0 1-.66.3L10 13.1l-4.84 4a.4.4 0 0 1-.66-.3V4a.5.5 0 0 1 .5-.5Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
const SEARCH_ICON = `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.5"/><path d="m13 13 3.6 3.6"/></svg>`;
const LINK_ICON = `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 11.5 11.5 8.5"/><path d="M6.8 13.2 5.4 14.6a2.8 2.8 0 0 1-4-4l1.4-1.4"/><path d="m13.2 6.8 1.4-1.4a2.8 2.8 0 0 1 4 4l-1.4 1.4"/></svg>`;
const GLOBE_ICON = `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7.2"/><path d="M2.8 10h14.4"/><path d="M10 2.8a11 11 0 0 1 0 14.4 11 11 0 0 1 0-14.4Z"/></svg>`;
const LOCK_ICON = `<svg class="lock-inline-icon" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.2" y="7.2" width="9.6" height="6.6" rx="1.6"/><path d="M5.4 7.2V5.3a2.6 2.6 0 0 1 5.2 0v1.9"/></svg>`;

const TEACHING_LANG_LABELS = {
  zh: {
    English: "英语",
    Japanese: "日语",
    Chinese: "中文",
    "English / Japanese": "英语 / 日语",
    "Japanese / English": "日语 / 英语",
    Other: "其他",
  },
  ja: {
    English: "英語",
    Japanese: "日本語",
    Chinese: "中国語",
    "English / Japanese": "英語 / 日本語",
    "Japanese / English": "日本語 / 英語",
    Other: "その他",
  },
};

export function createCatalog({ client, view, identity }) {
  const { $, main, t, escapeHtml, safeUrl, link, button, toast, route } = view;
  const gated = (title, description) => view.gated(title, description);

  const pick = (forms) => forms[view.language] ?? forms.en;

  const shortDate = (value) =>
    value
      ? new Intl.DateTimeFormat(
          view.language === "zh"
            ? "zh-CN"
            : view.language === "ja"
              ? "ja-JP"
              : "en",
          {
            year: "numeric",
            month: "short",
            day: "numeric",
          },
        ).format(new Date(value))
      : "";

  const reducedMotion = () =>
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

  const store = createCatalogStore(client);
  const saved = createSavedCourses(client);
  const PAGE_SIZE = 36;

  let query = "",
    teacherFilter = "",
    providerFilter = "",
    languageFilter = "",
    workloadFilter = "",
    groupFilter = "",
    takeAgainFilter = "",
    authorFilter = "",
    reviewedOnly = false,
    visibleLimit = PAGE_SIZE;

  let hasEnteredBrowse = false,
    filtersExpanded = false,
    mobileSegmentsOpen = false,
    isComposingInput = false,
    placeholderTimer = 0,
    placeholderIndex = 0,
    scrollWired = false,
    ownReviewUser = "",
    ownReviewIds = new Set();

  let currentDetail = null,
    reviewSort = "newest";

  const canReadFull = () =>
    Boolean(identity.session && identity.readingComplete(identity.profile));

  async function loadOwnReviewIds() {
    const uid = identity.session?.user?.id || "";
    if (!uid) {
      ownReviewUser = "";
      ownReviewIds = new Set();
      return ownReviewIds;
    }
    if (ownReviewUser === uid) return ownReviewIds;
    if (typeof client?.from !== "function") return ownReviewIds;
    try {
      const res = await client
        .from("reviews")
        .select("id")
        .eq("reviewer_id", uid);
      if (!res?.error && Array.isArray(res?.data)) {
        ownReviewUser = uid;
        ownReviewIds = new Set(res.data.map((row) => row.id).filter(Boolean));
      }
    } catch {}
    return ownReviewIds;
  }

  async function load({ forceSaved = false, strictSaved = false } = {}) {
    if (identity.session) {
      const savedTask = saved.load(identity.session, { force: forceSaved });
      await Promise.all([
        identity.getProfile(),
        strictSaved ? savedTask : savedTask.catch(() => []),
      ]);
    } else {
      saved.reset();
      ownReviewUser = "";
      ownReviewIds = new Set();
    }
    await store.load({ canReadFull: canReadFull() });
  }

  function stopPlaceholderCycle() {
    if (placeholderTimer) {
      clearInterval(placeholderTimer);
      placeholderTimer = 0;
    }
  }

  function reset() {
    stopPlaceholderCycle();
    saved.reset();
    ownReviewUser = "";
    ownReviewIds = new Set();
    store.invalidate();
  }

  function destroy() {
    stopPlaceholderCycle();
    if (scrollWired) {
      window.removeEventListener("scroll", syncCapsuleCondensed);
      scrollWired = false;
    }
  }

  const teachingLanguage = (value) =>
    TEACHING_LANG_LABELS[view.language]?.[value] || value || "";

  const creditsLabel = (credits) => {
    if (
      credits === null ||
      credits === undefined ||
      String(credits).trim() === ""
    ) {
      return "";
    }
    return pick({
      en: `${credits} ${Number(credits) === 1 ? "credit" : "credits"}`,
      ja: `${credits} 単位`,
      zh: `${credits} 学分`,
    });
  };

  const reviewCountLabel = (count) =>
    pick({
      en: `${count} ${count === 1 ? "review" : "reviews"}`,
      ja: `レビュー ${count} 件`,
      zh: `${count} 条评价`,
    });

  function syncFilterPanel() {
    const panel = $(".filter-panel");
    if (panel)
      panel.open =
        !window.matchMedia ||
        window.matchMedia("(min-width: 781px)").matches ||
        filtersExpanded;
  }

  function saveButtonMarkup(
    courseId,
    { compact = true, fullLabel = false } = {},
  ) {
    const id = store.canonical(courseId);
    const isSaved = Boolean(identity.session && saved.has(id));
    const busy = saved.isBusy(id);
    const label = isSaved
      ? t("savedCourse")
      : fullLabel
        ? t("saveCourseFull")
        : t("saveCourse");
    return `<button class="save-toggle${isSaved ? " is-saved" : ""}${compact ? " compact" : ""}" type="button" data-save-course="${escapeHtml(id)}" data-save-full="${fullLabel ? "1" : "0"}" aria-pressed="${isSaved}" ${busy ? "disabled" : ""}>${BOOKMARK_ICON}<span>${escapeHtml(label)}</span></button>`;
  }

  function syncSaveButtons(courseId) {
    const id = store.canonical(courseId);
    const isSaved = Boolean(identity.session && saved.has(id));
    const busy = saved.isBusy(id);
    document
      .querySelectorAll(`[data-save-course="${CSS.escape(id)}"]`)
      .forEach((btn) => {
        const full = btn.dataset.saveFull === "1";
        const label = isSaved
          ? t("savedCourse")
          : full
            ? t("saveCourseFull")
            : t("saveCourse");
        btn.classList.toggle("is-saved", isSaved);
        btn.setAttribute("aria-pressed", String(isSaved));
        btn.disabled = busy;
        const span = btn.querySelector("span");
        if (span) span.textContent = label;
      });
  }

  function pulseSaveButton(btn) {
    if (!btn || reducedMotion()) return;
    btn.classList.remove("is-popping");
    void btn.offsetWidth;
    btn.classList.add("is-popping");
    window.setTimeout(() => btn.classList.remove("is-popping"), 150);
  }

  function selectedAuthor() {
    if (authorFilter.startsWith("legacy:")) {
      const key = authorFilter.slice(7);
      return {
        author: "",
        authorReviewIds: identity.wall.legacy_review_ids?.[key] || [],
        label:
          { richard: "Richard", chambers: "Chambers", cindy: "Cindy" }[key] ||
          pick({
            en: "Historical contributor",
            ja: "アーカイブ投稿者",
            zh: "历史贡献者",
          }),
      };
    }
    if (!authorFilter.startsWith("profile:"))
      return { author: authorFilter, label: authorFilter };
    const id = authorFilter.slice(8);
    const person = identity.wall.people.find((person) => person.id === id);
    return {
      author: "",
      authorReviewIds:
        person?.review_ids ||
        store.reviews
          .filter((review) => review.public_profile_id === id)
          .map((review) => review.id),
      label:
        person?.display_name ||
        pick({
          en: "Profile-linked reviews",
          ja: "プロフィール連携レビュー",
          zh: "已关联名片的评价",
        }),
    };
  }

  function authorChoices() {
    const choices = identity.wall.people
      .filter((person) => person.review_ids?.length)
      .map((person) => ({
        value: `profile:${person.id}`,
        label: person.display_name,
        ids: new Set(person.review_ids),
      }));
    for (const person of identity.contributors(view.language)) {
      if (!person.profileId && person.reviewIds?.length)
        choices.push({
          value: person.wallKey,
          label: person.name,
          ids: new Set(person.reviewIds),
        });
    }
    for (const name of [
      ...new Set(
        store.reviews
          .map((review) => review.public_display_name)
          .filter(Boolean),
      ),
    ].sort()) {
      const rows = store.reviews.filter(
        (review) => review.public_display_name === name,
      );
      if (
        !choices.some((choice) =>
          rows.every((review) => choice.ids.has(review.id)),
        )
      )
        choices.push({
          value: name,
          label: name,
          ids: new Set(rows.map((review) => review.id)),
        });
    }
    return choices;
  }

  function displayReview(review) {
    if (review.translationStatus) return review;
    return translations?.displayReview(review, view.language) || review;
  }

  function translationNotice(review, visibleFields) {
    const notice = translations?.noticeFor(
      review,
      view.language,
      visibleFields,
    );
    if (!notice) return "";
    return `<p class="translation-note">${
      notice === "pending"
        ? pick({
            en: "Shown in original language; translation pending.",
            ja: "一部原文のまま表示されています（翻訳未作成）。",
            zh: "部分内容保留作者原文；译文尚待更新。",
          })
        : pick({
            en: "Translated from contributor’s original",
            ja: "既存の翻訳を表示中（原文保持）",
            zh: "译文 · 保留作者原意",
          })
    }</p>`;
  }

  function reviewTerm(review) {
    return review.legacy_offered_term &&
      review.term === "修读学期未记录 / Term taken not recorded"
      ? pick({
          en: "Term taken not recorded; offered: ",
          ja: "履修時期未記録（開講期：",
          zh: "修读学期未记录；原表开课：",
        }) +
          review.legacy_offered_term +
          (view.language === "ja" ? "）" : "")
      : rules.termLabel(review.term, view.language);
  }

  function promptReadingUnlock(returnHash = location.hash || "#/browse") {
    if (!identity.session) {
      identity.login("community" + returnHash);
      return;
    }
    const onboardingHref = `./#/profile?onboarding=reading&return=${encodeURIComponent(`./${returnHash}`)}`;
    location.hash = onboardingHref.replace(/^\.\/#/, "");
  }

  function unlockBannerMarkup(returnHash = location.hash || "#/browse") {
    if (store.fullReviewsUnlocked) return "";
    if (!identity.session) {
      return `<div class="unlock-banner"><div><strong>${pick({
        en: "Official catalog is free to browse; sign in to read full student reviews",
        ja: "公式カタログは無料で閲覧可能 · レビュー全文の閲覧にはログインが必要です",
        zh: "浏览官方目录无需登录；阅读完整同学评价请先登录",
      })}</strong><p class="small">${pick({
        en: "Sign in with Google and add 3 quick details (nickname, school, year) to unlock all full reviews and experience filters.",
        ja: "Google でログインして3つの基本項目（ニックネーム・学部・学年）を登録すると、全レビューと体験フィルターが解放されます。",
        zh: "使用 Google 登录后填写 3 项基础资料，即可解锁全部完整评价与体验筛选。",
      })}</p></div><button class="button pill-cta compact" type="button" data-unlock-login>${escapeHtml(t("signIn"))}</button></div>`;
    }
    const onboardingHref = `./#/profile?onboarding=reading&return=${encodeURIComponent(`./${returnHash}`)}`;
    return `<div class="unlock-banner"><div><strong>${pick({
      en: "Complete 3 quick profile details to unlock full reviews",
      ja: "あと3項目の基本情報でレビュー全文をアンロック",
      zh: "再补 3 项基础信息即可阅读全部完整评价",
    })}</strong><p class="small">${pick({
      en: "Just your nickname, programme, and year. Completing these 3 details keeps your profile off the homepage wall.",
      ja: "ニックネーム・所属学部・学年のみ。この3項目だけでトップページに掲載されることはありません。",
      zh: "仅需昵称、修读学部／项目与年级，不会将你自动放到首页名片墙。",
    })}</p></div><a class="button pill-cta compact" href="${escapeHtml(onboardingHref)}">${pick({
      en: "Complete 3 details",
      ja: "3項目を入力する",
      zh: "填写 3 项并解锁",
    })}</a></div>`;
  }

  function indicatorDictionaries() {
    const notProvided = pick({
      en: "Not provided",
      ja: "未回答",
      zh: "未提供",
    });
    const notSure = pick({
      en: "Not sure",
      ja: "わからない",
      zh: "不确定",
    });
    const attendanceLabels = {
      required: pick({
        en: "Required",
        ja: "出席必須",
        zh: "要求出席",
      }),
      not_required: pick({
        en: "Not required",
        ja: "出席確認なし",
        zh: "不要求出席",
      }),
      conditional: pick({
        en: "Some sessions",
        ja: "一部の回のみ必須",
        zh: "部分活动要求出席",
      }),
      unknown: notSure,
    };
    const againLabels = {
      yes: pick({ en: "Yes", ja: "はい", zh: "愿意" }),
      no: pick({ en: "No", ja: "いいえ", zh: "不愿意" }),
      unsure: pick({
        en: "Not sure yet",
        ja: "まだわからない",
        zh: "还不确定",
      }),
    };
    return { notProvided, notSure, attendanceLabels, againLabels };
  }

  function courseCard(entry) {
    const { course, reviews, hasReviewFilters } = entry;
    const totalReviews = store.fullReviewsUnlocked
      ? entry.totalReviews
      : store.reviewCount(course.id);
    const review =
      store.fullReviewsUnlocked && reviews[0]
        ? displayReview(reviews[0])
        : null;
    const { notProvided, notSure, againLabels } = indicatorDictionaries();
    const syllabi = [
      ...new Set(
        [...(course.syllabus_urls || []), course.syllabus_url].filter(Boolean),
      ),
    ]
      .map(safeUrl)
      .filter(Boolean);

    const lockedHint =
      !store.fullReviewsUnlocked && totalReviews > 0
        ? `<p class="card-lock-note">${LOCK_ICON}<span>${escapeHtml(
            identity.session
              ? pick({
                  en: `${reviewCountLabel(totalReviews)} · complete 3 profile details to read`,
                  ja: `${reviewCountLabel(totalReviews)} · 基本3項目の入力で全文閲覧`,
                  zh: `共有 ${totalReviews} 条同学评价 · 补齐 3 项资料后可阅读全文`,
                })
              : pick({
                  en: `${reviewCountLabel(totalReviews)} · sign in to read full text`,
                  ja: `${reviewCountLabel(totalReviews)} · ログインして全文を読む`,
                  zh: `共有 ${totalReviews} 条同学评价 · 登录后可阅读全文`,
                }),
          )}</span></p>`
        : totalReviews === 0
          ? `<p class="card-official-note small">${pick({
              en: "Official catalog listing · No student reviews yet",
              ja: "公式カタログ掲載科目 · 学生レビュー未投稿",
              zh: "官方课程目录 · 暂未收录同学评价",
            })}</p>`
          : "";

    const validWorkload =
      review &&
      review.workload !== null &&
      review.workload !== undefined &&
      review.workload !== "" &&
      Number.isInteger(Number(review.workload)) &&
      Number(review.workload) >= 1 &&
      Number(review.workload) <= 5;
    const workloadNum = validWorkload ? Number(review.workload) : null;
    const groupIdx = review ? rules.groups.indexOf(review.group_work) : -1;
    const creditsBadge = creditsLabel(course.credits);

    return `<article class="course-card">
      <div class="course-card-top">
        <div class="chips">
          ${course.course_code ? `<span class="pill mono">${escapeHtml(course.course_code)}</span>` : `<span class="pill mono">${escapeHtml(course.provider || "WASEDA")}</span>`}
          ${creditsBadge ? `<span class="pill mono">${escapeHtml(creditsBadge)}</span>` : ""}
          ${course.language ? `<span class="pill">${escapeHtml(teachingLanguage(course.language))}</span>` : ""}
          <span class="pill ${totalReviews > 0 ? "accent" : ""} review-count-pill">${escapeHtml(reviewCountLabel(totalReviews))}</span>
        </div>
        ${saveButtonMarkup(course.id)}
      </div>
      <h3><a href="./#/course/${encodeURIComponent(course.id)}">${escapeHtml(course.title)}</a></h3>
      <p class="course-provider-line small">${escapeHtml(rules.providerLabel(course.provider, view.language) || "RateMyCourse")}</p>
      ${
        review
          ? `<section class="card-perspective">
              <p class="perspective-note small">${pick({
                en: "Review by ",
                ja: "投稿者：",
                zh: "体验作者：",
              })}<strong>${escapeHtml(review.public_display_name || t("anonymous"))}</strong>${
                totalReviews > 1
                  ? pick({
                      en: ` · +${totalReviews - 1} other ${totalReviews === 2 ? "review" : "reviews"}`,
                      ja: ` · 他 ${totalReviews - 1} 件の独立レビュー`,
                      zh: ` · 另有 ${totalReviews - 1} 条独立评价`,
                    })
                  : ""
              }</p>
              ${
                review.teacher
                  ? `<p class="small review-instructor">${pick({
                      en: "Instructor (author-reported): ",
                      ja: "担当教員（投稿者記録）：",
                      zh: "授课教师（作者记录）：",
                    })}<span>${escapeHtml(review.teacher)}</span></p>`
                  : ""
              }
              ${translationNotice(review, ["fit", "avoid"])}
              ${
                review.fit || review.avoid
                  ? `<dl class="audience-notes">${[
                      ["fit", review.fit],
                      ["avoid", review.avoid],
                    ]
                      .filter(([, value]) => value)
                      .map(
                        ([key, value]) =>
                          `<div><dt>${escapeHtml(t(key))}</dt><dd>${escapeHtml(value)}</dd></div>`,
                      )
                      .join("")}</dl>`
                  : review.experience
                    ? `<p class="snippet">${escapeHtml(review.experience)}</p>`
                    : ""
              }
              <div class="card-indicators">
                <span class="indicator-chip"><small>${escapeHtml(t("workload"))}</small><strong class="mono">${workloadNum !== null ? `${workloadNum}/5` : escapeHtml(review.workload_unknown ? notSure : notProvided)}</strong>${workloadNum !== null ? `<em>${escapeHtml(t("workloadNames")[workloadNum - 1])}</em>` : ""}</span>
                <span class="indicator-chip"><small>${escapeHtml(t("group"))}</small><strong>${escapeHtml(groupIdx >= 0 ? t("groupChoices")[groupIdx] : review.group_work === "unknown" ? notSure : notProvided)}</strong></span>
                ${review.take_again ? `<span class="indicator-chip${review.take_again === "yes" ? " is-positive" : ""}"><small>${escapeHtml(pick({ en: "Take again", ja: "再履修意向", zh: "愿意再选" }))}</small><strong>${escapeHtml(againLabels[review.take_again] || notProvided)}</strong></span>` : ""}
              </div>
            </section>`
          : lockedHint
      }
      ${
        hasReviewFilters
          ? `<p class="small filter-match-count">${pick({
              en: `${reviews.length} ${reviews.length === 1 ? "review matches" : "reviews match"} active filters`,
              ja: `${reviews.length} 件のレビューが絞り込み条件に一致`,
              zh: `${reviews.length} 条评价同时符合当前筛选条件`,
            })}</p>`
          : ""
      }
      <div class="card-bottom">
        <a class="text-link" href="./#/course/${encodeURIComponent(course.id)}">${
          store.fullReviewsUnlocked
            ? totalReviews > 1
              ? pick({
                  en: `Read all ${totalReviews} reviews →`,
                  ja: `全 ${totalReviews} 件のレビューを読む →`,
                  zh: `查看全部 ${totalReviews} 条评价 →`,
                })
              : totalReviews === 1
                ? pick({
                    en: "Read full review →",
                    ja: "レビュー全文を読む →",
                    zh: "阅读完整评价 →",
                  })
                : pick({
                    en: "View course details →",
                    ja: "科目の詳細を見る →",
                    zh: "查看课程详情 →",
                  })
            : pick({
                en: "View course details →",
                ja: "科目の詳細を見る →",
                zh: "查看课程详情 →",
              })
        }</a>
        ${syllabi[0] ? `<a class="text-link mono-link" href="${escapeHtml(syllabi[0])}" target="_blank" rel="noreferrer">${escapeHtml(t("syllabus"))} ↗</a>` : ""}
      </div>
    </article>`;
  }

  function shareUrl() {
    return `./#/share${rules.providers.includes(providerFilter) ? `?provider=${encodeURIComponent(providerFilter)}` : ""}`;
  }

  function hasActiveSearchOrFilter() {
    return Boolean(
      query.trim() ||
        teacherFilter.trim() ||
        providerFilter ||
        languageFilter ||
        workloadFilter ||
        groupFilter ||
        takeAgainFilter ||
        authorFilter ||
        reviewedOnly,
    );
  }

  function activeSecondaryFilterCount() {
    const unlocked = store.fullReviewsUnlocked;
    return (
      unlocked
        ? [
            providerFilter,
            languageFilter,
            teacherFilter.trim(),
            workloadFilter,
            groupFilter,
            takeAgainFilter,
            authorFilter,
            reviewedOnly ? "reviewed" : "",
          ]
        : [
            providerFilter,
            languageFilter,
            teacherFilter.trim(),
            reviewedOnly ? "reviewed" : "",
          ]
    ).filter(Boolean).length;
  }

  function scopeBarMarkup() {
    const totalAll = store.courses.length;
    const totalReviewed = store.courses.filter(
      (c) => store.reviewCount(c.id) > 0,
    ).length;
    const countProvider = (id) =>
      store.courses.filter((c) => rules.providerMatches(c.provider, id)).length;
    const pills = [
      {
        key: "all",
        label: pick({ en: "All", ja: "すべて", zh: "全部" }),
        count: totalAll,
        active: !reviewedOnly && !providerFilter,
      },
      {
        key: "reviewed",
        label: pick({
          en: "Has reviews",
          ja: "レビューあり",
          zh: "有评价",
        }),
        count: totalReviewed,
        active: reviewedOnly && !providerFilter,
      },
      {
        key: "GEC",
        label: "GEC",
        count: countProvider("GEC"),
        active: providerFilter === "GEC" && !reviewedOnly,
      },
      {
        key: "SILS",
        label: "SILS",
        count: countProvider("SILS"),
        active: providerFilter === "SILS" && !reviewedOnly,
      },
      {
        key: "CJL",
        label: "CJL",
        count: countProvider("CJL"),
        active: providerFilter === "CJL" && !reviewedOnly,
      },
    ];
    return `<div class="scope-bar" role="group" aria-label="${pick({
      en: "Course scope",
      ja: "対象範囲",
      zh: "课程范围",
    })}">${pills
      .map(
        (pill) =>
          `<button class="scope-pill${pill.active ? " is-active" : ""}" type="button" data-scope-pill="${escapeHtml(pill.key)}" aria-pressed="${pill.active}"><span>${escapeHtml(pill.label)}</span><em class="mono">${pill.count}</em></button>`,
      )
      .join("")}</div>`;
  }

  function clipAtBoundary(text, maxChars) {
    const clean = String(text || "")
      .replace(/\s+/g, " ")
      .trim();
    const chars = Array.from(clean);
    if (chars.length <= maxChars) return clean;
    const limit = Math.max(4, maxChars - 1);
    const raw = chars.slice(0, limit).join("");
    if (/[A-Za-z0-9]$/.test(raw) && /[A-Za-z0-9]/.test(chars[limit] || "")) {
      const cut = raw.search(/[\s·:/,()-][^A-Za-z0-9]*$/);
      if (cut >= 5) {
        return raw.slice(0, cut).replace(/[\s·:/,(-]+$/, "") + "…";
      }
    }
    return raw.replace(/[\s·:/,(-]+$/, "") + "…";
  }

  function conciseSearchBase() {
    const isMobile = Boolean(
      window.matchMedia?.("(max-width: 780px)").matches,
    );
    if (!isMobile) return t("search");
    return pick({
      en: "Title, code, keyword",
      ja: "科目名・コード",
      zh: "课程名 / 代码",
    });
  }

  function realCyclingPlaceholders() {
    const isMobile = Boolean(
      window.matchMedia?.("(max-width: 780px)").matches,
    );
    const maxChars = isMobile ? 16 : 22;
    const base = conciseSearchBase();
    const reviewed = store.courses
      .filter((c) => store.reviewCount(c.id) > 0 && c.title)
      .sort((a, b) => {
        const aLen = String(a.title || "").trim().length;
        const bLen = String(b.title || "").trim().length;
        const aFits = aLen <= maxChars ? 1 : 0;
        const bFits = bLen <= maxChars ? 1 : 0;
        if (bFits !== aFits) return bFits - aFits;
        const diff = store.reviewCount(b.id) - store.reviewCount(a.id);
        return diff || aLen - bLen;
      })
      .slice(0, 8);
    if (!reviewed.length) return [base];
    const items = reviewed.map((course) => {
      const rawTitle = String(course.title || "")
        .replace(/^[A-Z0-9]{2,8}\s*:\s*/i, "")
        .trim();
      const code = String(course.course_code || "").trim();
      const candidate =
        code && code.length <= 5 && code.length + 3 + rawTitle.length <= maxChars
          ? `${code} · ${rawTitle}`
          : rawTitle;
      return clipAtBoundary(candidate, maxChars);
    });
    return [base, ...new Set(items)];
  }

  function startPlaceholderCycle() {
    stopPlaceholderCycle();
    if (reducedMotion()) return;
    const pool = realCyclingPlaceholders();
    if (pool.length <= 1) return;
    placeholderIndex = 0;
    placeholderTimer = window.setInterval(() => {
      if (document.hidden || route().path !== "browse") return;
      const input = $("#course-search");
      if (!input) {
        stopPlaceholderCycle();
        return;
      }
      if (
        document.activeElement === input ||
        input.value.trim().length > 0 ||
        isComposingInput
      ) {
        return;
      }
      placeholderIndex = (placeholderIndex + 1) % pool.length;
      input.setAttribute("placeholder", pool[placeholderIndex]);
    }, 3500);
  }

  function syncCapsuleCondensed() {
    const shell = $("#browse-search-shell");
    if (!shell) return;
    const focusedInside = shell.contains(document.activeElement);
    const shouldCondense = window.scrollY > 130 && !focusedInside;
    shell.classList.toggle("is-condensed", shouldCondense);
  }

  function wireBrowseScroll() {
    if (scrollWired) return;
    scrollWired = true;
    window.addEventListener("scroll", syncCapsuleCondensed, { passive: true });
  }

  function parseTermRank(termStr) {
    const normalized = rules.normalizeTerm(termStr);
    const m = /^(Spring|Fall) (\d{4})$/.exec(normalized);
    if (!m) return 0;
    return Number(m[2]) * 10 + (m[1] === "Fall" ? 2 : 1);
  }

  function discoveryMarkup() {
    const unlocked = store.fullReviewsUnlocked;
    const reviewedCourseTotal = store.courses.filter(
      (c) => store.reviewCount(c.id) > 0,
    ).length;

    const countReviewList = (predicate) => {
      const matchedReviews = store.reviews.filter(predicate);
      const courseIds = new Set(matchedReviews.map((r) => r.course_id));
      return { courses: courseIds.size, reviews: matchedReviews.length };
    };

    const lightStats = unlocked
      ? countReviewList(
          (r) =>
            r.workload !== null &&
            r.workload !== undefined &&
            r.workload !== "" &&
            Number(r.workload) >= 1 &&
            Number(r.workload) <= 2,
        )
      : null;
    const againStats = unlocked
      ? countReviewList((r) => r.take_again === "yes")
      : null;
    const soloStats = unlocked
      ? countReviewList((r) => r.group_work === "none")
      : null;
    const englishGecCount = store.courses.filter(
      (c) =>
        rules.providerMatches(c.provider, "GEC") && c.language === "English",
    ).length;

    const formatUnlockedStats = (stats) =>
      pick({
        en: `${stats.courses} ${stats.courses === 1 ? "course" : "courses"} · ${stats.reviews} ${stats.reviews === 1 ? "review" : "reviews"}`,
        ja: `${stats.courses} 科目 · ${stats.reviews} 件のレビュー`,
        zh: `${stats.courses} 门课程 · ${stats.reviews} 条评价`,
      });

    const curatedCards = [
      {
        key: "light-workload",
        lead: true,
        eyebrow: "WORKLOAD 1–2",
        title: pick({
          en: "Lighter workload",
          ja: "負荷が軽めの授業",
          zh: "负担较轻的课",
        }),
        desc: pick({
          en: "Courses where contributors reported workload 1 or 2 out of 5.",
          ja: "投稿者が課題・予習の負荷を 1〜2（5段階）と記録した科目。",
          zh: "同学在实际修读后将课程负担记为 1 或 2（满分 5）的课程。",
        }),
        meta: unlocked
          ? formatUnlockedStats(lightStats)
          : pick({
              en: `Workload 1–2 (${reviewedCourseTotal} reviewed) · Unlock`,
              ja: `負荷 1〜2（${reviewedCourseTotal}科目）· 解放`,
              zh: `筛选负担 1–2（${reviewedCourseTotal} 门有评）· 解锁`,
            }),
      },
      {
        key: "take-again",
        lead: false,
        eyebrow: "STUDENT PICK",
        title: pick({
          en: "Would take again",
          ja: "また履修したい授業",
          zh: "愿意再选一次",
        }),
        desc: pick({
          en: "Classes students explicitly marked they would choose again.",
          ja: "履修した学生が「また履修したい」と回答した科目。",
          zh: "修课同学明确标记「如果重来仍愿意再选」的课程。",
        }),
        meta: unlocked
          ? formatUnlockedStats(againStats)
          : pick({
              en: "Show reviewed matches · Unlock",
              ja: "対象科目を表示 · 解放",
              zh: "查看筛选结果 · 解锁",
            }),
      },
      {
        key: "solo-friendly",
        lead: false,
        eyebrow: "SOLO-FRIENDLY",
        title: pick({
          en: "Solo-friendly",
          ja: "個人ワーク中心",
          zh: "偏独立完成（无小组）",
        }),
        desc: pick({
          en: "Courses reported with no required group projects.",
          ja: "グループワークなし（個人課題・試験中心）と報告された科目。",
          zh: "评价记录中没有强制小组合作项目、适合独立节奏修读的课程。",
        }),
        meta: unlocked
          ? formatUnlockedStats(soloStats)
          : pick({
              en: "Filter “No group work” · Unlock",
              ja: "「グループなし」で絞込 · 解放",
              zh: "筛选「无小组合作」· 解锁",
            }),
      },
      {
        key: "english-gec",
        lead: false,
        eyebrow: "GEC · ENGLISH",
        title: pick({
          en: "English-taught Open Courses",
          ja: "英語で学べる全学オープン科目",
          zh: "英语授课 GEC 全校开放课",
        }),
        desc: pick({
          en: "University-wide GEC electives taught in English across disciplines.",
          ja: "学部を問わず履修できる英語開講の GEC 全学オープン科目。",
          zh: "面向全校本科生开放、采用英语授课的 GEC 跨学科选修课。",
        }),
        meta: pick({
          en: `${englishGecCount} ${englishGecCount === 1 ? "course" : "courses"} listed`,
          ja: `${englishGecCount} 科目を掲載`,
          zh: `已收录 ${englishGecCount} 门开放课`,
        }),
      },
    ];

    const reviewsByCourse = new Map();
    for (const r of store.reviews) {
      const list = reviewsByCourse.get(r.course_id) || [];
      list.push(r);
      reviewsByCourse.set(r.course_id, list);
    }

    const recentCourses = store.courses
      .filter((c) => store.reviewCount(c.id) > 0)
      .map((course) => {
        const revs = reviewsByCourse.get(course.id) || [];
        const latestReviewTs = revs.reduce((max, r) => {
          const ts = r.created_at ? Date.parse(r.created_at) || 0 : 0;
          return ts > max ? ts : max;
        }, 0);
        const hasNonLegacy = revs.some((r) => !r.legacy_source_id) ? 1 : 0;
        const latestTerm = revs.reduce(
          (max, r) => Math.max(max, parseTermRank(r.term)),
          0,
        );
        const courseTs = course.created_at
          ? Date.parse(course.created_at) || 0
          : 0;
        return {
          course,
          count: store.reviewCount(course.id),
          latestReviewTs,
          hasNonLegacy,
          latestTerm,
          courseTs,
        };
      })
      .sort((a, b) => {
        if (b.latestReviewTs !== a.latestReviewTs)
          return b.latestReviewTs - a.latestReviewTs;
        if (b.hasNonLegacy !== a.hasNonLegacy)
          return b.hasNonLegacy - a.hasNonLegacy;
        if (b.latestTerm !== a.latestTerm) return b.latestTerm - a.latestTerm;
        if (b.courseTs !== a.courseTs) return b.courseTs - a.courseTs;
        return b.count - a.count;
      })
      .slice(0, 4);

    return `<section class="browse-discovery" id="browse-discovery" ${hasActiveSearchOrFilter() ? "hidden" : ""} aria-label="${pick({
      en: "Curated course lists",
      ja: "テーマ別科目リスト",
      zh: "按真实指标探索",
    })}">
      <div class="curated-grid">
        ${curatedCards
          .map(
            (card) => `<button class="curated-card${card.lead ? " is-lead" : ""}" type="button" data-curated="${card.key}">
              <span class="curated-eyebrow mono">${escapeHtml(card.eyebrow)}</span>
              <strong class="curated-title">${escapeHtml(card.title)}</strong>
              <span class="curated-desc">${escapeHtml(card.desc)}</span>
              <span class="curated-count mono">${escapeHtml(card.meta)} →</span>
            </button>`,
          )
          .join("")}
      </div>
      ${
        recentCourses.length
          ? `<div class="recent-strip">
              <div class="recent-strip-head">
                <span class="eyebrow mono">${pick({
                  en: "RECENTLY REVIEWED",
                  ja: "RECENTLY REVIEWED · 新着レビュー科目",
                  zh: "RECENTLY REVIEWED · 近期有评价的课程",
                })}</span>
              </div>
              <div class="recent-list">
                ${recentCourses
                  .map(
                    ({ course, count }) =>
                      `<a class="recent-item" href="./#/course/${encodeURIComponent(course.id)}">
                        <span class="pill mono">${escapeHtml(course.course_code || course.provider || "WASEDA")}</span>
                        <span class="recent-title">${escapeHtml(course.title)}</span>
                        <span class="recent-count mono">${escapeHtml(reviewCountLabel(count))}</span>
                      </a>`,
                  )
                  .join("")}
              </div>
            </div>`
          : ""
      }
    </section>`;
  }

  function browseResultsMarkup() {
    const unlocked = store.fullReviewsUnlocked;
    const trimmedTeacher = teacherFilter.trim();

    if (!unlocked && trimmedTeacher) {
      return `<div class="reading-gate-card teacher-gate-card">
        <p class="eyebrow mono">${pick({
          en: "INSTRUCTOR SEARCH · STUDENT REVIEWS",
          ja: "教員名検索 · 学生レビュー記録",
          zh: "教师检索 · 基于同学评价记录",
        })}</p>
        <h2>${pick({
          en: `Unlock student reviews to search for “${trimmedTeacher}”`,
          ja: `「${trimmedTeacher}」の担当授業を検索するにはレビューをアンロックしてください`,
          zh: `解锁完整评价后可检索教师「${trimmedTeacher}」`,
        })}</h2>
        <p>${pick({
          en: "Instructor names are currently matched from published student reviews. Sign in with Google and complete 3 basic profile details to search by instructor.",
          ja: "現在、担当教員名は公開済みの学生レビュー記録から照合しています。ログインして基本3項目を登録すると教員名で検索できます。",
          zh: "当前授课教师字段来自已发布的同学评价记录。使用 Google 登录并补齐 3 项基础信息后即可按教师检索。",
        })}</p>
        <div class="reading-gate-actions">
          ${
            identity.session
              ? `<a class="button pill-cta" href="./#/profile?onboarding=reading&return=${encodeURIComponent("./#/browse")}">${pick({
                  en: "Complete 3 details to unlock",
                  ja: "3項目を入力してアンロック",
                  zh: "填写 3 项并解锁",
                })}</a>`
              : `<button class="button pill-cta" type="button" data-unlock-login>${escapeHtml(t("signIn"))}</button>`
          }
          <button class="button secondary" type="button" data-action="clear-filters">${pick({
            en: "Clear instructor search",
            ja: "教員名クリア",
            zh: "清空教师搜索",
          })}</button>
        </div>
      </div>`;
    }

    const author = unlocked ? selectedAuthor() : {};
    const filtered = rules.filterCatalog(
      store.courses,
      unlocked ? store.reviews.map(displayReview) : [],
      {
        query,
        teacher: unlocked ? trimmedTeacher : "",
        provider: providerFilter,
        language: languageFilter,
        workload: unlocked ? workloadFilter : "",
        group: unlocked ? groupFilter : "",
        takeAgain: unlocked ? takeAgainFilter : "",
        reviewedOnly,
        reviewCounts: (id) => store.reviewCount(id),
        sortByReviews: true,
        ...(unlocked ? author : {}),
      },
    );

    const shown = filtered.slice(0, visibleLimit);
    const remaining = filtered.length - shown.length;
    const loadMore =
      remaining > 0
        ? `<div class="load-more-wrap"><button class="button secondary pill-btn" type="button" data-action="load-more">${pick({
            en: `Show more courses (${remaining} remaining)`,
            ja: `さらに科目を表示（残り ${remaining} 件）`,
            zh: `显示更多课程（还有 ${remaining} 门）`,
          })}</button></div>`
        : "";

    const activeMetaExtras = [
      unlocked && authorFilter ? author.label : "",
      unlocked && trimmedTeacher
        ? pick({
            en: `Instructor: ${trimmedTeacher}`,
            ja: `教員: ${trimmedTeacher}`,
            zh: `教师：${trimmedTeacher}`,
          })
        : "",
    ].filter(Boolean);

    const emptyMessage = trimmedTeacher
      ? pick({
          en: "Instructor search matches names recorded in published student reviews. Official catalog-only courses do not include instructor names yet.",
          ja: "教員名検索は公開済み学生レビューに記録された教員名を対象としています（公式カタログのみの未レビュー科目にはまだ教員名が含まれていません）。",
          zh: "教师搜索目前匹配已发布同学评价中记录的教师姓名；暂无评价的官方目录课程尚未包含教师字段。",
        })
      : pick({
          en: "Can’t find this class? Add its details and share the first review.",
          ja: "探している科目が見つかりませんか？科目情報を追加して最初のレビューを投稿できます。",
          zh: "没有找到这门课？欢迎添加课程资料并分享第一条修课体验。",
        });

    const countText = pick({
      en: `${filtered.length} / ${store.courses.length} ${store.courses.length === 1 ? "course" : "courses"}`,
      ja: `${store.courses.length} 件中 ${filtered.length} 件`,
      zh:
        filtered.length === store.courses.length
          ? `共 ${store.courses.length} 门课`
          : `${filtered.length} / 共 ${store.courses.length} 门课`,
    });

    return `<p class="results-meta" role="status" aria-live="polite"><span class="mono">${escapeHtml(countText)}${activeMetaExtras.length ? ` · ${escapeHtml(activeMetaExtras.join(" · "))}` : ""}</span><span>${pick({
      en: "Reviewed courses appear first · Each contributor’s review is shown separately.",
      ja: "レビューのある科目を優先表示 · 各投稿者の体験は平均せず個別に表示されます。",
      zh: "有同学评价的课程优先展示 · 每位作者的体验分别呈现。",
    })}</span></p><div class="course-grid">${
      shown.map(courseCard).join("") ||
      `<div class="empty-state"><h2>${escapeHtml(t("empty"))}</h2><p>${escapeHtml(emptyMessage)}</p><div class="empty-actions">${link(shareUrl(), t("add"), "button pill-cta")}${button(
        "clear-filters",
        pick({
          en: "Clear filters",
          ja: "条件をリセット",
          zh: "清除筛选",
        }),
        "button secondary pill-btn",
      )}</div></div>`
    }</div>${loadMore}`;
  }

  function syncScopeAndControls() {
    const scopeHost = $("#browse-scope-host");
    if (scopeHost) scopeHost.innerHTML = scopeBarMarkup();
    const discovery = $("#browse-discovery");
    if (discovery) discovery.hidden = hasActiveSearchOrFilter();
    const clearBtn = $('[data-action="clear-search"]');
    if (clearBtn) clearBtn.hidden = !(query || teacherFilter);
    const capsuleWhere = $("#capsule-provider");
    if (capsuleWhere && capsuleWhere.value !== providerFilter) {
      capsuleWhere.value = providerFilter;
    }
    const panelWhere = $("#provider-filter");
    if (panelWhere && panelWhere.value !== providerFilter) {
      panelWhere.value = providerFilter;
    }
    const summaryBadge = $(".filter-panel > summary > span");
    if (summaryBadge) {
      const count = activeSecondaryFilterCount();
      summaryBadge.textContent = count
        ? String(count)
        : pick({ en: "All", ja: "すべて", zh: "全部" });
    }
    const mobileToggle = $("[data-toggle-capsule-extra]");
    if (mobileToggle) {
      const hasExtra = Boolean(teacherFilter.trim() || providerFilter);
      mobileToggle.classList.toggle("has-value", hasExtra);
      mobileToggle.setAttribute(
        "aria-expanded",
        String(mobileSegmentsOpen || hasExtra),
      );
    }
  }

  function renderBrowseResults() {
    const container = $("#browse-results");
    if (!container) {
      renderBrowse();
      return;
    }
    syncScopeAndControls();
    container.innerHTML = browseResultsMarkup();
  }

  function renderBrowse() {
    stopPlaceholderCycle();
    wireBrowseScroll();
    const unlocked = store.fullReviewsUnlocked;
    const option = (value, label, selected) =>
      `<option value="${escapeHtml(value)}" ${selected === value ? "selected" : ""}>${escapeHtml(label)}</option>`;
    const activeFilterCount = activeSecondaryFilterCount();
    const extraVisible =
      mobileSegmentsOpen || Boolean(teacherFilter.trim() || providerFilter);

    const providerOptions = `${option("", t("all"), providerFilter)}${rules.browseProviders
      .map((item) =>
        option(item, rules.providerLabel(item, view.language), providerFilter),
      )
      .join("")}`;

    const againOptions = [
      [
        "",
        pick({
          en: "Any response",
          ja: "すべて",
          zh: "全部意愿",
        }),
      ],
      ["yes", pick({ en: "Yes · Would take again", ja: "はい（また履修したい）", zh: "愿意再选" })],
      ["unsure", pick({ en: "Not sure yet", ja: "まだわからない", zh: "还不确定" })],
      ["no", pick({ en: "No", ja: "いいえ", zh: "不愿意" })],
    ];

    main.innerHTML = `<div class="browse-hub">
      <header class="browse-hub-head">
        <div class="browse-hub-title">
          <p class="eyebrow mono">${pick({
            en: "WASEDA UNIVERSITY · COURSE WORKSPACE",
            ja: "早稲田大学 · 科目ワークスペース",
            zh: "早稻田大学 · 选课工作台",
          })}</p>
          <h1>${pick({
            en: "Find the courses that fit you.",
            ja: "自分に合った授業を見つける。",
            zh: "找到适合你的课程。",
          })}</h1>
        </div>
      </header>

      <div id="browse-scope-host">${scopeBarMarkup()}</div>

      <div class="browse-search-shell browse-search-bar" id="browse-search-shell">
        <form class="search-capsule${extraVisible ? " is-mobile-expanded" : ""}" id="capsule-search-form" role="search">
          <div class="capsule-segment capsule-what">
            <label class="capsule-label" for="course-search">${pick({
              en: "What",
              ja: "科目・キーワード",
              zh: "课程 / 关键词",
            })}</label>
            <div class="capsule-input-row">
              <input id="course-search" class="capsule-input" type="search" enterkeyhint="search" autocomplete="off" value="${escapeHtml(query)}" placeholder="${escapeHtml(conciseSearchBase())}" aria-label="${escapeHtml(t("search"))}">
            </div>
          </div>

          <button class="capsule-mobile-more${teacherFilter.trim() || providerFilter ? " has-value" : ""}" type="button" data-toggle-capsule-extra aria-expanded="${extraVisible}" aria-controls="capsule-extra-segments">
            <span>${pick({
              en: "Who · Where",
              ja: "教員・箇所",
              zh: "教师 · 学部",
            })}</span>
          </button>

          <div class="capsule-extra-segments" id="capsule-extra-segments">
            <div class="capsule-segment capsule-who">
              <label class="capsule-label" for="teacher-search">${pick({
                en: "Who",
                ja: "担当教員",
                zh: "授课教师",
              })}</label>
              <input id="teacher-search" class="capsule-input" type="search" enterkeyhint="search" autocomplete="off" value="${escapeHtml(teacherFilter)}" placeholder="${escapeHtml(
                pick({
                  en: "Instructor in student reviews",
                  ja: "レビュー記載の教員名",
                  zh: "评价中记录的教师",
                }),
              )}" aria-describedby="capsule-who-note">
            </div>

            <div class="capsule-segment capsule-where is-coming-soon" aria-disabled="true">
              <span class="capsule-label">${pick({
                en: "Where",
                ja: "キャンパス・場所",
                zh: "上课地点",
              })}</span>
              <input id="capsule-where-placeholder" class="capsule-input capsule-input-muted" type="text" readonly tabindex="-1" value="" placeholder="${escapeHtml(
                pick({
                  en: "Campus / building (under dev)",
                  ja: "キャンパス・棟（開発中）",
                  zh: "校区／教学楼（开发中）",
                }),
              )}" aria-label="${escapeHtml(
                pick({
                  en: "Where — Campus or building filter under development",
                  ja: "場所 — キャンパス・棟フィルターは開発中です",
                  zh: "上课地点 — 校区／教学楼筛选开发中",
                }),
              )}">
            </div>
          </div>

          <div class="capsule-actions">
            <button class="search-clear" type="button" data-action="clear-search" aria-label="${pick({
              en: "Clear search",
              ja: "検索をクリア",
              zh: "清空搜索",
            })}"${query || teacherFilter ? "" : " hidden"}>×</button>
            <button class="button pill-cta capsule-submit" type="submit" data-action="search">
              ${SEARCH_ICON}
              <span>${pick({ en: "Search", ja: "検索", zh: "搜索" })}</span>
            </button>
          </div>
        </form>
        <p class="capsule-who-note small" id="capsule-who-note">${pick({
          en: "Who searches instructor names reported in published student reviews.",
          ja: "「担当教員」は公開済みの学生レビューに記録された教員名を検索します。",
          zh: "「授课教师」检索已发布同学评价中由作者记录的教师姓名。",
        })}</p>
      </div>

      ${unlockBannerMarkup("#/browse")}
      ${discoveryMarkup()}

      <div class="browse-workspace browse" data-when-slot="reserved">
        <details class="filter-panel">
          <summary>${pick({
            en: "Filter courses",
            ja: "絞り込み条件",
            zh: "筛选课程",
          })}<span class="mono">${activeFilterCount || pick({ en: "All", ja: "すべて", zh: "全部" })}</span></summary>
          <form class="filters" id="browse-filters">
            <div class="filters-head">
              <h2>${pick({
                en: "Filters",
                ja: "絞り込み",
                zh: "筛选条件",
              })}</h2>
              ${button(
                "clear-filters",
                pick({
                  en: "Reset",
                  ja: "リセット",
                  zh: "重置",
                }),
                "quiet filter-reset",
              )}
            </div>
            <div class="filter">
              <label for="provider-filter">${escapeHtml(t("provider"))}</label>
              <select id="provider-filter" name="provider">${providerOptions}</select>
            </div>
            <div class="filter">
              <label for="language-filter">${escapeHtml(t("language"))}</label>
              <select id="language-filter" name="language">${option(
                "",
                pick({
                  en: "All languages",
                  ja: "すべての言語",
                  zh: "全部语言",
                }),
                languageFilter,
              )}${[
                ...new Set(
                  store.courses.map((course) => course.language).filter(Boolean),
                ),
              ]
                .sort()
                .map((item) =>
                  option(item, teachingLanguage(item), languageFilter),
                )
                .join("")}</select>
            </div>
            ${
              unlocked
                ? `<div class="filter">
                    <label for="workload-filter">${escapeHtml(t("workload"))} · 1–5</label>
                    <select id="workload-filter" name="workload">
                      ${option("", pick({ en: "Any workload", ja: "すべての負荷", zh: "全部负担" }), workloadFilter)}
                      ${option("light", `1–2 · ${pick({ en: "Lighter", ja: "軽め", zh: "较轻" })}`, workloadFilter)}
                      ${option("3", `3 · ${t("workloadNames")[2]}`, workloadFilter)}
                      ${option("heavy", `4–5 · ${pick({ en: "Heavier", ja: "重め", zh: "较重" })}`, workloadFilter)}
                    </select>
                    <p class="hint">1 = ${escapeHtml(t("workloadNames")[0])} · 5 = ${escapeHtml(t("workloadNames")[4])}</p>
                  </div>
                  <div class="filter">
                    <label for="group-filter">${escapeHtml(t("group"))}</label>
                    <select id="group-filter" name="group">
                      ${option("", pick({ en: "Any group work", ja: "すべて", zh: "全部合作方式" }), groupFilter)}
                      ${rules.groups.map((key, index) => option(key, t("groupChoices")[index], groupFilter)).join("")}
                    </select>
                  </div>
                  <div class="filter">
                    <label for="take-again-filter">${pick({
                      en: "Would take again",
                      ja: "また履修したいか",
                      zh: "是否愿意再选",
                    })}</label>
                    <select id="take-again-filter" name="take_again">
                      ${againOptions.map(([val, label]) => option(val, label, takeAgainFilter)).join("")}
                    </select>
                  </div>
                  <div class="filter">
                    <label for="author-filter">${pick({
                      en: "Contributor",
                      ja: "レビュー投稿者",
                      zh: "体验作者",
                    })}</label>
                    <select id="author-filter" name="author">
                      ${option("", pick({ en: "All contributors", ja: "すべての投稿者", zh: "全部作者" }), authorFilter)}
                      ${authorChoices()
                        .map((person) =>
                          option(person.value, person.label, authorFilter),
                        )
                        .join("")}
                    </select>
                  </div>`
                : `<p class="hint filter-lock-hint">${pick({
                    en: "Workload, group work, would-take-again, and contributor filters unlock with full reviews.",
                    ja: "負荷・グループワーク・再履修意向・投稿者フィルターはレビュー全文の解放後に利用できます。",
                    zh: "课程负担、小组合作、再选意愿与作者筛选将在解锁完整评价后开放。",
                  })}</p>`
            }
          </form>
        </details>
        <section id="browse-results" class="browse-results-col">${browseResultsMarkup()}</section>
      </div>
    </div>`;

    syncFilterPanel();
    syncCapsuleCondensed();
    startPlaceholderCycle();

    if (!hasEnteredBrowse) {
      hasEnteredBrowse = true;
      if (!reducedMotion()) {
        main.classList.add("is-entering");
        window.setTimeout(() => main.classList.remove("is-entering"), 320);
      }
    }
  }

  function readBrowseFilters() {
    const form = $("#browse-filters");
    if (!form) return;
    const values = new FormData(form);
    providerFilter = String(values.get("provider") || "");
    languageFilter = String(values.get("language") || "");
    if (store.fullReviewsUnlocked) {
      workloadFilter = String(values.get("workload") || "");
      groupFilter = String(values.get("group") || "");
      takeAgainFilter = String(values.get("take_again") || "");
      authorFilter = String(values.get("author") || "");
    }
    syncAuthorRoute();
  }

  function syncAuthorRoute() {
    if (route().path !== "browse") return;
    const params = route().params;
    params.delete("section");
    if (providerFilter) params.set("provider", providerFilter);
    else params.delete("provider");
    if (authorFilter.startsWith("profile:"))
      params.set("author", authorFilter.slice(8));
    else params.delete("author");
    if (authorFilter.startsWith("legacy:"))
      params.set("legacy_author", authorFilter.slice(7));
    else params.delete("legacy_author");
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${window.location.search}#/browse${params.size ? `?${params}` : ""}`,
    );
  }

  function reviewText(value) {
    return String(value ?? "")
      .split(/(https?:\/\/[^\s<>"']+)/g)
      .map((part, index) => {
        if (index % 2 === 0) return escapeHtml(part);
        const url = safeUrl(part);
        return url
          ? `<a class="text-link" href="${escapeHtml(url)}" target="_blank" rel="noreferrer">${escapeHtml(part)}</a>`
          : escapeHtml(part);
      })
      .join("");
  }

  function translationToggleLabels(targetLang) {
    const readLabel =
      targetLang === "zh"
        ? pick({
            en: "Read Chinese translation",
            ja: "中国語訳を表示",
            zh: "查看中文译文",
          })
        : pick({
            en: "Read English translation",
            ja: "英語訳を表示",
            zh: "查看英文译文",
          });
    const originalLabel = pick({
      en: "Show original",
      ja: "原文を表示",
      zh: "查看作者原文",
    });
    const bannerLabel =
      targetLang === "zh"
        ? pick({
            en: "Existing Chinese translation · Author’s original preserved",
            ja: "既存の中国語訳 · 投稿者の原文は保持されています",
            zh: "已有中文译文 · 作者原文完整保留",
          })
        : pick({
            en: "Existing English translation · Author’s original preserved",
            ja: "既存の英語訳 · 投稿者の原文は保持されています",
            zh: "已有英文译文 · 作者原文完整保留",
          });
    return { readLabel, originalLabel, bannerLabel };
  }

  async function reviewCard(
    review,
    { preview = false, courseId = "", isOwner = false } = {},
  ) {
    const readingCopy = displayReview(review);
    const sourceLanguage = String(review.content_language || "")
      .toLowerCase()
      .split(/[-_]/)[0];
    const targetLang = readingCopy.translationStatus?.language || "en";
    const translatedFields =
      sourceLanguage && sourceLanguage !== targetLang
        ? readingCopy.translationStatus?.translatedFields || []
        : [];
    const hasTranslation = translatedFields.length > 0;
    const tLabels = translationToggleLabels(targetLang);

    const avatar = review.public_avatar_path
      ? await identity.signedAvatar(review.public_avatar_path)
      : "";
    const name = review.public_display_name || t("anonymous");
    const initial = Array.from(name)[0]?.toUpperCase() || "?";
    const avatarInner = avatar
      ? `<img src="${escapeHtml(avatar)}" alt="" style="${identity.avatarStyle(review.public_avatar_crop)}">`
      : `<span>${escapeHtml(initial)}</span>`;

    const termText = reviewTerm(review);
    const shareBg = Boolean(review.share_background);
    const bgCapsules = [
      shareBg && review.reviewer_programme ? review.reviewer_programme : "",
      shareBg && review.reviewer_year ? review.reviewer_year : "",
    ].filter(Boolean);

    const extraContext = [
      shareBg && review.reviewer_prior_knowledge
        ? [
            pick({
              en: "Prior knowledge",
              ja: "事前知識",
              zh: "相关基础",
            }),
            review.reviewer_prior_knowledge,
          ]
        : null,
      shareBg && review.reviewer_selection_goal
        ? [
            pick({
              en: "Goal",
              ja: "履修目的",
              zh: "选课目标",
            }),
            review.reviewer_selection_goal,
          ]
        : null,
    ].filter(Boolean);

    const workload = Number(review.workload);
    const validWorkload =
      review.workload !== null &&
      review.workload !== undefined &&
      review.workload !== "" &&
      Number.isInteger(workload) &&
      workload >= 1 &&
      workload <= 5;
    const groupIndexes = { none: 0, some: 1, heavy: 2, mixed: 3 };
    const groupIndex = Object.prototype.hasOwnProperty.call(
      groupIndexes,
      review.group_work,
    )
      ? groupIndexes[review.group_work]
      : undefined;
    const { notProvided, notSure, attendanceLabels, againLabels } =
      indicatorDictionaries();

    const renderSection = (key, value, kind = "review") =>
      value
        ? `<section class="review-body" data-${kind}-field="${key}"><h3>${escapeHtml(t(key))}</h3><p>${reviewText(value)}</p></section>`
        : "";

    const renderAllFive = (source, kind) => `
      ${renderSection("experience", source.experience, kind)}
      ${
        source.fit || source.avoid
          ? `<div class="fit-pair">${renderSection("fit", source.fit, kind)}${renderSection("avoid", source.avoid, kind)}</div>`
          : ""
      }
      ${renderSection("assessment", source.assessment, kind)}
      ${renderSection("notes", source.notes, kind)}
    `;

    const statusBadge = preview
      ? `<span class="bg-capsule status-capsule">${pick({
          en: "Public preview",
          ja: "公開プレビュー",
          zh: "公开预览",
        })}</span>`
      : review.legacy_source_id
        ? `<span class="bg-capsule status-capsule">${pick({
            en: "Archive",
            ja: "アーカイブ",
            zh: "历史导入",
          })}</span>`
        : "";

    const resolvedCourseId = courseId || review.course_id || "";
    const uid = identity.session?.user?.id || "";
    const canEdit =
      !preview &&
      Boolean(
        review.id &&
          (isOwner ||
            (uid &&
              (review.public_profile_id === uid ||
                review.reviewer_id === uid ||
                ownReviewIds.has(review.id)))),
      );

    return `<article class="review-thread-item experience"${review.id && !preview ? ` id="review-${escapeHtml(review.id)}"` : ""}>
      <div class="review-rail" aria-hidden="true">
        <span class="review-avatar">${avatarInner}</span>
        <span class="review-rail-line"></span>
      </div>
      <div class="review-main">
        <header class="review-head">
          <div class="review-author-line">
            ${
              review.public_profile_id
                ? `<a class="review-author-name review-author-link" href="./#/people/${encodeURIComponent(review.public_profile_id)}">${escapeHtml(name)} <span aria-hidden="true">↗</span></a>`
                : `<strong class="review-author-name">${escapeHtml(name)}</strong>`
            }
            <div class="review-bg-pills">
              ${bgCapsules.map((val) => `<span class="bg-capsule">${escapeHtml(val)}</span>`).join("")}
              ${termText ? `<span class="bg-capsule mono">${escapeHtml(termText)}</span>` : ""}
              ${statusBadge}
            </div>
          </div>
          ${
            extraContext.length
              ? `<dl class="review-voluntary-extra">${extraContext
                  .map(
                    ([label, val]) =>
                      `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(val)}</dd></div>`,
                  )
                  .join("")}</dl>`
              : ""
          }
          ${
            review.teacher
              ? `<p class="review-instructor-row"><span class="instructor-label">${pick({
                  en: "Instructor (reported by author)",
                  ja: "担当教員（投稿者記録）",
                  zh: "授课教师（作者记录）",
                })}</span><strong>${escapeHtml(review.teacher)}</strong></p>`
              : ""
          }
        </header>

        <dl class="review-measures" aria-label="${pick({
          en: "Contributor’s course indicators",
          ja: "この投稿者による科目指標",
          zh: "这位作者的课程指标",
        })}">
          <div${validWorkload ? "" : ' class="is-unavailable"'}>
            <dt>${escapeHtml(t("workload"))}</dt>
            <dd><strong class="mono">${validWorkload ? `${workload}/5` : escapeHtml(review.workload_unknown ? notSure : notProvided)}</strong>${validWorkload ? `<span>${escapeHtml(t("workloadNames")[workload - 1])}</span>` : ""}</dd>
          </div>
          <div${groupIndex === undefined ? ' class="is-unavailable"' : ""}>
            <dt>${escapeHtml(t("group"))}</dt>
            <dd><strong>${escapeHtml(groupIndex === undefined ? (review.group_work === "unknown" ? notSure : notProvided) : t("groupChoices")[groupIndex])}</strong></dd>
          </div>
          <div${review.attendance ? "" : ' class="is-unavailable"'}>
            <dt>${pick({ en: "Attendance", ja: "出席確認", zh: "出席要求" })}</dt>
            <dd><strong>${escapeHtml(attendanceLabels[review.attendance] || notProvided)}</strong></dd>
          </div>
          <div${review.take_again ? "" : ' class="is-unavailable"'}>
            <dt>${pick({ en: "Would take again", ja: "また履修したいか", zh: "是否愿意再选" })}</dt>
            <dd><strong>${escapeHtml(againLabels[review.take_again] || notProvided)}</strong></dd>
          </div>
        </dl>

        <div class="review-verbatim" data-review-original>
          ${renderAllFive(review, "review")}
        </div>

        ${
          hasTranslation
            ? `<div class="review-verbatim is-translated-view" data-review-translated hidden>
                <p class="translation-banner">${escapeHtml(tLabels.bannerLabel)}</p>
                ${renderAllFive(readingCopy, "translation")}
              </div>`
            : ""
        }

        ${
          review.legacy_source_url
            ? `<details class="source-note"><summary>${pick({
                en: "Source & term note",
                ja: "出典と開講期の補足",
                zh: "来源与修读时间说明",
              })}</summary><p class="small">${pick({
                en: "Restored from the original course sheet. Spring / Fall describes when the course is offered, not when the author took it.",
                ja: "初期の共有シートから復元された記録です。Spring／Fall は開講時期であり、投稿者の履修学期ではありません。",
                zh: "从原始课程表恢复；原表的 Spring／Fall 为开课信息，不作为作者修读时间。",
              })}</p></details>`
            : ""
        }

        <footer class="review-footer">
          <div class="footer-meta">
            <span class="mono">${escapeHtml(termText || "—")}</span>
            ${
              !review.legacy_source_id && !preview && review.created_at
                ? `<span>· ${escapeHtml(shortDate(review.created_at))}</span>`
                : ""
            }
          </div>
          <div class="footer-actions">
            ${
              hasTranslation
                ? `<button class="footer-action" type="button" data-toggle-translation aria-pressed="false" data-label-read="${escapeHtml(tLabels.readLabel)}" data-label-orig="${escapeHtml(tLabels.originalLabel)}">${GLOBE_ICON}<span>${escapeHtml(tLabels.readLabel)}</span></button>`
                : ""
            }
            ${
              !preview && review.id && resolvedCourseId
                ? `<button class="footer-action" type="button" data-copy-review="${escapeHtml(review.id)}" data-copy-course="${escapeHtml(resolvedCourseId)}">${LINK_ICON}<span>${pick({
                    en: "Copy link",
                    ja: "リンクをコピー",
                    zh: "复制链接",
                  })}</span></button>`
                : ""
            }
            ${
              canEdit
                ? `<a class="footer-action" href="./#/share?edit=${encodeURIComponent(review.id)}">${escapeHtml(t("edit"))}</a>`
                : ""
            }
          </div>
        </footer>
      </div>
    </article>`;
  }

  function sortReviewsList(reviews, mode) {
    const list = [...reviews];
    if (mode === "lightest") {
      list.sort((a, b) => {
        const aw =
          a.workload !== null &&
          a.workload !== undefined &&
          a.workload !== "" &&
          Number.isInteger(Number(a.workload)) &&
          Number(a.workload) >= 1 &&
          Number(a.workload) <= 5
            ? Number(a.workload)
            : 99;
        const bw =
          b.workload !== null &&
          b.workload !== undefined &&
          b.workload !== "" &&
          Number.isInteger(Number(b.workload)) &&
          Number(b.workload) >= 1 &&
          Number(b.workload) <= 5
            ? Number(b.workload)
            : 99;
        if (aw !== bw) return aw - bw;
        const at = a.created_at ? Date.parse(a.created_at) || 0 : 0;
        const bt = b.created_at ? Date.parse(b.created_at) || 0 : 0;
        return bt - at;
      });
    } else {
      list.sort((a, b) => {
        const at = a.created_at ? Date.parse(a.created_at) || 0 : 0;
        const bt = b.created_at ? Date.parse(b.created_at) || 0 : 0;
        return bt - at;
      });
    }
    return list;
  }

  async function renderSortedThreadItems() {
    if (!currentDetail?.fullReviewsUnlocked) return;
    const host = $("#review-thread-list");
    if (!host) return;
    const sorted = sortReviewsList(currentDetail.reviews || [], reviewSort);
    const cards = await Promise.all(
      sorted.map((rev) =>
        reviewCard(rev, {
          courseId: currentDetail.course.id,
          isOwner: ownReviewIds.has(rev.id),
        }),
      ),
    );
    if ($("#review-thread-list") === host) {
      host.innerHTML = cards.join("");
    }
  }

  async function renderCourse(id, version) {
    stopPlaceholderCycle();
    if (identity.session) {
      await Promise.all([
        identity.getProfile(),
        saved.load(identity.session).catch(() => []),
        loadOwnReviewIds(),
      ]);
      if (version !== view.version) return;
    }
    const unlocked = canReadFull();
    id = store.canonical(id);
    const detail = await store.detail(id, { canReadFull: unlocked });
    if (version !== view.version) return;
    const course = detail?.course;
    if (!course) {
      currentDetail = null;
      main.innerHTML = `<div class="empty-state"><h2>${escapeHtml(t("empty"))}</h2>${link("./#/browse", t("backToBrowse"), "button pill-cta")}</div>`;
      return;
    }
    if (!currentDetail || currentDetail.course?.id !== course.id) {
      reviewSort = "newest";
    }
    currentDetail = detail;

    const syllabi = [
      ...new Set(
        [...(course.syllabus_urls || []), course.syllabus_url].filter(Boolean),
      ),
    ]
      .map(safeUrl)
      .filter(Boolean);
    const reviews = detail.reviews || [];
    const totalCount = detail.reviewCount || 0;
    const sortedReviews = sortReviewsList(reviews, reviewSort);

    const teachers = [
      ...new Set(
        reviews.map((review) => review.teacher?.trim()).filter(Boolean),
      ),
    ];
    const termsList = [
      ...new Set(
        reviews
          .map((review) =>
            review.term === "修读学期未记录 / Term taken not recorded"
              ? pick({
                  en: "Not recorded",
                  ja: "未記録",
                  zh: "未记录",
                })
              : rules.termLabel(review.term, view.language),
          )
          .filter(Boolean),
      ),
    ];

    const cards = detail.fullReviewsUnlocked
      ? await Promise.all(
          sortedReviews.map((rev) =>
            reviewCard(rev, {
              courseId: course.id,
              isOwner: ownReviewIds.has(rev.id),
            }),
          ),
        )
      : [];
    if (version !== view.version) return;

    const writeReviewHref = `./#/share?course=${encodeURIComponent(course.id)}`;
    const proposalButton = `<a class="button pill-cta" href="${escapeHtml(writeReviewHref)}">${escapeHtml(t("writeReview"))}</a>`;
    const headerProposalButton = `<a class="button secondary pill-btn" href="${escapeHtml(writeReviewHref)}">${escapeHtml(t("writeReview"))}</a>`;
    const courseHash = `#/course/${encodeURIComponent(course.id)}`;

    const lockedCard =
      !detail.fullReviewsUnlocked && totalCount > 0
        ? `<section class="reading-gate-card">
            <p class="eyebrow mono">${pick({
              en: "FULL STUDENT REVIEWS",
              ja: "FULL STUDENT REVIEWS · 学生レビュー全文",
              zh: "FULL STUDENT REVIEWS · 完整同学评价",
            })}</p>
            <h2>${pick({
              en: `${totalCount} student ${totalCount === 1 ? "review" : "reviews"} available`,
              ja: `この科目には ${totalCount} 件の学生レビューがあります`,
              zh: `这门课已有 ${totalCount} 条同学修课体验`,
            })}</h2>
            <p>${
              identity.session
                ? pick({
                    en: "Complete 3 quick profile details (nickname, programme, year) to read every full verbatim review.",
                    ja: "ニックネーム・所属学部・学年の3項目を入力すると、すべての原文レビューを閲覧できます。",
                    zh: "再补齐昵称、修读学部／项目、年级 3 项基础信息，即可阅读全部完整评价原文。",
                  })
                : pick({
                    en: "Sign in with Google and complete 3 quick details to read all full student reviews.",
                    ja: "Google でログインして3つの基本情報を登録すると、すべての学生レビュー全文が読めます。",
                    zh: "使用 Google 登录并填写 3 项基础信息后，即可阅读全部完整评价原文。",
                  })
            }</p>
            <div class="reading-gate-actions">
              ${
                identity.session
                  ? `<a class="button pill-cta" href="./#/profile?onboarding=reading&return=${encodeURIComponent(`./${courseHash}`)}">${pick({
                      en: "Complete 3 details to unlock",
                      ja: "3項目を入力してアンロック",
                      zh: "填写 3 项并解锁全文",
                    })}</a>`
                  : `<button class="button pill-cta" type="button" data-unlock-login>${escapeHtml(t("signIn"))}</button>`
              }
            </div>
          </section>`
        : "";

    const threadHeader = `<div class="review-thread-head">
      <h2 id="course-experiences-title">${pick({
        en: `Student reviews (${totalCount})`,
        ja: `学生レビュー (${totalCount})`,
        zh: `同学评价 (${totalCount})`,
      })}</h2>
      ${
        detail.fullReviewsUnlocked && reviews.length > 1
          ? `<label class="review-sort-wrap" for="review-sort">
              <span class="visually-hidden">${pick({
                en: "Sort reviews",
                ja: "並び替え",
                zh: "排序方式",
              })}</span>
              <select id="review-sort" class="review-sort-select" data-review-sort>
                <option value="newest" ${reviewSort === "newest" ? "selected" : ""}>${pick({
                  en: "Newest",
                  ja: "新しい順",
                  zh: "最新优先",
                })}</option>
                <option value="lightest" ${reviewSort === "lightest" ? "selected" : ""}>${pick({
                  en: "Lightest workload first",
                  ja: "負荷が軽い順",
                  zh: "负担较轻优先",
                })}</option>
              </select>
            </label>`
          : ""
      }
    </div>`;

    const reviewsSection = `<section class="review-thread" aria-labelledby="course-experiences-title">
      ${threadHeader}
      ${
        detail.fullReviewsUnlocked
          ? reviews.length
            ? `<div class="review-thread-list" id="review-thread-list">${cards.join("")}</div>`
            : `<div class="empty-state"><h2>${escapeHtml(t("noReviews"))}</h2>${headerProposalButton}</div>`
          : totalCount > 0
            ? lockedCard
            : `<div class="empty-state"><h2>${escapeHtml(t("noReviews"))}</h2>${headerProposalButton}</div>`
      }
    </section>`;

    const officialInfoBlock = `<section class="official-course-info${totalCount === 0 ? " is-primary" : ""}" aria-labelledby="official-course-title">
      <h2 id="official-course-title">${pick({
        en: "Official course information",
        ja: "公式シラバス・科目情報",
        zh: "官方课程信息",
      })}</h2>
      <dl class="course-facts">
        <div><dt>${escapeHtml(t("courseCode"))}</dt><dd class="mono">${escapeHtml(course.course_code || "—")}</dd></div>
        <div><dt>${escapeHtml(t("credits"))}</dt><dd class="mono">${escapeHtml(course.credits ?? "—")}</dd></div>
        <div><dt>${escapeHtml(t("language"))}</dt><dd>${escapeHtml(teachingLanguage(course.language) || "—")}</dd></div>
      </dl>
      <div class="syllabus-row">
        ${
          syllabi.length
            ? syllabi
                .map(
                  (url, i) =>
                    `<a class="text-link mono-link" href="${escapeHtml(url)}" target="_blank" rel="noreferrer">${escapeHtml(t("syllabus"))}${syllabi.length > 1 ? ` ${i + 1}` : ""} ↗</a>`,
                )
                .join("")
            : `<span class="small">${pick({
                en: "No official syllabus link listed",
                ja: "公式シラバスURL未登録",
                zh: "暂无官方链接",
              })}</span>`
        }
      </div>
    </section>`;

    main.innerHTML = `<nav class="crumb" aria-label="${pick({
      en: "Breadcrumb",
      ja: "パンくずリスト",
      zh: "面包屑导航",
    })}">
      <a href="./#/browse">${pick({ en: "Waseda", ja: "早稲田", zh: "早稻田" })}</a>
      <span aria-hidden="true">›</span>
      <a href="./#/browse?provider=${encodeURIComponent(course.provider)}">${escapeHtml(rules.providerLabel(course.provider, view.language) || course.provider)}</a>
      ${course.course_code ? `<span aria-hidden="true">›</span><span class="mono">${escapeHtml(course.course_code)}</span>` : ""}
    </nav>

    <header class="course-heading">
      <div class="course-heading-top">
        <div class="chips">
          ${course.course_code ? `<span class="pill mono">${escapeHtml(course.course_code)}</span>` : ""}
          ${creditsLabel(course.credits) ? `<span class="pill mono">${escapeHtml(creditsLabel(course.credits))}</span>` : ""}
          ${course.language ? `<span class="pill">${escapeHtml(teachingLanguage(course.language))}</span>` : ""}
          ${syllabi.map((url, i) => `<a class="pill syllabus-pill" href="${escapeHtml(url)}" target="_blank" rel="noreferrer">${escapeHtml(t("syllabus"))}${syllabi.length > 1 ? ` ${i + 1}` : ""} ↗</a>`).join("")}
        </div>
      </div>
      <div class="course-heading-row">
        <h1 class="detail-title">${escapeHtml(course.title)}</h1>
        <div class="course-heading-actions">
          ${saveButtonMarkup(course.id, { compact: false, fullLabel: true })}
          ${headerProposalButton}
        </div>
      </div>
      ${
        teachers.length || termsList.length
          ? `<dl class="course-summary">
              <div><dt>${pick({
                en: "Instructor (author-reported)",
                ja: "担当教員（投稿者記録）",
                zh: "教师（作者记录）",
              })}</dt><dd>${escapeHtml(teachers.join(" / ") || "—")}</dd></div>
              <div><dt>${escapeHtml(t("term"))}</dt><dd class="mono">${escapeHtml(termsList.join(" / ") || "—")}</dd></div>
            </dl>`
          : ""
      }
    </header>

    <div class="detail-layout">
      <div class="detail-reading">
        ${
          totalCount === 0
            ? `${officialInfoBlock}${reviewsSection}`
            : `${reviewsSection}${officialInfoBlock}`
        }
      </div>
      <aside class="detail-aside">
        <div class="side-card">
          <h3>${pick({
            en: "Share your perspective",
            ja: "あなたの履修体験を共有する",
            zh: "分享你的修课视角",
          })}</h3>
          <p>${pick({
            en: "Every review keeps the contributor’s exact words and 4 side-by-side indicators — never averaged into a single score.",
            ja: "すべてのレビューは書き手の原文と4つの指標をそのまま保持し、単一の平均点に丸めることはありません。",
            zh: "每条评价原样保留作者原文与 4 项独立指标，不平均成单一客观难度分。",
          })}</p>
          ${proposalButton}
        </div>
      </aside>
    </div>`;
  }

  async function renderSaved(version) {
    stopPlaceholderCycle();
    if (!identity.session) {
      gated(t("saved"), t("savedLoginRequired"));
      return;
    }
    if (!saved.loaded || !store.loaded) {
      await load({ forceSaved: !saved.loaded, strictSaved: true });
    }
    if (version !== view.version) return;

    const byId = new Map(store.courses.map((course) => [course.id, course]));
    const rows = saved.items
      .map((entry) => ({
        ...entry,
        course: byId.get(store.canonical(entry.course_id)),
      }))
      .filter((entry) => entry.course);

    const knownCredits = rows.reduce((sum, { course }) => {
      const c = Number(course.credits);
      return Number.isFinite(c) ? sum + c : sum;
    }, 0);

    main.innerHTML = `<div class="page-heading">
      <div>
        <p class="eyebrow mono">${pick({
          en: "MY SEMESTER · SHORTLIST",
          ja: "MY SEMESTER · 履修候補リスト",
          zh: "MY SEMESTER · 选课候选清单",
        })}</p>
        <h1>${escapeHtml(t("saved"))}</h1>
        <p class="subtext">${pick({
          en: "Shortlisted courses stay here so you can compare student reviews alongside official Waseda syllabi before registration.",
          ja: "保存した科目を一覧で比較し、科目登録期間の前に学生レビューと公式シラバスを照らし合わせることができます。",
          zh: "保存的候选课程会固定留在这里，方便在选课轮次开启前对照同学评价与官方 Syllabus。",
        })}</p>
        ${
          rows.length
            ? `<div class="chips saved-summary-chips">
                <span class="pill bay mono">${escapeHtml(
                  pick({
                    en: `${rows.length} ${rows.length === 1 ? "course" : "courses"} saved`,
                    ja: `保存中 ${rows.length} 科目`,
                    zh: `已保存 ${rows.length} 门课程`,
                  }),
                )}</span>
                ${
                  knownCredits > 0
                    ? `<span class="pill mono">${escapeHtml(
                        pick({
                          en: `${Math.round(knownCredits * 10) / 10} total credits`,
                          ja: `合計 ${Math.round(knownCredits * 10) / 10} 単位`,
                          zh: `合计 ${Math.round(knownCredits * 10) / 10} 学分`,
                        }),
                      )}</span>`
                    : ""
                }
              </div>`
            : ""
        }
      </div>
      <a class="button secondary pill-btn" href="./#/browse">${escapeHtml(t("browse"))}</a>
    </div>
    ${unlockBannerMarkup("#/saved")}
    ${
      rows.length
        ? `<div class="course-grid saved-grid">${rows
            .map(({ course, created_at }) => {
              const count = store.reviewCount(course.id);
              const syllabi = [
                ...new Set(
                  [...(course.syllabus_urls || []), course.syllabus_url].filter(
                    Boolean,
                  ),
                ),
              ]
                .map(safeUrl)
                .filter(Boolean);
              return `<article class="course-card saved-card">
                <div class="course-card-top">
                  <div class="chips">
                    ${course.course_code ? `<span class="pill mono">${escapeHtml(course.course_code)}</span>` : `<span class="pill mono">${escapeHtml(course.provider || "WASEDA")}</span>`}
                    ${creditsLabel(course.credits) ? `<span class="pill mono">${escapeHtml(creditsLabel(course.credits))}</span>` : ""}
                    ${course.language ? `<span class="pill">${escapeHtml(teachingLanguage(course.language))}</span>` : ""}
                    <span class="pill ${count > 0 ? "bay" : ""} review-count-pill">${escapeHtml(reviewCountLabel(count))}</span>
                  </div>
                  ${saveButtonMarkup(course.id)}
                </div>
                <h3><a href="./#/course/${encodeURIComponent(course.id)}">${escapeHtml(course.title)}</a></h3>
                <p class="course-provider-line small">${escapeHtml(rules.providerLabel(course.provider, view.language) || "RateMyCourse")}</p>
                ${
                  created_at
                    ? `<p class="small saved-date">${pick({
                        en: "Added ",
                        ja: "保存日：",
                        zh: "加入于 ",
                      })}${escapeHtml(shortDate(created_at))}</p>`
                    : ""
                }
                <div class="card-bottom">
                  <a class="text-link" href="./#/course/${encodeURIComponent(course.id)}">${pick({
                    en: "View course →",
                    ja: "科目ページを開く →",
                    zh: "查看课程详情 →",
                  })}</a>
                  ${syllabi[0] ? `<a class="text-link mono-link" href="${escapeHtml(syllabi[0])}" target="_blank" rel="noreferrer">${escapeHtml(t("syllabus"))} ↗</a>` : ""}
                </div>
              </article>`;
            })
            .join("")}</div>`
        : `<div class="empty-state"><h2>${escapeHtml(t("noSaved"))}</h2><p>${pick({
            en: "Click Save on any course card or course detail page to shortlist classes for your semester.",
            ja: "授業一覧や各科目ページの「保存」ボタンを押すと、ここに履修候補が集まります。",
            zh: "在课程目录或课程详情页点击「保存」，即可将候选课程加入「我的学期」。",
          })}</p>${link("./#/browse", t("browse"), "button pill-cta")}</div>`
    }`;
  }

  async function toggleSave(courseId, triggerBtn = null) {
    const id = store.canonical(courseId);
    pulseSaveButton(triggerBtn);
    if (!identity.session) {
      identity.login("community" + (location.hash || "#/browse"), {
        saveCourseId: id,
      });
      return;
    }
    try {
      const task = saved.toggle(id);
      syncSaveButtons(id);
      const result = await task;
      syncSaveButtons(id);
      if (result.saved) {
        toast(
          result.already_saved ? t("courseAlreadySaved") : t("courseSaved"),
        );
      } else {
        toast(t("courseUnsaved"));
      }
      if (route().path === "saved") await view.requestRender();
    } catch (error) {
      syncSaveButtons(id);
      view.fail(error);
    }
  }

  async function copyReviewLink(courseId, reviewId) {
    const url = `${window.location.origin}${window.location.pathname}${window.location.search}#/course/${encodeURIComponent(courseId)}?review=${encodeURIComponent(reviewId)}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const area = document.createElement("textarea");
        area.value = url;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.append(area);
        area.select();
        document.execCommand("copy");
        area.remove();
      }
      toast(t("linkCopied"));
    } catch {
      toast(url);
    }
  }

  document.addEventListener(
    "compositionstart",
    (event) => {
      if (event.target?.matches?.("#course-search, #teacher-search")) {
        isComposingInput = true;
      }
    },
    { signal: view.signal },
  );
  document.addEventListener(
    "compositionend",
    (event) => {
      if (event.target?.matches?.("#course-search, #teacher-search")) {
        isComposingInput = false;
        if (event.target.id === "course-search") query = event.target.value;
        if (event.target.id === "teacher-search")
          teacherFilter = event.target.value;
        visibleLimit = PAGE_SIZE;
        renderBrowseResults();
      }
    },
    { signal: view.signal },
  );
  document.addEventListener(
    "focusin",
    (event) => {
      const shell = $("#browse-search-shell");
      if (shell && shell.contains(event.target)) {
        shell.classList.remove("is-condensed");
      }
      if (event.target?.id === "course-search") {
        event.target.setAttribute("placeholder", conciseSearchBase());
      }
    },
    { signal: view.signal },
  );
  document.addEventListener(
    "focusout",
    (event) => {
      const shell = $("#browse-search-shell");
      if (shell && shell.contains(event.target)) {
        window.setTimeout(syncCapsuleCondensed, 60);
      }
    },
    { signal: view.signal },
  );

  return {
    load,
    reset,
    destroy,
    invalidate: store.invalidate,
    canonical: store.canonical,
    get loaded() {
      return store.loaded;
    },
    get courses() {
      return store.courses;
    },
    get fullReviewsUnlocked() {
      return store.fullReviewsUnlocked;
    },
    refreshSaved: async () => {
      if (!identity.session) return;
      await saved.load(identity.session, { force: true }).catch(() => []);
      for (const id of saved.ids) syncSaveButtons(id);
    },
    reviewCard,
    renderCourse,
    renderBrowse,
    renderSaved,
    shareUrl,
    selectedAuthor,
    enter(current) {
      providerFilter = rules.browseProviders.includes(
        current.params.get("provider"),
      )
        ? current.params.get("provider")
        : "";
      visibleLimit = PAGE_SIZE;
      if (current.params.has("author"))
        authorFilter = "profile:" + current.params.get("author");
      else if (current.params.has("legacy_author"))
        authorFilter = "legacy:" + current.params.get("legacy_author");
    },
    selectAuthor(key) {
      if (!store.fullReviewsUnlocked) {
        toast(
          pick({
            en: "Sign in and complete 3 quick details to filter by contributor.",
            ja: "投稿者で絞り込むには、ログインして基本3項目を入力してください。",
            zh: "按作者筛选体验需先登录并补齐 3 项基础信息。",
          }),
        );
        return;
      }
      query =
        teacherFilter =
        providerFilter =
        languageFilter =
        workloadFilter =
        groupFilter =
        takeAgainFilter =
          "";
      reviewedOnly = false;
      visibleLimit = PAGE_SIZE;
      authorFilter = key;
      syncAuthorRoute();
      renderBrowse();
      const results = $(".results-meta");
      results?.setAttribute("tabindex", "-1");
      results?.scrollIntoView({ block: "start", behavior: "instant" });
      results?.focus({ preventScroll: true });
    },
    handleClick(event) {
      const saveBtn = event.target.closest("[data-save-course]");
      if (saveBtn) {
        event.preventDefault();
        void toggleSave(saveBtn.dataset.saveCourse, saveBtn);
        return true;
      }
      if (event.target.closest("[data-unlock-login]")) {
        event.preventDefault();
        identity.login("community" + (location.hash || "#/browse"));
        return true;
      }
      const toggleTransBtn = event.target.closest("[data-toggle-translation]");
      if (toggleTransBtn) {
        event.preventDefault();
        const card = toggleTransBtn.closest(".review-thread-item");
        if (card) {
          const origNode = card.querySelector("[data-review-original]");
          const transNode = card.querySelector("[data-review-translated]");
          const showingTrans =
            toggleTransBtn.getAttribute("aria-pressed") !== "true";
          toggleTransBtn.setAttribute("aria-pressed", String(showingTrans));
          if (origNode) origNode.hidden = showingTrans;
          if (transNode) transNode.hidden = !showingTrans;
          const labelSpan = toggleTransBtn.querySelector("span");
          if (labelSpan) {
            labelSpan.textContent = showingTrans
              ? toggleTransBtn.dataset.labelOrig
              : toggleTransBtn.dataset.labelRead;
          }
        }
        return true;
      }
      const copyBtn = event.target.closest("[data-copy-review]");
      if (copyBtn) {
        event.preventDefault();
        void copyReviewLink(
          copyBtn.dataset.copyCourse,
          copyBtn.dataset.copyReview,
        );
        return true;
      }
      const extraToggle = event.target.closest("[data-toggle-capsule-extra]");
      if (extraToggle) {
        event.preventDefault();
        mobileSegmentsOpen = !mobileSegmentsOpen;
        const form = $("#capsule-search-form");
        form?.classList.toggle("is-mobile-expanded", mobileSegmentsOpen);
        extraToggle.setAttribute("aria-expanded", String(mobileSegmentsOpen));
        return true;
      }
      const scopeBtn = event.target.closest("[data-scope-pill]");
      if (scopeBtn) {
        event.preventDefault();
        const key = scopeBtn.dataset.scopePill;
        if (key === "all") {
          reviewedOnly = false;
          providerFilter = "";
        } else if (key === "reviewed") {
          const next = !(reviewedOnly && !providerFilter);
          reviewedOnly = next;
          providerFilter = "";
        } else {
          reviewedOnly = false;
          providerFilter = providerFilter === key ? "" : key;
        }
        visibleLimit = PAGE_SIZE;
        syncAuthorRoute();
        renderBrowseResults();
        return true;
      }
      const curatedBtn = event.target.closest("[data-curated]");
      if (curatedBtn) {
        event.preventDefault();
        const kind = curatedBtn.dataset.curated;
        if (kind === "english-gec") {
          providerFilter = "GEC";
          languageFilter = "English";
          reviewedOnly = false;
          visibleLimit = PAGE_SIZE;
          syncAuthorRoute();
          renderBrowse();
          $(".results-meta")?.scrollIntoView({
            block: "start",
            behavior: "instant",
          });
          return true;
        }
        if (!store.fullReviewsUnlocked) {
          promptReadingUnlock("#/browse");
          return true;
        }
        reviewedOnly = false;
        if (kind === "light-workload") workloadFilter = "light";
        else if (kind === "take-again") takeAgainFilter = "yes";
        else if (kind === "solo-friendly") groupFilter = "none";
        visibleLimit = PAGE_SIZE;
        syncAuthorRoute();
        renderBrowse();
        $(".results-meta")?.scrollIntoView({
          block: "start",
          behavior: "instant",
        });
        return true;
      }
      const action = event.target.closest("[data-action]")?.dataset.action;
      if (action === "clear-search") {
        query = "";
        teacherFilter = "";
        visibleLimit = PAGE_SIZE;
        const qInput = $("#course-search");
        const tInput = $("#teacher-search");
        if (qInput) qInput.value = "";
        if (tInput) tInput.value = "";
        qInput?.focus();
        renderBrowseResults();
        return true;
      }
      if (action === "load-more") {
        visibleLimit += PAGE_SIZE;
        renderBrowseResults();
        return true;
      }
      if (action === "search") {
        event.preventDefault();
        query = $("#course-search")?.value || "";
        teacherFilter = $("#teacher-search")?.value || "";
        visibleLimit = PAGE_SIZE;
        syncAuthorRoute();
        renderBrowseResults();
        $(".results-meta, .teacher-gate-card")?.scrollIntoView({
          block: "start",
          behavior: "instant",
        });
        return true;
      }
      if (action === "clear-filters") {
        query =
          teacherFilter =
          providerFilter =
          languageFilter =
          workloadFilter =
          groupFilter =
          takeAgainFilter =
          authorFilter =
            "";
        reviewedOnly = false;
        mobileSegmentsOpen = false;
        visibleLimit = PAGE_SIZE;
        syncAuthorRoute();
        renderBrowse();
        return true;
      }
      return false;
    },
    handleChange(event) {
      if (event.target.matches("[data-review-sort]")) {
        reviewSort = event.target.value || "newest";
        void renderSortedThreadItems();
        return;
      }
      if (!event.target.matches("#browse-filters select")) return;
      const id = event.target.id;
      visibleLimit = PAGE_SIZE;
      readBrowseFilters();
      if (providerFilter && id === "provider-filter") reviewedOnly = false;
      renderBrowse();
      document.getElementById(id)?.focus({ preventScroll: true });
    },
    handleInput(event) {
      if (event.target.id === "course-search") {
        query = event.target.value;
        visibleLimit = PAGE_SIZE;
        if (!event.isComposing && !isComposingInput) renderBrowseResults();
        return;
      }
      if (event.target.id === "teacher-search") {
        teacherFilter = event.target.value;
        visibleLimit = PAGE_SIZE;
        if (!event.isComposing && !isComposingInput) renderBrowseResults();
      }
    },
    handleSubmit(event) {
      if (event.target.id === "capsule-search-form") {
        event.preventDefault();
        query = $("#course-search")?.value || "";
        teacherFilter = $("#teacher-search")?.value || "";
        visibleLimit = PAGE_SIZE;
        syncAuthorRoute();
        renderBrowseResults();
        $(".results-meta, .teacher-gate-card")?.scrollIntoView({
          block: "start",
          behavior: "instant",
        });
        return true;
      }
      if (event.target.id !== "browse-filters") return false;
      event.preventDefault();
      visibleLimit = PAGE_SIZE;
      readBrowseFilters();
      renderBrowse();
      return true;
    },
    syncFilterPanel,
    toggle(event) {
      if (
        event.target.matches(".filter-panel") &&
        matchMedia("(max-width:780px)").matches
      )
        filtersExpanded = event.target.open;
    },
  };
}
