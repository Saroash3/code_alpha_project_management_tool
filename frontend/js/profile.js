if (!requireAuthOrRedirect()) {
  // redirected
}

document.getElementById('navbarSlot').innerHTML = renderNavbar('profile');
wireNavbar();

const avatarPreviewWrap = document.getElementById('avatarPreviewWrap');
const avatarInput = document.getElementById('avatarInput');

const profileForm = document.getElementById('profileForm');
const profileName = document.getElementById('profileName');
const profileEmail = document.getElementById('profileEmail');
const profileError = document.getElementById('profileError');
const saveProfileBtn = document.getElementById('saveProfileBtn');

const passwordForm = document.getElementById('passwordForm');
const passwordError = document.getElementById('passwordError');
const savePasswordBtn = document.getElementById('savePasswordBtn');

function renderAvatar(user) {
  avatarPreviewWrap.innerHTML = avatarHtml(user, 72);
}

function fillProfile(user) {
  profileName.value = user.name;
  profileEmail.value = user.email;
  renderAvatar(user);
}

fillProfile(getUser());

profileForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  profileError.textContent = '';
  saveProfileBtn.disabled = true;
  try {
    const { user } = await apiRequest('/auth/profile', {
      method: 'PUT',
      body: { name: profileName.value.trim(), email: profileEmail.value.trim() },
    });
    setSession(getToken(), user);
    fillProfile(user);
    document.getElementById('navbarSlot').innerHTML = renderNavbar('profile');
    wireNavbar();
    showToast('Profile updated');
  } catch (err) {
    profileError.textContent = err.message;
  } finally {
    saveProfileBtn.disabled = false;
  }
});

passwordForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  passwordError.textContent = '';

  const newPassword = document.getElementById('newPassword').value;
  const confirmPassword = document.getElementById('confirmPassword').value;
  if (newPassword !== confirmPassword) {
    passwordError.textContent = 'New passwords do not match';
    return;
  }

  savePasswordBtn.disabled = true;
  try {
    await apiRequest('/auth/password', {
      method: 'PUT',
      body: { currentPassword: document.getElementById('currentPassword').value, newPassword },
    });
    passwordForm.reset();
    showToast('Password updated');
  } catch (err) {
    passwordError.textContent = err.message;
  } finally {
    savePasswordBtn.disabled = false;
  }
});

avatarInput.addEventListener('change', async () => {
  const file = avatarInput.files[0];
  if (!file) return;

  const formData = new FormData();
  formData.append('avatar', file);

  try {
    const { user } = await apiUpload('/auth/avatar', formData);
    setSession(getToken(), user);
    renderAvatar(user);
    document.getElementById('navbarSlot').innerHTML = renderNavbar('profile');
    wireNavbar();
    showToast('Profile picture updated');
  } catch (err) {
    showToast(err.message);
  } finally {
    avatarInput.value = '';
  }
});
