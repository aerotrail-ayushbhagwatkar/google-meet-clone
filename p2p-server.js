const express = require('express');
const http = require('http');
const socketIo = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST']
    }
});

const rooms = new Map();

io.on('connection', (socket) => {
    console.log('🔌 User connected:', socket.id);

    socket.on('join-room', ({ roomId, userName }) => {
        console.log(`👤 ${userName} (${socket.id}) joining room: ${roomId}`);

        socket.join(roomId);
        socket.userName = userName || 'Anonymous';
        socket.roomId = roomId;

        if (!rooms.has(roomId)) {
            rooms.set(roomId, new Map());
        }

        // Store user with their name
        rooms.get(roomId).set(socket.id, userName);

        // Get existing users with their names
        const existingUsers = Array.from(rooms.get(roomId).entries())
            .filter(([id]) => id !== socket.id)
            .map(([socketId, userName]) => ({ socketId, userName }));

        // Send existing users to the new user
        socket.emit('existing-users', existingUsers);

        // Notify existing users about the new user
        socket.to(roomId).emit('user-joined', {
            socketId: socket.id,
            userName: socket.userName
        });

        console.log(`✅ Room ${roomId} now has ${rooms.get(roomId).size} users:`, Array.from(rooms.get(roomId).values()));
    });

    socket.on('offer', ({ offer, to }) => {
        console.log(`📤 Sending offer from ${socket.id} to ${to}`);
        io.to(to).emit('offer', {
            offer,
            from: socket.id,
            userName: socket.userName
        });
    });

    socket.on('answer', ({ answer, to }) => {
        console.log(`📥 Sending answer from ${socket.id} to ${to}`);
        io.to(to).emit('answer', {
            answer,
            from: socket.id
        });
    });

    socket.on('ice-candidate', ({ candidate, to }) => {
        io.to(to).emit('ice-candidate', {
            candidate,
            from: socket.id
        });
    });

    socket.on('chat-message', ({ roomId, message, sender }) => {
        io.to(roomId).emit('chat-message', {
            sender,
            message,
            timestamp: new Date()
        });
    });

    socket.on('disconnect', () => {
        console.log('👋 User disconnected:', socket.userName, socket.id);

        if (socket.roomId && rooms.has(socket.roomId)) {
            rooms.get(socket.roomId).delete(socket.id);

            if (rooms.get(socket.roomId).size === 0) {
                rooms.delete(socket.roomId);
                console.log(`🗑️ Room ${socket.roomId} deleted (empty)`);
            } else {
                socket.to(socket.roomId).emit('user-left', {
                    socketId: socket.id,
                    userName: socket.userName
                });
                console.log(`📢 Notified room ${socket.roomId} that ${socket.userName} left`);
            }
        }
    });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, '0.0.0.0', () => {
    console.log('🚀========================================🚀');
    console.log(`   P2P Signaling Server Started!`);
    console.log(`   Port: ${PORT}`);
    console.log(`   Ready for peer-to-peer connections!`);
    console.log('🚀========================================🚀');
});
