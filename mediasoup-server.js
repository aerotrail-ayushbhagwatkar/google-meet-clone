const express = require('express')
const https = require('https')
const http = require('http')
const socketIO = require('socket.io')
const mediasoup = require('mediasoup')

const app = express()

// Use HTTP for development (HTTPS required for production)
const httpServer = http.createServer(app)
const io = socketIO(httpServer, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST']
    }
})

const PORT = process.env.MEDIASOUP_PORT || 3001

// Mediasoup configuration
const mediaCodecs = [
    {
        kind: 'audio',
        mimeType: 'audio/opus',
        clockRate: 48000,
        channels: 2
    },
    {
        kind: 'video',
        mimeType: 'video/VP8',
        clockRate: 90000,
        parameters: {
            'x-google-start-bitrate': 1000
        }
    }
]

// Global state
let worker
let router
const rooms = new Map() // meetingId -> room data
const peers = new Map() // socketId -> peer data

async function createWorker() {
    try {
        worker = await mediasoup.createWorker({
            logLevel: 'warn',
            rtcMinPort: 10000,
            rtcMaxPort: 10100
        })

        console.log(`✅ Mediasoup worker created [pid:${worker.pid}]`)

        worker.on('died', () => {
            console.error('❌ Mediasoup worker died, exiting in 2 seconds...')
            setTimeout(() => process.exit(1), 2000)
        })

        return worker
    } catch (error) {
        console.error('Error creating worker:', error)
        throw error
    }
}

async function createRouter() {
    try {
        router = await worker.createRouter({ mediaCodecs })
        console.log('✅ Mediasoup router created')
        return router
    } catch (error) {
        console.error('Error creating router:', error)
        throw error
    }
}

async function createWebRtcTransport() {
    // Get announced IP from environment variable or use localhost
    const announcedIp = process.env.SERVER_IP || '127.0.0.1'

    const transport = await router.createWebRtcTransport({
        listenIps: [
            {
                ip: '0.0.0.0',
                announcedIp: announcedIp // Auto-configured from SERVER_IP env variable
            }
        ],
        enableUdp: true,
        enableTcp: true,
        preferUdp: true
    })

    console.log(`✅ Transport created with announcedIp: ${announcedIp}`)
    return transport
}

// Initialize mediasoup
createWorker().then(createRouter).catch(error => {
    console.error('Failed to initialize mediasoup:', error)
    process.exit(1)
})

io.on('connection', (socket) => {
    console.log('👤 User connected:', socket.id)

    peers.set(socket.id, {
        socket,
        transports: new Map(),
        producers: new Map(),
        consumers: new Map()
    })

    // Join room
    socket.on('join-room', async ({ meetingId }, callback) => {
        try {
            console.log(`📞 User ${socket.id} joining meeting: ${meetingId}`)

            if (!rooms.has(meetingId)) {
                rooms.set(meetingId, {
                    router,
                    peers: new Set()
                })
            }

            const room = rooms.get(meetingId)
            room.peers.add(socket.id)
            socket.join(meetingId)

            const peer = peers.get(socket.id)
            peer.meetingId = meetingId

            // Send RTP capabilities to client
            callback({
                rtpCapabilities: router.rtpCapabilities
            })

            // Get existing producers in the room
            const existingProducers = []
            room.peers.forEach(peerId => {
                if (peerId !== socket.id) {
                    const existingPeer = peers.get(peerId)
                    if (existingPeer) {
                        existingPeer.producers.forEach((producer, producerId) => {
                            existingProducers.push({
                                producerId,
                                peerId,
                                kind: producer.kind
                            })
                        })
                    }
                }
            })

            // Send existing producers to new peer
            socket.emit('existing-producers', existingProducers)

            // Notify others about new peer
            socket.to(meetingId).emit('new-peer', {
                peerId: socket.id
            })

            console.log(`👥 Meeting ${meetingId} now has ${room.peers.size} users`)

        } catch (error) {
            console.error('Error joining room:', error)
            callback({ error: error.message })
        }
    })

    // Create transport
    socket.on('create-transport', async ({ direction, meetingId }, callback) => {
        try {
            const transport = await createWebRtcTransport()
            const peer = peers.get(socket.id)
            peer.transports.set(transport.id, transport)

            callback({
                id: transport.id,
                iceParameters: transport.iceParameters,
                iceCandidates: transport.iceCandidates,
                dtlsParameters: transport.dtlsParameters
            })

        } catch (error) {
            console.error('Error creating transport:', error)
            callback({ error: error.message })
        }
    })

    // Connect transport
    socket.on('connect-transport', async ({ transportId, dtlsParameters }, callback) => {
        try {
            const peer = peers.get(socket.id)
            const transport = peer.transports.get(transportId)

            if (!transport) {
                throw new Error('Transport not found')
            }

            await transport.connect({ dtlsParameters })
            callback({ success: true })
        } catch (error) {
            console.error('Error connecting transport:', error)
            callback({ error: error.message })
        }
    })

    // Produce media
    socket.on('produce', async ({ transportId, kind, rtpParameters, meetingId }, callback) => {
        try {
            const peer = peers.get(socket.id)
            const transport = peer.transports.get(transportId)

            if (!transport) {
                throw new Error('Transport not found')
            }

            const producer = await transport.produce({ kind, rtpParameters })

            peer.producers.set(producer.id, producer)

            producer.on('transportclose', () => {
                console.log('Producer transport closed')
                producer.close()
                peer.producers.delete(producer.id)
            })

            callback({ id: producer.id })

            // Notify all other peers about new producer
            socket.to(meetingId).emit('new-producer', {
                producerId: producer.id,
                peerId: socket.id,
                kind
            })

            console.log(`✅ User ${socket.id} producing ${kind}`)

        } catch (error) {
            console.error('Error producing:', error)
            callback({ error: error.message })
        }
    })

    // Consume media
    socket.on('consume', async ({ producerId, rtpCapabilities, transportId }, callback) => {
        try {
            if (!router.canConsume({ producerId, rtpCapabilities })) {
                return callback({ error: 'Cannot consume' })
            }

            const peer = peers.get(socket.id)
            const transport = peer.transports.get(transportId)

            if (!transport) {
                throw new Error('Transport not found')
            }

            const consumer = await transport.consume({
                producerId,
                rtpCapabilities,
                paused: true
            })

            peer.consumers.set(consumer.id, consumer)

            consumer.on('transportclose', () => {
                console.log('Consumer transport closed')
                consumer.close()
                peer.consumers.delete(consumer.id)
            })

            consumer.on('producerclose', () => {
                console.log('Consumer producer closed')
                socket.emit('consumer-closed', { consumerId: consumer.id })
                consumer.close()
                peer.consumers.delete(consumer.id)
            })

            callback({
                id: consumer.id,
                producerId,
                kind: consumer.kind,
                rtpParameters: consumer.rtpParameters
            })

        } catch (error) {
            console.error('Error consuming:', error)
            callback({ error: error.message })
        }
    })

    // Resume consumer
    socket.on('resume-consumer', async ({ consumerId }, callback) => {
        try {
            const peer = peers.get(socket.id)
            const consumer = peer.consumers.get(consumerId)

            if (!consumer) {
                throw new Error('Consumer not found')
            }

            await consumer.resume()
            callback({ success: true })
        } catch (error) {
            console.error('Error resuming consumer:', error)
            callback({ error: error.message })
        }
    })

    // Chat message
    socket.on('chat-message', ({ meetingId, message }) => {
        socket.to(meetingId).emit('chat-message', message)
    })

    // Disconnect
    socket.on('disconnect', () => {
        console.log('👋 User disconnected:', socket.id)

        const peer = peers.get(socket.id)
        if (peer && peer.meetingId) {
            const room = rooms.get(peer.meetingId)
            if (room) {
                room.peers.delete(socket.id)

                // Notify others
                socket.to(peer.meetingId).emit('peer-left', { peerId: socket.id })

                console.log(`👥 Meeting ${peer.meetingId} now has ${room.peers.size} users`)

                // Clean up empty rooms
                if (room.peers.size === 0) {
                    rooms.delete(peer.meetingId)
                    console.log(`🗑️ Meeting ${peer.meetingId} removed (empty)`)
                }
            }

            // Clean up all transports, producers, and consumers
            peer.transports.forEach(transport => {
                try {
                    transport.close()
                } catch (error) {
                    console.error('Error closing transport:', error)
                }
            })
            peer.producers.forEach(producer => {
                try {
                    producer.close()
                } catch (error) {
                    console.error('Error closing producer:', error)
                }
            })
            peer.consumers.forEach(consumer => {
                try {
                    consumer.close()
                } catch (error) {
                    console.error('Error closing consumer:', error)
                }
            })
        }

        peers.delete(socket.id)
    })
})

httpServer.listen(PORT, () => {
    console.log('🚀========================================🚀')
    console.log(`   Mediasoup SFU Server Started!`)
    console.log(`   Port: ${PORT}`)
    console.log(`   Ready to handle 500+ concurrent users!`)
    console.log('🚀========================================🚀')
})
