if (getToken()) location.href = '/dashboard.html';

const loginForm = document.getElementById('loginForm');
const errorText = document.getElementById('errorText');
const submitBtn = document.getElementById('submitBtn');

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorText.textContent = '';
  submitBtn.disabled = true;
  submitBtn.textContent = 'Logging in...';

  try {
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const { token, user } = await apiRequest('/auth/login', { method: 'POST', body: { email, password } });
    setSession(token, user);
    location.href = '/dashboard.html';
  } catch (err) {
    errorText.textContent = err.message;
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Log in';
  }
});
