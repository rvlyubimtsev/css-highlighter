// Keeps per-tab selector state in chrome.storage.session.
// Clears it when the tab is closed.

chrome.tabs.onRemoved.addListener((tabId) => {
  const key = `selector_${tabId}`;
  chrome.storage.session.remove(key);
});
