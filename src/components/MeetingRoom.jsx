'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import io from 'socket.io-client'
import SimplePeer from 'simple-peer'
import {
    Mic,
    MicOff,
    Video,
    VideoOff,
    PhoneOff,
    Copy,
    MessageSquare,
    Users,
    Send
} from 'lucide-react'

// VideoCard component for rendering peer videos
const VideoCard = ({ peer, index }) => {
    const ref = useRef()

    useEffect(() => {
        if (peer && ref.current) {
            peer.on('stream', stream => {
                ref.current.srcObject = stream
            })
        }
    }, [peer])

    return (
        <div className="relative bg-gray-800 rounded-xl overflow-hidden shadow-lg">
            <video
                ref={ref}
                autoPlay
                playsInline
                className="w-full h-full object-cover"
            />
            <div className="absolute bottom-4 left-4 bg-black bg-opacity-50 px-3 py-1 rounded-full">
                <span className="text-white text-sm font-medium">Participant {index + 1}</span>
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
    const [peers, setPeers] = useState([])

    const userVideo = useRef()
    const socketRef = useRef()
    const userStream = useRef()
    const peersRef = useRef([])
    const chatEndRef = useRef(null)

    useEffect(() => {
        // Initialize Socket.io connection
        socketRef.current = io('http://localhost:3000', {
            transports: ['websocket', 'polling']
        })

        const initializeMedia = async () => {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: true,
                    audio: true
                })

                userStream.current = stream
                if (userVideo.current) {
                    userVideo.current.srcObject = stream
                }

                // Join meeting after getting stream
                socketRef.current.emit('join-meeting', { meetingId })

                // Listen for all existing users
                socketRef.current.on('all-users', (users) => {
                    console.log('All users in meeting:', users)
                    const newPeers = []

                    users.forEach(userID => {
                        const peer = createPeer(userID, socketRef.current.id, stream)
                        peersRef.current.push({
                            peerID: userID,
                            peer
                        })
                        newPeers.push({ peerID: userID, peer })
                    })

                    setPeers(newPeers)
                    // Set total participants: existing users + myself
                    setParticipants(users.length + 1)
                })

                // Listen for new users joining
                socketRef.current.on('user-joined', (userID) => {
                    console.log('New user joined:', userID)
                    // Don't increment here, wait for signal
                })

                // Listen for incoming call signals
                socketRef.current.on('user-joined-signal', ({ signal, callerID }) => {
                    console.log('Received signal from:', callerID)

                    // Check if peer already exists to prevent duplicates
                    const existingPeer = peersRef.current.find(p => p.peerID === callerID)
                    if (existingPeer) {
                        console.log('Peer already exists:', callerID)
                        return
                    }

                    const peer = addPeer(signal, callerID, stream)

                    peersRef.current.push({
                        peerID: callerID,
                        peer
                    })

                    setPeers(prevPeers => [...prevPeers, { peerID: callerID, peer }])
                    // Update total participants based on actual peers
                    setParticipants(peersRef.current.length + 1)
                })

                // Listen for return signals
                socketRef.current.on('receiving-returned-signal', ({ signal, id }) => {
                    console.log('Received return signal from:', id)
                    const item = peersRef.current.find(p => p.peerID === id)
                    if (item) {
                        item.peer.signal(signal)
                    }
                })

                // Listen for user leaving
                socketRef.current.on('user-left', (userID) => {
                    console.log('User left:', userID)
                    const peerObj = peersRef.current.find(p => p.peerID === userID)
                    if (peerObj) {
                        peerObj.peer.destroy()
                    }
                    const peers = peersRef.current.filter(p => p.peerID !== userID)
                    peersRef.current = peers
                    setPeers(peers)
                    // Update participant count based on actual peers
                    setParticipants(peers.length + 1)
                })

                // Listen for chat messages
                socketRef.current.on('receive-message', (message) => {
                    setMessages(prev => [...prev, message])
                })

                // Try to save to database (non-blocking)
                try {
                    await fetch('/api/meetings', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ meetingId, hostName: 'User' })
                    })
                } catch (error) {
                    console.log('Database save failed (non-critical)')
                }

            } catch (error) {
                console.error('Error accessing media:', error)
                alert('Please allow camera and microphone access to join the meeting')
            }
        }

        initializeMedia()

        // Cleanup
        return () => {
            if (userStream.current) {
                userStream.current.getTracks().forEach(track => track.stop())
            }
            if (socketRef.current) {
                socketRef.current.emit('leave-meeting', { meetingId })
                socketRef.current.disconnect()
            }
            peersRef.current.forEach(({ peer }) => {
                if (peer) peer.destroy()
            })
        }
    }, [meetingId])

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages])

    function createPeer(userToSignal, callerID, stream) {
        const peer = new SimplePeer({
            initiator: true,
            trickle: false,
            stream,
            config: {
                iceServers: [
                    { urls: 'stun:stun.l.google.com:19302' },
                    { urls: 'stun:stun1.l.google.com:19302' },
                    { urls: 'stun:stun2.l.google.com:19302' }
                ]
            }
        })

        peer.on('signal', signal => {
            socketRef.current.emit('sending-signal', {
                userToSignal,
                callerID,
                signal
            })
        })

        peer.on('error', err => {
            console.error('Peer error:', err)
        })

        return peer
    }

    function addPeer(incomingSignal, callerID, stream) {
        const peer = new SimplePeer({
            initiator: false,
            trickle: false,
            stream,
            config: {
                iceServers: [
                    { urls: 'stun:stun.l.google.com:19302' },
                    { urls: 'stun:stun1.l.google.com:19302' },
                    { urls: 'stun:stun2.l.google.com:19302' }
                ]
            }
        })

        peer.on('signal', signal => {
            socketRef.current.emit('returning-signal', {
                signal,
                callerID
            })
        })

        peer.on('error', err => {
            console.error('Peer error:', err)
        })

        peer.signal(incomingSignal)

        return peer
    }

    const toggleMute = () => {
        if (userStream.current) {
            userStream.current.getAudioTracks().forEach(track => {
                track.enabled = !track.enabled
            })
            setIsMuted(!isMuted)
        }
    }

    const toggleVideo = () => {
        if (userStream.current) {
            userStream.current.getVideoTracks().forEach(track => {
                track.enabled = !track.enabled
            })
            setIsVideoOff(!isVideoOff)
        }
    }

    const handleLeaveMeeting = async () => {
        if (userStream.current) {
            userStream.current.getTracks().forEach(track => track.stop())
        }
        if (socketRef.current) {
            socketRef.current.emit('leave-meeting', { meetingId })
            socketRef.current.disconnect()
        }
        router.push('/')
    }

    const copyMeetingLink = () => {
        const meetingUrl = `${window.location.origin}/meeting/${meetingId}`
        navigator.clipboard.writeText(meetingUrl)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
    }

    const handleSendMessage = async (e) => {
        e.preventDefault()
        if (newMessage.trim()) {
            const messageData = {
                sender: 'You',
                message: newMessage,
                timestamp: new Date()
            }

            setMessages(prev => [...prev, messageData])

            if (socketRef.current) {
                socketRef.current.emit('send-message', {
                    meetingId,
                    message: messageData
                })
            }

            setNewMessage('')
        }
    }

    return (
        <div className="h-screen bg-gray-900 flex flex-col">
            <header className="bg-gray-800 text-white px-4 py-3 flex items-center justify-between">
                <div className="flex items-center space-x-4">
                    <h1 className="text-lg font-semibold">Meeting: {meetingId.substring(0, 8)}...</h1>
                    <div className="flex items-center space-x-2 bg-gray-700 px-3 py-1 rounded-full">
                        <Users className="w-4 h-4" />
                        <span className="text-sm">{participants}</span>
                    </div>
                </div>
                <button
                    onClick={copyMeetingLink}
                    className="flex items-center space-x-2 bg-primary hover:bg-blue-700 px-4 py-2 rounded-lg transition-colors"
                >
                    <Copy className="w-4 h-4" />
                    <span className="text-sm">{copied ? 'Copied!' : 'Copy Link'}</span>
                </button>
            </header>

            <div className="flex-1 flex overflow-hidden">
                <div className="flex-1 p-4">
                    <div className={`h-full grid gap-4 ${participants === 1 ? 'grid-cols-1' :
                            participants === 2 ? 'grid-cols-1 md:grid-cols-2' :
                                participants <= 4 ? 'grid-cols-1 md:grid-cols-2' :
                                    participants <= 6 ? 'grid-cols-2 md:grid-cols-3' :
                                        'grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
                        }`}>
                        <div className="relative bg-gray-800 rounded-xl overflow-hidden shadow-lg">
                            <video
                                ref={userVideo}
                                autoPlay
                                muted
                                playsInline
                                className="w-full h-full object-cover"
                            />
                            {isVideoOff && (
                                <div className="absolute inset-0 flex items-center justify-center bg-gray-700">
                                    <div className="w-24 h-24 bg-gray-600 rounded-full flex items-center justify-center">
                                        <span className="text-3xl font-bold text-white">You</span>
                                    </div>
                                </div>
                            )}
                            <div className="absolute bottom-4 left-4 bg-black bg-opacity-50 px-3 py-1 rounded-full">
                                <span className="text-white text-sm font-medium">You</span>
                            </div>
                            {isMuted && (
                                <div className="absolute top-4 right-4 bg-red-500 p-2 rounded-full">
                                    <MicOff className="w-4 h-4 text-white" />
                                </div>
                            )}
                        </div>

                        {peers.map((peerObj, index) => (
                            <VideoCard key={peerObj.peerID} peer={peerObj.peer} index={index} />
                        ))}

                        {peers.length === 0 && (
                            <div className="relative bg-gray-800 rounded-xl overflow-hidden shadow-lg flex items-center justify-center">
                                <div className="text-center">
                                    <div className="w-24 h-24 bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
                                        <Users className="w-12 h-12 text-gray-500" />
                                    </div>
                                    <p className="text-gray-400">Waiting for others to join...</p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {showChat && (
                    <div className="w-80 bg-white border-l flex flex-col">
                        <div className="p-4 border-b">
                            <h3 className="font-semibold text-gray-900">Meeting Chat</h3>
                        </div>
                        <div className="flex-1 overflow-y-auto p-4 space-y-3">
                            {messages.length === 0 ? (
                                <p className="text-gray-500 text-center text-sm">No messages yet</p>
                            ) : (
                                messages.map((msg, index) => (
                                    <div key={index} className="bg-gray-100 rounded-lg p-3">
                                        <div className="flex items-center justify-between mb-1">
                                            <span className="font-semibold text-sm text-gray-900">{msg.sender}</span>
                                            <span className="text-xs text-gray-500">
                                                {new Date(msg.timestamp).toLocaleTimeString()}
                                            </span>
                                        </div>
                                        <p className="text-sm text-gray-700">{msg.message}</p>
                                    </div>
                                ))
                            )}
                            <div ref={chatEndRef} />
                        </div>
                        <form onSubmit={handleSendMessage} className="p-4 border-t">
                            <div className="flex space-x-2">
                                <input
                                    type="text"
                                    value={newMessage}
                                    onChange={(e) => setNewMessage(e.target.value)}
                                    placeholder="Type a message..."
                                    className="flex-1 px-4 py-2 border rounded-lg focus:outline-none focus:border-primary"
                                />
                                <button
                                    type="submit"
                                    className="bg-primary hover:bg-blue-700 text-white p-2 rounded-lg transition-colors"
                                >
                                    <Send className="w-5 h-5" />
                                </button>
                            </div>
                        </form>
                    </div>
                )}
            </div>

            <div className="bg-gray-800 px-4 py-4">
                <div className="max-w-4xl mx-auto flex items-center justify-center space-x-4">
                    <button
                        onClick={toggleMute}
                        className={`p-4 rounded-full transition-all ${isMuted
                                ? 'bg-red-500 hover:bg-red-600'
                                : 'bg-gray-700 hover:bg-gray-600'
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
                        className={`p-4 rounded-full transition-all ${isVideoOff
                                ? 'bg-red-500 hover:bg-red-600'
                                : 'bg-gray-700 hover:bg-gray-600'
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
                        className="p-4 rounded-full bg-red-500 hover:bg-red-600 transition-all"
                        title="Leave meeting"
                    >
                        <PhoneOff className="w-6 h-6 text-white" />
                    </button>

                    <button
                        onClick={() => setShowChat(!showChat)}
                        className={`p-4 rounded-full transition-all ${showChat
                                ? 'bg-primary hover:bg-blue-700'
                                : 'bg-gray-700 hover:bg-gray-600'
                            }`}
                        title="Toggle chat"
                    >
                        <MessageSquare className="w-6 h-6 text-white" />
                    </button>
                </div>
            </div>
        </div>
    )
}