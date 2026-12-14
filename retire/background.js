// Final Firefox version: show the retirement notice once, then remove the extension
// when the notice tab is closed, its button is clicked, or at the next browser start.
const PAGE = 'retired.html';
const STARTUP_GRACE_MS = 60 * 1000;

function noticeOpen() {
  return browser.extension.getViews({ type: 'tab' }).length > 0;
}

async function showNotice() {
  await browser.storage.local.set({ noticeShownAt: Date.now() });
  await browser.tabs.create({ url: browser.runtime.getURL(PAGE) });
}

async function retireIfNoticeClosed() {
  const { noticeShownAt } = await browser.storage.local.get('noticeShownAt');
  if (noticeShownAt && !noticeOpen()) await browser.management.uninstallSelf();
}

async function retireOnStartup() {
  const { noticeShownAt } = await browser.storage.local.get('noticeShownAt');
  // An update applied at startup also shows the notice; don't remove it right away.
  if (noticeShownAt && Date.now() - noticeShownAt > STARTUP_GRACE_MS) {
    await browser.management.uninstallSelf();
  } else if (!noticeShownAt) {
    await showNotice();
  }
}

browser.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install' || reason === 'update') return showNotice();
});
browser.runtime.onStartup.addListener(retireOnStartup);
browser.tabs.onRemoved.addListener(() => retireIfNoticeClosed());
