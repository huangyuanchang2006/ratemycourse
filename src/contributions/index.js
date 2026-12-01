import * as rules from "./rules.js";
import {
  providers,
  providerInfo,
  providerLabel,
  groups,
  termLabel,
} from "../catalog/index.js";
import { createContributionFlow } from "./flow.js";
import { createTermPicker } from "./term-picker.js";
import { reviewFeedback } from "./feedback.js";
import { createDrafts } from "../platform/index.js";
import { saveForm } from "../platform/index.js";
export { createContributionFlow } from "./flow.js";
export { reviewPayload, syllabusUrls } from "./rules.js";
export function createContributions({
  client: db,
  view,
  identity,
  catalog,
}) {
  const { $, main, t, escapeHtml, safeUrl, link, button, toast, route } = view;
  const gated = (title, description) => view.gated(title, description);
  const L = (en, zh, ja) =>
    view.language === "zh" ? zh : view.language === "ja" ? ja : en;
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

  let reviewTermPicker = null,
    editingReview = null,
    reviewEditScroll = 0,
    savingTask = null,
    previewRequest = 0;
  const steps = { term: 1, indicators: 2, writing: 3, preview: 4 };
  const identityNames = ["show_name", "share_background", "show_avatar", "show_profile"];
  const wizard = (form) => form && !form.dataset.editId;
  function captureReview(form) {
    if (wizard(form)) {
      if (Number(form.dataset.step) === steps.writing) previewRequest++;
      drafts.save();
    } else drafts.capture();
  }
  const formField = (label, name, options = {}) =>
    `<div class="field"><label for="${escapeHtml(name)}">${escapeHtml(label)}${options.optional ? ` <span class="optional">${L("optional", "可选", "任意")}</span>` : ""}</label>${options.textarea ? `<textarea ${options.rows ? `rows="${options.rows}"` : ""} id="${escapeHtml(name)}" name="${escapeHtml(name)}" ${options.required ? "required" : ""} maxlength="${options.max || 3000}" placeholder="${escapeHtml(options.placeholder || "")}">
${escapeHtml(options.value ?? "")}</textarea>` : `<input id="${escapeHtml(name)}" name="${escapeHtml(name)}" type="${escapeHtml(options.type || "text")}" ${options.type === "number" ? 'min="0" max="999.9" step="0.1"' : ""} ${options.required ? "required" : ""} maxlength="${options.max || 200}" value="${escapeHtml(options.value ?? "")}" placeholder="${escapeHtml(options.placeholder || "")}">`}</div>`;
  const model = {
    ...rules,
    providers,
    providerLabel,
    groups,
      termLabel,
  };
  const drafts = createDrafts({
    selector: "#review-form",
    view,
    userId: () => identity.session?.user.id,
    persistent: true,
    restored(form) {
      toggleNewCourseFields();
      toggleTermField();
      reviewTermPicker?.set(form.elements.term.value);
      syncOptionalDisclosures(form);
      syncIndicatorClear(form);
      if (wizard(form)) syncCourseAnchor(form, form.elements.review_course_confirmation.value !== "pending");
      syncByline(form);
    },
  });
  let preparedTermCheck = () => {
    throw Object.assign(new Error(t("invalidTerm")), { code: "invalidTerm" });
  };
  const flow = createContributionFlow({
    client: db,
    identity,
    invalidate: catalog.invalidate,
    validateTerm() {
      preparedTermCheck();
    },
  });
  function moderationMarkup(item) {
    const feedback = Array.isArray(item.moderation_feedback)
      ? item.moderation_feedback
      : [];
    const detail = feedback.length
      ? `<section class="review-feedback" aria-label="${L("Review feedback", "审核反馈", "審査フィードバック")}"><strong>${L("Please revise the following", "请修改以下内容", "以下の点を確認・修正してください")}</strong><ul>${feedback.map((entry) => `<li><span class="small">${escapeHtml(entry.rule_id || "")} · ${escapeHtml((entry.fields || []).map((field) => reviewFeedback.fieldLabel(field, view.language)).join(" / "))}</span><p>${escapeHtml(reviewFeedback.message(entry, view.language))}</p></li>`).join("")}</ul></section>`
      : "";
    const context = item.historical_exempt
      ? `<p class="small">${L("Historical review: edits keep this contribution public.", "历史投稿已豁免，编辑后仍保持公开。", "アーカイブ投稿：編集後も公開状態が維持されます。")}</p>`
      : item.status === "needs_human"
        ? `<p class="small">${L("Waiting for human review. You can also edit and resubmit.", "正在等待人工复核。你也可以编辑内容后重新提交。", "スタッフによる確認待ちです。編集して再提出することも可能です。")}</p>`
        : item.status === "pending" && item.moderation_queue === "failed"
          ? `<p class="small">${L("Automatic review has not completed. Your contribution is still pending; you can request human review.", "自动审核暂未完成，内容仍在待审。可请求人工复核。", "自動審査が完了していません（審査待ちのまま保持されています）。スタッフ確認を依頼できます。")}</p>`
          : "";
    const appeal =
      item.appeal_state === "open"
        ? `<p class="small">${L("Your request for human review has been received.", "人工复核申请已收到。", "スタッフ確認のリクエストを受け付けました。")}</p>`
        : ["pending", "changes_requested", "needs_human"].includes(item.status)
          ? `<details class="review-appeal"><summary>${L("Request human review", "请求人工复核", "スタッフによる確認を依頼")}</summary><form data-review-appeal data-review-id="${escapeHtml(item.id)}" data-revision="${item.content_revision}"><div class="field"><label for="appeal-${escapeHtml(item.id)}">${L("Review request", "复核说明", "確認依頼の補足")}</label><textarea id="appeal-${escapeHtml(item.id)}" name="note" required maxlength="2000" rows="3"></textarea></div><p class="form-error error" role="alert" tabindex="-1" hidden></p><button class="button secondary compact" type="submit">${L("Send request", "提交复核申请", "依頼を送信")}</button></form></details>`
          : "";
    return detail + context + appeal;
  }

  async function renderMine(version) {
    if (!identity.session) {
      gated(t("mine"), t("loginRequired"));
      return;
    }
    const data = await flow.mine();
    if (version !== view.version) return;
    const items = data || [];
    main.innerHTML = `<div class="page-heading"><div><p class="eyebrow mono">YOUR CONTRIBUTIONS</p><h1>${escapeHtml(t("mine"))}</h1><p class="subtext">${L("Contributions become public after approval. Edits are reviewed again, except for the confirmed historical reviews.", "投稿审核通过后公开。修改会重新审核；此前已确认豁免的历史投稿除外。", "投稿されたレビューは審査通過後に公開されます（承認済みアーカイブ投稿を除く編集は再審査されます）。")}</p></div><a class="button pill-cta" href="./#/share">${escapeHtml(t("share"))}</a></div>
      ${
        items.length
          ? items
              .map((item) => {
                const title = item.course_id
                  ? catalog.courses.find(
                      (course) => course.id === item.course_id,
                    )?.title || L("Course", "课程", "科目")
                  : item.suggested_course_title ||
                    L("Proposed course", "新课程建议", "新規提案科目");
                return `<article class="submission"><div><span class="pill ${item.status === "published" ? "green" : item.status === "pending" ? "amber" : ""}">${escapeHtml(reviewFeedback.status(item, view.language) || t(item.status) || item.status)}</span><h3>${escapeHtml(title)}</h3><p>${escapeHtml(model.termLabel(item.term, view.language))} · ${escapeHtml(String(item.experience || "").slice(0, 200) + (String(item.experience || "").length > 200 ? "…" : ""))}</p>${moderationMarkup(item)}</div><div class="submission-actions">${button(`edit-review:${item.id}`, t("edit"), "button secondary compact")}${item.course_id ? link(`./#/course/${encodeURIComponent(item.course_id)}`, L("Course page", "课程页", "科目ページ")) : ""}</div></article>`;
              })
              .join("")
          : `<div class="empty-state"><h2>${escapeHtml(t("noMine"))}</h2><a class="button pill-cta" href="./#/share">${escapeHtml(t("share"))}</a></div>`
      }`;
  }

  function validateReviewTerm(form) {
    if (form.dataset.editId && form.elements.term.value === editingReview?.term)
      return;
    if (!reviewTermPicker?.valid()) {
      reviewTermPicker?.focus();
      throw Object.assign(new Error(t("invalidTerm")), { code: "invalidTerm" });
    }
  }

  async function showReviewPreview(form) {
    validateReviewTerm(form);
    const picker = reviewTermPicker;
    const unchangedEdit = Boolean(
      form.dataset.editId && form.elements.term.value === editingReview?.term,
    );
    // The confirmed term keeps its validator even if a later view destroys the picker DOM.
    preparedTermCheck = () => {
      if (!unchangedEdit && !picker.valid())
        throw Object.assign(new Error(t("invalidTerm")), {
          code: "invalidTerm",
        });
    };
    const request = ++previewRequest;
    const payload = flow.prepare(Object.fromEntries(new FormData(form)));
    const target = $("#review-submission-preview");
    const selected = catalog.courses.find(
      (course) => course.id === payload.course_id,
    );
    const title = selected?.title || payload.suggested_course_title;
    const syllabus = safeUrl(
      selected?.syllabus_url || payload.suggested_course_syllabus_url,
    );
    const refreshing = wizard(form) && Number(form.dataset.step) === steps.preview;
    if (!wizard(form)) reviewEditScroll = window.scrollY;
    reviewTermPicker.close(false);
    const card = await catalog.reviewCard(payload, { preview: true });
    if (!form.isConnected || request !== previewRequest) return;
    target.innerHTML = `${wizard(form) ? "" : `<header class="review-preview-header"><h2>${L("Public content preview", "公开内容预览", "公開プレビュー")}</h2><p>${escapeHtml(title)}</p><p class="hint">${L("Check your original writing and publication choices. Submissions enter review first.", "检查原文与公开范围，提交后先进入审核。", "原文の内容と公開範囲を確認してください。提出後は審査を経て公開されます。")}</p></header>`}${card}${syllabus ? `<section class="official-course-info"><h2>${escapeHtml(t("syllabus"))}</h2><a class="text-link" href="${escapeHtml(syllabus)}" target="_blank" rel="noreferrer">${escapeHtml(t("syllabus"))} ↗</a></section>` : ""}<p class="review-preview-error error" role="alert" tabindex="-1" hidden></p><div class="review-preview-actions"><button class="button secondary" type="button" data-action="return-review">${L("Back to editing", "返回修改", "編集に戻る")}</button><button class="button pill-cta" type="${wizard(form) ? "submit" : "button"}" data-action="confirm-review">${escapeHtml(editingReview?.historical_exempt ? L("Save changes", "保存修改", "変更を保存") : editingReview ? t("saveReview") : L("Submit for review", "提交审核", "審査に提出"))}</button></div>`;
    if (wizard(form)) {
      setStep(form, steps.preview, !refreshing);
    } else form.hidden = true;
    target.hidden = false;
    if (!wizard(form)) {
      target.focus();
      target.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }

  async function renderShare(editId = "", version) {
    if (!identity.session) {
      gated(t("share"), t("loginRequired"));
      return;
    }
    if (savingTask) await savingTask;
    if (version !== view.version) return;
    const author = identity.session?.user.id;
    await identity.getProfile();
    if (version !== view.version || author !== identity.session?.user.id)
      return;
    if (!identity.readingComplete(identity.profile)) {
      const target = `./${window.location.hash || "#/share"}`;
      window.location.hash = `/profile?onboarding=reading&return=${encodeURIComponent(target)}`;
      return;
    }
    const current = await flow.begin(editId, () => version === view.version);
    if (version !== view.version) return;
    if (editId && !current) {
      main.innerHTML = `<div class="empty-state"><h2>${escapeHtml(t("notReady"))}</h2></div>`;
      return;
    }
    const selectedCourse =
      current?.course_id || route().params.get("course") || "";
    const requestedProvider = route().params.get("provider");
    const selectedProvider =
      current?.suggested_course_provider ||
      (!current &&
      !selectedCourse &&
      model.providers.includes(requestedProvider)
        ? requestedProvider
        : "");
    const isNewCourse = Boolean(
      current?.suggested_course_title ||
        (!current && !selectedCourse && selectedProvider),
    );
    editingReview = current;
    const question = (name, en, zh, ja) => current ? name : L(en, zh, ja);
    const choices = (name, label, items, selected, hint = "") =>
      `<fieldset><legend>${escapeHtml(label)} ${current ? `<span class="optional">${L("optional", "选填", "任意")}</span>` : ""}</legend>${hint ? `<p class="hint">${escapeHtml(hint)}</p>` : ""}<div class="submission-options">${items.map(([value, title]) => `<label class="submission-choice"><input type="radio" name="${name}" value="${value}" ${String(selected ?? "") === value ? "checked" : ""}><span>${escapeHtml(title)}</span></label>`).join("")}</div><button class="text-link indicator-clear" type="button" data-clear-indicator="${name}" ${selected ? "" : "hidden"}>${L("Clear selection", "清除选择", "選択をクリア")}</button></fieldset>`;
    const stepNames = [
      L("When did you take it?", "你什么时候修的这门课？", "いつ履修しましたか？"),
      L("Quick indicators", "快速指标", "科目の指標"),
      L("Write your experience", "写下修课体验", "履修体験を書く"),
      L("Public preview", "公开预览", "公開プレビュー"),
    ];
    const step = (number) => current ? "" : `<div data-review-step="${number}" hidden>`;
    const endStep = current ? "" : "</div>";
    const course = catalog.courses.find((item) => item.id === selectedCourse);
    const totalCourses = catalog.courses.length;
    const hasOptionalWriting = Boolean(
      current?.teacher ||
        current?.assessment ||
        current?.notes,
    );
    const hasCustomIdentity = Boolean(
      current?.show_name ||
        current?.show_avatar ||
        current?.public_profile_id ||
        current?.share_background ||
        current?.reviewer_prior_knowledge ||
        current?.reviewer_selection_goal,
    );
    const hasBackgroundText = Boolean(
      current?.reviewer_prior_knowledge || current?.reviewer_selection_goal,
    );
    const canShowName = Boolean(identity.profile?.display_name);
    const canShowAvatar = Boolean(identity.complete(identity.profile));
    const canShowProfile = Boolean(identity.profile?.is_public);
    const nameControl = () => `<label class="check"><input type="checkbox" name="show_name" ${(current ? current.show_name : true) && canShowName ? "checked" : ""} ${canShowName ? "" : "disabled"}><span><strong>${escapeHtml(t("showName"))}</strong><small>${escapeHtml(identity.profile?.display_name || t("ownProfile"))}</small></span></label>`;
    const previewSection = '<section id="review-submission-preview" class="form-shell review-preview" tabindex="-1" hidden></section>';
    main.innerHTML = `${current ? "" : '<div class="review-wizard"><div class="review-wizard-main">'}<header class="page-heading review-form-context"><div><h1>${escapeHtml(current ? t("edit") : t("share"))}</h1>${current && course ? `<h2>${escapeHtml(course.title)}</h2><p class="small">${escapeHtml(model.providerLabel(course.provider, view.language))}${course.credits != null ? ` · ${escapeHtml(course.credits)} ${L("credits", "学分", "単位")}` : ""}</p>` : ""}<p class="subtext">${current?.historical_exempt ? L("This historical review remains public after saving.", "这条历史投稿已豁免，保存修改后继续公开。", "このアーカイブ投稿は保存後もそのまま公開されます。") : L("Choose a course and term, then tell us what it was like.", "选择课程和修读学期，再写几句你的真实体验。", "科目と履修時期を選び、実際の体験を教えてください。")}</p></div></header>
    <form id="review-form" class="form-shell${current ? "" : " review-wizard-form"}" data-edit-id="${escapeHtml(editId)}" data-revision="${current?.content_revision || ""}" novalidate>
      ${current ? "" : `<input type="hidden" name="review_course_confirmation"><div data-course-summary hidden><span aria-hidden="true">✓</span> <div class="review-course-heading"><strong data-course-title></strong><small data-course-provider></small></div> <button class="button secondary" type="button" data-action="change-review-course">${L("Change", "更换", "変更")}</button></div>`}
      <div data-course-entry><section class="panel"><h2>${escapeHtml(question(t("existingCourse"), "Which course did you take?", "你想评价哪门课？", "どの科目を履修しましたか？"))}</h2><label class="radio"><input type="radio" name="course_mode" value="existing" ${!isNewCourse ? "checked" : ""}><span><strong>${escapeHtml(t("existingCourse"))}</strong><small>${L("Choose a listed course", "选择已收录的课程", "掲載済みの科目から選択")}</small></span></label><div class="course-select-filter"><label class="visually-hidden" for="course-filter">${L("Filter listed courses", "按课程名、代码或学部筛选课程", "科目名・コード・開講箇所で絞り込む")}</label><input id="course-filter" type="search" autocomplete="off" placeholder="${L("Filter by title, code, or offering school…", "输入课程名、代码或学部快速筛选…", "科目名・コード・学部で絞り込み…")}"><span class="course-filter-count mono" id="course-filter-count" aria-live="polite">${L(`${totalCourses} courses`, `共 ${totalCourses} 门课`, `全 ${totalCourses} 科目`)}</span></div><div class="field"><label for="course-id">${escapeHtml(t("selectCourse"))}</label><select id="course-id" name="course_id"><option value="" ${selectedCourse ? "" : "selected"}>${L("Choose a course", "请选择课程", "科目を選択してください")}</option>${catalog.courses.map((course) => `<option value="${escapeHtml(course.id)}" ${selectedCourse === course.id ? "selected" : ""}>${escapeHtml(course.title)} · ${escapeHtml(model.providerLabel(course.provider, view.language))}</option>`).join("")}</select></div>
          <label class="radio"><input type="radio" name="course_mode" value="new" ${isNewCourse ? "checked" : ""}><span><strong>${escapeHtml(t("newCourse"))}</strong><small>${L("The course and experience are reviewed together and then added to the catalog.", "课程和体验会共同待审；审核通过后加入目录。", "科目情報と体験談はあわせて審査され、承認後にカタログへ追加されます。")}</small></span></label>
          <div id="new-course-fields" class="field-grid" ${isNewCourse ? "" : "hidden"}>${formField(t("courseTitle"), "suggested_course_title", { value: current?.suggested_course_title, required: true })}<div class="field"><label for="suggested-course-provider">${escapeHtml(t("provider"))}</label><select name="suggested_course_provider" id="suggested-course-provider" required><option value="">—</option>${model.providers.map((p) => `<option value="${p}" ${selectedProvider === p ? "selected" : ""}>${escapeHtml(model.providerLabel(p, view.language))}</option>`).join("")}</select></div>${formField(t("courseCode"), "suggested_course_code", { value: current?.suggested_course_code, optional: true })}${formField(t("credits"), "suggested_course_credits", { value: current?.suggested_course_credits, type: "number", optional: true })}<div class="field"><label for="suggested-course-language">${escapeHtml(t("language"))}</label><select id="suggested-course-language" name="suggested_course_language"><option value="">—</option>${["English", "Japanese", "Chinese", "Other"].map((p) => `<option ${current?.suggested_course_language === p ? "selected" : ""}>${p}</option>`).join("")}</select></div>${formField(t("syllabusUrls"), "suggested_course_syllabus_urls", { value: (current?.suggested_course_syllabus_urls || []).join("\n") || current?.suggested_course_syllabus_url || "", textarea: true, optional: true, max: 1000 })}<p class="hint">${L("Paste official course links, one URL per line.", "粘贴官方课程链接；有多个链接时每行一个。", "公式シラバスのURLを1行に1件ずつ貼り付けてください。")}</p></div>
        ${current ? "" : `<button class="button secondary" type="button" data-action="use-review-course">${L("Use this course", "使用此课程", "この科目を使う")}</button>`}
        </section></div>
      ${current ? "" : `<div data-review-progress hidden><div class="review-progress-segments" role="progressbar" aria-label="${L("Review progress", "投稿进度", "投稿の進み具合")}" aria-valuemin="1" aria-valuemax="4" aria-valuenow="1">${stepNames.map(() => '<span data-review-progress-segment></span>').join("")}</div><h2 id="review-step-title" tabindex="-1"></h2></div>`}
      ${current ? "" : `${step(steps.term)}<div id="term-picker" class="term-picker"></div><p class="hint error" id="review-term-error" role="alert" hidden></p>${endStep}`}
      ${step(steps.writing)}<section class="panel">${current ? `<h2>${L("Your experience", "核心体验", "履修体験")}</h2>` : ""}
      ${current ? `<div id="term-picker" class="term-picker"></div>` : ""}
      ${formField(question(t("experience"), "What was the class actually like?", "这门课实际是怎么上的？", "実際に履修してどうでしたか？"), "experience", { value: current?.experience, textarea: true, required: true, max: 5000, placeholder: L("What was the class actually like? Pace, assignments, exams, or anything you wish you knew before registering.", "这门课上起来实际感觉如何？节奏、作业量、考试方式，或你选课前最希望知道的事。", "授業の雰囲気、課題量、試験形式など、履修前に知っておきたかったことを自由に書いてください。") })}
      <p class="hint error" id="review-experience-error" role="alert" hidden></p></section>
      <div class="field-grid review-fit-grid">${formField(t("fit"), "fit", { value: current?.fit, textarea: true, rows: 2, optional: true })}${formField(t("avoid"), "avoid", { value: current?.avoid, textarea: true, rows: 2, optional: true })}</div>
      <details id="review-optional-details" class="panel review-disclosure" ${hasOptionalWriting ? "open" : ""}><summary><span class="review-disclosure-title">${L("Add more details", "补充更多细节", "詳細を追加")} <span class="optional">${L("optional", "选填", "任意")}</span></span><span class="review-disclosure-sub">${L("Instructor, assessment breakdown, extra notes", "授课教师、考核方式、其他补充", "担当教員・成績評価・補足")}</span></summary><div class="review-disclosure-body">${formField(t("teacher"), "teacher", { value: current?.teacher, optional: true })}${formField(t("assessment"), "assessment", { value: current?.assessment, textarea: true, optional: true })}${formField(t("notes"), "notes", { value: current?.notes, textarea: true, optional: true, max: 2000 })}</div></details>
      ${current ? nameControl() : bylineControls()}
      <details id="review-identity-details" class="panel review-disclosure" ${hasCustomIdentity ? "open" : ""}><summary><span class="review-disclosure-title">${L("More publication options", "更多公开选项", "その他の公開設定")}</span><span class="review-disclosure-sub">${L("Avatar, profile link, or course background", "头像、名片链接或修课背景", "写真・プロフィールリンク・履修背景")}</span></summary><div class="review-disclosure-body"><p class="hint">${L("Completing your profile never forces publication. Choose what appears on this review.", "填写个人资料不等于自动公开，以下选项仅控制这条评价的展示范围。", "プロフィール登録によって自動的に実名・公開になることはありません。")}</p>

      ${current ? "" : nameControl()}
      <label class="check"><input type="checkbox" name="show_avatar" ${current?.show_avatar && canShowAvatar ? "checked" : ""} ${canShowAvatar ? "" : "disabled"}><span><strong>${escapeHtml(t("showAvatar"))}</strong><small>${escapeHtml(canShowAvatar ? t("avatar") : t("profilePhoto"))}</small></span></label>
      <label class="check"><input type="checkbox" name="show_profile" ${current?.public_profile_id && canShowProfile ? "checked" : ""} ${canShowProfile ? "" : "disabled"}><span><strong>${escapeHtml(t("showProfile"))}</strong><small>${escapeHtml(canShowProfile ? t("profile") : t("publicProfileNeeded"))}</small></span></label>
      <details class="contribution-background" ${hasBackgroundText ? "open" : ""}><summary>${L("Background for this experience · Optional", "这次修课的背景 · 选填", "この科目の履修背景 · 任意")}</summary>${formField(t("priorKnowledge"), "reviewer_prior_knowledge", { value: current?.reviewer_prior_knowledge, optional: true, textarea: true, max: 500 })}${formField(t("selectionGoal"), "reviewer_selection_goal", { value: current?.reviewer_selection_goal, optional: true, textarea: true, max: 500 })}</details>
      <label class="check"><input type="checkbox" name="share_background" ${(current ? current.share_background : true) ? "checked" : ""}><span><strong>${escapeHtml(t("shareBackground"))}</strong><small>${escapeHtml(t("contextAuthor"))}</small></span></label>${!identity.complete(identity.profile) ? `<p class="hint">${L("Want to display an avatar or join the homepage contributor wall later?", "想在评价展示头像或加入首页名片墙？", "アバター表示やトップページのカードウォール掲載を希望する場合は、")} <a class="text-link" href="./#/profile">${L("Add bio & photo in My profile", "随时在「个人名片」中补充简介与照片", "「マイプロフィール」からいつでも追加できます")}</a></p>` : ""}</div></details>
      ${endStep}
      ${step(steps.indicators)}<section class="panel" data-review-indicators>${current ? `<h2>${L("Quick indicators", "快速指标", "科目の指標")} <span class="optional">${L("optional", "选填", "任意")}</span></h2>` : ""}<p class="hint">${L("Answer what you remember. You can leave any item blank.", "选你有印象的，其他可以留空。", "覚えている項目だけ回答できます。空欄のままでも進めます。")}</p><div class="submission-indicators">
      ${choices("workload", question(t("workload"), "How heavy was the workload?", "这门课的负担有多重？", "課題や予習の負担はどの程度でしたか？"), [...[1, 2, 3, 4, 5].map((n) => [String(n), `${n} ${t("workloadNames")[n - 1]}`]), ["unknown", L("Not sure", "不确定", "わからない")]], current?.workload_unknown ? "unknown" : current?.workload, L("Time and effort required, not course quality.", "表示时间与精力投入，不代表课程质量。", "授業の質ではなく、課題や予習にかかった時間・労力の体感です。"))}
      ${choices("group_work", question(t("group"), "How much group work was there?", "这门课有多少小组合作？", "グループ活動はどのくらいありましたか？"), [...["none", "some", "heavy", "mixed"].map((v, i) => [v, t("groupChoices")[i]]), ["unknown", L("Not sure", "不确定", "わからない")]], current?.group_work)}
      ${choices(
        "attendance",
        question(L("Attendance", "出席要求", "出席確認"), "What were the attendance requirements?", "修读时有什么出席要求？", "履修時の出席要件は何でしたか？"),
        [
          ["required", L("Required", "要求出席", "出席必須")],
          ["not_required", L("Not required", "不要求出席", "出席確認なし")],
          [
            "conditional",
            L("Required for some activities", "部分活动要求出席", "一部の回のみ必須"),
          ],
          ["unknown", L("Not sure", "不确定", "わからない")],
        ],
        current?.attendance,
        L(
          "Think about the rules when you took this course.",
          "以你修读时的课程规定为准。",
          "履修した当時の出席ルールを選択してください。",
        ),
      )}
      ${choices(
        "take_again",
        question(L("Would take again", "是否愿意再选", "また履修したいか"), "Would you take this course again?", "如果重新选课，你还会选它吗？", "もう一度選べるなら、この科目を履修しますか？"),
        [
          ["yes", L("Yes", "愿意", "はい")],
          ["no", L("No", "不愿意", "いいえ")],
          ["unsure", L("Not sure yet", "还不确定", "まだわからない")],
        ],
        current?.take_again,
      )}
      </div></section>${endStep}
      ${step(steps.preview)}${current ? "" : `<p class="hint">${L("Check what other students will see. Submissions enter review first.", "检查其他同学会看到的内容。提交后先进入审核。", "ほかの学生に表示される内容を確認してください。提出後は審査を経て公開されます。")}</p>${bylineControls()}${previewSection}`}${endStep}
      <p class="form-error error" role="alert" tabindex="-1" hidden></p>
      <div class="form-actions">${current ? `<a class="text-link" href="./#/mine">${escapeHtml(t("cancel"))}</a><div class="review-draft-actions"><button class="button secondary" type="button" data-action="save-review-draft">${L("Save draft", "保存草稿", "下書き保存")}</button><button class="button pill-cta" type="submit">${L("Preview public content", "预览公开内容", "公開内容をプレビュー")}</button></div>` : `<div data-step-navigation hidden><button class="button secondary" type="button" data-action="review-step-back">${L("Back", "返回", "戻る")}</button><button class="button pill-cta" type="button" data-action="review-step-next"></button></div>`}</div>
    </form>${current ? previewSection : `</div>${wizardAside()}</div>`}`;
    const form = $("#review-form");
    if (wizard(form)) form.stepNames = stepNames;
    reviewTermPicker = createTermPicker({
      root: $("#term-picker"),
      getLanguage: () => view.language,
      onChange: () => {
        if (wizard(form)) showTermError(form);
        captureReview(form);
      },
    });
    reviewTermPicker.set(current?.term || "");
    toggleNewCourseFields();
    if (wizard(form)) syncCourseAnchor(form, true);
    syncByline(form);
  }

  function wizardAside() {
    return `<aside class="review-wizard-aside"><div class="review-wizard-aside-inner">
      <section class="panel"><h2>${L("What helps other students?", "什么最能帮助同学选课？", "履修を選ぶ学生のために")}</h2><p>${L("Share one detail you wish you knew before choosing the course. The four indicators are optional.", "写一个你选课前希望知道的细节。四项指标都可以留空。", "科目を選ぶ前に知りたかったことを一つ書いてみましょう。指標はすべて任意です。")}</p></section>
      <section class="panel"><h2>${L("Your publication choices", "你决定公开哪些信息", "公開する情報を選べます")}</h2><p>${L("New reviews show your nickname and background by default. You can switch this review to anonymous before submitting.", "新评价默认展示昵称和基础背景。提交前可以把这条评价切为匿名。", "新規レビューはニックネームと基本情報を表示します。提出前に匿名に切り替えられます。")}</p><p>${L("Your draft stays in this tab. Submitted reviews go through review before they become public.", "草稿保存在当前标签页。评价审核通过后才会公开。", "下書きはこのタブに保存されます。提出後は審査を経て公開されます。")}</p></section>
    </div></aside>`;
  }

  function bylineControls() {
    return `<section class="review-byline-control"><p data-review-byline aria-live="polite"></p><label class="check"><input type="checkbox" data-review-anonymous><span>${L("Publish this review anonymously", "这条评价改为匿名发布", "このレビューを匿名で公開する")}</span></label></section>`;
  }

  function syncByline(form) {
    const anonymous = identityNames.every((name) => !form.elements[name].checked);
    const profile = identity.profile;
    const parts = [
      form.elements.show_name.checked ? profile?.display_name : "",
      form.elements.share_background.checked ? [
        editingReview?.reviewer_programme ?? profile?.programme,
        editingReview?.reviewer_year ?? profile?.study_year,
      ].filter(Boolean).join(" / ") : "",
      form.elements.show_avatar.checked ? t("avatar") : "",
      form.elements.show_profile.checked ? t("profile") : "",
    ].filter(Boolean);
    form.querySelectorAll("[data-review-byline]").forEach((node) => {
      const byline = parts.join(" · ");
      node.textContent = anonymous
        ? L("Published anonymously", "匿名发布", "匿名で公開")
        : L(`Published as ${byline}`, `以 ${byline} 公开`, `${byline} として公開`);
    });
    form.querySelectorAll("[data-review-anonymous]").forEach((input) => {
      input.checked = anonymous;
    });
  }

  function setAnonymous(form, anonymous) {
    if (anonymous) {
      form.publicChoices = identityNames.filter((name) => form.elements[name].checked);
    }
    const choices = form.publicChoices || ["show_name", "share_background"];
    identityNames.forEach((name) => {
      const input = form.elements[name];
      if (!input.disabled) input.checked = !anonymous && choices.includes(name);
    });
    syncByline(form);
    captureReview(form);
  }

  function selectedCourseTitle(form) {
    if (form.elements.course_mode.value === "new") {
      const title = form.elements.suggested_course_title.value.trim();
      return form.elements.suggested_course_provider.value ? title : "";
    }
    return catalog.courses.find((course) => course.id === form.elements.course_id.value)?.title || "";
  }

  function showFormError(form, message) {
    const node = $(".form-error", form);
    node.textContent = message;
    node.hidden = !message;
    if (message) node.focus();
  }

  function setStep(form, number, focus = true) {
    previewRequest++;
    form.dataset.step = number;
    const active = Boolean(number);
    form.querySelectorAll("[data-review-step]").forEach((panel) => {
      panel.hidden = Number(panel.dataset.reviewStep) !== number;
    });
    $("[data-review-progress]", form).hidden = !active;
    $("[data-step-navigation]", form).hidden = !active || number === steps.preview;
    $("[data-action=review-step-back]", form).hidden = number <= steps.term;
    const next = $("[data-action=review-step-next]", form);
    next.textContent = number === steps.indicators
      ? L("Continue to writing", "继续写体验", "体験の入力に進む")
      : number === steps.writing
        ? L("Preview review", "预览评价", "レビューをプレビュー")
        : L("Continue", "继续", "続ける");
    const heading = $("#review-step-title", form);
    const progress = $("[role=progressbar]", form);
    progress.setAttribute("aria-valuenow", Math.max(number, 1));
    progress.querySelectorAll("[data-review-progress-segment]").forEach((segment, index) => {
      segment.toggleAttribute("data-complete", index < number);
    });
    const name = form.stepNames[number - 1];
    heading.textContent = active
      ? L(`Step ${number} of 4 · ${name}`, `第 ${number} 步，共 4 步 · ${name}`, `ステップ ${number} / 4 · ${name}`)
      : "";
    showFormError(form, "");
    if (active && focus) heading.focus();
  }

  function syncCourseAnchor(form, collapse, focus = false) {
    const title = selectedCourseTitle(form);
    const selected = collapse && Boolean(title);
    const provider = form.elements.course_mode.value === "new"
      ? form.elements.suggested_course_provider.value
      : catalog.courses.find((course) => course.id === form.elements.course_id.value)?.provider;
    $("[data-course-entry]", form).hidden = selected;
    $("[data-course-summary]", form).hidden = !selected;
    $("[data-course-title]", form).textContent = title;
    $("[data-course-provider]", form).textContent = provider ? model.providerLabel(provider, view.language) : "";
    setStep(form, selected ? steps.term : 0, focus);
  }

  function exitPreview(form) {
    previewRequest++;
    flow.edit();
    $("#review-submission-preview").hidden = true;
    if (wizard(form)) setStep(form, steps.writing);
  }

  function syncIndicatorClear(form) {
    form.querySelectorAll("[data-clear-indicator]").forEach((button) => {
      button.hidden = !form.elements[button.dataset.clearIndicator].value;
    });
  }

  function clearIndicator(form, button) {
    const options = form.elements[button.dataset.clearIndicator];
    for (const input of options) {
      if (!input.disabled) input.checked = false;
    }
    syncIndicatorClear(form);
    options[0].focus();
  }

  function showTermError(form, message = "") {
    const error = $("#review-term-error", form);
    error.hidden = !message;
    error.textContent = message;
    const trigger = $(".term-trigger", form);
    if (message) {
      trigger.setAttribute("aria-invalid", "true");
      trigger.setAttribute("aria-describedby", error.id);
    } else {
      trigger.removeAttribute("aria-invalid");
      trigger.removeAttribute("aria-describedby");
    }
  }

  function showExperienceError(form, message = "") {
    const experience = form.elements.experience;
    const error = $("#review-experience-error", form);
    error.hidden = !message;
    error.textContent = message;
    if (message) {
      experience.setAttribute("aria-invalid", "true");
      experience.setAttribute("aria-describedby", error.id);
      experience.focus();
    } else {
      experience.removeAttribute("aria-invalid");
      experience.removeAttribute("aria-describedby");
    }
  }

  async function advanceReview(form) {
    const number = Number(form.dataset.step);
    try {
      if (number === steps.term) validateReviewTerm(form);
      if (number >= steps.term && number < steps.writing) {
        setStep(form, number + 1);
        return;
      }
      if (number !== steps.writing) return;
      if (!form.elements.experience.value.trim()) {
        showExperienceError(form, L(
          "Write a few lines about your experience.",
          "请写几句你的修课体验。",
          "履修体験を書いてください。",
        ));
        return;
      }
      await showReviewPreview(form);
    } catch (error) {
      if (!form.isConnected || Number(form.dataset.step) !== number) return;
      if (["invalidCredits", "invalidSyllabus"].includes(error.code)) syncCourseAnchor(form, false);
      flow.edit();
      if (error.code === "invalidTerm" && number === steps.term) {
        showTermError(form, t(error.code) || error.message);
      } else {
        showFormError(form, t(error.code) || error.message);
      }
    }
  }

  function filterCourseOptions(rawQuery = "") {
    const form = $("#review-form");
    if (!form) return;
    const select = $("#course-id", form);
    const countNode = $("#course-filter-count", form);
    if (!select) return;
    const currentValue = select.value;
    const tokens = String(rawQuery || "")
      .normalize("NFKC")
      .replace(/[\s\u00a0\u3000]+/g, " ")
      .trim()
      .toLowerCase()
      .split(" ")
      .filter(Boolean);
    const total = catalog.courses.length;
    const matches = tokens.length
      ? catalog.courses.filter((item) => {
          const info = providerInfo(item.provider);
          const school = providerInfo(info?.school);
          const haystack = [
            item.title,
            item.course_code,
            item.provider,
            info?.en,
            info?.zh,
            info?.ja,
            school?.en,
            school?.zh,
            school?.ja,
          ]
            .filter(Boolean)
            .join(" ")
            .normalize("NFKC")
            .toLowerCase();
          return tokens.every((token) => haystack.includes(token));
        })
      : catalog.courses;
    const selectedItem =
      currentValue && !matches.some((item) => item.id === currentValue)
        ? catalog.courses.find((item) => item.id === currentValue)
        : null;
    const list = selectedItem ? [selectedItem, ...matches] : matches;
    const placeholder = `<option value="">${L("Choose a course", "请选择课程", "科目を選択してください")}</option>`;
    select.innerHTML =
      placeholder +
      list
        .map(
          (item) =>
            `<option value="${escapeHtml(item.id)}">${escapeHtml(item.title)} · ${escapeHtml(model.providerLabel(item.provider, view.language))}</option>`,
        )
        .join("");
    select.value = currentValue;
    if (countNode) {
      countNode.textContent = tokens.length
        ? matches.length
          ? L(
              `${matches.length} / ${total} matched`,
              `匹配 ${matches.length} / ${total}`,
              `${matches.length} / ${total} 件一致`,
            )
          : L(
              `0 / ${total} · try "Suggest a new course"`,
              `0 / ${total} · 可选下方「建议添加新课程」`,
              `0 / ${total} · 下の「新しい科目を提案」を利用できます`,
            )
        : L(`${total} courses`, `共 ${total} 门课`, `全 ${total} 科目`);
    }
  }

  function syncOptionalDisclosures(form) {
    if (!form) return;
    const optionalDetails = $("#review-optional-details", form);
    if (optionalDetails) {
      const hasOptional = ["teacher", "assessment", "notes"].some(
        (name) => String(form.elements[name]?.value || "").trim().length > 0,
      );
      if (hasOptional) optionalDetails.open = true;
    }
    const identityDetails = $("#review-identity-details", form);
    const backgroundDetails = $(".contribution-background", form);
    const defaultPrior = String(
      editingReview
        ? editingReview.reviewer_prior_knowledge || ""
        : "",
    ).trim();
    const defaultGoal = String(
      editingReview
        ? editingReview.reviewer_selection_goal || ""
        : "",
    ).trim();
    const currentPrior = String(
      form.elements.reviewer_prior_knowledge?.value || "",
    ).trim();
    const currentGoal = String(
      form.elements.reviewer_selection_goal?.value || "",
    ).trim();
    const hasCustomBackground = Boolean(
      (editingReview && (currentPrior || currentGoal)) ||
        (currentPrior && currentPrior !== defaultPrior) ||
        (currentGoal && currentGoal !== defaultGoal),
    );
    if (backgroundDetails && hasCustomBackground) backgroundDetails.open = true;
    if (identityDetails && editingReview) {
      const hasIdentityChoice = [
        "show_name",
        "show_avatar",
        "show_profile",
        "share_background",
      ].some((name) => Boolean(form.elements[name]?.checked));
      if (hasIdentityChoice || hasCustomBackground) identityDetails.open = true;
    }
  }

  function toggleNewCourseFields() {
    const form = $("#review-form");
    if (!form) return;
    const isNew = $("input[name=course_mode]:checked", form)?.value === "new";
    $("#new-course-fields", form).hidden = !isNew;
    $("#new-course-fields", form)
      .querySelectorAll("input,select,textarea")
      .forEach((input) => {
        input.disabled = !isNew;
      });
    const filterWrap = $(".course-select-filter", form);
    const filterInput = $("#course-filter", form);
    if (filterWrap) filterWrap.hidden = isNew;
    if (filterInput) filterInput.disabled = isNew;
    $("#course-id", form).disabled = isNew;
    $("#course-id", form).required = !isNew;
    $("input[name=suggested_course_title]", form).required = isNew;
    $("select[name=suggested_course_provider]", form).required = isNew;
  }

  function toggleTermField() {
    const field = $("#other-term-field");
    if (!field) return;
    const isOther = $("#term").value === "other";
    field.hidden = !isOther;
    $("#term-other").disabled = !isOther;
    $("#term-other").required = isOther;
  }
  async function saveReview(form) {
    const version = view.version,
      editing = editingReview;
    const result = await flow.submit();
    if (!result.contextCurrent) return;
    drafts.clear();
    toast(
      editing
        ? L(
            "Changes saved. Check the current review status.",
            "修改已保存，请查看当前审核状态。",
            "変更を保存しました。現在のステータスをご確認ください。",
          )
        : t("reviewSaved"),
    );
    if (version === view.version) location.hash = "/mine";
  }

  return {
    renderShare,
    renderMine,
    capture: drafts.capture,
    get dirty() {
      return drafts.dirty;
    },
    reset() {
      drafts.reset();
      flow.reset();
      editingReview = null;
    },
    beforeRender() {
      previewRequest++;
      reviewTermPicker?.destroy();
      reviewTermPicker = null;
    },
    afterRender(current) {
      if (current.path === "share") drafts.restore();
    },
    handleClick(event) {
      const action = event.target.closest("[data-action]")?.dataset.action;
      const form = event.target.closest("#review-form");
      if (wizard(form)) {
        const number = Number(form.dataset.step);
        if (action === "change-review-course") {
          if (flow.saving) return true;
          if (number === steps.preview) exitPreview(form);
          form.elements.review_course_confirmation.value = "pending";
          syncCourseAnchor(form, false);
          captureReview(form);
          ($('#course-filter:not(:disabled)', form) || form.elements.suggested_course_title).focus();
          return true;
        }
        if (action === "use-review-course") {
          if (selectedCourseTitle(form) &&
              [...$("[data-course-entry]", form).querySelectorAll("input, select, textarea")]
                .every((input) => input.reportValidity())) {
            form.elements.review_course_confirmation.value = "confirmed";
            syncCourseAnchor(form, true, true);
            captureReview(form);
          } else if (!selectedCourseTitle(form)) showFormError(form, L("Choose a course or complete the course suggestion.", "请选择课程或补全建议课程。", "科目を選ぶか、科目の提案を入力してください。"));
          return true;
        }
        if (action === "review-step-next") {
          void advanceReview(form);
          return true;
        }
        if (action === "review-step-back") {
          setStep(form, number - 1);
          return true;
        }

      }
      if (action === "save-review-draft") {
        drafts.save();
        return true;
      }
      if (action === "return-review") {
        if (flow.saving) return true;
        const reviewForm = $("#review-form");
        if (wizard(reviewForm)) {
          exitPreview(reviewForm);
          return true;
        }
        flow.edit();
        $("#review-submission-preview").hidden = true;
        $("#review-form").hidden = false;
        $("#review-form button[type=submit]").focus({ preventScroll: true });
        scrollTo({ top: reviewEditScroll, behavior: "instant" });
        return true;
      }
      if (action === "confirm-review") {
        const reviewForm = $("#review-form");
        if (!wizard(reviewForm)) reviewForm.requestSubmit();
        return true;
      }
      const clear = event.target.closest("[data-clear-indicator]");
      if (clear) {
        clearIndicator(form, clear);
        captureReview(form);
        return true;
      }
      if (action?.startsWith("edit-review:")) {
        location.hash =
          "/share?edit=" + encodeURIComponent(action.split(":")[1]);
        return true;
      }
      return false;
    },
    handleChange(event) {
      if (event.target.matches("#course-filter")) {
        filterCourseOptions(event.target.value);
        return;
      }
      if (event.target.matches("input[name=course_mode]"))
        toggleNewCourseFields();
      if (event.target.matches("#term")) toggleTermField();
      const form = event.target.closest("#review-form");
      if (!form) return;
      if (event.target.matches("[data-review-anonymous]")) {
        if (flow.saving) {
          syncByline(form);
          return;
        }
        setAnonymous(form, event.target.checked);
        if (Number(form.dataset.step) === steps.preview) {
          const preview = $("#review-submission-preview", form);
          const submit = $("[data-action=confirm-review]", preview);
          if (submit) submit.disabled = true;
          const rendering = showReviewPreview(form);
          const request = previewRequest;
          void rendering.catch((error) => {
            if (!form.isConnected || request !== previewRequest) return;
            exitPreview(form);
            showFormError(form, t(error.code) || error.message);
          });
        }
        return;
      }
      if (identityNames.includes(event.target.name)) syncByline(form);
      if (event.target.closest("[data-review-indicators]")) syncIndicatorClear(form);
      if (wizard(form) && event.target.matches("#course-id, input[name=course_mode]")) {
        form.elements.review_course_confirmation.value = "pending";
      }
      captureReview(form);
    },
    handleInput(event) {
      if (event.target.matches("#course-filter")) {
        filterCourseOptions(event.target.value);
        return;
      }
      const form = event.target.closest("#review-form");
      if (!form) return;
      if (event.target.name === "experience") showExperienceError(form);
      if (!wizard(form) || !["checkbox", "radio", "select-one"].includes(event.target.type))
        captureReview(form);
    },
    async submit(form) {
      if (form.matches("[data-review-appeal]"))
        return saveForm(
          form,
          view,
          async (values) => {
            await flow.appeal(
              form.dataset.reviewId,
              form.dataset.revision,
              values.get("note"),
            );
            toast(
              L(
                "Your request for human review has been received.",
                "人工复核申请已收到。",
                "スタッフ確認のリクエストを受け付けました。",
              ),
            );
            await view.requestRender();
          },
          $(".form-error", form),
        );
      if (wizard(form)) {
        if (Number(form.dataset.step) !== steps.preview) return advanceReview(form);
        if (
          !flow.previewing ||
          $("#review-submission-preview", form).hidden ||
          $("[data-action=confirm-review]")?.disabled
        ) return;
      }
      if (!form.reportValidity()) {
        flow.edit();
        return;
      }
      if (!flow.previewing) {
        try {
          await showReviewPreview(form);
        } catch (error) {
          flow.edit();
          const node = $(".form-error", form);
          node.textContent = t(error.code) || error.message;
          node.hidden = false;
          if (error.code !== "invalidTerm") node.focus();
        }
        return;
      }
      const errorNode = $("#review-submission-preview").hidden
        ? $(".form-error", form)
        : $(".review-preview-error");
      const task = saveForm(
        form,
        view,
        () => saveReview(form),
        errorNode,
        wizard(form) ? null : $("[data-action=confirm-review]"),
      );
      savingTask = task;
      try {
        await task;
      } finally {
        if (savingTask === task) savingTask = null;
      }
    },
  };
}
