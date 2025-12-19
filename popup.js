document.addEventListener('DOMContentLoaded', () => {
  const btnSync = document.getElementById('cmdSync');
  const btnClear = document.getElementById('cmdClear');
  const inpSearch = document.getElementById('search');
  const list = document.getElementById('list-area');
  const status = document.getElementById('status');

  // Load immediately
  renderList('');

  btnSync.addEventListener('click', async () => {
    status.textContent = "Checking tab...";
    
    try {
      const tabs = await (chrome.tabs || browser.tabs).query({active: true, currentWindow: true});
      const tab = tabs[0];

      if (!tab.url.includes("linkedin.com/my-items/saved-posts")) {
        status.textContent = "Go to 'Saved Posts' page first.";
        return;
      }

      btnSync.disabled = true;
      status.textContent = "Injecting...";

      await (chrome.scripting || browser.scripting).executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });

      status.textContent = "Auto-scrolling... Do not close tab.";

      (chrome.tabs || browser.tabs).sendMessage(tab.id, { action: "START_AUTO_INDEX" }, (response) => {
        if (chrome.runtime.lastError) console.log(chrome.runtime.lastError);
        if (response) handleResponse(response);
      });
      
      if (typeof browser !== 'undefined') {
          browser.tabs.sendMessage(tab.id, { action: "START_AUTO_INDEX" }).then(handleResponse).catch(e => console.log(e));
      }

    } catch (e) {
      console.log(e);
      status.textContent = "Error: " + e.message;
      btnSync.disabled = false;
    }
  });
  
  function handleResponse(res) {
    if (res && res.count !== undefined) {
        status.textContent = `Done! Indexed ${res.count} posts.`;
        renderList(inpSearch.value);
    } else {
        status.textContent = "Done, but no items returned.";
    }
    btnSync.disabled = false;
  }

  btnClear.addEventListener('click', () => {
    (chrome.storage || browser.storage).local.clear();
    list.innerHTML = '';
    status.textContent = "Cleared.";
  });

  inpSearch.addEventListener('input', (e) => {
    renderList(e.target.value);
  });

  async function renderList(q) {
    const storage = (chrome.storage || browser.storage).local;
    storage.get("my_index", (db) => {
        const items = db.my_index || [];
        const term = q.toLowerCase();
        
        const matches = items.filter(i => 
            (i.text && i.text.toLowerCase().includes(term)) || 
            (i.url && i.url.toLowerCase().includes(term))
        );
        
        list.innerHTML = '';
        if (matches.length === 0) {
            list.innerHTML = '<li style="padding:10px;text-align:center;color:#666">No matches.</li>';
            return;
        }

        matches.forEach(i => {
            const li = document.createElement('li');
            li.className = 'item';
            li.innerHTML = `
                <a href="${i.url}" target="_blank">${i.url.substring(0, 50)}...</a>
                <div class="meta">${i.text.replace(/</g, "&lt;")}</div>
            `;
            list.appendChild(li);
        });
    });
  }
});