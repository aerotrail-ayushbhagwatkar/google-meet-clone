const { createServer } = require('http')
const { parse } = require('url')
const next = require('next')
const { Server } = require('socket.io')

const dev = process.env.NODE_ENV !== 'production'
const hostname = process.env.NODE_ENV === 'production' ? '0.0.0.0' : 'localhost'
const port = process.env.PORT || 3000

const app = next({ dev, hostname, port })
const handle = app.getRequestHandler()

const meetings = {}

app.prepare().then(() => {
    const httpServer = createServer(async (req, res) => {
        try {
            const parsedUrl = parse(req.url, true)
            await handle(req, res, parsedUrl)
        } catch (err) {
            console.error('Error occurred handling', req.url, err)
            res.statusCode = 500
            res.end('internal server error')
        }
    })

    const io = new Server(httpServer, {
        cors: {
            origin: '*',
            methods: ['GET', 'POST']
        },
        path: '/socket.io/',
        transports: ['websocket', 'polling']
    })

    io.on('connection', (socket) => {
        console.log('✅ User connected:', socket.id)

        socket.on('join-meeting', ({ meetingId }) => {
            console.log(`📞 User ${socket.id} joining meeting: ${meetingId}`)

            // Check if user is already in this meeting
            if (meetings[meetingId] && meetings[meetingId].includes(socket.id)) {
                console.log(`⚠️ User ${socket.id} already in meeting ${meetingId}`)
                return
            }

            socket.join(meetingId)

            if (!meetings[meetingId]) {
                meetings[meetingId] = []
            }

            // Get other users in the meeting
            const otherUsers = meetings[meetingId].filter(id => id !== socket.id)

            // Add current user to meeting
            meetings[meetingId].push(socket.id)

            // Tell the new user about all other users
            socket.emit('all-users', otherUsers)

            // Tell all other users about the new user
            socket.to(meetingId).emit('user-joined', socket.id)

            console.log(`👥 Meeting ${meetingId} now has ${meetings[meetingId].length} users`)
        })

        socket.on('sending-signal', ({ userToSignal, callerID, signal }) => {
            console.log(`📡 Signal from ${callerID} to ${userToSignal}`)
            io.to(userToSignal).emit('user-joined-signal', { signal, callerID })
        })

        socket.on('returning-signal', ({ callerID, signal }) => {
            console.log(`📡 Return signal to ${callerID}`)
            io.to(callerID).emit('receiving-returned-signal', { signal, id: socket.id })
        })

        socket.on('send-message', ({ meetingId, message }) => {
            console.log(`💬 Message in ${meetingId}:`, message)
            socket.to(meetingId).emit('receive-message', message)
        })

        socket.on('leave-meeting', ({ meetingId }) => {
            handleUserLeave(socket, meetingId)
        })

        socket.on('disconnect', () => {
            console.log('❌ User disconnected:', socket.id)

            // Remove user from all meetings
            Object.keys(meetings).forEach(meetingId => {
                handleUserLeave(socket, meetingId)
            })
        })

        function handleUserLeave(socket, meetingId) {
            if (meetings[meetingId]) {
                meetings[meetingId] = meetings[meetingId].filter(id => id !== socket.id)

                if (meetings[meetingId].length === 0) {
                    delete meetings[meetingId]
                    console.log(`🗑️ Meeting ${meetingId} removed (empty)`)
                } else {
                    console.log(`👋 User left meeting ${meetingId}, ${meetings[meetingId].length} users remaining`)
                }

                socket.to(meetingId).emit('user-left', socket.id)
                socket.leave(meetingId)
            }
        }
    })

    httpServer
        .once('error', (err) => {
            console.error(err)
            process.exit(1)
        })
        .listen(port, () => {
            console.log(`> Ready on http://${hostname}:${port}`)
            console.log('> Socket.io server is running')
        })
})
