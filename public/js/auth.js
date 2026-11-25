document.addEventListener('DOMContentLoaded', () => {
  const typeButtons = document.querySelectorAll('.user-type-btn');
  const forms = document.querySelectorAll('.auth-form');
  typeButtons.forEach(button => button.addEventListener('click', () => {
    typeButtons.forEach(item => item.classList.toggle('active', item === button));
    forms.forEach(form => form.classList.toggle('active', form.id === `${button.dataset.type}Form`));
  }));

  const showMessage = (form, message) => {
    let box = form.querySelector('.form-message');
    if (!box) { box = document.createElement('p'); box.className = 'form-message'; box.setAttribute('role', 'alert'); form.prepend(box); }
    box.textContent = message;
  };
  const submitJson = async (form, endpoint, payload) => {
    const submit = form.querySelector('[type="submit"]');
    const original = submit ? submit.textContent : '';
    if (submit) { submit.disabled = true; submit.textContent = 'Please wait…'; }
    try {
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Something went wrong.');
      return result;
    } finally { if (submit) { submit.disabled = false; submit.textContent = original; } }
  };

  const loginForm = document.getElementById('loginForm');
  if (loginForm) loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(loginForm));
    try {
      const result = await submitJson(loginForm, '/api/auth/login', data);
      localStorage.setItem('token', result.token);
      localStorage.setItem('userType', result.userType);
      localStorage.setItem('user', JSON.stringify(result.user));
      window.location.href = '/dashboard.html';
    } catch (error) { showMessage(loginForm, error.message); }
  });

  const registrations = [
    ['startupForm', 'startup'], ['investorForm', 'investor'], ['mentorForm', 'mentor'], ['localpartnerForm', 'localpartner']
  ];
  registrations.forEach(([id, userType]) => {
    const form = document.getElementById(id);
    if (!form) return;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const payload = Object.fromEntries(new FormData(form));
      payload.userType = userType;
      try { await submitJson(form, '/api/auth/register', payload); window.location.href = '/login.html?registered=1'; }
      catch (error) { showMessage(form, error.message); }
    });
  });
});
