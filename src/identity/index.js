import { getPlatform } from "../platform/index.js";
import { createAuth } from "./auth.js";
import { profilePolicy } from "./policy.js";
import { photos } from "./photos.js";
import { wallPresentation } from "./wall.js";
import { createDrafts } from "../platform/index.js";
import { saveForm } from "../platform/index.js";
export { profilePolicy } from "./policy.js";
let authentication;
export function getAuth() {
  return (authentication ||= getPlatform().then(({ client }) =>
    createAuth(client),
  ));
}
// Shared public-wall adapter: workspace and Landing use the same projection and failure contract.
async function readContributorWall(client, timeout = 0) {
  let timer;
  try {
    const operation = client.rpc("get_contributor_wall");
    const result = timeout
      ? await Promise.race([
          operation,
          new Promise((_, reject) => {
            timer = setTimeout(
              () => reject(new Error("Wall unavailable")),
              timeout,
            );
          }),
        ])
      : await operation;
    if (result.error) throw result.error;
    if (!Array.isArray(result.data?.people))
      throw new Error("Wall unavailable");
    return result.data;
  } finally {
    clearTimeout(timer);
  }
}
export async function getContributorWall() {
  const auth = await getAuth();
  await auth.ready;
  return readContributorWall(auth.client, 12000);
}
export function createIdentity({ client: db, auth, view }) {
  const { $, main, t, escapeHtml, link, toast, route } = view;
  const gated = (title, description) => view.gated(title, description);

  const BUCKET = "reviewer-avatars",
    MAX_PHOTO_SIZE = 5 * 1024 * 1024,
    LEGACY_WALL_EXEMPT_IDS = new Set([
      "d56cca0a-787e-413d-8b96-9a513beaf322", // Cindy (approved static historical card)
    ]);
  let session = auth.session || null,
    profile = null,
    profileLoadedFor = "",
    selectedPhoto = null,
    photoDraft = null,
    localPhotoUrl = "",
    cleanupPhotoEditor,
    cleanupWall;
  let avatarUrlCache = new Map(),
    wallLoadedAt = 0,
    wallRequest = 0,
    wallLanguage = "",
    mountedWallData = "",
    loginTarget = "",
    loginSaveCourseId = "",
    started = false;
  let wallData = {
    people: [],
    replaced_legacy_keys: ["chambers", "cindy", "richard"],
  };
  const drafts = createDrafts({
    selector: "#profile-form",
    view,
    userId: () => session?.user.id,
    photoDirty: () => Boolean(selectedPhoto) || photos.dirty(photoDraft),
    restored: toggleWallChoice,
  });

  async function signedAvatar(path) {
    if (!path || !db) return "";
    const cached = avatarUrlCache.get(path);
    if (cached && cached.expiresAt > Date.now()) return cached.url;
    const { data, error } = await db.storage
      .from(BUCKET)
      .createSignedUrl(path, 1800);
    const url = error ? "" : data?.signedUrl || "";
    if (url)
      avatarUrlCache.set(path, { url, expiresAt: Date.now() + 25 * 60 * 1000 });
    return url;
  }

  async function getProfile({ force = false } = {}) {
    if (!session?.user) {
      profile = null;
      profileLoadedFor = "";
      return null;
    }
    const userId = session.user.id;
    if (!force && profileLoadedFor === userId) return profile;
    const { data, error } = await db
      .from("reviewer_profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();
    if (error) throw error;
    if (session?.user.id !== userId) return null;
    profile = data || null;
    profileLoadedFor = userId;
    return profile;
  }

  async function loadContributors(force = false) {
    if (!force && wallLoadedAt && Date.now() - wallLoadedAt < 60000) return;
    const request = ++wallRequest;
    try {
      const data = await readContributorWall(db);
      const people = await Promise.all(
        (data?.people || []).map(async (person) => ({
          ...person,
          avatar_url: await signedAvatar(person.avatar_path),
        })),
      );
      if (request !== wallRequest) return;
      wallData = {
        people,
        replaced_legacy_keys: data?.replaced_legacy_keys || [],
        legacy_review_ids: data?.legacy_review_ids || {},
      };
      wallLoadedAt = Date.now();
    } catch (error) {
      if (request !== wallRequest) return;
      // Fail closed: never revive an opted-out historical card after a failed read.
      wallData = {
        people: [],
        replaced_legacy_keys: ["chambers", "cindy", "richard"],
      };
      wallLoadedAt = 0;
    }
  }

  function currentOnboardingMode() {
    const raw = route().params.get("onboarding");
    if (!raw) return "";
    if (raw === "contribute") return "contribute";
    if (raw === "reading") return "reading";
    return profilePolicy.readingComplete(profile) ? "contribute" : "reading";
  }

  function isWallEligibleCandidate(candidate) {
    if (profilePolicy.complete(candidate)) return true;
    return Boolean(
      LEGACY_WALL_EXEMPT_IDS.has(profile?.id) &&
        profilePolicy.readingComplete(candidate),
    );
  }

  function formHasFullContributorFields(form) {
    if (!form) return false;
    const candidate = {
      display_name: form.elements.display_name?.value || "",
      programme: form.elements.programme?.value || "",
      study_year: form.elements.study_year?.value || "",
      bio: form.elements.bio?.value || "",
      avatar_path: photoDraft?.removed
        ? ""
        : selectedPhoto
          ? "selected"
          : profile?.avatar_path || "",
    };
    return isWallEligibleCandidate(candidate);
  }

  function profileFormMarkup() {
    const mode = currentOnboardingMode();
    const L = (en, zh, ja) =>
      view.language === "zh" ? zh : view.language === "ja" ? ja : en;
    const returnUrl = route().params.get("return") || "";

    if (mode === "reading") {
      const fullStepHref = `./#/profile?onboarding=contribute${returnUrl ? `&return=${encodeURIComponent(returnUrl)}` : ""}`;
      return `<div class="page-heading"><div><p class="eyebrow mono">${L("QUICK SETUP · READ & WRITE REVIEWS", "快速设置 · 解锁阅读与投稿", "クイック設定 · 閲覧と投稿を解放")}</p><h1>${L("3 quick details to get started", "填写 3 项基础信息即可开始", "3つの基本情報ですぐ始められます")}</h1><p class="subtext">${L("Add your nickname, programme, and year to read all full course reviews and write your own. Bio and photo are only needed if you later want to join the homepage contributor wall.", "填完昵称、学部／项目和年级后，即可阅读全部完整评价并写评价。简介和照片仅在以后希望加入首页名片墙时才需补充。", "ニックネーム・所属学部・学年を入力すると、全レビューの閲覧と投稿が可能になります。自己紹介と写真はトップページのカードウォール掲載を希望する場合のみ必要です。")}</p></div></div>
        <div class="form-shell"><form id="profile-form" class="panel" data-profile-mode="reading">
          <div class="field"><label for="profile-name">${escapeHtml(t("displayName"))} *</label><input id="profile-name" name="display_name" type="text" required maxlength="60" value="${escapeHtml(profile?.display_name || "")}" placeholder="${L("Choose a nickname; your real name is not required", "填写你希望使用的昵称，无需真实姓名", "ニックネームを入力（本名は不要です）")}"></div>
          <div class="field-grid"><div class="field"><label for="profile-programme">${escapeHtml(t("programme"))} *</label><input id="profile-programme" name="programme" required maxlength="100" value="${escapeHtml(profile?.programme || "")}" placeholder="${L("e.g. SILS / School of Commerce / CJL", "例如：SILS／商学部／CJL", "例：国際教養学部（SILS）／商学部／CJL")}"></div><div class="field"><label for="profile-year">${escapeHtml(t("profileStudyStage"))} *</label><input id="profile-year" name="study_year" required maxlength="60" value="${escapeHtml(profile?.study_year || "")}" placeholder="${L("e.g. Year 2 / Spring 2026 entry", "例如：大二／2026年春入学", "例：学部2年／2026年春入学")}"></div></div>
          <p class="hint">${L("Completing these 3 details keeps your profile off the homepage wall. You can add a bio and photo anytime in My profile.", "只填这 3 项不会把你的资料放到首页名片墙；以后随时可以在「个人名片」中补充简介和照片。", "この3項目のみの登録ではトップページに掲載されることはありません。自己紹介や写真は後からいつでも追加できます。")}</p>
          <p class="form-error error" role="alert" tabindex="-1" hidden></p>
          <div class="form-actions"><a class="text-link" href="${escapeHtml(fullStepHref)}">${L("Also add bio & photo for wall", "顺便补齐简介与照片（上墙用）", "カードウォール用に自己紹介と写真も登録")}</a><button class="button pill-cta" type="submit">${L("Save and continue", "保存并继续", "保存して進む")}</button></div>
        </form></div>`;
    }

    const isContributeOnboarding = mode === "contribute";
    const fullRequired = isContributeOnboarding;
    const wallEligibleNow = isWallEligibleCandidate(profile);
    const visibility = profilePolicy.defaults(profile, {
      fullStep: isContributeOnboarding || wallEligibleNow,
    });
    const hasBioAndPhotoNow = wallEligibleNow;

    const eyebrow = isContributeOnboarding
      ? L(
          "OPTIONAL · HOMEPAGE CONTRIBUTOR WALL",
          "可选 · 加入首页名片墙",
          "任意 · トップページ カードウォール",
        )
      : L("YOUR PROFILE", "个人名片", "MY PROFILE");
    const title = isContributeOnboarding
      ? L(
          "Add bio & photo for your public card",
          "补齐简介与照片，完善公开名片",
          "自己紹介と写真を追加してカードを作成",
        )
      : t("myProfile");
    const subtext = isContributeOnboarding
      ? L(
          "Your 3 basic details are already enough to read and write reviews. Add a short introduction and photo (portraits, illustrations, or landscapes are all welcome) if you want to display an avatar or join the homepage contributor wall.",
          "已有 3 项基础信息已经足够阅读和写评价。补充简介和照片（可用插画或风景图）后，即可在评价中展示头像或加入首页名片墙。",
          "基本3項目のみでレビューの閲覧・投稿は可能です。短い自己紹介と写真（イラストや風景も可）を追加すると、アバター表示やトップページのカードウォール掲載が選べるようになります。",
        )
      : L(
          "The first 3 details unlock full course reviews and review submission. Add a short introduction and photo (5 total) to display an avatar or join the homepage wall.",
          "基础 3 项即可解锁完整评价阅读与投稿；补齐简介与照片（共 5 项）后可在评价中展示头像并选择上首页名片墙。",
          "最初の3項目で全レビューの閲覧と投稿が可能になります。自己紹介と写真（計5項目）を登録するとアバター表示やカードウォール掲載が選べるようになります。",
        );

    return `<div class="page-heading"><div><p class="eyebrow mono">${escapeHtml(eyebrow)}</p><h1>${escapeHtml(title)}</h1><p class="subtext">${escapeHtml(subtext)}</p></div></div>
      <div class="detail-layout profile-editor-layout"><section class="form-shell"><form id="profile-form" class="panel" data-profile-mode="${isContributeOnboarding ? "contribute" : "full"}">
        <p class="hint">${fullRequired ? L("Complete all 5 details to enable your public contributor wall card; prior knowledge and goals remain optional.", "补齐全部 5 项即可开启首页名片墙资格；相关知识基础和选课目标仍为可选。", "カードウォール掲載には5項目すべてが必要です（事前知識と履修目的は任意）。") : L("The first 3 fields are required for reading and writing reviews. Add a bio and photo anytime to show an avatar or join the homepage wall.", "前 3 项为阅读与写评价必填；简介与照片可随时补充，用于展示头像或加入首页名片墙。", "最初の3項目は閲覧・投稿に必須です。自己紹介と写真はアバター表示やカードウォール掲載を希望するタイミングで追加できます。")}</p>
        <div class="field"><label for="profile-name">${escapeHtml(t("displayName"))} *</label><input id="profile-name" name="display_name" type="text" required maxlength="60" value="${escapeHtml(profile?.display_name || "")}" placeholder="${L("Choose a nickname; your real name is not required", "填写你希望使用的昵称，无需真实姓名", "ニックネームを入力（本名は不要です）")}"></div>
        <div class="field-grid"><div class="field"><label for="profile-programme">${escapeHtml(t("programme"))} *</label><input id="profile-programme" name="programme" required maxlength="100" value="${escapeHtml(profile?.programme || "")}" placeholder="${L("e.g. SILS / School of Commerce / CJL", "例如：SILS／商学部／CJL", "例：国際教養学部（SILS）／商学部／CJL")}"></div><div class="field"><label for="profile-year">${escapeHtml(t("profileStudyStage"))} *</label><input id="profile-year" name="study_year" required maxlength="60" value="${escapeHtml(profile?.study_year || "")}" placeholder="${L("e.g. Year 2 / Spring 2026 entry", "例如：大二／2026年春入学", "例：学部2年／2026年春入学")}"></div></div>
        <div class="field"><label for="profile-bio">${escapeHtml(t("bio"))}${fullRequired ? " *" : ` <span class="optional">${L("optional · needed for homepage wall", "选填 · 上首页名片墙需填写", "任意 · カードウォール掲載時に必須")}</span>`}</label><textarea id="profile-bio" name="bio" ${fullRequired ? "required" : ""} maxlength="500">${escapeHtml(profile?.bio || "")}</textarea></div>
        <p class="hint">${L("These are your current details. Enter the background for each course separately in its review.", "以上是当前个人资料；每条评价的实际修课背景单独填写。", "上記は現在のプロフィール情報です。各科目の履修背景はレビューごとに個別に入力できます。")}</p>
        ${photos.markup(view.language, { required: fullRequired })}
        <details class="profile-background"><summary>${L("Additional background (optional)", "补充背景（可选）", "追加の背景情報（任意）")}</summary><p class="hint">${L("If supplied, these details follow your profile visibility setting below.", "填写后也会按下方的名片公开设置展示。", "入力した場合、下のプロフィール公開設定に従って表示されます。")}</p><div class="field-grid"><div class="field"><label for="profile-prior">${escapeHtml(t("priorKnowledge"))}</label><textarea id="profile-prior" name="prior_knowledge" maxlength="500">${escapeHtml(profile?.prior_knowledge || "")}</textarea></div><div class="field"><label for="profile-goal">${escapeHtml(t("selectionGoal"))}</label><textarea id="profile-goal" name="selection_goal" maxlength="500">${escapeHtml(profile?.selection_goal || "")}</textarea></div></div></details>
        <section class="profile-visibility" aria-labelledby="profile-visibility-title"><h2 id="profile-visibility-title">${L("Visibility after saving", "保存后的公开范围", "保存後の公開範囲")}</h2>
        <label class="check"><input type="checkbox" name="make_private" ${visibility.is_public ? "" : "checked"}><span><strong>${L("Keep my profile card private", "不公开我的个人名片", "プロフィールカードを非公開にする")}</strong><small>${L("When checked, only you and the site administrator can view your profile details and photo. Your card stays off the homepage wall.", "勾选后，名片资料和照片仅本人及网站管理员可查看，也不展示在首页名片墙。", "チェックすると、プロフィールと写真は本人とサイト管理者のみ閲覧可能になり、トップページにも掲載されません。")}</small></span></label>
        <input type="hidden" name="wall_preference" value="${visibility.show_on_wall || !visibility.is_public ? "true" : "false"}">
        <input type="checkbox" name="is_public" hidden ${visibility.is_public ? "checked" : ""}>
        <label class="check" ${profile || !fullRequired ? "" : "hidden"}><input type="checkbox" name="show_on_wall" data-preferred="${visibility.show_on_wall}" ${visibility.show_on_wall && hasBioAndPhotoNow ? "checked" : ""} ${visibility.is_public && hasBioAndPhotoNow ? "" : "disabled"}><span>${L("Show on the homepage wall (requires bio & photo — all 5 details)", "在首页名片墙展示（需补齐简介与照片共 5 项）", "トップページのカードウォールに掲載する（全5項目の入力が必要）")}</span></label>
        <p id="profile-visibility-status" class="notice" role="status"></p><p class="hint">${L("The site administrator can view your saved details and photo whether your card is public or private. Each course review can still be anonymous.", "无论是否公开，网站管理员都可查看你已保存的资料和照片。每条课程评价仍可单独选择匿名。", "公開・非公開にかかわらず管理者は保存内容を確認できます。各レビューは個別に匿名投稿を選べます。")}</p></section>
        <p class="form-error error" role="alert" tabindex="-1" hidden></p><div class="form-actions"><a class="text-link" href="./#/browse">${L("Browse courses for now", "先浏览课程", "まずは授業を探す")}</a><button class="button secondary" type="button" data-photo-action="preview">${L("Preview public appearance", "预览公开效果", "公開表示をプレビュー")}</button><button class="button pill-cta" type="submit">${escapeHtml(isContributeOnboarding ? L("Save and continue", "保存并继续", "保存して進む") : t("save"))}</button></div>
      </form></section><aside>${photos.previewMarkup(view.language)}</aside></div>`;
  }

  async function renderProfile(version) {
    if (!session) {
      gated(t("profile"), t("loginRequired"));
      return;
    }
    await getProfile({ force: true });
    const source = await signedAvatar(profile?.avatar_path);
    if (version !== view.version) return;
    if (!photoDraft) photoDraft = photos.create(profile, source);
    else photoDraft.source = source;
    main.innerHTML = profileFormMarkup();
    toggleWallChoice();
  }

  async function renderPerson(id, version) {
    const { data, error } = await db
      .from("reviewer_profiles")
      .select(
        "id,display_name,programme,study_year,prior_knowledge,selection_goal,bio,is_public,avatar_path,photo_crops",
      )
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    if (version !== view.version) return;
    if (!data?.is_public) {
      main.innerHTML = `<div class="empty-state"><h2>${escapeHtml(t("profilePrivate"))}</h2>${link("./#/browse", t("backToBrowse"), "button")}</div>`;
      return;
    }
    const avatar = await signedAvatar(data.avatar_path);
    if (version !== view.version) return;
    const person = wallData.people.find((person) => person.id === id);
    const fields = [
      [t("programme"), data.programme],
      [t("profileStudyStage"), data.study_year],
      [t("priorKnowledge"), data.prior_knowledge],
      [t("selectionGoal"), data.selection_goal],
    ].filter(([, value]) => value);
    const eyebrowText =
      view.language === "zh"
        ? "公开名片 · 作者自述"
        : view.language === "ja"
          ? "公開プロフィール · 自己申告"
          : "PUBLIC PROFILE · AUTHOR-REPORTED";
    const exploreLabel =
      view.language === "zh"
        ? "查看课程体验"
        : view.language === "ja"
          ? "投稿したレビューを見る"
          : "Explore course experiences";
    main.innerHTML = `<div class="crumb"><a href="./#/browse">${escapeHtml(t("browse"))}</a><span>›</span><span>${escapeHtml(t("profile"))}</span></div><section class="public-person"><span class="person-avatar">${avatar ? `<img src="${escapeHtml(avatar)}" alt="" style="${photos.style(data.photo_crops?.avatar)}">` : escapeHtml((data.display_name || "?").slice(0, 1).toUpperCase())}</span><p class="eyebrow mono">${escapeHtml(eyebrowText)}</p><h1>${escapeHtml(data.display_name || t("anonymous"))}</h1>${data.bio ? `<p class="subtext">${escapeHtml(data.bio)}</p>` : ""}<dl class="context-grid">${fields.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl><p class="small">${escapeHtml(t("contextAuthor"))}</p>${person?.review_ids?.length ? `<a class="button secondary pill-btn" href="./#/browse?author=${encodeURIComponent(id)}">${exploreLabel} · ${person.review_ids.length}</a>` : ""}</section>`;
  }

  function toggleWallChoice() {
    const form = $("#profile-form");
    if (!form || form.dataset.profileMode === "reading") return;
    const isPublic = !form.elements.make_private.checked;
    form.elements.is_public.checked = isPublic;
    const wallEligible = formHasFullContributorFields(form);
    const wall = form.elements.show_on_wall;
    wall.checked =
      isPublic &&
      wallEligible &&
      form.elements.wall_preference.value === "true";
    wall.disabled = !isPublic || !wallEligible;
    $("#profile-visibility-status", form).textContent =
      view.language === "zh"
        ? !isPublic
          ? "保存后，名片资料和照片仅本人及网站管理员可查看。"
          : !wallEligible
            ? "保存后名片可公开访问；补齐个人简介与照片（共 5 项）后才会具备首页名片墙展示资格。"
            : `保存后，名片资料和照片对所有访客公开${wall.checked ? "，并展示在首页名片墙" : "，不展示在首页名片墙"}。`
        : view.language === "ja"
          ? !isPublic
            ? "保存後、プロフィール詳細と写真は本人とサイト管理者のみ閲覧可能になります。"
            : !wallEligible
              ? "保存後にプロフィールは公開されますが、トップページのウォール掲載には自己紹介と写真（計5項目）が必要です。"
              : `保存後、プロフィールと写真はすべての訪問者に公開されます（トップページ掲載：${wall.checked ? "あり" : "なし"}）。`
          : !isPublic
            ? "After saving, only you and the site administrator can view your profile details and photo."
            : !wallEligible
              ? "Your profile can be public after saving, but it stays off the homepage wall until both bio and photo (all 5 details) are completed."
              : `After saving, all visitors can view your profile details and photo${wall.checked ? ", including on the homepage wall" : "; your card stays off the homepage wall"}.`;
  }

  async function handleProfileSubmit(form, values = new FormData(form)) {
    const userId = session?.user.id;
    if (!userId)
      throw Object.assign(new Error(t("loginRequired")), {
        code: "loginRequired",
      });
    const mode = form.dataset.profileMode || "full";
    const labels = {
      display_name: t("displayName"),
      bio: t("bio"),
      programme: t("programme"),
      study_year: t("profileStudyStage"),
      avatar_path: t("avatar"),
    };

    if (mode === "reading") {
      const basics = {
        display_name: String(values.get("display_name") || "").trim(),
        programme: String(values.get("programme") || "").trim(),
        study_year: String(values.get("study_year") || "").trim(),
      };
      if (!profilePolicy.readingComplete(basics)) {
        const sep = view.language === "zh" || view.language === "ja" ? "・" : ", ";
        const prefix =
          view.language === "zh"
            ? "请补齐："
            : view.language === "ja"
              ? "未入力の項目："
              : "Please complete: ";
        throw new Error(
          prefix +
            profilePolicy
              .readingMissing(basics)
              .map((key) => labels[key])
              .join(sep),
        );
      }
      const payload = {
        display_name: basics.display_name,
        programme: basics.programme,
        study_year: basics.study_year,
        is_public: profile ? Boolean(profile.is_public) : false,
        show_on_wall:
          profile && isWallEligibleCandidate(profile)
            ? Boolean(profile.is_public && profile.show_on_wall)
            : false,
      };
      if (session?.user.id !== userId) throw new Error(t("loginRequired"));
      const result = profile
        ? await db
            .from("reviewer_profiles")
            .update(payload)
            .eq("id", userId)
            .select("id")
            .single()
        : await db
            .from("reviewer_profiles")
            .insert(payload)
            .select("id")
            .single();
      if (result.error) throw result.error;
      if (session?.user.id !== userId) return;
      profile = { ...(profile || { id: userId }), ...payload };
      profileLoadedFor = userId;
      drafts.clear();
      view.onProfileSaved?.();
      toast(t("readingUnlocked"));
      window.location.assign(
        profilePolicy.destination(
          route().params.get("return"),
          window.location.href,
        ),
      );
      return;
    }

    const requiredProfile = Object.fromEntries(values);
    requiredProfile.avatar_path = photoDraft?.removed
      ? ""
      : selectedPhoto
        ? "selected"
        : profile?.avatar_path;

    const sep = view.language === "zh" || view.language === "ja" ? "・" : ", ";
    if (mode === "contribute") {
      if (!profilePolicy.complete(requiredProfile)) {
        const prefix =
          view.language === "zh"
            ? "完善名片墙资料请补齐："
            : view.language === "ja"
              ? "カードウォール登録に必要な項目："
              : "Complete for your public card: ";
        throw new Error(
          prefix +
            profilePolicy
              .missing(requiredProfile)
              .map((key) => labels[key])
              .join(sep),
        );
      }
    } else if (!profilePolicy.readingComplete(requiredProfile)) {
      const prefix =
        view.language === "zh"
          ? "请补齐："
          : view.language === "ja"
            ? "未入力の項目："
            : "Please complete: ";
      throw new Error(
        prefix +
          profilePolicy
            .readingMissing(requiredProfile)
            .map((key) => labels[key])
            .join(sep),
      );
    }

    const isWallEligible = isWallEligibleCandidate(requiredProfile);
    if (
      isWallEligible &&
      values.has("show_on_wall") &&
      values.has("is_public") &&
      !String(values.get("display_name") || "").trim()
    )
      throw Object.assign(new Error(t("wallNameRequired")), {
        code: "wallNameRequired",
      });
    if (photoDraft?.loading)
      throw new Error(
        view.language === "zh"
          ? "照片仍在读取，请稍候再保存。"
          : view.language === "ja"
            ? "写真を読み込み中です。少し待ってから保存してください。"
            : "Your photo is still loading. Please wait before saving.",
      );
    const draft = photoDraft;
    let avatarPath = draft?.removed ? null : profile?.avatar_path || null;
    let uploadedPath = "";
    if (selectedPhoto && !draft?.removed) {
      const extension = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
      }[selectedPhoto.type];
      if (!extension || selectedPhoto.size > MAX_PHOTO_SIZE)
        throw new Error(t("photoError"));
      uploadedPath = `${userId}/${crypto.randomUUID()}.${extension}`;
      const { error } = await db.storage
        .from(BUCKET)
        .upload(uploadedPath, selectedPhoto, {
          contentType: selectedPhoto.type,
          upsert: false,
          cacheControl: "3600",
        });
      if (error) throw error;
      avatarPath = uploadedPath;
    }
    const payload = {
      display_name: String(values.get("display_name") || "").trim() || null,
      programme: String(values.get("programme") || "").trim() || null,
      study_year: String(values.get("study_year") || "").trim() || null,
      prior_knowledge:
        String(values.get("prior_knowledge") || "").trim() || null,
      selection_goal: String(values.get("selection_goal") || "").trim() || null,
      bio: String(values.get("bio") || "").trim() || null,
      is_public: values.has("is_public"),
      show_on_wall:
        isWallEligible && values.has("is_public") && values.has("show_on_wall"),
      avatar_path: avatarPath,
      photo_crops: avatarPath
        ? photos.crops(draft?.crops || profile?.photo_crops)
        : null,
    };
    if (session?.user.id !== userId) throw new Error(t("loginRequired"));
    const result = profile
      ? await db
          .from("reviewer_profiles")
          .update(payload)
          .eq("id", userId)
          .select("id")
          .single()
      : await db
          .from("reviewer_profiles")
          .insert(payload)
          .select("id")
          .single();
    if (result.error) {
      if (uploadedPath) await db.storage.from(BUCKET).remove([uploadedPath]);
      throw result.error;
    }
    if (session?.user.id !== userId) return;
    photos.dispose(draft);
    photoDraft = null;
    selectedPhoto = null;
    localPhotoUrl = "";
    profile = { ...(profile || { id: userId }), ...payload };
    profileLoadedFor = userId;
    avatarUrlCache.clear();
    wallLoadedAt = 0;
    drafts.clear();
    view.onProfileSaved?.();
    toast(t("profileSaved"));
    if (route().params.has("onboarding")) {
      window.location.assign(
        profilePolicy.destination(
          route().params.get("return"),
          window.location.href,
        ),
      );
    } else await view.requestRender();
  }

  function syncContributorWall() {
    const host = $("#contributors-wall");
    if (!host) return;
    const visible = route().path === "browse";
    host.hidden = !visible;
    if (!visible) return;
    const snapshot = JSON.stringify(wallData);
    if (wallLanguage !== view.language || mountedWallData !== snapshot) {
      cleanupWall?.();
      cleanupWall = wallPresentation.mount?.(host, {
        language: view.language,
        data: wallData,
        onCourses(person) {
          view.onAuthor(person.wallKey);
        },
      });
      wallLanguage = view.language;
      mountedWallData = snapshot;
    }
  }

  const onAuth = (event) => {
    const previous = session?.user.id;
    session = event.detail.session;
    if (previous === session?.user.id) return;
    drafts.reset();
    photos.dispose(photoDraft);
    photoDraft = null;
    cleanupPhotoEditor?.();
    cleanupPhotoEditor = null;
    selectedPhoto = null;
    profile = null;
    profileLoadedFor = "";
    avatarUrlCache.clear();
    if (localPhotoUrl) URL.revokeObjectURL(localPhotoUrl);
    localPhotoUrl = "";
    view.onAccountChange?.();
    if (started) setTimeout(view.requestRender, 0);
  };
  window.addEventListener("sils:auth", onAuth, { signal: view.signal });
  $("#login")?.addEventListener(
    "close",
    () => {
      loginTarget = "";
      loginSaveCourseId = "";
    },
    { signal: view.signal },
  );
  const ready = Promise.resolve(auth.ready).then((value) => {
    session = value || null;
    started = true;
    return value;
  });

  function login(target = "", { saveCourseId = "" } = {}) {
    loginTarget = target;
    loginSaveCourseId = saveCourseId;
    $("#login").showModal();
  }

  return {
    auth,
    ready,
    login,
    get session() {
      return session;
    },
    get profile() {
      return profile;
    },
    get wall() {
      return wallData;
    },
    getProfile,
    readingComplete: profilePolicy.readingComplete,
    complete: profilePolicy.complete,
    signedAvatar,
    avatarStyle: photos.style,
    contributors: (language = view.language) =>
      wallPresentation.buildPeople(wallData, language),
    loadContributors,
    syncContributorWall,
    renderProfile,
    renderPerson,
    capture: drafts.capture,
    get dirty() {
      return drafts.dirty;
    },
    beforeRender() {
      cleanupPhotoEditor?.();
      cleanupPhotoEditor = null;
    },
    afterRender(current) {
      if (current.path !== "profile") return;
      drafts.restore();
      const form = $("#profile-form");
      if (form?.dataset.profileMode === "reading") return;
      if (photoDraft)
        cleanupPhotoEditor = photos.mount(
          main,
          photoDraft,
          view.language,
          () => {
            selectedPhoto = photoDraft.file;
            toggleWallChoice();
            drafts.update();
          },
          profile?.id === "d56cca0a-787e-413d-8b96-9a513beaf322"
            ? wallPresentation.buildPeople(
                {
                  people: [{ ...profile, legacy_author_key: "cindy" }],
                  replaced_legacy_keys: ["chambers", "cindy", "richard"],
                },
                view.language,
              )[0]
            : null,
          profile?.id === "f6669b7c-2104-4dcb-ba10-decd41fc130f",
        );
    },
    handleInput(event) {
      if (event.target.matches("#profile-form [name=show_on_wall]"))
        $("#profile-form").elements.wall_preference.value = String(
          event.target.checked,
        );
      if (
        event.target.matches(
          "#profile-form [name=make_private], #profile-form [name=show_on_wall], #profile-form [name=display_name], #profile-form [name=programme], #profile-form [name=study_year], #profile-form [name=bio]",
        )
      )
        toggleWallChoice();
      if (event.target.closest("#profile-form")) drafts.capture();
    },
    submit(form) {
      return saveForm(
        form,
        view,
        (values) => handleProfileSubmit(form, values),
        $(".form-error", form),
      );
    },
    async handleClick(event) {
      if (event.target.closest("[data-open-login]")) {
        login();
        return true;
      }
      if (event.target.closest("[data-close-login]")) {
        loginTarget = "";
        loginSaveCourseId = "";
        $("#login").close();
        return true;
      }
      if (event.target.closest("[data-auth-signout]")) {
        try {
          await auth.signOut();
          toast(t("signedOut"));
          location.hash = "/browse";
        } catch (error) {
          view.fail(error);
        }
        return true;
      }
      if (event.target.closest("[data-community-signin]")) {
        const fromModal = Boolean(event.target.closest("#login"));
        const target = fromModal
          ? loginTarget || "community" + (location.hash || "#/browse")
          : "community" + (location.hash || "#/browse");
        const saveCourseId = fromModal ? loginSaveCourseId : "";
        try {
          await auth.signInWithGoogle(target, { saveCourseId });
        } catch (error) {
          view.fail(error);
        }
        return true;
      }
      return false;
    },
    destroy() {
      cleanupWall?.();
      cleanupPhotoEditor?.();
      photos.dispose(photoDraft);
    },
  };
}
