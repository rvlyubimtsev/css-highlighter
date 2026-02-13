(() => {
  const STYLE_ID = "__csshl_style__";
  const CLASS_NAME = "__csshl_highlight__";
  const CLASS_ACTIVE = "__csshl_active__";

  // State is per-page (per tab + frame). That's enough for:
  // - keeping current index while tab is open
  // - navigating between highlighted nodes
  let highlighted = [];
  let currentIndex = -1;

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .${CLASS_NAME} {
        outline: 2px solid red !important;
        outline-offset: 2px !important;
      }

      .${CLASS_ACTIVE} {
        outline: 3px solid #0b57d0 !important;
        outline-offset: 3px !important;
        animation: __csshl_pulse__ 0.9s ease-in-out 0s 1;
      }

      @keyframes __csshl_pulse__ {
        0% { box-shadow: 0 0 0 0 rgba(11, 87, 208, 0.0); }
        35% { box-shadow: 0 0 0 6px rgba(11, 87, 208, 0.25); }
        100% { box-shadow: 0 0 0 0 rgba(11, 87, 208, 0.0); }
      }
    `;
    document.documentElement.appendChild(style);
  }

  function clearHighlights() {
    document.querySelectorAll(`.${CLASS_NAME}`).forEach((el) => el.classList.remove(CLASS_NAME));
    document.querySelectorAll(`.${CLASS_ACTIVE}`).forEach((el) => el.classList.remove(CLASS_ACTIVE));
    highlighted = [];
    currentIndex = -1;
  }

  function sanitizeState() {
    highlighted = highlighted.filter((el) => el && el.isConnected);
    if (highlighted.length === 0) {
      currentIndex = -1;
      return;
    }
    if (currentIndex < 0) currentIndex = 0;
    if (currentIndex >= highlighted.length) currentIndex = 0;
  }

  function activateIndex(index) {
    sanitizeState();
    if (highlighted.length === 0) return;

    // remove previous active
    document.querySelectorAll(`.${CLASS_ACTIVE}`).forEach((el) => el.classList.remove(CLASS_ACTIVE));

    currentIndex = index;
    const el = highlighted[currentIndex];
    if (!el) return;

    // Important: don't call focus(), it can auto-close the extension popup.
    el.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
    el.classList.add(CLASS_ACTIVE);
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || !msg.type) return;

    if (msg.type === "CLEAR") {
      clearHighlights();
      sendResponse({ total: 0, index: -1 });
      return;
    }

    if (msg.type === "HIGHLIGHT") {
      const selector = (msg.selector || "").trim();

      // clear previous highlights
      clearHighlights();

      if (!selector) {
        sendResponse({ total: 0, index: -1 });
        return;
      }

      ensureStyle();

      try {
        const nodes = Array.from(document.querySelectorAll(selector));
        nodes.forEach((el) => el.classList.add(CLASS_NAME));
        highlighted = nodes;
        currentIndex = nodes.length ? 0 : -1;
        sendResponse({ total: nodes.length, index: currentIndex });
      } catch (e) {
        sendResponse({ error: e?.message || "Некорректный CSS-селектор." });
      }
      return;
    }

    if (msg.type === "NAVIGATE") {
      sanitizeState();

      if (highlighted.length === 0) {
        sendResponse({ total: 0, index: -1 });
        return;
      }

      const dir = Number(msg.direction) || 1;
      const len = highlighted.length;
      const next = (currentIndex + (dir < 0 ? -1 : 1) + len) % len;
      activateIndex(next);
      sendResponse({ total: highlighted.length, index: currentIndex });
    }
  });
})();
