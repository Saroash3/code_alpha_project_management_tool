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
const projectModalTitle = document.getElementById('projectModalTitle');
const closeProjectModal = document.getElementById('closeProjectModal');
const cancelProjectBtn = document.getElementById('cancelProjectBtn');
const projectForm = document.getElementById('projectForm');
const projectError = document.getElementById('projectError');
const saveProjectBtn = document.getElementById('saveProjectBtn');
const projectImageInput = document.getElementById('projectImageInput');
const statsRow = document.getElementById('statsRow');
const activityFeed = document.getElementById('activityFeed');

let editingProjectId = null;

function openProjectModal(project) {
  projectError.textContent = '';
  projectForm.reset();
  editingProjectId = project ? project._id : null;
  projectModalTitle.textContent = project ? 'Edit project' : 'New project';
  saveProjectBtn.textContent = project ? 'Save changes' : 'Create project';
  if (project) {
    document.getElementById('projectName').value = project.name;
    document.getElementById('projectDescription').value = project.description || '';
  }
  projectModalOverlay.classList.remove('hidden');
}
function closeModal() {
  projectModalOverlay.classList.add('hidden');
}

newProjectBtn.addEventListener('click', () => openProjectModal(null));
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

    let projectId = editingProjectId;
    if (editingProjectId) {
      await apiRequest(`/projects/${editingProjectId}`, { method: 'PUT', body: { name, description } });
    } else {
      const { project } = await apiRequest('/projects', { method: 'POST', body: { name, description } });
      projectId = project._id;
    }

    const imageFile = projectImageInput.files[0];
    if (imageFile && projectId) {
      const formData = new FormData();
      formData.append('image', imageFile);
      await apiUpload(`/projects/${projectId}/image`, formData);
    }

    closeModal();
    await Promise.all([loadProjects(), loadStats(), loadActivity()]);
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
    .map((m) => avatarHtml({ ...m, avatarColor: m.avatarColor || colorFor(m._id || m.id) }, 30))
    .join('');
  const cover = project.image ? `<div class="card-cover" style="background-image:url('${escapeHtml(project.image)}')"></div>` : '';

  return `
    <div class="glass-card project-card" data-id="${project._id}">
      ${cover}
      <span class="glow"></span>
      <div class="meta-row">
        <span class="tag">${isOwner ? 'Owner' : 'Member'}</span>
        ${isOwner ? '<button class="btn btn-ghost btn-icon-sm edit-project-btn" title="Edit project">✎</button>' : ''}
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

let currentProjects = [];

async function loadProjects() {
  try {
    const { projects } = await apiRequest('/projects');
    currentProjects = projects;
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
      const editBtn = card.querySelector('.edit-project-btn');
      if (editBtn) {
        editBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const project = currentProjects.find((p) => p._id === card.dataset.id);
          if (project) openProjectModal(project);
        });
      }
    });
  } catch (err) {
    projectsGrid.innerHTML = `<div class="empty-state"><h3>Couldn't load projects</h3><p>${escapeHtml(err.message)}</p></div>`;
  }
}

function statBadge(value, label) {
  return `<div class="glass-card stat-badge"><strong>${value}</strong><span>${label}</span></div>`;
}

async function loadStats() {
  try {
    const stats = await apiRequest('/dashboard/stats');
    statsRow.innerHTML = [
      statBadge(stats.totalProjects, 'Projects'),
      statBadge(stats.totalTasks, 'Total tasks'),
      statBadge(stats.tasksByStatus.done || 0, 'Completed'),
      statBadge(stats.overdueTasks, 'Overdue'),
      statBadge(stats.completedThisWeek, 'Done this week'),
    ].join('');
  } catch (err) {
    statsRow.innerHTML = '';
  }
}

function activityIcon(type) {
  switch (type) {
    case 'project': return '📁';
    case 'task': return '✅';
    case 'comment': return '💬';
    default: return '🔔';
  }
}

async function loadActivity() {
  try {
    const { activity } = await apiRequest('/dashboard/activity');
    if (!activity.length) {
      activityFeed.innerHTML = '<div class="notif-empty">Nothing here yet.</div>';
      return;
    }
    activityFeed.innerHTML = activity
      .map(
        (a) => `
        <div class="activity-item" data-project="${a.projectId || ''}">
          <span>${activityIcon(a.type)}</span>
          <div>
            <p>${escapeHtml(a.message)}</p>
            <span class="n-time">${timeAgo(a.at)}</span>
          </div>
        </div>
      `
      )
      .join('');
    activityFeed.querySelectorAll('.activity-item').forEach((item) => {
      item.addEventListener('click', () => {
        if (item.dataset.project) location.href = `/board.html?id=${item.dataset.project}`;
      });
    });
  } catch (err) {
    activityFeed.innerHTML = '';
  }
}

loadProjects();
loadStats();
loadActivity();
