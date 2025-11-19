'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import io from 'socket.io-client';
import { Video, VideoOff, Mic, MicOff, PhoneOff, MessageSquare, Send, Copy, Check, Users } from 'lucide-react';

const ICE_SERVERS = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' }
    ]
};

export default function MeetingRoomP2P({ meetingId }) {
    const router = useRouter();
    const [isMuted, setIsMuted] = useState(false);
    const [isVideoOff, setIsVideoOff] = useState(false);
    const [showChat, setShowChat] = useState(false);
    const [chatMessages, setChatMessages] = useState([]);
    const [messageInput, setMessageInput] = useState('');
    const [copied, setCopied] = useState(false);
    const [participantCount, setParticipantCount] = useState(1);
    const [isConnecting, setIsConnecting] = useState(true);
    const [connectionStatus, setConnectionStatus] = useState('Connecting...');

    const socketRef = useRef(null);
    const localVideoRef = useRef(null);
    const localStreamRef = useRef(null);
    const peerConnectionsRef = useRef(new Map());
    const remoteStreamsRef = useRef(new Map());
    const chatEndRef = useRef(null);

    useEffect(() => {
        initializeConnection();
        return () => cleanup();
    }, [meetingId]);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [chatMessages]);

    const initializeConnection = async () => {
        try {
            console.log('🚀 Initializing P2P connection...');
            setConnectionStatus('Getting media permissions...');

            // Get local media
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { width: { ideal: 1280 }, height: { ideal: 720 } },
                audio: { echoCancellation: true, noiseSuppression: true }
            });

            localStreamRef.current = stream;
            if (localVideoRef.current) {
                localVideoRef.current.srcObject = stream;
            }

            console.log('✅ Got local media stream');
            setConnectionStatus('Connecting to server...');

            // Connect to signaling server
            const signalingUrl = process.env.NEXT_PUBLIC_SIGNALING_URL || 'https://3.110.98.139:3001';
            socketRef.current = io(signalingUrl, {
                transports: ['websocket', 'polling'],
                secure: true,
                rejectUnauthorized: false
            });

            socketRef.current.on('connect', () => {
                console.log('✅ Connected to signaling server');
                setConnectionStatus('Joining room...');
                socketRef.current.emit('join-room', {
                    roomId: meetingId,
                    userName: 'User-' + Math.floor(Math.random() * 1000)
                });
            });

            socketRef.current.on('existing-users', async (userIds) => {
                console.log('📋 Existing users:', userIds.length);
                setParticipantCount(userIds.length + 1);

                for (const userId of userIds) {
                    await createPeerConnection(userId, true);
                }

                setIsConnecting(false);
                setConnectionStatus('Connected!');
            });

            socketRef.current.on('user-joined', async ({ socketId, userName }) => {
                console.log('👤 New user joined:', socketId);
                setParticipantCount(prev => prev + 1);
                await createPeerConnection(socketId, false);
            });

            socketRef.current.on('offer', async ({ offer, from, userName }) => {
                console.log('📥 Received offer from:', from);
                await handleOffer(offer, from);
            });

            socketRef.current.on('answer', async ({ answer, from }) => {
                console.log('📥 Received answer from:', from);
                await handleAnswer(answer, from);
            });

            socketRef.current.on('ice-candidate', async ({ candidate, from }) => {
                await handleIceCandidate(candidate, from);
            });

            socketRef.current.on('user-left', (userId) => {
                console.log('👋 User left:', userId);
                setParticipantCount(prev => Math.max(1, prev - 1));
                removePeerConnection(userId);
            });

            socketRef.current.on('chat-message', (message) => {
                setChatMessages(prev => [...prev, message]);
            });

            socketRef.current.on('connect_error', (error) => {
                console.error('Connection error:', error);
                setConnectionStatus('Connection failed');
            });

        } catch (error) {
            console.error('Error initializing:', error);
            setConnectionStatus('Failed to get media');
            alert('Please allow camera and microphone access to join the meeting');
        }
    };

    const createPeerConnection = async (userId, isInitiator) => {
        try {
            const peerConnection = new RTCPeerConnection(ICE_SERVERS);
            peerConnectionsRef.current.set(userId, peerConnection);

            // Add local stream tracks
            localStreamRef.current.getTracks().forEach(track => {
                peerConnection.addTrack(track, localStreamRef.current);
            });

            // Handle incoming tracks
            peerConnection.ontrack = (event) => {
                console.log('📺 Received remote track from:', userId);
                const [remoteStream] = event.streams;
                remoteStreamsRef.current.set(userId, remoteStream);

                // Trigger re-render to show new video
                setParticipantCount(prev => prev);
            };

            // Handle ICE candidates
            peerConnection.onicecandidate = (event) => {
                if (event.candidate) {
                    socketRef.current.emit('ice-candidate', {
                        candidate: event.candidate,
                        to: userId
                    });
                }
            };

            peerConnection.onconnectionstatechange = () => {
                console.log('Connection state:', peerConnection.connectionState);
            };

            // If initiator, create and send offer
            if (isInitiator) {
                const offer = await peerConnection.createOffer();
                await peerConnection.setLocalDescription(offer);

                socketRef.current.emit('offer', {
                    offer: peerConnection.localDescription,
                    to: userId
                });
                console.log('📤 Sent offer to:', userId);
            }

            return peerConnection;
        } catch (error) {
            console.error('Error creating peer connection:', error);
        }
    };

    const handleOffer = async (offer, from) => {
        try {
            let peerConnection = peerConnectionsRef.current.get(from);

            if (!peerConnection) {
                peerConnection = await createPeerConnection(from, false);
            }

            await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
            const answer = await peerConnection.createAnswer();
            await peerConnection.setLocalDescription(answer);

            socketRef.current.emit('answer', {
                answer: peerConnection.localDescription,
                to: from
            });
            console.log('📤 Sent answer to:', from);
        } catch (error) {
            console.error('Error handling offer:', error);
        }
    };

    const handleAnswer = async (answer, from) => {
        try {
            const peerConnection = peerConnectionsRef.current.get(from);
            if (peerConnection) {
                await peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
            }
        } catch (error) {
            console.error('Error handling answer:', error);
        }
    };

    const handleIceCandidate = async (candidate, from) => {
        try {
            const peerConnection = peerConnectionsRef.current.get(from);
            if (peerConnection) {
                await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
            }
        } catch (error) {
            console.error('Error handling ICE candidate:', error);
        }
    };

    const removePeerConnection = (userId) => {
        const peerConnection = peerConnectionsRef.current.get(userId);
        if (peerConnection) {
            peerConnection.close();
            peerConnectionsRef.current.delete(userId);
        }
        remoteStreamsRef.current.delete(userId);

        // Trigger re-render
        setParticipantCount(prev => prev);
    };

    const toggleMute = () => {
        if (localStreamRef.current) {
            const audioTrack = localStreamRef.current.getAudioTracks()[0];
            if (audioTrack) {
                audioTrack.enabled = !audioTrack.enabled;
                setIsMuted(!audioTrack.enabled);
            }
        }
    };

    const toggleVideo = () => {
        if (localStreamRef.current) {
            const videoTrack = localStreamRef.current.getVideoTracks()[0];
            if (videoTrack) {
                videoTrack.enabled = !videoTrack.enabled;
                setIsVideoOff(!videoTrack.enabled);
            }
        }
    };

    const sendMessage = (e) => {
        e.preventDefault();
        if (messageInput.trim() && socketRef.current) {
            const message = {
                sender: 'You',
                message: messageInput,
                timestamp: new Date()
            };

            setChatMessages(prev => [...prev, message]);
            socketRef.current.emit('chat-message', {
                roomId: meetingId,
                message: messageInput,
                sender: 'You'
            });
            setMessageInput('');
        }
    };

    const copyMeetingLink = () => {
        const link = `${window.location.origin}/meeting/${meetingId}`;
        navigator.clipboard.writeText(link);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const leaveMeeting = () => {
        cleanup();
        router.push('/');
    };

    const cleanup = () => {
        console.log('🧹 Cleaning up...');

        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach(track => track.stop());
        }

        peerConnectionsRef.current.forEach(pc => pc.close());
        peerConnectionsRef.current.clear();
        remoteStreamsRef.current.clear();

        if (socketRef.current) {
            socketRef.current.disconnect();
        }
    };

    const RemoteVideo = ({ userId, stream }) => {
        const videoRef = useRef(null);

        useEffect(() => {
            if (videoRef.current && stream) {
                videoRef.current.srcObject = stream;
            }
        }, [stream]);

        return (
            <div className="relative bg-gradient-to-br from-gray-800 to-gray-900 rounded-2xl overflow-hidden shadow-xl border border-gray-700">
                <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    className="w-full h-full object-cover"
                />
                <div className="absolute bottom-4 left-4 bg-black/70 backdrop-blur-sm px-4 py-2 rounded-full">
                    <span className="text-white text-sm font-semibold">Participant</span>
                </div>
            </div>
        );
    };

    if (isConnecting) {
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
        );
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
                        <span className="text-sm font-semibold">{participantCount} {participantCount === 1 ? 'Person' : 'People'}</span>
                    </div>
                    <span className="text-xs bg-gradient-to-r from-green-500 to-emerald-500 px-3 py-1.5 rounded-full font-semibold">P2P Mode</span>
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
                    <div className={`grid gap-6 h-full ${participantCount === 1 ? 'grid-cols-1' :
                            participantCount === 2 ? 'grid-cols-1 md:grid-cols-2' :
                                participantCount <= 4 ? 'grid-cols-2' :
                                    participantCount <= 6 ? 'grid-cols-2 md:grid-cols-3' :
                                        'grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
                        }`}>
                        {/* Local Video */}
                        <div className="relative bg-gradient-to-br from-gray-800 to-gray-900 rounded-2xl overflow-hidden shadow-2xl border border-gray-700">
                            {isVideoOff ? (
                                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-800 to-gray-900">
                                    <div className="w-28 h-28 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-full flex items-center justify-center shadow-2xl">
                                        <span className="text-4xl font-bold text-white">YOU</span>
                                    </div>
                                </div>
                            ) : (
                                <video
                                    ref={localVideoRef}
                                    autoPlay
                                    muted
                                    playsInline
                                    className="w-full h-full object-cover"
                                />
                            )}
                            <div className="absolute bottom-4 left-4 bg-black/70 backdrop-blur-sm px-4 py-2 rounded-full">
                                <span className="text-white text-sm font-semibold">You (Local)</span>
                            </div>
                            {isMuted && (
                                <div className="absolute top-4 right-4 bg-red-500 p-2.5 rounded-full shadow-lg">
                                    <MicOff className="w-5 h-5 text-white" />
                                </div>
                            )}
                        </div>

                        {/* Remote Videos */}
                        {Array.from(remoteStreamsRef.current.entries()).map(([userId, stream]) => (
                            <RemoteVideo key={userId} userId={userId} stream={stream} />
                        ))}
                    </div>
                </div>

                {/* Chat Sidebar */}
                {showChat && (
                    <div className="w-96 bg-gray-800 border-l border-gray-700 flex flex-col shadow-2xl">
                        <div className="p-5 border-b border-gray-700 bg-gray-800/90">
                            <h3 className="font-bold text-white text-lg">Meeting Chat</h3>
                            <p className="text-xs text-gray-400 mt-1">{chatMessages.length} messages</p>
                        </div>
                        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-gray-900/50">
                            {chatMessages.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-full text-center">
                                    <MessageSquare className="w-16 h-16 text-gray-600 mb-4" />
                                    <p className="text-gray-500 text-sm">No messages yet</p>
                                </div>
                            ) : (
                                chatMessages.map((msg, idx) => (
                                    <div key={idx} className="bg-gray-800 rounded-xl p-4 shadow-lg border border-gray-700">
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
                        <form onSubmit={sendMessage} className="p-4 border-t border-gray-700 bg-gray-800">
                            <div className="flex space-x-3">
                                <input
                                    type="text"
                                    value={messageInput}
                                    onChange={(e) => setMessageInput(e.target.value)}
                                    placeholder="Type a message..."
                                    className="flex-1 px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl focus:outline-none focus:border-blue-500 text-white"
                                />
                                <button
                                    type="submit"
                                    className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white p-3 rounded-xl"
                                >
                                    <Send className="w-5 h-5" />
                                </button>
                            </div>
                        </form>
                    </div>
                )}
            </div>

            {/* Footer Controls */}
            <div className="bg-gray-800/90 backdrop-blur-md px-6 py-5 border-t border-gray-700 shadow-2xl">
                <div className="max-w-4xl mx-auto flex items-center justify-center space-x-4">
                    <button
                        onClick={toggleMute}
                        className={`p-5 rounded-2xl transition-all transform hover:scale-110 shadow-lg ${isMuted
                                ? 'bg-gradient-to-br from-red-500 to-red-600'
                                : 'bg-gradient-to-br from-gray-700 to-gray-800'
                            }`}
                    >
                        {isMuted ? <MicOff className="w-6 h-6 text-white" /> : <Mic className="w-6 h-6 text-white" />}
                    </button>

                    <button
                        onClick={toggleVideo}
                        className={`p-5 rounded-2xl transition-all transform hover:scale-110 shadow-lg ${isVideoOff
                                ? 'bg-gradient-to-br from-red-500 to-red-600'
                                : 'bg-gradient-to-br from-gray-700 to-gray-800'
                            }`}
                    >
                        {isVideoOff ? <VideoOff className="w-6 h-6 text-white" /> : <Video className="w-6 h-6 text-white" />}
                    </button>

                    <button
                        onClick={leaveMeeting}
                        className="p-5 rounded-2xl bg-gradient-to-br from-red-500 to-red-600 transition-all transform hover:scale-110 shadow-lg"
                    >
                        <PhoneOff className="w-6 h-6 text-white" />
                    </button>

                    <button
                        onClick={() => setShowChat(!showChat)}
                        className={`relative p-5 rounded-2xl transition-all transform hover:scale-110 shadow-lg ${showChat
                                ? 'bg-gradient-to-br from-blue-600 to-indigo-600'
                                : 'bg-gradient-to-br from-gray-700 to-gray-800'
                            }`}
                    >
                        <MessageSquare className="w-6 h-6 text-white" />
                        {chatMessages.length > 0 && !showChat && (
                            <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center">
                                {chatMessages.length}
                            </span>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}
