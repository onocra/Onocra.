// UI-STD-07C: one native answer dialog for individual questions in the four hubs.
const hubSelector =
  "#main-content:is(.phones-hub, .computer-hub, .safety-hub, .iw1-hub)";
const questionSelector =
  "details.quick-question > summary, .guide-questions details.guide-item > summary";
let disposePage: (() => void) | undefined;

function mountMobileStandard() {
  disposePage?.();
  const controller = new AbortController();
  const { signal } = controller;
  const nativeMenus = Array.from(
    document.querySelectorAll<HTMLDetailsElement>("[data-oc07c-native-menu]")
  );
  nativeMenus.forEach(menu => {
    const trigger = menu.querySelector<HTMLElement>(":scope > summary");
    menu.addEventListener(
      "click",
      event => {
        const target = event.target;
        if (target instanceof Element && target.closest("nav a, nav button")) {
          menu.open = false;
        }
      },
      { signal }
    );
    document.addEventListener(
      "click",
      event => {
        if (
          menu.open &&
          event.target instanceof Node &&
          !menu.contains(event.target)
        ) {
          menu.open = false;
        }
      },
      { signal }
    );
    menu.addEventListener(
      "keydown",
      event => {
        if (event.key === "Escape" && menu.open) {
          event.preventDefault();
          menu.open = false;
          trigger?.focus();
        }
      },
      { signal }
    );
  });

  // The fallback uses the original, verified asset, never an unrelated visual.
  document
    .querySelectorAll<HTMLImageElement>("img[data-oc07c-art-fallback]")
    .forEach(img => {
      const fallback = () => {
        const path = img.dataset.oc07cArtFallback;
        if (!path || img.dataset.oc07cFallbackTried) return;
        img.dataset.oc07cFallbackTried = "true";
        img.src = path;
      };
      img.addEventListener("error", fallback, { signal });
      if (img.complete && img.naturalWidth === 0) fallback();
    });

  const hub = document.querySelector<HTMLElement>(hubSelector);
  if (
    !hub ||
    typeof HTMLDialogElement === "undefined" ||
    typeof HTMLDialogElement.prototype.showModal !== "function"
  ) {
    disposePage = () => controller.abort();
    return;
  }
  const german =
    /^\/de(?:\/|$)/.test(location.pathname) ||
    document.documentElement.lang === "de";
  const dialog = document.createElement("dialog");
  dialog.className = "oc07c-question-dialog";
  dialog.id = "oc07c-question-dialog";
  dialog.setAttribute("aria-labelledby", "oc07c-question-title");
  const header = document.createElement("header");
  header.className = "oc07c-question-head";
  const title = document.createElement("h2");
  title.id = "oc07c-question-title";
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = german ? "Schließen" : "Close";
  close.setAttribute(
    "aria-label",
    german ? "Antwort schließen" : "Close answer"
  );
  const body = document.createElement("div");
  body.className = "oc07c-question-body";
  header.append(title, close);
  dialog.append(header, body);
  hub.append(dialog);

  let active:
    | { details: HTMLDetailsElement; summary: HTMLElement; moved: Node[] }
    | undefined;
  const restore = (focus = true) => {
    if (!active) return;
    const { details, summary, moved } = active;
    details.append(...moved);
    active = undefined;
    if (focus && summary.isConnected) summary.focus({ preventScroll: true });
  };

  const summaries = Array.from(
    hub.querySelectorAll<HTMLElement>(questionSelector)
  );
  summaries.forEach(summary => {
    summary.setAttribute("aria-haspopup", "dialog");
    summary.setAttribute("aria-controls", dialog.id);
  });

  // Capture only the exact question summaries. Existing hub tabs, reading
  // windows, guide links, searches, and other page-specific dialogs remain intact.
  hub.addEventListener(
    "click",
    event => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !(event.target instanceof Element)
      )
        return;
      const summary = event.target.closest<HTMLElement>(questionSelector);
      const details = summary?.parentElement;
      if (
        !summary ||
        !(details instanceof HTMLDetailsElement) ||
        !hub.contains(summary) ||
        details.closest("[hidden]") ||
        dialog.open
      )
        return;
      // Restore synchronously if a prior native close event has not fired yet.
      restore(false);
      const moved = Array.from(details.childNodes).filter(
        node => node !== summary
      );
      if (!moved.some(node => node instanceof HTMLElement)) return;
      event.preventDefault();
      const question =
        summary.querySelector("span:first-child")?.textContent ||
        summary.textContent ||
        "";
      title.textContent = question.trim().replace(/\s*[+↗]\s*$/, "");
      details.open = false;
      active = { details, summary, moved };
      body.append(...moved);
      try {
        dialog.showModal();
        dialog.scrollTop = 0;
        body.scrollTop = 0;
        close.focus();
      } catch {
        restore(false);
        details.open = true;
      }
    },
    { capture: true, signal }
  );

  close.addEventListener("click", () => dialog.close(), { signal });
  dialog.addEventListener(
    "close",
    () => {
      if (!dialog.open) restore();
    },
    { signal }
  );
  dialog.addEventListener(
    "click",
    event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
        dialog.close();
    },
    { signal }
  );

  disposePage = () => {
    if (dialog.open) dialog.close();
    restore(false);
    controller.abort();
    dialog.remove();
    summaries.forEach(summary => {
      if (summary.getAttribute("aria-controls") === dialog.id) {
        summary.removeAttribute("aria-controls");
        summary.removeAttribute("aria-haspopup");
      }
    });
  };
}

document.addEventListener("astro:page-load", mountMobileStandard);
document.addEventListener("astro:before-swap", () => {
  disposePage?.();
  disposePage = undefined;
});
mountMobileStandard();
