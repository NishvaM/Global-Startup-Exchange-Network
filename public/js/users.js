(() => {
  const token = localStorage.getItem('token');
  if (!token) { location.replace('/login.html'); return; }
  const usersGrid = document.getElementById('usersGrid');
  const userTypeFilter = document.getElementById('userTypeFilter');
  const searchInput = document.getElementById('searchInput');
  const userModal = document.getElementById('userModal');
  const userProfile = document.getElementById('userProfile');
  let allUsers = [];
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  async function api(url) {
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) { localStorage.clear(); location.replace('/login.html'); throw new Error('Please log in again.'); }
    if (!response.ok) throw new Error(data.error || 'Could not load members.');
    return data;
  }
  function role(type) { return ({startup:'Startup',investor:'Investor',mentor:'Mentor',localpartner:'Local partner'})[type] || 'Member'; }
  function initials(name) { return String(name || 'GS').trim().split(/\s+/).slice(0,2).map(v => v[0]).join('').toUpperCase(); }
  function filtered() {
    const type = userTypeFilter.value, q = searchInput.value.trim().toLowerCase();
    return allUsers.filter(user => (!type || user.type === type) && (!q || [user.name,user.company_name,user.email,user.country,user.industry,user.expertise,user.investment_focus].join(' ').toLowerCase().includes(q)));
  }
  function render() {
    const users = filtered();
    if (!users.length) { usersGrid.innerHTML = '<p class="empty-state">No members found. Try another search or filter.</p>'; return; }
    usersGrid.innerHTML = users.map(user => `<article class="user-card"><div class="user-header"><div class="user-avatar avatar-text">${escapeHtml(initials(user.name))}</div><div class="user-info"><h3>${escapeHtml(user.name)}</h3><div class="user-type">${escapeHtml(role(user.type))}</div></div></div><p class="member-summary">${escapeHtml(user.bio || user.industry || user.expertise || user.investment_focus || 'A GSEN member ready to connect.')}</p><div class="member-meta">${escapeHtml(user.country || 'Location not specified')}</div><button class="btn btn-secondary member-view" type="button" data-id="${Number(user.id)}">View profile</button></article>`).join('');
    usersGrid.querySelectorAll('[data-id]').forEach(button => button.addEventListener('click', () => showProfile(Number(button.dataset.id))));
  }
  async function showProfile(id) {
    try {
      const user = await api(`/api/users/${id}`);
      userProfile.innerHTML = `<div class="profile-modal-head"><div class="user-avatar avatar-text">${escapeHtml(initials(user.name))}</div><div><h2>${escapeHtml(user.name)}</h2><span class="user-type">${escapeHtml(role(user.type))}</span></div></div><div class="profile-details"><p><strong>Location</strong><span>${escapeHtml(user.country || 'Not specified')}</span></p><p><strong>About</strong><span>${escapeHtml(user.bio || 'This member has not added a bio yet.')}</span></p>${user.industry ? `<p><strong>Industry</strong><span>${escapeHtml(user.industry)}</span></p>` : ''}${user.expertise ? `<p><strong>Expertise</strong><span>${escapeHtml(user.expertise)}</span></p>` : ''}${user.investment_focus ? `<p><strong>Investment focus</strong><span>${escapeHtml(user.investment_focus)}</span></p>` : ''}${user.website ? `<p><strong>Website</strong><a href="${escapeHtml(user.website)}" target="_blank" rel="noopener">${escapeHtml(user.website)}</a></p>` : ''}</div><button class="btn btn-primary" id="startChatBtn" type="button">Message ${escapeHtml(user.name)} →</button>`;
      userModal.style.display = 'block';
      document.getElementById('startChatBtn').addEventListener('click', () => { location.href = `/chat.html?user=${Number(user.id)}`; });
    } catch (error) { alert(error.message); }
  }
  document.querySelector('.close')?.addEventListener('click', () => userModal.style.display = 'none');
  window.addEventListener('click', event => { if (event.target === userModal) userModal.style.display = 'none'; });
  userTypeFilter.addEventListener('change', render); searchInput.addEventListener('input', render);
  document.getElementById('logoutBtn')?.addEventListener('click', event => { event.preventDefault(); localStorage.clear(); location.href = '/login.html'; });
  (async () => {
    try {
      await api('/api/users/current');
      allUsers = await api('/api/users');
      const requestedType = new URLSearchParams(location.search).get('type');
      if (['startup','investor','mentor','localpartner'].includes(requestedType)) userTypeFilter.value = requestedType;
      render();
    } catch (error) { usersGrid.innerHTML = `<p class="empty-state">${escapeHtml(error.message)}</p>`; }
  })();
})();
