const version = "20261129-b1b";
const root = new URL("../../", import.meta.url);
const hasOAuthReturn = () => {
  const s = location.search || "",
    h = location.hash || "";
  return /[?&]code=/.test(s) || /(?:^|[?&#])access_token=/.test(s + h);
};
const mode = () =>
  location.hash.startsWith("#/") || hasOAuthReturn() ? "courses" : "landing";
const initialMode = mode();
const reducedMotion = () =>
  Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

const readSession = (key) => {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
};
const writeSession = (key, value) => {
  try {
    if (value == null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {}
};

document.documentElement.dataset.rmcMode =
  initialMode === "courses" ? "workspace" : "landing";

addEventListener("hashchange", () => {
  const next = mode();
  if (next !== initialMode) {
    if (initialMode === "landing" && next === "courses") {
      writeSession("rmc-bridge-day", "1");
    }
    location.reload();
  }
});

function stylesheet(href) {
  return new Promise((resolve, reject) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = new URL(href, root).href;
    link.onload = resolve;
    link.onerror = () => reject(new Error("Styles could not load."));
    document.head.append(link);
  });
}

function decodeBayImage(relPath) {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = new URL(relPath, root).href;
    if (typeof img.decode === "function") {
      img.decode().then(resolve, resolve);
    } else {
      img.onload = resolve;
      img.onerror = resolve;
    }
  });
}

function wireSkipLink() {
  document
    .querySelector('a.skip[href="#main"]')
    ?.addEventListener("click", (event) => {
      event.preventDefault();
      const main = document.getElementById("main");
      main?.focus();
      main?.scrollIntoView({ block: "start" });
    });
}

async function boot() {
  if (initialMode === "courses") {
    const oauth = hasOAuthReturn();
    const bridgeFromNight =
      !reducedMotion() &&
      (oauth ||
        readSession("rmc-bridge-day") === "1" ||
        document.documentElement.dataset.rmcBridge === "day");
    const response = await fetch(
      new URL("courses-shell.html?v=" + version, root),
    );
    if (!response.ok) throw new Error("The course library could not load.");
    const shell = new DOMParser().parseFromString(
      await response.text(),
      "text/html",
    );
    await Promise.all(
      [...shell.querySelectorAll("link[rel=stylesheet]")].map((node) =>
        stylesheet(node.getAttribute("href")),
      ),
    );
    document.documentElement.lang = shell.documentElement.lang;
    document.title = shell.title;
    document.body.replaceChildren(
      ...[...shell.body.childNodes].map((node) =>
        document.importNode(node, true),
      ),
    );
    if (bridgeFromNight) {
      if (!oauth) writeSession("rmc-bridge-day", null);
      delete document.documentElement.dataset.rmcBridge;
      document.body.classList.add("is-day-entering");
      window.setTimeout(() => {
        document.body.classList.remove("is-day-entering");
      }, 340);
    }
    wireSkipLink();
    await import("./workspace.js");
  } else {
    const useCurtain = !reducedMotion() && !readSession("rmc-bay-seen");
    if (useCurtain) document.documentElement.classList.add("is-bay-curtain");
    writeSession("rmc-bridge-day", "1");

    const isMobile = Boolean(
      window.matchMedia?.("(max-width: 700px)").matches,
    );
    const preloadAssets = useCurtain
      ? Promise.race([
          Promise.all([
            decodeBayImage(
              `src/site/landing/assets/bay/${isMobile ? "bay-phone.webp" : "bay-desktop.webp"}`,
            ),
            decodeBayImage("src/site/landing/assets/bay/background-min-3.png"),
          ]),
          new Promise((resolve) => setTimeout(resolve, 760)),
        ])
      : Promise.resolve();

    await stylesheet("src/site/landing/landing.css?v=" + version);
    document.body.innerHTML =
      '<a class="skip" href="#main">Skip to content</a><div id="app"></div><dialog id="modal" aria-labelledby="dialog-title"></dialog><div id="toast" role="status" aria-live="polite"></div>';
    wireSkipLink();
    const { mountLanding } = await import("./landing/index.js");
    mountLanding();

    if (useCurtain) {
      await preloadAssets;
      writeSession("rmc-bay-seen", "1");
      requestAnimationFrame(() => {
        document.documentElement.classList.add("is-bay-revealing");
        document.documentElement.classList.remove("is-bay-curtain");
        window.setTimeout(() => {
          document.documentElement.classList.remove("is-bay-revealing");
        }, 360);
      });
    } else {
      writeSession("rmc-bay-seen", "1");
    }
  }
}

void boot().catch((error) => {
  document.documentElement.classList.remove("is-bay-curtain", "is-bay-revealing");
  document.body.replaceChildren();
  const message = document.createElement("p");
  message.setAttribute("role", "alert");
  message.textContent = error.message;
  const retry = document.createElement("button");
  retry.type = "button";
  retry.textContent = "Retry / 再試行 / 重试";
  retry.onclick = () => location.reload();
  document.body.append(message, retry);
});
