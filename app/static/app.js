/* app.js - ensure theme applies to header/list + small improvements */

document.addEventListener('DOMContentLoaded', () => {
    /* Elements */
    const rootApp = document.getElementById('app');
    const themeToggle = document.getElementById('themeToggle');
    const themeLabel = document.getElementById('themeLabel');
  
    // other existing DOM refs and functions are unchanged...
    // For brevity, reuse your existing code by dynamically importing the rest of the script
    // but we must keep theme initialization here to ensure header/list styling is applied immediately.
  
    // Theme helper (persisted)
    function setTheme(dark) {
      if (dark) {
        document.body.classList.add('dark');
        rootApp.setAttribute('data-theme', 'dark');
      } else {
        document.body.classList.remove('dark');
        rootApp.setAttribute('data-theme', 'light');
      }
      if (themeLabel) themeLabel.textContent = dark ? 'Light' : 'Dark';
      if (themeToggle) themeToggle.checked = dark;
      localStorage.setItem('themeDark', dark ? '1' : '0');
    }
  
    // Apply stored theme early
    const stored = localStorage.getItem('themeDark') === '1';
    setTheme(stored);
  
    // When user toggles, update theme and continue
    if (themeToggle) {
      themeToggle.addEventListener('change', () => setTheme(themeToggle.checked));
    }
  
    // --- Now load the rest of the app logic (list, CRUD, etc) ---
    // We include the rest of the logic inline for a single-file deployment.
    // (This is the same logic you had previously for fetching, rendering, add, delete, rename, upload, delete all, etc.)
    // For convenience I paste the full app logic below so you only need this one file.
  
    /* Elements continued */
    const tagsContainer = document.getElementById('tagsContainer');
    const refreshBtn = document.getElementById('refreshBtn');
    const searchInput = document.getElementById('searchInput');
    const uploadCsvBtn = document.getElementById('uploadCsvBtn');
    const csvFile = document.getElementById('csvFile');
    const csvResult = document.getElementById('csvResult');
    const singleTagInput = document.getElementById('singleTagInput');
    const addSingleBtn = document.getElementById('addSingleBtn');
    const singleResult = document.getElementById('singleResult');
    const loadMoreBtn = document.getElementById('loadMoreBtn');
    const selectAllChk = document.getElementById('selectAllChk');
  
    const deleteSelectedBtn = document.getElementById('deleteSelectedBtn');
    const deleteSelectedModalEl = document.getElementById('deleteSelectedModal');
    const deleteSelectedList = document.getElementById('deleteSelectedList');
    const deleteSelectedConfirmBtn = document.getElementById('deleteSelectedConfirmBtn');
    const deleteSelectedResult = document.getElementById('deleteSelectedResult');
  
    const deleteAllBtn = document.getElementById('deleteAllBtn');
    const deleteAllModalEl = document.getElementById('deleteAllModal');
    const deleteAllConfirmInput = document.getElementById('deleteAllConfirmInput');
    const deleteAllConfirmBtn = document.getElementById('deleteAllConfirmBtn');
    const deleteAllResult = document.getElementById('deleteAllResult');
  
    const renameModalEl = document.getElementById('renameModal');
    const renameInput = document.getElementById('renameInput');
    const renameSaveBtn = document.getElementById('renameSaveBtn');
    const renameResult = document.getElementById('renameResult');
  
    const toastWrap = document.querySelector('.toast-wrap');
  
    /* State */
    let allTags = []; // { id, tag }
    let skip = 0;
    const pageSize = 100;
    let renameTargetId = null;
  
    /* Helpers */
    function showToast(message, type = 'success') {
      const el = document.createElement('div');
      el.className = `toast align-items-center text-bg-${type} border-0`;
      el.setAttribute('role', 'alert');
      el.setAttribute('aria-live', 'polite');
      el.setAttribute('aria-atomic', 'true');
      el.innerHTML = `
        <div class="d-flex">
          <div class="toast-body">${message}</div>
          <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
        </div>`;
      toastWrap.appendChild(el);
      const bsToast = new bootstrap.Toast(el, { delay: 3500 });
      bsToast.show();
      el.addEventListener('hidden.bs.toast', () => el.remove());
    }
  
    function escapeHtml(str){ return String(str).replace(/[&<>"']/g, s => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[s]); }
  
    /* Fetch tags (paginated) */
    async function fetchTags(reset = true) {
      if (reset) { skip = 0; allTags = []; loadMoreBtn.classList.add('d-none'); selectAllChk.checked = false; }
      try {
        const res = await fetch(`/api/tags?skip=${skip}&limit=${pageSize}`);
        if (!res.ok) throw await res.json();
        const data = await res.json();
        const entries = (data?.list?.entries || []);
        const parsed = entries.map(e => ({ id: e.entry.id, tag: e.entry.tag }));
        allTags = reset ? parsed : allTags.concat(parsed);
        renderTags(allTags);
        if (entries.length === pageSize) { loadMoreBtn.classList.remove('d-none'); skip += pageSize; } else { loadMoreBtn.classList.add('d-none'); }
      } catch (err) {
        tagsContainer.innerHTML = `<tr><td colspan="3"><div class="alert alert-danger mb-0">Failed to fetch tags: ${JSON.stringify(err)}</div></td></tr>`;
      }
    }
  
    /* Render table rows */
    function renderTags(tags) {
      const q = searchInput.value.trim().toLowerCase();
      const filtered = q ? tags.filter(t => t.tag.toLowerCase().includes(q) || t.id.toLowerCase().includes(q)) : tags;
      if (filtered.length === 0) {
        tagsContainer.innerHTML = `<tr><td colspan="3"><div class="text-muted py-3">No tags found</div></td></tr>`;
        return;
      }
      tagsContainer.innerHTML = filtered.map(t => `
        <tr data-id="${t.id}">
          <td style="width:48px">
            <input class="form-check-input tag-chk" type="checkbox" data-id="${t.id}">
          </td>
          <td><div class="fw-medium">${escapeHtml(t.tag)}</div><div class="small text-muted mt-1">id: ${escapeHtml(t.id)}</div></td>
          <td>
            <div class="d-flex gap-2 justify-content-end">
              <button class="btn btn-sm btn-outline-secondary rename-action" data-id="${t.id}" data-tag="${escapeHtml(t.tag)}"><i class="bi bi-pencil"></i> Rename</button>
              <button class="btn btn-sm btn-outline-danger delete-action" data-id="${t.id}" data-tag="${escapeHtml(t.tag)}"><i class="bi bi-trash"></i> Delete</button>
            </div>
          </td>
        </tr>`).join('');
  
      // attach handlers
      document.querySelectorAll('.rename-action').forEach(el => {
        el.addEventListener('click', (ev) => {
          ev.preventDefault();
          renameTargetId = el.getAttribute('data-id');
          renameInput.value = el.getAttribute('data-tag') || '';
          renameResult.innerHTML = '';
          new bootstrap.Modal(renameModalEl).show();
        });
      });
  
      document.querySelectorAll('.delete-action').forEach(el => {
        el.addEventListener('click', async (ev) => {
          ev.preventDefault();
          const id = el.getAttribute('data-id');
          const tagName = el.getAttribute('data-tag');
          if (!confirm(`Delete tag "${tagName}"? This will remove the global tag.`)) return;
          try {
            const res = await fetch(`/api/tags/${encodeURIComponent(id)}`, { method: 'DELETE' });
            if (!res.ok) { const err = await res.json(); throw err; }
            showToast(`Deleted tag ${tagName}`, 'success');
            await fetchTags(true);
          } catch (err) {
            showToast(`Delete failed: ${JSON.stringify(err)}`, 'danger');
          }
        });
      });
  
      // checkboxes: update selectAll
      document.querySelectorAll('.tag-chk').forEach(chk => {
        chk.addEventListener('change', () => {
          const total = document.querySelectorAll('.tag-chk').length;
          const checked = document.querySelectorAll('.tag-chk:checked').length;
          selectAllChk.checked = total > 0 && checked === total;
        });
      });
    }
  
    /* Events */
    refreshBtn.addEventListener('click', () => fetchTags(true));
    loadMoreBtn.addEventListener('click', () => fetchTags(false));
    searchInput.addEventListener('input', () => renderTags(allTags));
  
    // select all visible
    selectAllChk.addEventListener('change', () => {
      const checked = selectAllChk.checked;
      document.querySelectorAll('.tag-chk').forEach(c => c.checked = checked);
    });
  
    // Single tag add
    addSingleBtn.addEventListener('click', async () => {
      const v = singleTagInput.value.trim();
      if (!v) { singleResult.innerHTML = `<div class="text-danger">Enter a tag</div>`; return; }
      addSingleBtn.disabled = true; singleResult.innerHTML = 'Adding...';
      try {
        const res = await fetch('/api/tags/add', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ tag: v }) });
        const data = await res.json();
        if (!res.ok) throw data;
        singleResult.innerHTML = `<div class="text-success">Added</div>`;
        singleTagInput.value = '';
        showToast(`Tag added: ${v}`, 'success');
        await fetchTags(true);
      } catch (err) {
        singleResult.innerHTML = `<div class="text-danger">Error</div>`;
        showToast(`Add failed: ${JSON.stringify(err)}`, 'danger');
      } finally { addSingleBtn.disabled = false; }
    });
  
    // CSV upload
    uploadCsvBtn.addEventListener('click', async () => {
      if (!csvFile.files.length) { csvResult.innerHTML = `<div class="text-danger">Choose a CSV file</div>`; return; }
      uploadCsvBtn.disabled = true; csvResult.innerHTML = 'Uploading...';
      const fd = new FormData(); fd.append('file', csvFile.files[0]);
      try {
        const res = await fetch('/api/tags/upload', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) throw data;
        csvResult.innerHTML = `<div class="text-success">Uploaded</div>`;
        showToast('CSV upload successful', 'success');
        await fetchTags(true);
      } catch (err) {
        csvResult.innerHTML = `<div class="text-danger">Upload failed</div>`;
        showToast(`Upload failed: ${JSON.stringify(err)}`, 'danger');
      } finally { uploadCsvBtn.disabled = false; }
    });
  
    // Delete selected
    deleteSelectedBtn.addEventListener('click', () => {
      const ids = Array.from(document.querySelectorAll('.tag-chk:checked')).map(c => c.getAttribute('data-id'));
      if (!ids.length) { showToast('No tags selected', 'warning'); return; }
      deleteSelectedList.innerHTML = ids.map(id => `<div class="small text-truncate">${escapeHtml(id)}</div>`).join('');
      deleteSelectedResult.innerHTML = '';
      new bootstrap.Modal(deleteSelectedModalEl).show();
  
      deleteSelectedConfirmBtn.onclick = async () => {
        deleteSelectedConfirmBtn.disabled = true; deleteSelectedResult.innerHTML = 'Deleting...';
        try {
          const res = await fetch('/api/tags/delete-batch', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ ids }) });
          const data = await res.json();
          if (!res.ok) throw data;
          deleteSelectedResult.innerHTML = `<div class="text-success">Deleted: ${data.deleted.length}, Failed: ${data.failed.length}</div>`;
          showToast(`Deleted ${data.deleted.length} tags`, 'success');
          bootstrap.Modal.getInstance(deleteSelectedModalEl).hide();
          await fetchTags(true);
        } catch (err) {
          deleteSelectedResult.innerHTML = `<div class="text-danger">Failed</div>`;
          showToast(`Delete selected failed: ${JSON.stringify(err)}`, 'danger');
        } finally { deleteSelectedConfirmBtn.disabled = false; }
      };
    });
  
    // Delete all
    deleteAllBtn.addEventListener('click', () => {
      deleteAllConfirmInput.value = ''; deleteAllResult.innerHTML = '';
      new bootstrap.Modal(deleteAllModalEl).show();
    });
  
    deleteAllConfirmBtn.addEventListener('click', async () => {
      if ((deleteAllConfirmInput.value || '').trim() !== 'DELETE') { deleteAllResult.innerHTML = `<div class="text-danger">Type DELETE exactly</div>`; return; }
      deleteAllConfirmBtn.disabled = true; deleteAllResult.innerHTML = 'Deleting all...';
      try {
        const res = await fetch('/api/tags/delete-all', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ confirm: 'DELETE' }) });
        const data = await res.json();
        if (!res.ok) throw data;
        deleteAllResult.innerHTML = `<div class="text-success">Requested: ${data.requested}, Deleted: ${data.deleted.length}, Failed: ${data.failed.length}</div>`;
        showToast(`Delete all finished: deleted ${data.deleted.length}`, 'success');
        bootstrap.Modal.getInstance(deleteAllModalEl).hide();
        await fetchTags(true);
      } catch (err) {
        deleteAllResult.innerHTML = `<div class="text-danger">Failed</div>`;
        showToast(`Delete all failed: ${JSON.stringify(err)}`, 'danger');
      } finally { deleteAllConfirmBtn.disabled = false; }
    });
  
    // Rename save
    renameSaveBtn.addEventListener('click', async () => {
      const newName = (renameInput.value || '').trim();
      if (!newName) { renameResult.innerHTML = `<div class="text-danger">Enter a new name</div>`; return; }
      if (!renameTargetId) { renameResult.innerHTML = `<div class="text-danger">No target</div>`; return; }
      renameSaveBtn.disabled = true; renameResult.innerHTML = 'Saving...';
      try {
        const res = await fetch(`/api/tags/${encodeURIComponent(renameTargetId)}`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ tag: newName }) });
        const data = await res.json();
        if (!res.ok) throw data;
        renameResult.innerHTML = `<div class="text-success">Renamed</div>`;
        showToast(`Renamed to ${newName}`, 'success');
        bootstrap.Modal.getInstance(renameModalEl).hide();
        await fetchTags(true);
      } catch (err) {
        renameResult.innerHTML = `<div class="text-danger">Rename failed</div>`;
        showToast(`Rename failed: ${JSON.stringify(err)}`, 'danger');
      } finally { renameSaveBtn.disabled = false; }
    });
  
    // init
    fetchTags(true);
  });
  