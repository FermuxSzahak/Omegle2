const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.get('/', (req, res) => {
  res.send('Omegle2 Backend Sunucusu Aktif!');
});

let waitingUser = null;

io.on('connection', (socket) => {
  socket.on('find-pair', () => {
    if (waitingUser && waitingUser.id !== socket.id) {
      const pairSocket = waitingUser;
      waitingUser = null;

      socket.emit('matched', { targetId: pairSocket.id, createOffer: true });
      pairSocket.emit('matched', { targetId: socket.id, createOffer: false });
    } else {
      waitingUser = socket;
    }
  });

  socket.on('signal', (data) => {
    io.to(data.targetId).emit('signal', {
      senderId: socket.id,
      signal: data.signal
    });
  });

  socket.on('skip', () => {
    if (waitingUser && waitingUser.id === socket.id) {
      waitingUser = null;
    }
  });

  socket.on('disconnect', () => {
    if (waitingUser && waitingUser.id === socket.id) {
      waitingUser = null;
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Sunucu ${PORT} portunda yayında.`);
});
