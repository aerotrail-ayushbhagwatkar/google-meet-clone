'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import io from 'socket.io-client';
import { Video, VideoOff, Mic, MicOff, PhoneOff, MessageSquare, Send, Copy, Check, Users, User } from 'lucide-react';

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
    const [userName, setUserName] = useState('');
    const [showNamePrompt, setShowNamePrompt] = useState(true);
    const [tempName, setTempName] = useState('');
    const [participants, setParticipants] = useState(new Map());
    const [remoteVideos, setRemoteVideos] = useState([]);

    const socketRef = useRef(null);
    const localVideoRef = useRef(null);
    const localStreamRef = useRef(null);
    const peerConnectionsRef = useRef(new Map());
    const remoteStreamsRef = useRef(new Map());
    const chatEndRef = useRef(null);

    useEffect(() => {
        if (userName) {
            initializeConnection();
        }
        return () => cleanup();
    }, [meetingId, userName]);

    // Ensure local video always has stream attached
    useEffect(() => {
        if (localVideoRef.current && localStreamRef.current) {
            localVideoRef.current.srcObject = localStreamRef.current;
            console.log('✅ Local video stream attached');
        }
    }, [localStreamRef.current, isVideoOff]);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [chatMessages]);

    const handleJoinMeeting = (e) => {
        e.preventDefault();
        if (tempName.trim()) {
            setUserName(tempName.trim());
            setShowNamePrompt(false);
        }
    };

    const initializeConnection = async () => {
        try {
            console.log('🚀 Initializing P2P connection for user:', userName);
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

            // Connect to signaling server via Nginx proxy
            const signalingUrl = typeof window !== 'undefined' ? window.location.origin : 'https://3.110.98.139';
            socketRef.current = io(signalingUrl, {
                path: '/socket.io/',
                transports: ['websocket', 'polling'],
                secure: true,
                rejectUnauthorized: false
            });

            socketRef.current.on('connect', () => {
                console.log('✅ Connected to signaling server');
                setConnectionStatus('Joining room...');
                socketRef.current.emit('join-room', {
                    roomId: meetingId,
                    userName: userName
                });
            });

            socketRef.current.on('existing-users', async (users) => {
                console.log('📋 Existing users:', users);
                setParticipantCount(users.length + 1);

                // Store user information
                users.forEach(user => {
                    setParticipants(prev => new Map(prev).set(user.socketId, user.userName));
                });

                // Create peer connections for existing users
                for (const user of users) {
                    await createPeerConnection(user.socketId, user.userName, true);
                }

                setIsConnecting(false);
                setConnectionStatus('Connected!');
            });

            socketRef.current.on('user-joined', async ({ socketId, userName: joinedUserName }) => {
                console.log('👤 New user joined:', joinedUserName, socketId);
                setParticipantCount(prev => prev + 1);
                setParticipants(prev => new Map(prev).set(socketId, joinedUserName));
                await createPeerConnection(socketId, joinedUserName, false);
            });

            socketRef.current.on('offer', async ({ offer, from, userName: senderName }) => {
                console.log('📥 Received offer from:', senderName, from);
                setParticipants(prev => new Map(prev).set(from, senderName));
                await handleOffer(offer, from, senderName);
            });

            socketRef.current.on('answer', async ({ answer, from, userName: senderName }) => {
                console.log('📥 Received answer from:', senderName, from);
                setParticipants(prev => new Map(prev).set(from, senderName));
                await handleAnswer(answer, from);
            });

            socketRef.current.on('ice-candidate', async ({ candidate, from }) => {
                await handleIceCandidate(candidate, from);
            });

            socketRef.current.on('user-left', ({ socketId, userName: leftUserName }) => {
                console.log('👋 User left:', leftUserName, socketId);
                setParticipantCount(prev => Math.max(1, prev - 1));
                setParticipants(prev => {
                    const updated = new Map(prev);
                    updated.delete(socketId);
                    return updated;
                });
                removePeerConnection(socketId);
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

    const createPeerConnection = async (userId, remoteUserName, isInitiator) => {
        try {
            console.log(`🔗 Creating peer connection with ${remoteUserName} (${userId}), initiator: ${isInitiator}`);
            const peerConnection = new RTCPeerConnection(ICE_SERVERS);
            peerConnectionsRef.current.set(userId, peerConnection);

            // Add local stream tracks
            localStreamRef.current.getTracks().forEach(track => {
                peerConnection.addTrack(track, localStreamRef.current);
            });

            // Handle incoming tracks
            peerConnection.ontrack = (event) => {
                console.log('📺 Received remote track from:', remoteUserName, userId);
                const [remoteStream] = event.streams;
                remoteStreamsRef.current.set(userId, remoteStream);

                // Force re-render to show new video
                setRemoteVideos(Array.from(remoteStreamsRef.current.entries()));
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
                console.log(`Connection state with ${remoteUserName}:`, peerConnection.connectionState);
                if (peerConnection.connectionState === 'disconnected' || peerConnection.connectionState === 'failed') {
                    console.log(`❌ Connection ${peerConnection.connectionState} with ${remoteUserName}`);
                }
            };

            // If initiator, create and send offer
            if (isInitiator) {
                const offer = await peerConnection.createOffer();
                await peerConnection.setLocalDescription(offer);

                socketRef.current.emit('offer', {
                    offer: peerConnection.localDescription,
                    to: userId
                });
                console.log('📤 Sent offer to:', remoteUserName, userId);
            }

            return peerConnection;
        } catch (error) {
            console.error('Error creating peer connection:', error);
        }
    };

    const handleOffer = async (offer, from, senderName) => {
        try {
            let peerConnection = peerConnectionsRef.current.get(from);

            if (!peerConnection) {
                peerConnection = await createPeerConnection(from, senderName, false);
            }

            await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
            const answer = await peerConnection.createAnswer();
            await peerConnection.setLocalDescription(answer);

            socketRef.current.emit('answer', {
                answer: peerConnection.localDescription,
                to: from
            });
            console.log('📤 Sent answer to:', senderName, from);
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

        // Force re-render to update video grid
        setRemoteVideos(Array.from(remoteStreamsRef.current.entries()));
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
            socketRef.current.emit('chat-message', {
                roomId: meetingId,
                message: messageInput,
                sender: userName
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
        const participantName = participants.get(userId) || 'Participant';

        useEffect(() => {
            if (videoRef.current && stream) {
                videoRef.current.srcObject = stream;
                console.log('✅ Set video stream for:', participantName, userId);
            }
        }, [stream, participantName, userId]);

        return (
            <div className="relative bg-gradient-to-br from-gray-800 to-gray-900 rounded-xl lg:rounded-2xl overflow-hidden shadow-xl border border-gray-700 aspect-video">
                <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    className="w-full h-full object-cover"
                />
                <div className="absolute bottom-2 sm:bottom-4 left-2 sm:left-4 bg-black/70 backdrop-blur-sm px-2 sm:px-4 py-1 sm:py-2 rounded-full flex items-center space-x-1 sm:space-x-2">
                    <User className="w-3 h-3 sm:w-4 sm:h-4 text-blue-400" />
                    <span className="text-white text-xs sm:text-sm font-semibold">{participantName}</span>
                </div>
            </div>
        );
    };

    // Username prompt modal
    if (showNamePrompt) {
        return (
            <div className="h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-gray-900 flex items-center justify-center p-4">
                <div className="bg-gray-800 rounded-3xl shadow-2xl p-8 max-w-md w-full border border-gray-700">
                    <div className="text-center mb-8">
                        <div className="w-20 h-20 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-full flex items-center justify-center mx-auto mb-4">
                            <Video className="w-10 h-10 text-white" />
                        </div>
                        <h2 className="text-3xl font-bold text-white mb-2">Join Meeting</h2>
                        <p className="text-gray-400">Enter your name to continue</p>
                    </div>
                    <form onSubmit={handleJoinMeeting} className="space-y-6">
                        <div>
                            <label className="block text-sm font-semibold text-gray-300 mb-2">
                                Your Name
                            </label>
                            <input
                                type="text"
                                value={tempName}
                                onChange={(e) => setTempName(e.target.value)}
                                placeholder="Enter your name"
                                className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl focus:outline-none focus:border-blue-500 text-white placeholder-gray-500"
                                autoFocus
                                required
                                maxLength={30}
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={!tempName.trim()}
                            className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:from-gray-600 disabled:to-gray-700 disabled:cursor-not-allowed text-white py-3 rounded-xl font-semibold transition-all shadow-lg hover:shadow-xl transform hover:scale-105 disabled:transform-none"
                        >
                            Join Meeting
                        </button>
                    </form>
                </div>
            </div>
        );
    }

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
                    <p className="text-gray-400 text-sm">Welcome, {userName}!</p>
                    <p className="text-gray-500 text-xs mt-2">Please allow camera and microphone access</p>
                </div>
            </div>
        );
    }

    return (
        <div className="h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 flex flex-col">
            {/* Header */}
            <header className="bg-gray-800/90 backdrop-blur-md text-white px-3 sm:px-6 py-3 sm:py-4 flex items-center justify-between border-b border-gray-700 shadow-xl flex-wrap gap-2">
                <div className="flex items-center space-x-2 sm:space-x-4">
                    <div className="flex items-center space-x-2 sm:space-x-3">
                        <div className="p-1.5 sm:p-2 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-lg sm:rounded-xl">
                            <Video className="w-4 h-4 sm:w-5 sm:h-5" />
                        </div>
                        <div>
                            <h1 className="text-sm sm:text-lg font-bold">Meeting: {meetingId.substring(0, 8)}...</h1>
                            <p className="text-[10px] sm:text-xs text-gray-400 hidden sm:block">{connectionStatus}</p>
                        </div>
                    </div>
                    <div className="flex items-center space-x-1 sm:space-x-2 bg-gray-700/50 px-2 sm:px-4 py-1 sm:py-2 rounded-full border border-gray-600">
                        <Users className="w-3 h-3 sm:w-4 sm:h-4 text-blue-400" />
                        <span className="text-xs sm:text-sm font-semibold">{participantCount}</span>
                    </div>
                </div>
                <button
                    onClick={copyMeetingLink}
                    className="flex items-center space-x-1 sm:space-x-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-3 sm:px-5 py-1.5 sm:py-2.5 rounded-lg sm:rounded-xl transition-all shadow-lg hover:shadow-xl transform hover:scale-105 text-xs sm:text-sm"
                >
                    {copied ? <Check className="w-3 h-3 sm:w-4 sm:h-4" /> : <Copy className="w-3 h-3 sm:w-4 sm:h-4" />}
                    <span className="font-semibold">{copied ? 'Copied!' : 'Copy Link'}</span>
                </button>
            </header>

            {/* Main Content */}
            <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
                {/* Video Grid */}
                <div className="flex-1 p-3 sm:p-6 overflow-y-auto">
                    <div className={`grid gap-3 sm:gap-6 auto-rows-fr ${participantCount === 1 ? 'grid-cols-1' :
                        participantCount === 2 ? 'grid-cols-1 lg:grid-cols-2' :
                            participantCount <= 4 ? 'grid-cols-1 sm:grid-cols-2' :
                                participantCount <= 6 ? 'grid-cols-2 lg:grid-cols-3' :
                                    'grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
                        }`}>
                        {/* Local Video */}
                        <div className="relative bg-gradient-to-br from-gray-800 to-gray-900 rounded-xl lg:rounded-2xl overflow-hidden shadow-2xl border border-gray-700 aspect-video">
                            {isVideoOff ? (
                                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-800 to-gray-900">
                                    <div className="w-16 h-16 sm:w-28 sm:h-28 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-full flex items-center justify-center shadow-2xl">
                                        <span className="text-2xl sm:text-4xl font-bold text-white">{userName.charAt(0).toUpperCase()}</span>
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
                            <div className="absolute bottom-2 sm:bottom-4 left-2 sm:left-4 bg-black/70 backdrop-blur-sm px-2 sm:px-4 py-1 sm:py-2 rounded-full flex items-center space-x-1 sm:space-x-2">
                                <User className="w-3 h-3 sm:w-4 sm:h-4 text-green-400" />
                                <span className="text-white text-xs sm:text-sm font-semibold">{userName} (You)</span>
                            </div>
                            {isMuted && (
                                <div className="absolute top-2 sm:top-4 right-2 sm:right-4 bg-red-500 p-1.5 sm:p-2.5 rounded-full shadow-lg">
                                    <MicOff className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                                </div>
                            )}
                            {isVideoOff && (
                                <div className="absolute top-2 sm:top-4 left-2 sm:left-4 bg-gray-700 p-1.5 sm:p-2.5 rounded-full shadow-lg">
                                    <VideoOff className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                                </div>
                            )}
                        </div>

                        {/* Remote Videos */}
                        {remoteVideos.map(([userId, stream]) => (
                            <RemoteVideo key={userId} userId={userId} stream={stream} />
                        ))}
                    </div>
                </div>

                {/* Chat Sidebar */}
                {showChat && (
                    <div className="w-full lg:w-96 bg-gray-800 border-t lg:border-t-0 lg:border-l border-gray-700 flex flex-col shadow-2xl max-h-96 lg:max-h-none">
                        <div className="p-3 sm:p-5 border-b border-gray-700 bg-gray-800/90 flex items-center justify-between">
                            <div>
                                <h3 className="font-bold text-white text-base sm:text-lg">Meeting Chat</h3>
                                <p className="text-xs text-gray-400 mt-1">{chatMessages.length} messages</p>
                            </div>
                            <button
                                onClick={() => setShowChat(false)}
                                className="lg:hidden text-gray-400 hover:text-white"
                            >
                                <Check className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-2 sm:space-y-3 bg-gray-900/50">
                            {chatMessages.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-full text-center">
                                    <MessageSquare className="w-12 h-12 sm:w-16 sm:h-16 text-gray-600 mb-4" />
                                    <p className="text-gray-500 text-xs sm:text-sm">No messages yet</p>
                                </div>
                            ) : (
                                chatMessages.map((msg, idx) => (
                                    <div key={idx} className="bg-gray-800 rounded-lg sm:rounded-xl p-3 sm:p-4 shadow-lg border border-gray-700">
                                        <div className="flex justify-between mb-1 sm:mb-2">
                                            <span className="font-bold text-xs sm:text-sm text-blue-400">{msg.sender}</span>
                                            <span className="text-[10px] sm:text-xs text-gray-500">
                                                {new Date(msg.timestamp).toLocaleTimeString()}
                                            </span>
                                        </div>
                                        <p className="text-xs sm:text-sm text-gray-200">{msg.message}</p>
                                    </div>
                                ))
                            )}
                            <div ref={chatEndRef} />
                        </div>
                        <form onSubmit={sendMessage} className="p-3 sm:p-4 border-t border-gray-700 bg-gray-800">
                            <div className="flex space-x-2 sm:space-x-3">
                                <input
                                    type="text"
                                    value={messageInput}
                                    onChange={(e) => setMessageInput(e.target.value)}
                                    placeholder="Type a message..."
                                    className="flex-1 px-3 sm:px-4 py-2 sm:py-3 text-sm bg-gray-900 border border-gray-700 rounded-lg sm:rounded-xl focus:outline-none focus:border-blue-500 text-white"
                                />
                                <button
                                    type="submit"
                                    className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white p-2 sm:p-3 rounded-lg sm:rounded-xl"
                                >
                                    <Send className="w-4 h-4 sm:w-5 sm:h-5" />
                                </button>
                            </div>
                        </form>
                    </div>
                )}
            </div>

            {/* Footer Controls */}
            <div className="bg-gray-800/90 backdrop-blur-md px-3 sm:px-6 py-3 sm:py-5 border-t border-gray-700 shadow-2xl">
                <div className="max-w-4xl mx-auto flex items-center justify-center space-x-2 sm:space-x-4">
                    <button
                        onClick={toggleMute}
                        title={isMuted ? "Unmute" : "Mute"}
                        className={`p-3 sm:p-5 rounded-xl sm:rounded-2xl transition-all transform hover:scale-110 shadow-lg ${isMuted
                            ? 'bg-gradient-to-br from-red-500 to-red-600'
                            : 'bg-gradient-to-br from-gray-700 to-gray-800'
                            }`}
                    >
                        {isMuted ? <MicOff className="w-5 h-5 sm:w-6 sm:h-6 text-white" /> : <Mic className="w-5 h-5 sm:w-6 sm:h-6 text-white" />}
                    </button>

                    <button
                        onClick={toggleVideo}
                        title={isVideoOff ? "Turn on camera" : "Turn off camera"}
                        className={`p-3 sm:p-5 rounded-xl sm:rounded-2xl transition-all transform hover:scale-110 shadow-lg ${isVideoOff
                            ? 'bg-gradient-to-br from-red-500 to-red-600'
                            : 'bg-gradient-to-br from-gray-700 to-gray-800'
                            }`}
                    >
                        {isVideoOff ? <VideoOff className="w-5 h-5 sm:w-6 sm:h-6 text-white" /> : <Video className="w-5 h-5 sm:w-6 sm:h-6 text-white" />}
                    </button>

                    <button
                        onClick={leaveMeeting}
                        title="Leave meeting"
                        className="p-3 sm:p-5 rounded-xl sm:rounded-2xl bg-gradient-to-br from-red-500 to-red-600 transition-all transform hover:scale-110 shadow-lg"
                    >
                        <PhoneOff className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                    </button>

                    <button
                        onClick={() => setShowChat(!showChat)}
                        title={showChat ? "Hide chat" : "Show chat"}
                        className={`relative p-3 sm:p-5 rounded-xl sm:rounded-2xl transition-all transform hover:scale-110 shadow-lg ${showChat
                            ? 'bg-gradient-to-br from-blue-600 to-indigo-600'
                            : 'bg-gradient-to-br from-gray-700 to-gray-800'
                            }`}
                    >
                        <MessageSquare className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                        {chatMessages.length > 0 && !showChat && (
                            <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] sm:text-xs w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center font-bold">
                                {chatMessages.length > 9 ? '9+' : chatMessages.length}
                            </span>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}
