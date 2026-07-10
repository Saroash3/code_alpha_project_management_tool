if (!requireAuthOrRedirect()) {
  // redirected
}

document.getElementById('navbarSlot').innerHTML = renderNavbar('board');
wireNavbar();
const socket = connectSocket();

const params = new URLSearchParams(location.search);
const projectId = params.get('id');
if (!projectId) location.href = '/dashboard.html';

const COLORS = ['#d4ff3f', '#4f7cff', '#ff5b8d', '#8b5cf6', '#34d399', '#fbbf24'];
function colorFor(id) {
  let hash = 0;
  for (const ch of String(id)) hash = (hash * 31 + ch.charCodeAt(0)) % COLORS.length;
  return COLORS[hash];
}

const state = {
  project: null,
  tasks: [],
  currentTaskId: null,
};

const STATUSES = ['todo', 'in-progress', 'done'];

// ---------- DOM refs ----------
const projectNameEl = document.getElementById('projectName');
const memberAvatarsEl = document.getElementById('memberAvatars');
const addMemberBtn = document.getElementById('addMemberBtn');
const deleteProjectBtn = document.getElementById('deleteProjectBtn');
const editProjectBtn = document.getElementById('editProjectBtn');

const editProjectModalOverlay = document.getElementById('editProjectModalOverlay');
const editProjectForm = document.getElementById('editProjectForm');
const editProjectError = document.getElementById('editProjectError');
const editProjectImageInput = document.getElementById('editProjectImageInput');

const memberModalOverlay = document.getElementById('memberModalOverlay');
const memberForm = document.getElementById('memberForm');
const memberError = document.getElementById('memberError');

const taskModalOverlay = document.getElementById('taskModalOverlay');
const taskForm = document.getElementById('taskForm');
const taskError = document.getElementById('taskError');
const taskModalTitle = document.getElementById('taskModalTitle');
const taskAssigneeSelect = document.getElementById('taskAssignee');
let pendingStatus = 'todo';

const taskDetailOverlay = document.getElementById('taskDetailOverlay');
const detailTitle = document.getElementById('detailTitle');
const detailStatus = document.getElementById('detailStatus');
const detailPriority = document.getElementById('detailPriority');
const detailAssignee = document.getElementById('detailAssignee');
const detailDueDate = document.getElementById('detailDueDate');
const detailDescription = document.getElementById('detailDescription');
const commentList = document.getElementById('commentList');
const commentForm = document.getElementById('commentForm');
const commentText = document.getElementById('commentText');
const deleteTaskBtn = document.getElementById('deleteTaskBtn');
const saveDetailBtn = document.getElementById('saveDetailBtn');

// ---------- Modal helpers ----------
document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.getElementById(btn.dataset.close).classList.add('hidden');
  });
});
document.querySelectorAll('.modal-overlay').forEach((overlay) => {
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.classList.add('hidden');
  });
});

// ---------- Project loading ----------
async function loadProject() {
  try {
    const { project } = await apiRequest(`/projects/${projectId}`);
    state.project = project;
    renderProjectHead();
    populateAssigneeOptions();
    socket && socket.emit('project:join', projectId);
  } catch (err) {
    projectNameEl.textContent = 'Project not found';
    showToast(err.message);
  }
}

function renderProjectHead() {
  const { project } = state;
  projectNameEl.textContent = project.name;

  const members = [project.owner, ...project.members];
  memberAvatarsEl.innerHTML = members
    .map((m) => avatarHtml({ ...m, avatarColor: m.avatarColor || colorFor(m._id || m.id) }, 30))
    .join('');

  const user = getUser();
  const isOwner = project.owner._id === user.id;
  addMemberBtn.classList.toggle('hidden', !isOwner);
  editProjectBtn.classList.toggle('hidden', !isOwner);
  deleteProjectBtn.classList.toggle('hidden', !isOwner);
}

function populateAssigneeOptions() {
  const { project } = state;
  const members = [project.owner, ...project.members];
  const optionsHtml = `<option value="">Unassigned</option>` +
    members.map((m) => `<option value="${m._id}">${escapeHtml(m.name)}</option>`).join('');
  taskAssigneeSelect.innerHTML = optionsHtml;
  detailAssignee.innerHTML = optionsHtml;
}

// ---------- Member management ----------
addMemberBtn.addEventListener('click', () => {
  memberError.textContent = '';
  memberForm.reset();
  memberModalOverlay.classList.remove('hidden');
});

memberForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  memberError.textContent = '';
  try {
    const email = document.getElementById('memberEmail').value.trim();
    const { project } = await apiRequest(`/projects/${projectId}/members`, { method: 'POST', body: { email } });
    state.project = { ...state.project, members: project.members };
    renderProjectHead();
    populateAssigneeOptions();
    memberModalOverlay.classList.add('hidden');
    showToast('Member added');
  } catch (err) {
    memberError.textContent = err.message;
  }
});

editProjectBtn.addEventListener('click', () => {
  editProjectError.textContent = '';
  editProjectForm.reset();
  document.getElementById('editProjectName').value = state.project.name;
  document.getElementById('editProjectDescription').value = state.project.description || '';
  editProjectModalOverlay.classList.remove('hidden');
});

editProjectForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  editProjectError.textContent = '';
  try {
    const name = document.getElementById('editProjectName').value.trim();
    const description = document.getElementById('editProjectDescription').value.trim();
    const { project } = await apiRequest(`/projects/${projectId}`, { method: 'PUT', body: { name, description } });

    const imageFile = editProjectImageInput.files[0];
    if (imageFile) {
      const formData = new FormData();
      formData.append('image', imageFile);
      await apiUpload(`/projects/${projectId}/image`, formData);
    }

    state.project = { ...state.project, name: project.name, description: project.description };
    renderProjectHead();
    editProjectModalOverlay.classList.add('hidden');
    showToast('Project updated');
  } catch (err) {
    editProjectError.textContent = err.message;
  }
});

deleteProjectBtn.addEventListener('click', async () => {
  if (!confirm('Delete this project and all of its tasks? This cannot be undone.')) return;
  try {
    await apiRequest(`/projects/${projectId}`, { method: 'DELETE' });
    location.href = '/dashboard.html';
  } catch (err) {
    showToast(err.message);
  }
});

// ---------- Task rendering ----------
function priorityLabel(p) {
  return p.charAt(0).toUpperCase() + p.slice(1);
}

function renderTaskCard(task) {
  const assigneeChip = task.assignee
    ? avatarHtml({ ...task.assignee, avatarColor: task.assignee.avatarColor || colorFor(task.assignee._id) }, 24)
    : '<span></span>';

  return `
    <div class="task-card" draggable="true" data-id="${task._id}">
      <div class="priority-row">
        <span class="priority-pill priority-${task.priority}">${priorityLabel(task.priority)}</span>
        ${assigneeChip}
      </div>
      <h4>${escapeHtml(task.title)}</h4>
      ${task.description ? `<p class="task-desc">${escapeHtml(task.description)}</p>` : ''}
      <div class="foot-row">
        <span class="due-chip">${task.dueDate ? '📅 ' + formatDate(task.dueDate) : ''}</span>
      </div>
    </div>
  `;
}

function renderColumns() {
  STATUSES.forEach((status) => {
    const tasksForStatus = state.tasks
      .filter((t) => t.status === status)
      .sort((a, b) => a.position - b.position);
    document.getElementById(`list-${status}`).innerHTML = tasksForStatus.map(renderTaskCard).join('');
    document.getElementById(`count-${status}`).textContent = tasksForStatus.length;
  });
  wireTaskCards();
}

function wireTaskCards() {
  document.querySelectorAll('.task-card').forEach((card) => {
    card.addEventListener('click', () => openTaskDetail(card.dataset.id));
    card.addEventListener('dragstart', (e) => {
      card.classList.add('dragging');
      e.dataTransfer.setData('text/plain', card.dataset.id);
    });
    card.addEventListener('dragend', () => card.classList.remove('dragging'));
  });
}

document.querySelectorAll('.column').forEach((column) => {
  column.addEventListener('dragover', (e) => {
    e.preventDefault();
    column.classList.add('drag-over');
  });
  column.addEventListener('dragleave', () => column.classList.remove('drag-over'));
  column.addEventListener('drop', async (e) => {
    e.preventDefault();
    column.classList.remove('drag-over');
    const taskId = e.dataTransfer.getData('text/plain');
    const newStatus = column.dataset.status;
    const task = state.tasks.find((t) => t._id === taskId);
    if (!task || task.status === newStatus) return;

    try {
      const { task: updated } = await apiRequest(`/tasks/${taskId}`, { method: 'PUT', body: { status: newStatus } });
      upsertTask(updated);
    } catch (err) {
      showToast(err.message);
    }
  });
});

async function loadTasks() {
  try {
    const { tasks } = await apiRequest(`/projects/${projectId}/tasks`);
    state.tasks = tasks;
    renderColumns();
  } catch (err) {
    showToast(err.message);
  }
}

function upsertTask(task) {
  const idx = state.tasks.findIndex((t) => t._id === task._id);
  if (idx >= 0) state.tasks[idx] = task;
  else state.tasks.push(task);
  renderColumns();
}

function removeTask(taskId) {
  state.tasks = state.tasks.filter((t) => t._id !== taskId);
  renderColumns();
}

// ---------- Create task ----------
document.querySelectorAll('.add-task-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    pendingStatus = btn.dataset.status;
    taskError.textContent = '';
    taskModalTitle.textContent = 'New task';
    taskForm.reset();
    taskModalOverlay.classList.remove('hidden');
  });
});

taskForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  taskError.textContent = '';
  try {
    const title = document.getElementById('taskTitle').value.trim();
    const description = document.getElementById('taskDescription').value.trim();
    const assignee = taskAssigneeSelect.value || null;
    const priority = document.getElementById('taskPriority').value;
    const dueDate = document.getElementById('taskDueDate').value || null;

    const { task } = await apiRequest(`/projects/${projectId}/tasks`, {
      method: 'POST',
      body: { title, description, assignee, priority, dueDate, status: pendingStatus },
    });
    task.status = pendingStatus;
    upsertTask(task);
    taskModalOverlay.classList.add('hidden');
  } catch (err) {
    taskError.textContent = err.message;
  }
});

// ---------- Task detail ----------
async function openTaskDetail(taskId) {
  const task = state.tasks.find((t) => t._id === taskId);
  if (!task) return;
  state.currentTaskId = taskId;

  detailTitle.textContent = task.title;
  detailStatus.value = task.status;
  detailPriority.value = task.priority;
  detailAssignee.value = task.assignee ? task.assignee._id : '';
  detailDueDate.value = task.dueDate ? task.dueDate.substring(0, 10) : '';
  detailDescription.value = task.description || '';

  commentList.innerHTML = '<div class="center-loading"><div class="spinner"></div></div>';
  taskDetailOverlay.classList.remove('hidden');

  try {
    const { comments } = await apiRequest(`/tasks/${taskId}/comments`);
    renderComments(comments);
  } catch (err) {
    commentList.innerHTML = `<p class="error-text">${escapeHtml(err.message)}</p>`;
  }
}

function renderComments(comments) {
  if (!comments.length) {
    commentList.innerHTML = '<p style="color:var(--text-muted);font-size:13px;">No comments yet.</p>';
    return;
  }
  commentList.innerHTML = comments
    .map(
      (c) => `
      <div class="comment-item">
        ${avatarHtml({ ...c.author, avatarColor: c.author.avatarColor || colorFor(c.author._id) }, 34)}
        <div class="comment-body">
          <div class="c-head">
            <span class="c-name">${escapeHtml(c.author.name)}</span>
            <span class="c-time">${timeAgo(c.createdAt)}</span>
          </div>
          <div class="c-text">${escapeHtml(c.text)}</div>
        </div>
      </div>
    `
    )
    .join('');
  commentList.scrollTop = commentList.scrollHeight;
}

commentForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = commentText.value.trim();
  if (!text) return;
  try {
    await apiRequest(`/tasks/${state.currentTaskId}/comments`, { method: 'POST', body: { text } });
    commentText.value = '';
    const { comments } = await apiRequest(`/tasks/${state.currentTaskId}/comments`);
    renderComments(comments);
  } catch (err) {
    showToast(err.message);
  }
});

saveDetailBtn.addEventListener('click', async () => {
  try {
    const body = {
      status: detailStatus.value,
      priority: detailPriority.value,
      assignee: detailAssignee.value || null,
      dueDate: detailDueDate.value || null,
      description: detailDescription.value.trim(),
    };
    const { task } = await apiRequest(`/tasks/${state.currentTaskId}`, { method: 'PUT', body });
    upsertTask(task);
    taskDetailOverlay.classList.add('hidden');
    showToast('Task updated');
  } catch (err) {
    showToast(err.message);
  }
});

deleteTaskBtn.addEventListener('click', async () => {
  if (!confirm('Delete this task?')) return;
  try {
    await apiRequest(`/tasks/${state.currentTaskId}`, { method: 'DELETE' });
    removeTask(state.currentTaskId);
    taskDetailOverlay.classList.add('hidden');
  } catch (err) {
    showToast(err.message);
  }
});

// ---------- Socket real-time events ----------
if (socket) {
  socket.on('task:created', ({ task }) => upsertTask(task));
  socket.on('task:updated', ({ task }) => upsertTask(task));
  socket.on('task:deleted', ({ taskId }) => removeTask(taskId));
  socket.on('comment:created', ({ comment, taskId }) => {
    if (taskId === state.currentTaskId && !taskDetailOverlay.classList.contains('hidden')) {
      apiRequest(`/tasks/${taskId}/comments`).then(({ comments }) => renderComments(comments));
    }
  });
  socket.on('project:memberAdded', () => loadProject());
  socket.on('project:memberRemoved', () => loadProject());
  socket.on('project:deleted', () => {
    showToast('This project was deleted');
    location.href = '/dashboard.html';
  });
}

// ---------- Init ----------
(async function init() {
  await loadProject();
  await loadTasks();
})();
