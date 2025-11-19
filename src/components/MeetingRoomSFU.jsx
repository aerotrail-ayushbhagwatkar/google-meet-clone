'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import io from 'socket.io-client'
import * as mediasoupClient from 'mediasoup-client'
import {
    Mic,
    MicOff,
    Video,
    VideoOff,
    PhoneOff,
    Copy,
    MessageSquare,
    Users,
    Send,
    Check
} from 'lucide-react'

// Remote video component
const RemoteVideo = ({ stream, participantNumber }) => {
    const ref = useRef()

    useEffect(() => {
        if (ref.current && stream) {
            ref.current.srcObject = stream
        }
    }, [stream])

    return (
        <div className="relative bg-gradient-to-br from-gray-800 to-gray-900 rounded-2xl overflow-hidden shadow-xl border border-gray-700 video-grid-item">
            <video
                ref={ref}
                autoPlay
                playsInline
                className="w-full h-full object-cover"
            />
            <div className="absolute bottom-4 left-4 bg-black/70 backdrop-blur-sm px-4 py-2 rounded-full border border-white/10">
                <span className="text-white text-sm font-semibold">Participant {participantNumber}</span>
            </div>
            <div className="absolute top-4 right-4">
                <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse shadow-lg shadow-green-500/50"></div>
            </div>
        </div>
    )
}

export default function MeetingRoom({ meetingId }) {
    const router = useRouter()
    const [isMuted, setIsMuted] = useState(false)
    const [isVideoOff, setIsVideoOff] = useState(false)
    const [showChat, setShowChat] = useState(false)
    const [participants, setParticipants] = useState(1)
    const [copied, setCopied] = useState(false)
    const [messages, setMessages] = useState([])
    const [newMessage, setNewMessage] = useState('')
    const [remoteStreams, setRemoteStreams] = useState(new Map())
    const [isLoading, setIsLoading] = useState(true)
    const [connectionStatus, setConnectionStatus] = useState('Connecting...')

    const localVideoRef = useRef()
    const socketRef = useRef()
    const deviceRef = useRef()
    const producerTransportRef = useRef()
    const consumerTransportRef = useRef()
    const audioProducerRef = useRef()
    const videoProducerRef = useRef()
    const consumersRef = useRef(new Map())
    const localStreamRef = useRef()
    const chatEndRef = useRef(null)

    useEffect(() => {
        initializeMediasoup()

        return () => {
            cleanup()
        }
    }, [meetingId])

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages])

    const initializeMediasoup = async () => {
        try {
            console.log('🚀 Initializing Mediasoup SFU...')
            setConnectionStatus('Connecting to server...')

            // Get SFU server URL from environment or use default
            const sfuUrl = process.env.NEXT_PUBLIC_SFU_URL || 'http://localhost:3001'

            // Connect to SFU server
            socketRef.current = io(sfuUrl, {
                transports: ['websocket', 'polling'],
                reconnection: true,
                reconnectionAttempts: 5,
                reconnectionDelay: 1000
            })

            socketRef.current.on('connect', async () => {
                console.log('✅ Connected to SFU server')
                setConnectionStatus('Getting media permissions...')

                try {
                    // Get user media
                    const stream = await navigator.mediaDevices.getUserMedia({
                        video: {
                            width: { ideal: 1280, max: 1920 },
                            height: { ideal: 720, max: 1080 },
                            frameRate: { ideal: 30, max: 30 }
                        },
                        audio: {
                            echoCancellation: true,
                            noiseSuppression: true,
                            autoGainControl: true
                        }
                    })

                    localStreamRef.current = stream
                    if (localVideoRef.current) {
                        localVideoRef.current.srcObject = stream
                    }

                    console.log('✅ Got local media stream')
                    setConnectionStatus('Joining meeting...')

                    // Join room
                    socketRef.current.emit('join-room', { meetingId }, async (data) => {
                        if (data.error) {
                            console.error('Error joining room:', data.error)
                            alert('Failed to join meeting: ' + data.error)
                            return
                        }

                        try {
                            setConnectionStatus('Setting up media streams...')

                            // Load mediasoup device
                            deviceRef.current = new mediasoupClient.Device()
                            await deviceRef.current.load({
                                routerRtpCapabilities: data.rtpCapabilities
                            })

                            console.log('✅ Mediasoup device loaded')

                            // Create send transport
                            await createSendTransport()

                            // Create receive transport
                            await createRecvTransport()

                            // Produce audio and video
                            const audioTrack = stream.getAudioTracks()[0]
                            const videoTrack = stream.getVideoTracks()[0]

                            if (audioTrack) {
                                await produce(producerTransportRef.current, audioTrack, 'audio')
                            }
                            if (videoTrack) {
                                await produce(producerTransportRef.current, videoTrack, 'video')
                            }

                            setIsLoading(false)
                            setConnectionStatus('Connected!')
                            console.log('✅ Ready to communicate!')

                        } catch (error) {
                            console.error('Error in device setup:', error)
                            alert('Failed to setup media device: ' + error.message)
                            setIsLoading(false)
                        }
                    })

                    // Listen for existing producers
                    socketRef.current.on('existing-producers', async (producers) => {
                        console.log('📺 Existing producers:', producers.length)
                        for (const { producerId, peerId } of producers) {
                            await consume(producerId, peerId)
                        }
                        setParticipants(Math.floor(producers.length / 2) + 1)
                    })

                    // Listen for new producers
                    socketRef.current.on('new-producer', async ({ producerId, peerId, kind }) => {
                        console.log(`📺 New ${kind} producer from ${peerId}`)
                        await consume(producerId, peerId)
                        if (kind === 'video') {
                            setParticipants(prev => prev + 1)
                        }
                    })

                    // Listen for peers leaving
                    socketRef.current.on('peer-left', ({ peerId }) => {
                        console.log('👋 Peer left:', peerId)
                        setRemoteStreams(prev => {
                            const newMap = new Map(prev)
                            newMap.delete(peerId)
                            return newMap
                        })
                        setParticipants(prev => Math.max(1, prev - 1))
                    })

                    // Listen for consumer closed
                    socketRef.current.on('consumer-closed', ({ consumerId }) => {
                        const consumer = consumersRef.current.get(consumerId)
                        if (consumer) {
                            consumer.close()
                            consumersRef.current.delete(consumerId)
                        }
                    })

                    // Chat messages
                    socketRef.current.on('chat-message', (message) => {
                        setMessages(prev => [...prev, message])
                    })

                } catch (error) {
                    console.error('Error getting media:', error)
                    alert('Please allow camera and microphone access to join the meeting')
                    setIsLoading(false)
                    setConnectionStatus('Failed to get media')
                }
            })

            socketRef.current.on('connect_error', (error) => {
                console.error('Socket connection error:', error)
                setConnectionStatus('Connection failed')
                alert('Failed to connect to server. Please check if the SFU server is running.')
                setIsLoading(false)
            })

            socketRef.current.on('disconnect', () => {
                setConnectionStatus('Disconnected')
            })

            socketRef.current.on('reconnect', () => {
                setConnectionStatus('Reconnected')
            })

        } catch (error) {
            console.error('Error initializing:', error)
            setIsLoading(false)
            setConnectionStatus('Initialization failed')
        }
    }

    const createSendTransport = async () => {
        return new Promise((resolve, reject) => {
            socketRef.current.emit('create-transport', {
                direction: 'send',
                meetingId
            }, async (data) => {
                if (data.error) {
                    console.error('Error creating send transport:', data.error)
                    reject(data.error)
                    return
                }

                try {
                    producerTransportRef.current = deviceRef.current.createSendTransport(data)

                    producerTransportRef.current.on('connect', async ({ dtlsParameters }, callback, errback) => {
                        try {
                            socketRef.current.emit('connect-transport', {
                                transportId: producerTransportRef.current.id,
                                dtlsParameters
                            }, (response) => {
                                if (response.error) {
                                    errback(response.error)
                                } else {
                                    callback()
                                }
                            })
                        } catch (error) {
                            errback(error)
                        }
                    })

                    producerTransportRef.current.on('produce', async ({ kind, rtpParameters }, callback, errback) => {
                        try {
                            socketRef.current.emit('produce', {
                                transportId: producerTransportRef.current.id,
                                kind,
                                rtpParameters,
                                meetingId
                            }, (response) => {
                                if (response.error) {
                                    errback(response.error)
                                } else {
                                    callback({ id: response.id })
                                }
                            })
                        } catch (error) {
                            errback(error)
                        }
                    })

                    producerTransportRef.current.on('connectionstatechange', (state) => {
                        console.log('Producer transport state:', state)
                    })

                    resolve()
                } catch (error) {
                    console.error('Error in createSendTransport:', error)
                    reject(error)
                }
            })
        })
    }

    const createRecvTransport = async () => {
        return new Promise((resolve, reject) => {
            socketRef.current.emit('create-transport', {
                direction: 'recv',
                meetingId
            }, async (data) => {
                if (data.error) {
                    console.error('Error creating recv transport:', data.error)
                    reject(data.error)
                    return
                }

                try {
                    consumerTransportRef.current = deviceRef.current.createRecvTransport(data)

                    consumerTransportRef.current.on('connect', async ({ dtlsParameters }, callback, errback) => {
                        try {
                            socketRef.current.emit('connect-transport', {
                                transportId: consumerTransportRef.current.id,
                                dtlsParameters
                            }, (response) => {
                                if (response.error) {
                                    errback(response.error)
                                } else {
                                    callback()
                                }
                            })
                        } catch (error) {
                            errback(error)
                        }
                    })

                    consumerTransportRef.current.on('connectionstatechange', (state) => {
                        console.log('Consumer transport state:', state)
                    })

                    resolve()
                } catch (error) {
                    console.error('Error in createRecvTransport:', error)
                    reject(error)
                }
            })
        })
    }

    const produce = async (transport, track, kind) => {
        try {
            const producer = await transport.produce({ track })

            if (kind === 'audio') {
                audioProducerRef.current = producer
            } else {
                videoProducerRef.current = producer
            }

            producer.on('trackended', () => {
                console.log(`${kind} track ended`)
            })

            producer.on('transportclose', () => {
                console.log(`${kind} producer transport closed`)
            })

            console.log(`✅ Producing ${kind}`)
            return producer
        } catch (error) {
            console.error(`Error producing ${kind}:`, error)
            throw error
        }
    }

    const consume = async (producerId, peerId) => {
        try {
            socketRef.current.emit('consume', {
                producerId,
                rtpCapabilities: deviceRef.current.rtpCapabilities,
                transportId: consumerTransportRef.current.id
            }, async (data) => {
                if (data.error) {
                    console.error('Error consuming:', data.error)
                    return
                }

                try {
                    const consumer = await consumerTransportRef.current.consume({
                        id: data.id,
                        producerId: data.producerId,
                        kind: data.kind,
                        rtpParameters: data.rtpParameters
                    })

                    consumersRef.current.set(consumer.id, consumer)

                    consumer.on('transportclose', () => {
                        console.log('Consumer transport closed')
                    })

                    // Resume consumer
                    socketRef.current.emit('resume-consumer', { consumerId: consumer.id }, (response) => {
                        if (response.success) {
                            console.log(`✅ Consuming ${data.kind} from ${peerId}`)
                        }
                    })

                    // Add track to remote stream
                    setRemoteStreams(prev => {
                        const newMap = new Map(prev)
                        if (!newMap.has(peerId)) {
                            newMap.set(peerId, new MediaStream())
                        }
                        newMap.get(peerId).addTrack(consumer.track)
                        return new Map(newMap)
                    })

                } catch (error) {
                    console.error('Error in consume callback:', error)
                }
            })
        } catch (error) {
            console.error('Error in consume:', error)
        }
    }

    const toggleMute = () => {
        if (audioProducerRef.current) {
            if (isMuted) {
                audioProducerRef.current.resume()
            } else {
                audioProducerRef.current.pause()
            }
            setIsMuted(!isMuted)
        }
    }

    const toggleVideo = () => {
        if (videoProducerRef.current) {
            if (isVideoOff) {
                videoProducerRef.current.resume()
            } else {
                videoProducerRef.current.pause()
            }
            setIsVideoOff(!isVideoOff)
        }
    }

    const handleLeaveMeeting = () => {
        cleanup()
        router.push('/')
    }

    const cleanup = () => {
        console.log('🧹 Cleaning up...')

        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach(track => {
                track.stop()
            })
        }

        if (audioProducerRef.current) audioProducerRef.current.close()
        if (videoProducerRef.current) videoProducerRef.current.close()
        if (producerTransportRef.current) producerTransportRef.current.close()
        if (consumerTransportRef.current) consumerTransportRef.current.close()

        consumersRef.current.forEach(consumer => consumer.close())
        consumersRef.current.clear()

        if (socketRef.current) socketRef.current.disconnect()

        console.log('✅ Cleanup complete')
    }

    const copyMeetingLink = () => {
        const meetingUrl = `${window.location.origin}/meeting/${meetingId}`
        navigator.clipboard.writeText(meetingUrl)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
    }

    const handleSendMessage = (e) => {
        e.preventDefault()
        if (newMessage.trim()) {
            const msg = {
                sender: 'You',
                message: newMessage,
                timestamp: new Date()
            }
            setMessages(prev => [...prev, msg])
            socketRef.current.emit('chat-message', { meetingId, message: msg })
            setNewMessage('')
        }
    }

    if (isLoading) {
        return (
            <div className="h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-gray-900 flex items-center justify-center">
                <div className="text-center">
                    <div className="relative">
                        <div className="animate-spin rounded-full h-20 w-20 border-t-4 border-b-4 border-blue-500 mx-auto mb-6"></div>
                        <div className="absolute inset-0 flex items-center justify-center">
                            <Video className="w-8 h-8 text-blue-500" />
                        </div>
                    </div>
                    <p className="text-white text-xl font-semibold mb-2">{connectionStatus}</p>
                    <p className="text-gray-400 text-sm">Please allow camera and microphone access</p>
                </div>
            </div>
        )
    }

    return (
        <div className="h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 flex flex-col">
            {/* Header */}
            <header className="bg-gray-800/90 backdrop-blur-md text-white px-6 py-4 flex items-center justify-between border-b border-gray-700 shadow-xl">
                <div className="flex items-center space-x-4">
                    <div className="flex items-center space-x-3">
                        <div className="p-2 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-xl">
                            <Video className="w-5 h-5" />
                        </div>
                        <div>
                            <h1 className="text-lg font-bold">Meeting: {meetingId.substring(0, 8)}...</h1>
                            <p className="text-xs text-gray-400">{connectionStatus}</p>
                        </div>
                    </div>
                    <div className="flex items-center space-x-2 bg-gray-700/50 px-4 py-2 rounded-full border border-gray-600">
                        <Users className="w-4 h-4 text-blue-400" />
                        <span className="text-sm font-semibold">{participants} {participants === 1 ? 'Person' : 'People'}</span>
                    </div>
                    <span className="text-xs bg-gradient-to-r from-green-500 to-emerald-500 px-3 py-1.5 rounded-full font-semibold shadow-lg">
                        SFU Mode
                    </span>
                </div>
                <button
                    onClick={copyMeetingLink}
                    className="flex items-center space-x-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-5 py-2.5 rounded-xl transition-all shadow-lg hover:shadow-xl transform hover:scale-105"
                >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span className="text-sm font-semibold">{copied ? 'Copied!' : 'Copy Link'}</span>
                </button>
            </header>

            {/* Main Content */}
            <div className="flex-1 flex overflow-hidden">
                {/* Video Grid */}
                <div className="flex-1 p-6 overflow-y-auto">
                    <div className={`grid gap-6 h-full ${participants === 1 ? 'grid-cols-1' :
                            participants === 2 ? 'grid-cols-1 md:grid-cols-2' :
                                participants <= 4 ? 'grid-cols-2' :
                                    participants <= 6 ? 'grid-cols-2 md:grid-cols-3' :
                                        participants <= 9 ? 'grid-cols-3' :
                                            'grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
                        }`}>
                        {/* Local Video */}
                        <div className="relative bg-gradient-to-br from-gray-800 to-gray-900 rounded-2xl overflow-hidden shadow-2xl aspect-video border border-gray-700 video-grid-item">
                            <video
                                ref={localVideoRef}
                                autoPlay
                                muted
                                playsInline
                                className="w-full h-full object-cover"
                            />
                            {isVideoOff && (
                                <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-gray-800 to-gray-900">
                                    <div className="w-28 h-28 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-full flex items-center justify-center shadow-2xl">
                                        <span className="text-4xl font-bold text-white">YOU</span>
                                    </div>
                                </div>
                            )}
                            <div className="absolute bottom-4 left-4 bg-black/70 backdrop-blur-sm px-4 py-2 rounded-full border border-white/10">
                                <span className="text-white text-sm font-semibold">You (Local)</span>
                            </div>
                            {isMuted && (
                                <div className="absolute top-4 right-4 bg-red-500 p-2.5 rounded-full shadow-lg animate-pulse">
                                    <MicOff className="w-5 h-5 text-white" />
                                </div>
                            )}
                            {!isMuted && (
                                <div className="absolute top-4 right-4">
                                    <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse shadow-lg shadow-green-500/50"></div>
                                </div>
                            )}
                        </div>

                        {/* Remote Videos */}
                        {Array.from(remoteStreams.entries()).map(([peerId, stream], index) => (
                            <div key={peerId} className="aspect-video">
                                <RemoteVideo stream={stream} participantNumber={index + 1} />
                            </div>
                        ))}
                    </div>
                </div>

                {/* Chat Panel */}
                {showChat && (
                    <div className="w-96 bg-gray-800 border-l border-gray-700 flex flex-col shadow-2xl">
                        <div className="p-5 border-b border-gray-700 bg-gray-800/90 backdrop-blur-md">
                            <h3 className="font-bold text-white text-lg">Meeting Chat</h3>
                            <p className="text-xs text-gray-400 mt-1">{messages.length} messages</p>
                        </div>
                        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-gray-900/50">
                            {messages.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-full text-center">
                                    <MessageSquare className="w-16 h-16 text-gray-600 mb-4" />
                                    <p className="text-gray-500 text-sm">No messages yet</p>
                                    <p className="text-gray-600 text-xs mt-2">Start the conversation!</p>
                                </div>
                            ) : (
                                messages.map((msg, index) => (
                                    <div key={index} className="bg-gray-800 rounded-xl p-4 shadow-lg border border-gray-700 transform transition-all hover:scale-[1.02]">
                                        <div className="flex justify-between mb-2">
                                            <span className="font-bold text-sm text-blue-400">{msg.sender}</span>
                                            <span className="text-xs text-gray-500">
                                                {new Date(msg.timestamp).toLocaleTimeString()}
                                            </span>
                                        </div>
                                        <p className="text-sm text-gray-200">{msg.message}</p>
                                    </div>
                                ))
                            )}
                            <div ref={chatEndRef} />
                        </div>
                        <form onSubmit={handleSendMessage} className="p-4 border-t border-gray-700 bg-gray-800">
                            <div className="flex space-x-3">
                                <input
                                    type="text"
                                    value={newMessage}
                                    onChange={(e) => setNewMessage(e.target.value)}
                                    placeholder="Type a message..."
                                    className="flex-1 px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-white placeholder-gray-500 transition-all"
                                />
                                <button
                                    type="submit"
                                    className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white p-3 rounded-xl transition-all shadow-lg hover:shadow-xl transform hover:scale-105"
                                >
                                    <Send className="w-5 h-5" />
                                </button>
                            </div>
                        </form>
                    </div>
                )}
            </div>

            {/* Controls */}
            <div className="bg-gray-800/90 backdrop-blur-md px-6 py-5 border-t border-gray-700 shadow-2xl">
                <div className="max-w-4xl mx-auto flex items-center justify-center space-x-4">
                    <button
                        onClick={toggleMute}
                        className={`group relative p-5 rounded-2xl transition-all transform hover:scale-110 shadow-lg ${isMuted
                                ? 'bg-gradient-to-br from-red-500 to-red-600 hover:from-red-600 hover:to-red-700'
                                : 'bg-gradient-to-br from-gray-700 to-gray-800 hover:from-gray-600 hover:to-gray-700'
                            }`}
                        title={isMuted ? 'Unmute' : 'Mute'}
                    >
                        {isMuted ? (
                            <MicOff className="w-6 h-6 text-white" />
                        ) : (
                            <Mic className="w-6 h-6 text-white" />
                        )}
                    </button>

                    <button
                        onClick={toggleVideo}
                        className={`group relative p-5 rounded-2xl transition-all transform hover:scale-110 shadow-lg ${isVideoOff
                                ? 'bg-gradient-to-br from-red-500 to-red-600 hover:from-red-600 hover:to-red-700'
                                : 'bg-gradient-to-br from-gray-700 to-gray-800 hover:from-gray-600 hover:to-gray-700'
                            }`}
                        title={isVideoOff ? 'Turn on camera' : 'Turn off camera'}
                    >
                        {isVideoOff ? (
                            <VideoOff className="w-6 h-6 text-white" />
                        ) : (
                            <Video className="w-6 h-6 text-white" />
                        )}
                    </button>

                    <button
                        onClick={handleLeaveMeeting}
                        className="group relative p-5 rounded-2xl bg-gradient-to-br from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 transition-all transform hover:scale-110 shadow-lg"
                        title="Leave meeting"
                    >
                        <PhoneOff className="w-6 h-6 text-white" />
                    </button>

                    <button
                        onClick={() => setShowChat(!showChat)}
                        className={`group relative p-5 rounded-2xl transition-all transform hover:scale-110 shadow-lg ${showChat
                                ? 'bg-gradient-to-br from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700'
                                : 'bg-gradient-to-br from-gray-700 to-gray-800 hover:from-gray-600 hover:to-gray-700'
                            }`}
                        title="Toggle chat"
                    >
                        <MessageSquare className="w-6 h-6 text-white" />
                        {messages.length > 0 && !showChat && (
                            <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center font-bold">
                                {messages.length}
                            </span>
                        )}
                    </button>
                </div>
            </div>
        </div>
    )
}
