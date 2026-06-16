if (!requireAuthOrRedirect()) {
  // redirected
}

document.getElementById('navbarSlot').innerHTML = renderNavbar('dashboard');
wireNavbar();
connectSocket();

const COLORS = ['#d4ff3f', '#4f7cff', '#ff5b8d', '#8b5cf6', '#34d399', '#fbbf24'];
function colorFor(id) {
  let hash = 0;
  for (const ch of String(id)) hash = (hash * 31 + ch.charCodeAt(0)) % COLORS.length;
  return COLORS[hash];
}

const projectsGrid = document.getElementById('projectsGrid');
const newProjectBtn = document.getElementById('newProjectBtn');
const projectModalOverlay = document.getElementById('projectModalOverlay');
const closeProjectModal = document.getElementById('closeProjectModal');
const cancelProjectBtn = document.getElementById('cancelProjectBtn');
const projectForm = document.getElementById('projectForm');
const projectError = document.getElementById('projectError');
const saveProjectBtn = document.getElementById('saveProjectBtn');

function openProjectModal() {
  projectError.textContent = '';
  projectForm.reset();
  projectModalOverlay.classList.remove('hidden');
}
function closeModal() {
  projectModalOverlay.classList.add('hidden');
}

newProjectBtn.addEventListener('click', openProjectModal);
closeProjectModal.addEventListener('click', closeModal);
cancelProjectBtn.addEventListener('click', closeModal);
projectModalOverlay.addEventListener('click', (e) => {
  if (e.target === projectModalOverlay) closeModal();
});

projectForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  projectError.textContent = '';
  saveProjectBtn.disabled = true;
  try {
    const name = document.getElementById('projectName').value.trim();
    const description = document.getElementById('projectDescription').value.trim();
    await apiRequest('/projects', { method: 'POST', body: { name, description } });
    closeModal();
    await loadProjects();
  } catch (err) {
    projectError.textContent = err.message;
  } finally {
    saveProjectBtn.disabled = false;
  }
});

function renderProjectCard(project) {
  const user = getUser();
  const isOwner = project.owner._id === user.id || project.owner.id === user.id;
  const members = [project.owner, ...project.members];
  const avatars = members
    .slice(0, 4)
    .map(
      (m) =>
        `<span class="avatar" style="background:${m.avatarColor || colorFor(m._id || m.id)}" title="${escapeHtml(m.name)}">${initials(m.name)}</span>`
    )
    .join('');

  return `
    <div class="glass-card project-card" data-id="${project._id}">
      <span class="glow"></span>
      <div class="meta-row">
        <span class="tag">${isOwner ? 'Owner' : 'Member'}</span>
      </div>
      <h3>${escapeHtml(project.name)}</h3>
      <p>${escapeHtml(project.description) || 'No description yet.'}</p>
      <div class="meta-row">
        <div class="avatar-stack">${avatars}</div>
        <span class="due-chip">Updated ${timeAgo(project.updatedAt)}</span>
      </div>
    </div>
  `;
}

async function loadProjects() {
  try {
    const { projects } = await apiRequest('/projects');
    if (!projects.length) {
      projectsGrid.innerHTML = `
        <div class="empty-state">
          <h3>No projects yet</h3>
          <p>Create your first project to start organizing tasks with your team.</p>
        </div>
      `;
      return;
    }

    projectsGrid.innerHTML = projects.map(renderProjectCard).join('');
    projectsGrid.querySelectorAll('.project-card').forEach((card) => {
      card.addEventListener('click', () => {
        location.href = `/board.html?id=${card.dataset.id}`;
      });
    });
  } catch (err) {
    projectsGrid.innerHTML = `<div class="empty-state"><h3>Couldn't load projects</h3><p>${escapeHtml(err.message)}</p></div>`;
  }
}

loadProjects();
