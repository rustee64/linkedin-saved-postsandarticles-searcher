(function() {
  if (window.hasIndexerRun) return;
  window.hasIndexerRun = true;

  const runtime = (chrome.runtime || browser.runtime);

  runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === "START_AUTO_INDEX") {
      runAutoIndex().then(res => sendResponse(res));
      return true;
    }
  });

  function scrapeVisible() {
    let results = [];
    const nodes = document.querySelectorAll('li, div.entity-result__item, .reusable-search__result-container');
    
    nodes.forEach(node => {
        const link = node.querySelector('a.app-aware-link');
        if (link && link.href) {
            results.push({
                url: link.href.split('?')[0],
                text: node.innerText.replace(/\n/g, ' ').substring(0, 200)
            });
        }
    });
    
    if (results.length === 0) {
        document.querySelectorAll('a').forEach(a => {
            if (a.href.match(/\/(feed\/update|pulse|posts|articles)\//)) {
                 results.push({ url: a.href.split('?')[0], text: a.innerText });
            }
        });
    }
    return results;
  }

  async function runAutoIndex() {
    let allItems = [];
    allItems = allItems.concat(scrapeVisible());

    let lastHeight = 0;
    let scrolls = 0;
    const MAX_SCROLLS = 200; 
    let noChangeCount = 0;

    while (scrolls < MAX_SCROLLS) {
      window.scrollTo(0, document.body.scrollHeight);
      await new Promise(r => setTimeout(r, 1500)); 
      
      allItems = allItems.concat(scrapeVisible());

      let newHeight = document.body.scrollHeight;
      if (newHeight === lastHeight) {
        noChangeCount++;
        if (noChangeCount >= 4) break;
      } else {
        noChangeCount = 0;
      }
      lastHeight = newHeight;
      scrolls++;
    }

    const storage = (chrome.storage || browser.storage).local;
    const db = await new Promise(resolve => storage.get("my_index", resolve));
    const existing = db.my_index || [];
    
    const map = new Map();
    existing.forEach(i => map.set(i.url, i));
    allItems.forEach(i => {
        if (i.url && i.text && i.text.length > 2) map.set(i.url, i);
    });

    const final = Array.from(map.values());
    await new Promise(resolve => storage.set({ my_index: final }, resolve));

    return { count: final.length };
  }
})();