'use client''use client'



import { useState, useEffect, useRef } from 'react'import { useState, useEffect, useRef } from 'react'

import { useRouter } from 'next/navigation'import { useRouter } from 'next/navigation'

// Commented out temporarily - will use when Socket.io server is running// Commented out temporarily - will use when Socket.io server is running

// import io from 'socket.io-client'// import io from 'socket.io-client'

// import SimplePeer from 'simple-peer'// import SimplePeer from 'simple-peer'

import { import { 

  Mic,   Mic, 

  MicOff,   MicOff, 

  Video,   Video, 

  VideoOff,   VideoOff, 

  PhoneOff,   PhoneOff, 

  Copy,   Copy, 

  MessageSquare,  MessageSquare,

  Users,  Users,

  Send  Send

} from 'lucide-react'} from 'lucide-react'



export default function MeetingRoom({ meetingId }) {export default function MeetingRoom({ meetingId }) {

  const router = useRouter()  const router = useRouter()

  const [isMuted, setIsMuted] = useState(false)  const [isMuted, setIsMuted] = useState(false)

  const [isVideoOff, setIsVideoOff] = useState(false)  const [isVideoOff, setIsVideoOff] = useState(false)

  const [showChat, setShowChat] = useState(false)  const [showChat, setShowChat] = useState(false)

  const [participants, setParticipants] = useState(1)  const [participants, setParticipants] = useState(1)

  const [copied, setCopied] = useState(false)  const [copied, setCopied] = useState(false)

  const [messages, setMessages] = useState([])  const [messages, setMessages] = useState([])

  const [newMessage, setNewMessage] = useState('')  const [newMessage, setNewMessage] = useState('')

  const [peers, setPeers] = useState([])  const [peers, setPeers] = useState([])

    

  const videoRef = useRef(null)  const videoRef = useRef(null)

  const socketRef = useRef(null)  const socketRef = useRef(null)

  const streamRef = useRef(null)  const streamRef = useRef(null)

  const peersRef = useRef([])  const peersRef = useRef([])

  const chatEndRef = useRef(null)  const chatEndRef = useRef(null)



  useEffect(() => {  useEffect(() => {

    // Commented out Socket.io for now - works without it for single user    // Commented out Socket.io for now - works without it for single user

    // socketRef.current = io('http://localhost:3000')    // socketRef.current = io('http://localhost:3000')



    const initializeMedia = async () => {    const initializeMedia = async () => {

      try {      try {

        const mediaStream = await navigator.mediaDevices.getUserMedia({        const mediaStream = await navigator.mediaDevices.getUserMedia({

          video: true,          video: true,

          audio: true          audio: true

        })        })

        streamRef.current = mediaStream        streamRef.current = mediaStream

        if (videoRef.current) {        if (videoRef.current) {

          videoRef.current.srcObject = mediaStream          videoRef.current.srcObject = mediaStream

        }        }



        // socketRef.current.emit('join-meeting', meetingId)        // socketRef.current.emit('join-meeting', meetingId)



        // Try to save to database, but continue without it        // Try to save to database, but continue without it

        try {        try {

          await fetch('/api/meetings', {          await fetch('/api/meetings', {

            method: 'POST',            method: 'POST',

            headers: {            headers: {

              'Content-Type': 'application/json',              'Content-Type': 'application/json',

            },            },

            body: JSON.stringify({            body: JSON.stringify({

              meetingId,              meetingId,

              hostName: 'User',              hostName: 'User',

            }),            }),

          })          })

        } catch (error) {        } catch (error) {

          console.log('Database not available, continuing without it')          console.log('Database not available, continuing without it')

        }        }



        try {        try {

          await fetch('/api/participants', {          await fetch('/api/participants', {

            method: 'POST',            method: 'POST',

            headers: {            headers: {

              'Content-Type': 'application/json',              'Content-Type': 'application/json',

            },            },

            body: JSON.stringify({            body: JSON.stringify({

              meetingId,              meetingId,

              participantName: 'User',              participantName: 'User',

              socketId: 'local-user',              socketId: 'local-user',

            }),            }),

          })          })

        } catch (error) {        } catch (error) {

          console.log('Database not available')          console.log('Database not available')

        }        }



      } catch (error) {      } catch (error) {

        console.error('Error accessing media:', error)        console.error('Error accessing media:', error)

        alert('Please allow camera and microphone access to join the meeting')        alert('Please allow camera and microphone access to join the meeting')

      }      }

    }    }



    initializeMedia()    initializeMedia()



    /* Commented out Socket.io events - will work when Socket.io server is running    /* Commented out Socket.io events - will work when Socket.io server is running

    socketRef.current.on('user-joined', (userId) => {    socketRef.current.on('user-joined', (userId) => {

      console.log('User joined:', userId)      console.log('User joined:', userId)

      setParticipants(prev => prev + 1)      setParticipants(prev => prev + 1)

            

      const peer = createPeer(userId, socketRef.current.id, streamRef.current)      const peer = createPeer(userId, socketRef.current.id, streamRef.current)

      peersRef.current.push({      peersRef.current.push({

        peerID: userId,        peerID: userId,

        peer,        peer,

      })      })

      setPeers(prevPeers => [...prevPeers, { peerID: userId, peer }])      setPeers(prevPeers => [...prevPeers, { peerID: userId, peer }])

    })    })



    socketRef.current.on('offer', ({ offer, from }) => {    socketRef.current.on('offer', ({ offer, from }) => {

      console.log('Received offer from:', from)      console.log('Received offer from:', from)

      const peer = addPeer(offer, from, streamRef.current)      const peer = addPeer(offer, from, streamRef.current)

      peersRef.current.push({      peersRef.current.push({

        peerID: from,        peerID: from,

        peer,        peer,

      })      })

      setPeers(prevPeers => [...prevPeers, { peerID: from, peer }])      setPeers(prevPeers => [...prevPeers, { peerID: from, peer }])

    })    })



    socketRef.current.on('answer', ({ answer, from }) => {    socketRef.current.on('answer', ({ answer, from }) => {

      console.log('Received answer from:', from)      console.log('Received answer from:', from)

      const item = peersRef.current.find(p => p.peerID === from)      const item = peersRef.current.find(p => p.peerID === from)

      if (item) {      if (item) {

        item.peer.signal(answer)        item.peer.signal(answer)

      }      }

    })    })



    socketRef.current.on('ice-candidate', ({ candidate, from }) => {    socketRef.current.on('ice-candidate', ({ candidate, from }) => {

      const item = peersRef.current.find(p => p.peerID === from)      const item = peersRef.current.find(p => p.peerID === from)

      if (item) {      if (item) {

        item.peer.signal(candidate)        item.peer.signal(candidate)

      }      }

    })    })



    socketRef.current.on('user-left', (userId) => {    socketRef.current.on('user-left', (userId) => {

      console.log('User left:', userId)      console.log('User left:', userId)

      setParticipants(prev => Math.max(1, prev - 1))      setParticipants(prev => Math.max(1, prev - 1))

      const peerObj = peersRef.current.find(p => p.peerID === userId)      const peerObj = peersRef.current.find(p => p.peerID === userId)

      if (peerObj) {      if (peerObj) {

        peerObj.peer.destroy()        peerObj.peer.destroy()

      }      }

      peersRef.current = peersRef.current.filter(p => p.peerID !== userId)      peersRef.current = peersRef.current.filter(p => p.peerID !== userId)

      setPeers(peersRef.current)      setPeers(peersRef.current)

    })    })



    socketRef.current.on('receive-message', (messageData) => {    socketRef.current.on('receive-message', (messageData) => {

      setMessages(prev => [...prev, messageData])      setMessages(prev => [...prev, messageData])

    })    })

    */    */



    // Cleanup    // Cleanup

    return () => {    return () => {

      if (streamRef.current) {      if (streamRef.current) {

        streamRef.current.getTracks().forEach(track => track.stop())        streamRef.current.getTracks().forEach(track => track.stop())

      }      }

      // Commented out Socket.io disconnect      // Commented out Socket.io disconnect

      // if (socketRef.current) {      // if (socketRef.current) {

      //   socketRef.current.emit('leave-meeting', meetingId)      //   socketRef.current.emit('leave-meeting', meetingId)

      //   socketRef.current.disconnect()      //   socketRef.current.disconnect()

      // }      // }

      peersRef.current.forEach(({ peer }) => {      peersRef.current.forEach(({ peer }) => {

        if (peer && peer.destroy) peer.destroy()        if (peer && peer.destroy) peer.destroy()

      })      })

    }    }

  }, [meetingId])  }, [meetingId])



  useEffect(() => {  useEffect(() => {

    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })

  }, [messages])  }, [messages])



  // These functions are commented out because SimplePeer is not imported  function createPeer(userToSignal, callerID, stream) {

  // Uncomment when SimplePeer import is enabled    const peer = new SimplePeer({

  /*      initiator: true,

  function createPeer(userToSignal, callerID, stream) {      trickle: false,

    const peer = new SimplePeer({      stream,

      initiator: true,    })

      trickle: false,

      stream,    peer.on('signal', signal => {

    })      socketRef.current.emit('offer', { offer: signal, to: userToSignal })

    })

    peer.on('signal', signal => {

      socketRef.current.emit('offer', { offer: signal, to: userToSignal })    return peer

    })  }



    return peer  function addPeer(incomingSignal, callerID, stream) {

  }    const peer = new SimplePeer({

      initiator: false,

  function addPeer(incomingSignal, callerID, stream) {      trickle: false,

    const peer = new SimplePeer({      stream,

      initiator: false,    })

      trickle: false,

      stream,    peer.on('signal', signal => {

    })      socketRef.current.emit('answer', { answer: signal, to: callerID })

    })

    peer.on('signal', signal => {

      socketRef.current.emit('answer', { answer: signal, to: callerID })    peer.signal(incomingSignal)

    })

    return peer

    peer.signal(incomingSignal)  }



    return peer  const toggleMute = () => {

  }    if (streamRef.current) {

  */      streamRef.current.getAudioTracks().forEach(track => {

        track.enabled = !track.enabled

  const toggleMute = () => {      })

    if (streamRef.current) {      setIsMuted(!isMuted)

      streamRef.current.getAudioTracks().forEach(track => {    }

        track.enabled = !track.enabled  }

      })

      setIsMuted(!isMuted)  const toggleVideo = () => {

    }    if (streamRef.current) {

  }      streamRef.current.getVideoTracks().forEach(track => {

        track.enabled = !track.enabled

  const toggleVideo = () => {      })

    if (streamRef.current) {      setIsVideoOff(!isVideoOff)

      streamRef.current.getVideoTracks().forEach(track => {    }

        track.enabled = !track.enabled  }

      })

      setIsVideoOff(!isVideoOff)  const handleLeaveMeeting = async () => {

    }    if (streamRef.current) {

  }      streamRef.current.getTracks().forEach(track => track.stop())

    }

  const handleLeaveMeeting = async () => {    // Commented out Socket.io

    if (streamRef.current) {    // if (socketRef.current) {

      streamRef.current.getTracks().forEach(track => track.stop())    //   socketRef.current.emit('leave-meeting', meetingId)

    }    //   socketRef.current.disconnect()

    // Commented out Socket.io    // }

    // if (socketRef.current) {    

    //   socketRef.current.emit('leave-meeting', meetingId)    try {

    //   socketRef.current.disconnect()      await fetch(`/api/participants?meetingId=${meetingId}&socketId=local-user`, {

    // }        method: 'DELETE',

          })

    try {    } catch (error) {

      await fetch(`/api/participants?meetingId=${meetingId}&socketId=local-user`, {      console.log('Database not available')

        method: 'DELETE',    }

      })    

    } catch (error) {    router.push('/')

      console.log('Database not available')  }

    }

      const copyMeetingLink = () => {

    router.push('/')    const meetingUrl = `${window.location.origin}/meeting/${meetingId}`

  }    navigator.clipboard.writeText(meetingUrl)

    setCopied(true)

  const copyMeetingLink = () => {    setTimeout(() => setCopied(false), 2000)

    const meetingUrl = `${window.location.origin}/meeting/${meetingId}`  }

    navigator.clipboard.writeText(meetingUrl)

    setCopied(true)  const handleSendMessage = async (e) => {

    setTimeout(() => setCopied(false), 2000)    e.preventDefault()

  }    if (newMessage.trim()) {

      const messageData = {

  const handleSendMessage = async (e) => {        sender: 'You',

    e.preventDefault()        message: newMessage,

    if (newMessage.trim()) {        timestamp: new Date(),

      const messageData = {      }

        sender: 'You',      

        message: newMessage,      // Add message to local state immediately

        timestamp: new Date(),      setMessages(prev => [...prev, messageData])

      }      

            // Commented out Socket.io emit

      // Add message to local state immediately      // socketRef.current.emit('send-message', {

      setMessages(prev => [...prev, messageData])      //   meetingId,

            //   sender: 'You',

      // Commented out Socket.io emit      //   message: newMessage,

      // socketRef.current.emit('send-message', {      // })

      //   meetingId,      

      //   sender: 'You',      // Try to save to database

      //   message: newMessage,      try {

      // })        await fetch('/api/messages', {

                method: 'POST',

      // Try to save to database          headers: {

      try {            'Content-Type': 'application/json',

        await fetch('/api/messages', {          },

          method: 'POST',          body: JSON.stringify({

          headers: {            meetingId,

            'Content-Type': 'application/json',            sender: 'You',

          },            message: newMessage,

          body: JSON.stringify({          }),

            meetingId,        })

            sender: 'You',      } catch (error) {

            message: newMessage,        console.log('Database not available')

          }),      }

        })      

      } catch (error) {      setNewMessage('')

        console.log('Database not available')    }

      }  }

      

      setNewMessage('')  return (

    }    <div className="h-screen bg-gray-900 flex flex-col">

  }      <header className="bg-gray-800 text-white px-4 py-3 flex items-center justify-between">

        <div className="flex items-center space-x-4">

  return (          <h1 className="text-lg font-semibold">Meeting: {meetingId.substring(0, 8)}...</h1>

    <div className="h-screen bg-gray-900 flex flex-col">          <div className="flex items-center space-x-2 bg-gray-700 px-3 py-1 rounded-full">

      <header className="bg-gray-800 text-white px-4 py-3 flex items-center justify-between">            <Users className="w-4 h-4" />

        <div className="flex items-center space-x-4">            <span className="text-sm">{participants}</span>

          <h1 className="text-lg font-semibold">Meeting: {meetingId.substring(0, 8)}...</h1>          </div>

          <div className="flex items-center space-x-2 bg-gray-700 px-3 py-1 rounded-full">        </div>

            <Users className="w-4 h-4" />        <button

            <span className="text-sm">{participants}</span>          onClick={copyMeetingLink}

          </div>          className="flex items-center space-x-2 bg-primary hover:bg-blue-700 px-4 py-2 rounded-lg transition-colors"

        </div>        >

        <button          <Copy className="w-4 h-4" />

          onClick={copyMeetingLink}          <span className="text-sm">{copied ? 'Copied!' : 'Copy Link'}</span>

          className="flex items-center space-x-2 bg-primary hover:bg-blue-700 px-4 py-2 rounded-lg transition-colors"        </button>

        >      </header>

          <Copy className="w-4 h-4" />

          <span className="text-sm">{copied ? 'Copied!' : 'Copy Link'}</span>      <div className="flex-1 flex overflow-hidden">

        </button>        <div className="flex-1 p-4">

      </header>          <div className="h-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">

            <div className="relative bg-gray-800 rounded-xl overflow-hidden shadow-lg">

      <div className="flex-1 flex overflow-hidden">              <video

        <div className="flex-1 p-4">                ref={videoRef}

          <div className="h-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">                autoPlay

            <div className="relative bg-gray-800 rounded-xl overflow-hidden shadow-lg">                muted

              <video                playsInline

                ref={videoRef}                className="w-full h-full object-cover"

                autoPlay              />

                muted              {isVideoOff && (

                playsInline                <div className="absolute inset-0 flex items-center justify-center bg-gray-700">

                className="w-full h-full object-cover"                  <div className="w-24 h-24 bg-gray-600 rounded-full flex items-center justify-center">

              />                    <span className="text-3xl font-bold text-white">You</span>

              {isVideoOff && (                  </div>

                <div className="absolute inset-0 flex items-center justify-center bg-gray-700">                </div>

                  <div className="w-24 h-24 bg-gray-600 rounded-full flex items-center justify-center">              )}

                    <span className="text-3xl font-bold text-white">You</span>              <div className="absolute bottom-4 left-4 bg-black bg-opacity-50 px-3 py-1 rounded-full">

                  </div>                <span className="text-white text-sm font-medium">You</span>

                </div>              </div>

              )}              {isMuted && (

              <div className="absolute bottom-4 left-4 bg-black bg-opacity-50 px-3 py-1 rounded-full">                <div className="absolute top-4 right-4 bg-red-500 p-2 rounded-full">

                <span className="text-white text-sm font-medium">You</span>                  <MicOff className="w-4 h-4 text-white" />

              </div>                </div>

              {isMuted && (              )}

                <div className="absolute top-4 right-4 bg-red-500 p-2 rounded-full">            </div>

                  <MicOff className="w-4 h-4 text-white" />

                </div>            {peers.map((peer, index) => (

              )}              <RemoteVideo key={peer.peerID} peer={peer.peer} index={index} />

            </div>            ))}



            {peers.map((peer, index) => (            {peers.length === 0 && (

              <RemoteVideo key={peer.peerID} peer={peer.peer} index={index} />              <div className="relative bg-gray-800 rounded-xl overflow-hidden shadow-lg flex items-center justify-center">

            ))}                <div className="text-center">

                  <div className="w-24 h-24 bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">

            {peers.length === 0 && (                    <Users className="w-12 h-12 text-gray-500" />

              <div className="relative bg-gray-800 rounded-xl overflow-hidden shadow-lg flex items-center justify-center">                  </div>

                <div className="text-center">                  <p className="text-gray-400">Waiting for others to join...</p>

                  <div className="w-24 h-24 bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">                </div>

                    <Users className="w-12 h-12 text-gray-500" />              </div>

                  </div>            )}

                  <p className="text-gray-400">Waiting for others to join...</p>          </div>

                </div>        </div>

              </div>

            )}        {showChat && (

          </div>          <div className="w-80 bg-white border-l flex flex-col">

        </div>            <div className="p-4 border-b">

              <h3 className="font-semibold text-gray-900">Meeting Chat</h3>

        {showChat && (            </div>

          <div className="w-80 bg-white border-l flex flex-col">            <div className="flex-1 overflow-y-auto p-4 space-y-3">

            <div className="p-4 border-b">              {messages.length === 0 ? (

              <h3 className="font-semibold text-gray-900">Meeting Chat</h3>                <p className="text-gray-500 text-center text-sm">No messages yet</p>

            </div>              ) : (

            <div className="flex-1 overflow-y-auto p-4 space-y-3">                messages.map((msg, index) => (

              {messages.length === 0 ? (                  <div key={index} className="bg-gray-100 rounded-lg p-3">

                <p className="text-gray-500 text-center text-sm">No messages yet</p>                    <div className="flex items-center justify-between mb-1">

              ) : (                      <span className="font-semibold text-sm text-gray-900">{msg.sender}</span>

                messages.map((msg, index) => (                      <span className="text-xs text-gray-500">

                  <div key={index} className="bg-gray-100 rounded-lg p-3">                        {new Date(msg.timestamp).toLocaleTimeString()}

                    <div className="flex items-center justify-between mb-1">                      </span>

                      <span className="font-semibold text-sm text-gray-900">{msg.sender}</span>                    </div>

                      <span className="text-xs text-gray-500">                    <p className="text-sm text-gray-700">{msg.message}</p>

                        {new Date(msg.timestamp).toLocaleTimeString()}                  </div>

                      </span>                ))

                    </div>              )}

                    <p className="text-sm text-gray-700">{msg.message}</p>              <div ref={chatEndRef} />

                  </div>            </div>

                ))            <form onSubmit={handleSendMessage} className="p-4 border-t">

              )}              <div className="flex space-x-2">

              <div ref={chatEndRef} />                <input

            </div>                  type="text"

            <form onSubmit={handleSendMessage} className="p-4 border-t">                  value={newMessage}

              <div className="flex space-x-2">                  onChange={(e) => setNewMessage(e.target.value)}

                <input                  placeholder="Type a message..."

                  type="text"                  className="flex-1 px-4 py-2 border rounded-lg focus:outline-none focus:border-primary"

                  value={newMessage}                />

                  onChange={(e) => setNewMessage(e.target.value)}                <button

                  placeholder="Type a message..."                  type="submit"

                  className="flex-1 px-4 py-2 border rounded-lg focus:outline-none focus:border-primary"                  className="bg-primary hover:bg-blue-700 text-white p-2 rounded-lg transition-colors"

                />                >

                <button                  <Send className="w-5 h-5" />

                  type="submit"                </button>

                  className="bg-primary hover:bg-blue-700 text-white p-2 rounded-lg transition-colors"              </div>

                >            </form>

                  <Send className="w-5 h-5" />          </div>

                </button>        )}

              </div>      </div>

            </form>

          </div>      <div className="bg-gray-800 px-4 py-4">

        )}        <div className="max-w-4xl mx-auto flex items-center justify-center space-x-4">

      </div>          <button

            onClick={toggleMute}

      <div className="bg-gray-800 px-4 py-4">            className={`p-4 rounded-full transition-all ${

        <div className="max-w-4xl mx-auto flex items-center justify-center space-x-4">              isMuted 

          <button                ? 'bg-red-500 hover:bg-red-600' 

            onClick={toggleMute}                : 'bg-gray-700 hover:bg-gray-600'

            className={`p-4 rounded-full transition-all ${            }`}

              isMuted             title={isMuted ? 'Unmute' : 'Mute'}

                ? 'bg-red-500 hover:bg-red-600'           >

                : 'bg-gray-700 hover:bg-gray-600'            {isMuted ? (

            }`}              <MicOff className="w-6 h-6 text-white" />

            title={isMuted ? 'Unmute' : 'Mute'}            ) : (

          >              <Mic className="w-6 h-6 text-white" />

            {isMuted ? (            )}

              <MicOff className="w-6 h-6 text-white" />          </button>

            ) : (

              <Mic className="w-6 h-6 text-white" />          <button

            )}            onClick={toggleVideo}

          </button>            className={`p-4 rounded-full transition-all ${

              isVideoOff 

          <button                ? 'bg-red-500 hover:bg-red-600' 

            onClick={toggleVideo}                : 'bg-gray-700 hover:bg-gray-600'

            className={`p-4 rounded-full transition-all ${            }`}

              isVideoOff             title={isVideoOff ? 'Turn on camera' : 'Turn off camera'}

                ? 'bg-red-500 hover:bg-red-600'           >

                : 'bg-gray-700 hover:bg-gray-600'            {isVideoOff ? (

            }`}              <VideoOff className="w-6 h-6 text-white" />

            title={isVideoOff ? 'Turn on camera' : 'Turn off camera'}            ) : (

          >              <Video className="w-6 h-6 text-white" />

            {isVideoOff ? (            )}

              <VideoOff className="w-6 h-6 text-white" />          </button>

            ) : (

              <Video className="w-6 h-6 text-white" />          <button

            )}            onClick={handleLeaveMeeting}

          </button>            className="p-4 rounded-full bg-red-500 hover:bg-red-600 transition-all"

            title="Leave meeting"

          <button          >

            onClick={handleLeaveMeeting}            <PhoneOff className="w-6 h-6 text-white" />

            className="p-4 rounded-full bg-red-500 hover:bg-red-600 transition-all"          </button>

            title="Leave meeting"

          >          <button

            <PhoneOff className="w-6 h-6 text-white" />            onClick={() => setShowChat(!showChat)}

          </button>            className={`p-4 rounded-full transition-all ${

              showChat 

          <button                ? 'bg-primary hover:bg-blue-700' 

            onClick={() => setShowChat(!showChat)}                : 'bg-gray-700 hover:bg-gray-600'

            className={`p-4 rounded-full transition-all ${            }`}

              showChat             title="Toggle chat"

                ? 'bg-primary hover:bg-blue-700'           >

                : 'bg-gray-700 hover:bg-gray-600'            <MessageSquare className="w-6 h-6 text-white" />

            }`}          </button>

            title="Toggle chat"        </div>

          >      </div>

            <MessageSquare className="w-6 h-6 text-white" />    </div>

          </button>  )

        </div>}

      </div>

    </div>function RemoteVideo({ peer, index }) {

  )  const ref = useRef()

}

  useEffect(() => {

function RemoteVideo({ peer, index }) {    peer.on('stream', stream => {

  const ref = useRef()      ref.current.srcObject = stream

    })

  useEffect(() => {  }, [peer])

    peer.on('stream', stream => {

      ref.current.srcObject = stream  return (

    })    <div className="relative bg-gray-800 rounded-xl overflow-hidden shadow-lg">

  }, [peer])      <video ref={ref} autoPlay playsInline className="w-full h-full object-cover" />

      <div className="absolute bottom-4 left-4 bg-black bg-opacity-50 px-3 py-1 rounded-full">

  return (        <span className="text-white text-sm font-medium">Participant {index + 1}</span>

    <div className="relative bg-gray-800 rounded-xl overflow-hidden shadow-lg">      </div>

      <video ref={ref} autoPlay playsInline className="w-full h-full object-cover" />    </div>

      <div className="absolute bottom-4 left-4 bg-black bg-opacity-50 px-3 py-1 rounded-full">  )

        <span className="text-white text-sm font-medium">Participant {index + 1}</span>}

      </div>
    </div>
  )
}
