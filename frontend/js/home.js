if (getToken()) location.href = '/dashboard.html';

const navToggle = document.getElementById('navToggle');
const marketingLinks = document.getElementById('marketingLinks');

if (navToggle && marketingLinks) {
  navToggle.addEventListener('click', () => {
    marketingLinks.classList.toggle('open');
  });

  marketingLinks.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => marketingLinks.classList.remove('open'));
  });
}
