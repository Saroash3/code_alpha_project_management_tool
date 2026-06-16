function connectSocket() {
  const token = getToken();
  if (!token) return null;
  if (window.pmSocket && window.pmSocket.connected) return window.pmSocket;

  const socket = io({ auth: { token } });
  window.pmSocket = socket;

  socket.on('notification:new', (notification) => {
    showToast(notification.message);
    refreshNotifBadge();
    const panel = document.getElementById('notifPanel');
    if (panel && !panel.classList.contains('hidden')) {
      loadNotifications();
    }
  });

  return socket;
}
