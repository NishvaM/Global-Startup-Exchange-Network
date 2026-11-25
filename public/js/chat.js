(() => {
  const token = localStorage.getItem('token');
  if (!token) { location.replace('/login.html'); return; }
  const $ = (selector) => document.querySelector(selector);
  const contactsList = $('#chatContacts'), messagesContainer = $('#chatMessages');
  const searchInput = $('#searchInput'), messageForm = $('#messageForm'), messageInput = $('#messageInput');
  const sendButton = $('#sendButton'), statusEl = $('#userStatus'), notice = $('#chatNotice');
  let contacts = [], currentContact = null, currentUser = null, activeRole = 'all', socket = null, typingTimer = null;

  function escapeHtml(value) { return String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])); }
  function authHeaders(extra = {}) { return { ...extra, Authorization: `Bearer ${token}` }; }
  async function api(url, options = {}) {
    const response = await fetch(url, { ...options, headers: authHeaders(options.headers || {}) });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) { localStorage.clear(); location.replace('/login.html'); throw new Error('Your session expired. Please log in again.'); }
    if (!response.ok) throw new Error(data.error || 'Something went wrong.');
    return data;
  }
  function initials(name) { return String(name || 'GS').trim().split(/\s+/).slice(0,2).map(part => part[0]).join('').toUpperCase(); }
  function roleName(type) { return ({startup:'Startup',investor:'Investor',mentor:'Mentor',localpartner:'Local partner'})[type] || 'Member'; }
  function shortTime(value) { if (!value) return ''; const date = new Date(value); return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString([], {month:'short',day:'numeric'}); }
  function showNotice(message) { notice.textContent = message; notice.classList.add('show'); window.setTimeout(() => notice.classList.remove('show'), 2600); }

  async function init() {
    try {
      currentUser = await api('/api/users/current');
      contacts = await api('/api/chat/contacts');
      renderContacts();
      connectSocket();
      const requestedId = Number(new URLSearchParams(location.search).get('user'));
      if (requestedId) { const requested = contacts.find(item => Number(item.id) === requestedId); if (requested) selectContact(requested); }
    } catch (error) { showNotice(error.message); }
  }
  function filteredContacts() {
    const term = searchInput.value.trim().toLowerCase();
    return contacts.filter(person => (activeRole === 'all' || person.type === activeRole) && (!term || [person.name, person.company_name, person.type, person.last_message].join(' ').toLowerCase().includes(term)));
  }
  function renderContacts() {
    const list = filteredContacts();
    if (!list.length) { contactsList.innerHTML = '<div class="contact-empty">No members match your search yet.</div>'; return; }
    contactsList.innerHTML = list.map(person => `<button class="contact-item ${currentContact && Number(currentContact.id) === Number(person.id) ? 'active' : ''}" type="button" data-id="${Number(person.id)}"><span class="contact-avatar">${escapeHtml(initials(person.name))}</span><span class="contact-copy"><span class="contact-topline"><span class="contact-name">${escapeHtml(person.name)}</span><span class="contact-time">${escapeHtml(shortTime(person.last_message_at))}</span></span><span class="contact-preview">${escapeHtml(person.last_message || person.company_name || 'Start a conversation')}</span><span class="contact-role">${escapeHtml(roleName(person.type))}</span></span>${Number(person.unread_count) ? `<span class="unread-badge">${Number(person.unread_count) > 9 ? '9+' : Number(person.unread_count)}</span>` : ''}</button>`).join('');
    contactsList.querySelectorAll('.contact-item').forEach(button => button.addEventListener('click', () => { const person = contacts.find(item => Number(item.id) === Number(button.dataset.id)); if (person) selectContact(person); }));
  }
  async function selectContact(person) {
    currentContact = person;
    $('#currentChatUser').textContent = person.name;
    statusEl.innerHTML = `<span class="status-dot ${person.status === 'online' ? 'online' : ''}"></span>${escapeHtml(roleName(person.type))} · ${person.status === 'online' ? 'Online' : 'Available to connect'}`;
    $('#headerAvatar').textContent = initials(person.name);
    messageInput.disabled = false; sendButton.disabled = false; messageInput.placeholder = `Message ${person.name}…`;
    renderContacts();
    messagesContainer.innerHTML = '<div class="empty-state">Loading conversation…</div>';
    try {
      const messages = await api(`/api/chat/history/${person.id}`);
      renderMessages(messages);
      if (socket) socket.emit('markAsRead', { senderId: person.id });
      person.unread_count = 0; renderContacts();
      messageInput.focus();
    } catch (error) { showNotice(error.message); }
  }
  function renderMessages(messages) {
    if (!messages.length) { messagesContainer.innerHTML = '<div class="welcome-chat"><div class="welcome-icon">✦</div><h2>Start with a simple hello.</h2><p>Introduce yourself, share what you are working on, or ask how you can collaborate.</p></div>'; return; }
    messagesContainer.innerHTML = messages.map(message => messageMarkup(message)).join('');
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }
  function messageMarkup(message) {
    const sent = Number(message.sender_id ?? message.senderId) === Number(currentUser.id);
    const date = new Date(message.timestamp);
    const time = Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});
    return `<article class="message ${sent ? 'sent' : 'received'}"><div class="message-bubble">${escapeHtml(message.content)}</div><span class="message-meta">${sent ? 'You · ' : ''}${escapeHtml(time)}${sent && Number(message.is_read) ? ' · Read' : ''}</span></article>`;
  }
  function appendMessage(message) {
    if (!currentContact) return;
    const sender = Number(message.sender_id ?? message.senderId), receiver = Number(message.receiver_id ?? message.receiverId);
    if (!((sender === Number(currentContact.id) && receiver === Number(currentUser.id)) || (sender === Number(currentUser.id) && receiver === Number(currentContact.id)))) return;
    const empty = messagesContainer.querySelector('.welcome-chat'); if (empty) messagesContainer.innerHTML = '';
    messagesContainer.insertAdjacentHTML('beforeend', messageMarkup(message));
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }
  function connectSocket() {
    if (typeof io !== 'function') { showNotice('Live messaging could not load. Refresh the page.'); return; }
    socket = io({ auth: { token } });
    socket.on('connect_error', error => showNotice(error.message || 'Live connection failed.'));
    socket.on('message', message => {
      appendMessage(message);
      if (currentContact && Number(message.sender_id) === Number(currentContact.id)) socket.emit('markAsRead', { senderId: currentContact.id });
      const person = contacts.find(item => Number(item.id) === Number(message.sender_id));
      if (person) { person.last_message = message.content; person.last_message_at = message.timestamp; if (!currentContact || Number(currentContact.id) !== Number(person.id)) person.unread_count = Number(person.unread_count || 0) + 1; }
      renderContacts();
    });
    socket.on('userStatus', data => { const person = contacts.find(item => Number(item.id) === Number(data.userId)); if (person) person.status = data.status; if (currentContact && Number(currentContact.id) === Number(data.userId)) statusEl.innerHTML = `<span class="status-dot ${data.status === 'online' ? 'online' : ''}"></span>${escapeHtml(roleName(currentContact.type))} · ${data.status === 'online' ? 'Online' : 'Offline'}`; });
    socket.on('userTyping', data => { if (currentContact && Number(data.userId) === Number(currentContact.id)) $('#typingIndicator').textContent = data.isTyping ? `${currentContact.name} is typing…` : ''; });
    socket.on('messagesRead', data => { if (currentContact && Number(data.readerId) === Number(currentContact.id)) { const lastMeta = messagesContainer.querySelector('.message.sent:last-child .message-meta'); if (lastMeta && !lastMeta.textContent.includes('Read')) lastMeta.textContent += ' · Read'; } });
  }
  messageForm.addEventListener('submit', event => {
    event.preventDefault();
    const content = messageInput.value.trim();
    if (!currentContact || !content || !socket || !socket.connected) { if (!socket || !socket.connected) showNotice('Reconnecting to messages. Please try again.'); return; }
    sendButton.disabled = true;
    socket.emit('sendMessage', { receiverId: currentContact.id, content }, result => {
      sendButton.disabled = false;
      if (!result || !result.ok) { showNotice(result?.error || 'Message could not be sent.'); return; }
      messageInput.value = ''; messageInput.style.height = 'auto';
      appendMessage(result.message);
      const person = contacts.find(item => Number(item.id) === Number(currentContact.id));
      if (person) { person.last_message = content; person.last_message_at = result.message.timestamp; }
      renderContacts(); messageInput.focus();
    });
  });
  messageInput.addEventListener('input', () => {
    messageInput.style.height = 'auto'; messageInput.style.height = `${Math.min(messageInput.scrollHeight, 130)}px`;
    if (socket && currentContact) { socket.emit('typing', { receiverId: currentContact.id, isTyping: true }); clearTimeout(typingTimer); typingTimer = setTimeout(() => socket.emit('typing', { receiverId: currentContact.id, isTyping: false }), 900); }
  });
  searchInput.addEventListener('input', renderContacts);
  document.querySelectorAll('.role-filter').forEach(button => button.addEventListener('click', () => { activeRole = button.dataset.role; document.querySelectorAll('.role-filter').forEach(item => item.classList.toggle('active', item === button)); renderContacts(); }));
  $('#logoutBtn').addEventListener('click', event => { event.preventDefault(); localStorage.removeItem('token'); localStorage.removeItem('user'); localStorage.removeItem('userType'); location.href = '/login.html'; });
  init();
})();
