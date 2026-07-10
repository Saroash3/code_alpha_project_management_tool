function initials(name) {
  if (!name) return '?';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

function timeAgo(dateStr) {
  const date = new Date(dateStr);
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString();
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str ?? '';
  return div.innerHTML;
}

function avatarHtml(user, size) {
  if (!user) return '';
  const style = size ? `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.4)}px;` : '';
  if (user.avatar) {
    return `<img class="avatar avatar-img" style="${style}" src="${escapeHtml(user.avatar)}" alt="${escapeHtml(user.name)}" title="${escapeHtml(user.name)}" />`;
  }
  return `<span class="avatar" style="${style}background:${user.avatarColor || '#d4ff3f'}" title="${escapeHtml(user.name)}">${initials(user.name)}</span>`;
}

function showToast(message) {
  let stack = document.querySelector('.toast-stack');
  if (!stack) {
    stack = document.createElement('div');
    stack.className = 'toast-stack';
    document.body.appendChild(stack);
  }
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  stack.appendChild(toast);
  setTimeout(() => toast.remove(), 4500);
}

function renderNavbar(active) {
  const user = getUser();
  if (!user) return '';
  return `
    <nav class="navbar app-nav">
      <a class="brand" href="/dashboard.html"><span class="dot"></span> BoardFlow</a>
      <div class="nav-actions">
        <div class="notif-wrap">
          <button class="btn btn-ghost btn-icon" id="notifBtn" title="Notifications">
            🔔
            <span class="notif-badge hidden" id="notifBadge">0</span>
          </button>
          <div class="glass-card notif-panel hidden" id="notifPanel">
            <div class="notif-panel-head">
              <h4>Notifications</h4>
              <button id="markAllReadBtn">Mark all read</button>
            </div>
            <div id="notifList"></div>
          </div>
        </div>
        <a class="user-menu" href="/profile.html" title="${escapeHtml(user.email)}">
          ${avatarHtml(user, 30)}
          ${escapeHtml(user.name)}
        </a>
        <button class="btn btn-ghost btn-sm" id="logoutBtn">Log out</button>
      </div>
    </nav>
  `;
}

function wireNavbar() {
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      clearSession();
      if (window.pmSocket) window.pmSocket.disconnect();
      location.href = '/index.html';
    });
  }

  const notifBtn = document.getElementById('notifBtn');
  const notifPanel = document.getElementById('notifPanel');
  if (notifBtn && notifPanel) {
    notifBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      notifPanel.classList.toggle('hidden');
      if (!notifPanel.classList.contains('hidden')) {
        await loadNotifications();
      }
    });
    document.addEventListener('click', (e) => {
      if (!notifPanel.contains(e.target) && e.target !== notifBtn) {
        notifPanel.classList.add('hidden');
      }
    });
  }

  const markAllBtn = document.getElementById('markAllReadBtn');
  if (markAllBtn) {
    markAllBtn.addEventListener('click', async () => {
      await apiRequest('/notifications/read-all', { method: 'PUT' });
      await loadNotifications();
    });
  }

  refreshNotifBadge();
}

async function refreshNotifBadge() {
  try {
    const { unreadCount } = await apiRequest('/notifications');
    const badge = document.getElementById('notifBadge');
    if (!badge) return;
    if (unreadCount > 0) {
      badge.textContent = unreadCount > 9 ? '9+' : unreadCount;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  } catch {
    // ignore
  }
}

function notifTypeIcon(type) {
  switch (type) {
    case 'project-invite': return '📁';
    case 'task-assigned': return '✅';
    case 'new-comment': return '💬';
    case 'task-updated': return '🔄';
    default: return '🔔';
  }
}

async function loadNotifications() {
  const list = document.getElementById('notifList');
  if (!list) return;
  const { notifications } = await apiRequest('/notifications');

  if (!notifications.length) {
    list.innerHTML = '<div class="notif-empty">You\'re all caught up.</div>';
  } else {
    list.innerHTML = notifications
      .map(
        (n) => `
        <div class="notif-item ${n.read ? '' : 'unread'}" data-id="${n._id}" data-project="${n.project || ''}">
          ${notifTypeIcon(n.type)} ${escapeHtml(n.message)}
          <span class="n-time">${timeAgo(n.createdAt)}</span>
        </div>
      `
      )
      .join('');

    list.querySelectorAll('.notif-item').forEach((el) => {
      el.addEventListener('click', async () => {
        const id = el.dataset.id;
        const projectId = el.dataset.project;
        await apiRequest(`/notifications/${id}/read`, { method: 'PUT' });
        await refreshNotifBadge();
        if (projectId) location.href = `/board.html?id=${projectId}`;
      });
    });
  }

  await refreshNotifBadge();
}
