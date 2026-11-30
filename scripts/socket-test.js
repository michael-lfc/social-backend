// Usage (Git Bash):
//   TOKEN="your_access_token" node scripts/socket-test.js
const { io } = require('socket.io-client');

const token = process.env.TOKEN;
if (!token) {
  console.error('Set TOKEN first. Example: TOKEN="eyJ..." node scripts/socket-test.js');
  process.exit(1);
}

const socket = io('http://localhost:3000/notifications', {
  auth: { token },
});

socket.on('connect', () =>
  console.log('Connected. Waiting for notifications...'),
);
socket.on('notification', (n) =>
  console.log('NEW NOTIFICATION:', JSON.stringify(n, null, 2)),
);
socket.on('error', (e) => console.error('Error:', e));
socket.on('connect_error', (e) => console.error('Connection error:', e.message));
socket.on('disconnect', (reason) => console.log('Disconnected:', reason));