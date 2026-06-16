if (getToken()) location.href = '/dashboard.html';

const registerForm = document.getElementById('registerForm');
const errorText = document.getElementById('errorText');
const submitBtn = document.getElementById('submitBtn');

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorText.textContent = '';
  submitBtn.disabled = true;
  submitBtn.textContent = 'Creating account...';

  try {
    const name = document.getElementById('name').value.trim();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const { token, user } = await apiRequest('/auth/register', { method: 'POST', body: { name, email, password } });
    setSession(token, user);
    location.href = '/dashboard.html';
  } catch (err) {
    errorText.textContent = err.message;
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Create account';
  }
});
