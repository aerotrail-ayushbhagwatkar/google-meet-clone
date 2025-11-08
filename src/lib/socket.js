import { Server } from 'socket.io'

let io

export function getIO(server) {
    if (!io) {
        io = new Server(server, {
            cors: {
                origin: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
                methods: ['GET', 'POST'],
            },
        })

        io.on('connection', (socket) => {
            console.log('✅ User connected:', socket.id)

            // Join meeting room
            socket.on('join-meeting', (meetingId) => {
                socket.join(meetingId)
                socket.to(meetingId).emit('user-joined', socket.id)
                console.log(`User ${socket.id} joined meeting ${meetingId}`)
            })

            // WebRTC signaling
            socket.on('offer', ({ offer, to }) => {
                socket.to(to).emit('offer', { offer, from: socket.id })
            })

            socket.on('answer', ({ answer, to }) => {
                socket.to(to).emit('answer', { answer, from: socket.id })
            })

            socket.on('ice-candidate', ({ candidate, to }) => {
                socket.to(to).emit('ice-candidate', { candidate, from: socket.id })
            })

            // Chat messages
            socket.on('send-message', ({ meetingId, sender, message }) => {
                io.to(meetingId).emit('receive-message', { sender, message, timestamp: new Date() })
            })

            // Leave meeting
            socket.on('leave-meeting', (meetingId) => {
                socket.to(meetingId).emit('user-left', socket.id)
                socket.leave(meetingId)
                console.log(`User ${socket.id} left meeting ${meetingId}`)
            })

            socket.on('disconnect', () => {
                console.log('❌ User disconnected:', socket.id)
            })
        })
    }

    return io
}

export default io
