import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Serve static build files if dist exists
app.use(express.static(path.join(__dirname, 'dist')));

// Server Healthcheck Route
app.get('/', (req, res) => {
  res.send('🚀 2-Player FPS Socket.io Server is Live & Healthy!');
});

// 2-Player Multiplayer Room Matchmaking State
const rooms = new Map();
let waitingRoomId = null;

function generateRoomId() {
  return 'ROOM_' + Math.floor(1000 + Math.random() * 9000);
}

io.on('connection', (socket) => {
  console.log(`[Socket.io] Player Connected: ${socket.id}`);

  // 1. Automatic 2-Player Matchmaking
  socket.on('find-match', () => {
    let roomId = waitingRoomId;

    if (roomId && rooms.has(roomId) && rooms.get(roomId).players.length === 1) {
      // Join existing waiting room
      const room = rooms.get(roomId);
      socket.join(roomId);

      const p2 = {
        id: socket.id,
        role: 'P2',
        roomId,
        transform: { x: 0, y: 1.7, z: -28, rotY: Math.PI }
      };

      room.players.push(p2);
      socket.userData = { roomId, role: 'P2' };
      waitingRoomId = null; // Room is full now

      console.log(`[Matchmaking] Player 2 (${socket.id}) joined ${roomId}. Starting Game!`);

      // Send Game Start event to both P1 and P2
      io.to(roomId).emit('game-start', {
        roomId,
        p1: room.players[0],
        p2: room.players[1]
      });
    } else {
      // Create new 2-player room
      roomId = generateRoomId();
      socket.join(roomId);

      const p1 = {
        id: socket.id,
        role: 'P1',
        roomId,
        transform: { x: 0, y: 1.7, z: 28, rotY: 0 }
      };

      rooms.set(roomId, {
        id: roomId,
        players: [p1],
        state: 'waiting'
      });

      socket.userData = { roomId, role: 'P1' };
      waitingRoomId = roomId;

      console.log(`[Matchmaking] Player 1 (${socket.id}) created ${roomId}. Waiting for Player 2...`);

      socket.emit('room-waiting', { roomId, role: 'P1' });
    }
  });

  // 2. Create Custom Private Room
  socket.on('create-custom-room', () => {
    const roomId = generateRoomId();
    socket.join(roomId);

    const p1 = {
      id: socket.id,
      role: 'P1',
      roomId,
      transform: { x: 0, y: 1.7, z: 28, rotY: 0 }
    };

    rooms.set(roomId, {
      id: roomId,
      players: [p1],
      state: 'waiting'
    });

    socket.userData = { roomId, role: 'P1' };
    socket.emit('room-waiting', { roomId, role: 'P1' });
  });

  // 3. Join Custom Private Room Code
  socket.on('join-custom-room', (roomId) => {
    const room = rooms.get(roomId);
    if (!room) {
      socket.emit('room-error', '방을 찾을 수 없습니다.');
      return;
    }
    if (room.players.length >= 2) {
      socket.emit('room-error', '방이 이미 가득 찼습니다 (최대 2명).');
      return;
    }

    socket.join(roomId);
    const p2 = {
      id: socket.id,
      role: 'P2',
      roomId,
      transform: { x: 0, y: 1.7, z: -28, rotY: Math.PI }
    };

    room.players.push(p2);
    socket.userData = { roomId, role: 'P2' };

    io.to(roomId).emit('game-start', {
      roomId,
      p1: room.players[0],
      p2: room.players[1]
    });
  });

  // 4. Real-time Player Transform Sync (Position & Rotation)
  socket.on('player-transform', (data) => {
    if (!socket.userData || !socket.userData.roomId) return;
    const { roomId } = socket.userData;
    socket.to(roomId).emit('peer-transform', {
      id: socket.id,
      role: socket.userData.role,
      ...data
    });
  });

  // 5. Real-time Weapon Fire Sync
  socket.on('player-shoot', (data) => {
    if (!socket.userData || !socket.userData.roomId) return;
    socket.to(socket.userData.roomId).emit('peer-shoot', {
      id: socket.id,
      ...data
    });
  });

  // 6. Real-time Hit & Damage Sync
  socket.on('player-hit', (data) => {
    if (!socket.userData || !socket.userData.roomId) return;
    socket.to(socket.userData.roomId).emit('peer-hit', {
      id: socket.id,
      damage: data.damage,
      part: data.part
    });
  });

  // 7. Player Disconnect Handling
  socket.on('disconnect', () => {
    console.log(`[Socket.io] Player Disconnected: ${socket.id}`);
    if (socket.userData && socket.userData.roomId) {
      const { roomId } = socket.userData;
      if (waitingRoomId === roomId) waitingRoomId = null;

      const room = rooms.get(roomId);
      if (room) {
        socket.to(roomId).emit('peer-left', { id: socket.id });
        rooms.delete(roomId);
      }
    }
  });
});

const PORT = process.env.PORT || 3005;
httpServer.listen(PORT, () => {
  console.log(`=================================================`);
  console.log(`🚀 2-Player FPS Multiplayer Server Running on port ${PORT}`);
  console.log(`=================================================`);
});
