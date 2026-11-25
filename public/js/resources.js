(() => {
  const token = localStorage.getItem('token');
  if (!token) { location.replace('/login.html'); return; }
  const grid = document.getElementById('resourceGrid');
  const message = document.getElementById('resourceMessage');
  const search = document.getElementById('resourceSearch');
  const count = document.getElementById('resourceCount');
  let resources = [];
  let category = 'all';
  const labels = { startup: 'Startup', investor: 'Investor', mentoring: 'Mentoring', partnership: 'Partnership' };
  const icons = { startup: '🚀', investor: '📈', mentoring: '🎓', partnership: '🤝' };
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

  async function loadResources() {
    try {
      const response = await fetch('/api/resources', { headers: { Authorization: `Bearer ${token}` } });
      if (response.status === 401) { localStorage.clear(); location.replace('/login.html'); return; }
      if (!response.ok) throw new Error('Could not load resources. Please try again.');
      resources = await response.json();
      count.textContent = resources.length;
      message.textContent = `${resources.length} practical resources available to download.`;
      render();
    } catch (error) { message.textContent = error.message; }
  }

  function render() {
    const term = search.value.trim().toLowerCase();
    const filtered = resources.filter(item => (category === 'all' || item.category === category) &&
      [item.title, item.description, ...(item.tags || [])].join(' ').toLowerCase().includes(term));
    grid.innerHTML = filtered.length ? filtered.map(item => `
      <article class="resource-card">
        <div class="resource-card-top"><span class="resource-icon">${icons[item.category] || '📄'}</span><span class="resource-format">${escapeHtml(item.format)}</span></div>
        <span class="resource-category">${escapeHtml(labels[item.category] || item.category)}</span>
        <h2>${escapeHtml(item.title)}</h2><p>${escapeHtml(item.description)}</p>
        <div class="resource-tags">${(item.tags || []).map(tag => `<span>${escapeHtml(tag)}</span>`).join('')}</div>
        <button class="resource-download" data-id="${escapeHtml(item.id)}">↓ &nbsp; Download resource</button>
      </article>`).join('') : '<div class="resource-empty">No resources match your search. Try another keyword or category.</div>';
  }

  document.getElementById('categoryTabs').addEventListener('click', event => {
    const button = event.target.closest('button[data-category]'); if (!button) return;
    category = button.dataset.category;
    document.querySelectorAll('#categoryTabs button').forEach(item => item.classList.toggle('active', item === button));
    render();
  });
  search.addEventListener('input', render);
  grid.addEventListener('click', async event => {
    const button = event.target.closest('button[data-id]'); if (!button) return;
    const resource = resources.find(item => item.id === button.dataset.id); if (!resource) return;
    button.disabled = true; button.textContent = 'Preparing download…';
    try {
      const response = await fetch(resource.downloadUrl, { headers: { Authorization: `Bearer ${token}` } });
      if (response.status === 401) { localStorage.clear(); location.replace('/login.html'); return; }
      if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.error || 'Download failed.'); }
      const blob = await response.blob(); const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${resource.id}.pdf`;
      document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
      button.textContent = '✓ Downloaded';
      setTimeout(() => { button.disabled = false; button.textContent = '↓  Download resource'; }, 1800);
    } catch (error) { alert(error.message); button.disabled = false; button.textContent = '↓  Download resource'; }
  });
  document.getElementById('logoutBtn').addEventListener('click', event => { event.preventDefault(); localStorage.removeItem('token'); localStorage.removeItem('userType'); localStorage.removeItem('user'); location.href = '/login.html'; });
  loadResources();
})();
