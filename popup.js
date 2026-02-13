const selectorEl = document.getElementById("selector");
const countEl = document.getElementById("count");
const errorEl = document.getElementById("error");
const posEl = document.getElementById("pos");

function setCount(value) {
  countEl.textContent = String(value);
}

function setPos(index, total) {
  if (!total || total <= 0) {
    posEl.textContent = "—";
    return;
  }
  const safeIdx = Math.min(Math.max(index ?? 0, 0), total - 1);
  posEl.textContent = `${safeIdx + 1}/${total}`;
}

function showError(msg) {
  errorEl.textContent = msg || "";
}

function clearError() {
  errorEl.textContent = "";
}

function getActiveTabId(cb) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs && tabs[0];
    if (!tab || !tab.id) return cb(new Error("Не удалось определить активную вкладку."));
    cb(null, tab.id);
  });
}

function sessionKey(tabId) {
  return `selector_${tabId}`;
}

function loadSelectorForActiveTab() {
  getActiveTabId((err, tabId) => {
    if (err) {
      showError(err.message);
      return;
    }

    chrome.storage.session.get(sessionKey(tabId), (res) => {
      const lastErr = chrome.runtime.lastError;
      if (lastErr) {
        // storage might be unavailable in some environments
        return;
      }

      const saved = res?.[sessionKey(tabId)];
      if (typeof saved === "string") selectorEl.value = saved;
    });
  });
}

let saveTimer = null;
function saveSelectorDebounced() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    getActiveTabId((err, tabId) => {
      if (err) return;
      chrome.storage.session.set({ [sessionKey(tabId)]: selectorEl.value }, () => {
        // ignore errors silently
      });
    });
  }, 250);
}

function sendToPage(type, payload = {}) {
  getActiveTabId((err, tabId) => {
    if (err) {
      showError(err.message);
      return;
    }

    chrome.tabs.sendMessage(tabId, { type, ...payload }, (resp) => {
      const lastErr = chrome.runtime.lastError;
      if (lastErr) {
        // Например: chrome:// страницы, Web Store, системные ограничения
        showError(lastErr.message);
        return;
      }

      if (!resp) {
        showError("Нет ответа от страницы (возможно, скрипт недоступен на этой вкладке).");
        return;
      }

      if (resp.error) {
        showError(resp.error);
        return;
      }

      clearError();

      const total = resp.total ?? resp.count ?? 0;
      setCount(total);
      setPos(resp.index ?? (total ? 0 : 0), total);
    });
  });
}

document.getElementById("highlight").addEventListener("click", () => {
  // Persist selector for this tab, then highlight.
  saveSelectorDebounced();
  sendToPage("HIGHLIGHT", { selector: selectorEl.value });
});

document.getElementById("clear").addEventListener("click", () => {
  sendToPage("CLEAR");
  setCount(0);
  setPos(0, 0);
  clearError();
});

document.getElementById("prev").addEventListener("click", () => {
  sendToPage("NAVIGATE", { direction: -1 });
});

document.getElementById("next").addEventListener("click", () => {
  sendToPage("NAVIGATE", { direction: 1 });
});

selectorEl.addEventListener("input", saveSelectorDebounced);

selectorEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    saveSelectorDebounced();
    sendToPage("HIGHLIGHT", { selector: selectorEl.value });
  }
});

// init
loadSelectorForActiveTab();
selectorEl.focus();
