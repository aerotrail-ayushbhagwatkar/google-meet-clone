'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Video, Plus, Keyboard, Shield, Zap, Users as UsersIcon, Globe, Sparkles } from 'lucide-react'

export default function HomePage() {
    const router = useRouter()
    const [meetingCode, setMeetingCode] = useState('')
    const [showJoinInput, setShowJoinInput] = useState(false)
    const [isCreating, setIsCreating] = useState(false)

    const generateMeetingId = () => {
        return Math.random().toString(36).substring(2, 15) +
            Math.random().toString(36).substring(2, 15)
    }

    const handleCreateMeeting = async () => {
        setIsCreating(true)
        const meetingId = generateMeetingId()

        try {
            await fetch('/api/meetings', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    meetingId,
                    hostName: 'Host',
                }),
            })
        } catch (error) {
            console.log('Database not available, continuing without it')
        }

        setTimeout(() => {
            router.push(`/meeting/${meetingId}`)
        }, 500)
    }

    const handleJoinMeeting = (e) => {
        e.preventDefault()
        if (meetingCode.trim()) {
            router.push(`/meeting/${meetingCode.trim()}`)
        }
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-indigo-900 relative overflow-hidden">
            {/* Animated Background */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-20 left-10 w-96 h-96 bg-blue-600 rounded-full filter blur-3xl opacity-20 animate-blob"></div>
                <div className="absolute top-40 right-10 w-96 h-96 bg-purple-600 rounded-full filter blur-3xl opacity-20 animate-blob animation-delay-2000"></div>
                <div className="absolute -bottom-8 left-1/2 w-96 h-96 bg-indigo-600 rounded-full filter blur-3xl opacity-20 animate-blob animation-delay-4000"></div>
            </div>

            {/* Header */}
            <header className="bg-gray-900/50 backdrop-blur-xl border-b border-gray-800/50 sticky top-0 z-50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                            <div className="p-2.5 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-lg shadow-blue-500/50">
                                <Video className="w-7 h-7 text-white" />
                            </div>
                            <div>
                                <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">VideoMeet</h1>
                                <p className="text-xs text-gray-400">Professional Video Conferencing</p>
                            </div>
                        </div>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20 relative z-10">
                <div className="text-center max-w-5xl mx-auto">
                    {/* Hero Section */}
                    <div className="space-y-8 animate-fade-in">
                        <div className="inline-flex items-center space-x-2 bg-blue-500/10 border border-blue-500/30 text-blue-300 px-5 py-2.5 rounded-full text-sm font-medium backdrop-blur-sm">
                            <Sparkles className="w-4 h-4" />
                            <span>P2P Technology • 500+ Users • HD Quality</span>
                        </div>
                        <h2 className="text-5xl sm:text-6xl md:text-7xl font-bold text-white leading-tight">
                            Video Meetings
                            <br />
                            <span className="bg-gradient-to-r from-blue-400 via-indigo-400 to-purple-400 bg-clip-text text-transparent">Made Simple</span>
                        </h2>
                        <p className="text-lg sm:text-xl text-gray-300 leading-relaxed max-w-3xl mx-auto">
                            Connect with anyone, anywhere. Professional video conferencing with crystal-clear HD quality, secure encryption, and zero cost.
                        </p>

                        {/* Buttons */}
                        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
                            <button
                                onClick={handleCreateMeeting}
                                disabled={isCreating}
                                className="group w-full sm:w-auto flex items-center justify-center space-x-3 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white px-10 py-4 rounded-2xl font-semibold text-lg transition-all shadow-lg shadow-blue-500/50 hover:shadow-xl hover:shadow-blue-500/60 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isCreating ? (
                                    <>
                                        <div className="w-5 h-5 border-3 border-white border-t-transparent rounded-full animate-spin"></div>
                                        <span>Creating Meeting...</span>
                                    </>
                                ) : (
                                    <>
                                        <Plus className="w-6 h-6 group-hover:rotate-90 transition-transform" />
                                        <span>Start New Meeting</span>
                                    </>
                                )}
                            </button>

                            <button
                                onClick={() => setShowJoinInput(!showJoinInput)}
                                className="flex items-center space-x-2 text-blue-300 hover:text-white bg-gray-800/50 hover:bg-gray-700/50 px-8 py-4 rounded-2xl font-semibold text-lg transition-all border-2 border-gray-700 hover:border-blue-500 backdrop-blur-sm"
                            >
                                <Keyboard className="w-6 h-6" />
                                <span>Join with Code</span>
                            </button>

                        </div>
                        {showJoinInput && (
                            <form onSubmit={handleJoinMeeting} className="animate-slide-down max-w-2xl mx-auto">
                                <div className="flex flex-col sm:flex-row gap-3">
                                    <input
                                        type="text"
                                        value={meetingCode}
                                        onChange={(e) => setMeetingCode(e.target.value)}
                                        placeholder="Enter meeting code or link"
                                        className="flex-1 px-6 py-4 bg-gray-800/50 border-2 border-gray-700 text-white placeholder-gray-400 rounded-2xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/50 transition-all backdrop-blur-sm text-lg"
                                        autoFocus
                                    />
                                    <button
                                        type="submit"
                                        className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white px-10 py-4 rounded-2xl font-semibold text-lg transition-all shadow-lg shadow-blue-500/50 hover:shadow-xl"
                                    >
                                        Join Now
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>

                    {/* Features */}
                    <div className="mt-20 sm:mt-32 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                        <div className="group bg-gray-800/30 backdrop-blur-md p-8 rounded-3xl hover:bg-gray-800/50 transition-all transform hover:-translate-y-2 border border-gray-700/50 hover:border-blue-500/50">
                            <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform shadow-lg shadow-blue-500/50">
                                <Video className="w-8 h-8 text-white" />
                            </div>
                            <h3 className="text-xl font-bold mb-3 text-white">HD Video</h3>
                            <p className="text-gray-400 text-sm leading-relaxed">
                                Crystal clear 1080p video with adaptive bitrate
                            </p>
                        </div>

                        <div className="group bg-gray-800/30 backdrop-blur-md p-8 rounded-3xl hover:bg-gray-800/50 transition-all transform hover:-translate-y-2 border border-gray-700/50 hover:border-green-500/50">
                            <div className="w-16 h-16 bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform shadow-lg shadow-green-500/50">
                                <Zap className="w-8 h-8 text-white" />
                            </div>
                            <h3 className="text-xl font-bold mb-3 text-white">Fast & Reliable</h3>
                            <p className="text-gray-400 text-sm leading-relaxed">
                                Low latency P2P connections for real-time communication
                            </p>
                        </div>

                        <div className="group bg-gray-800/30 backdrop-blur-md p-8 rounded-3xl hover:bg-gray-800/50 transition-all transform hover:-translate-y-2 border border-gray-700/50 hover:border-purple-500/50">
                            <div className="w-16 h-16 bg-gradient-to-br from-purple-500 to-pink-600 rounded-2xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform shadow-lg shadow-purple-500/50">
                                <Shield className="w-8 h-8 text-white" />
                            </div>
                            <h3 className="text-xl font-bold mb-3 text-white">Secure</h3>
                            <p className="text-gray-400 text-sm leading-relaxed">
                                End-to-end encrypted with WebRTC security protocols
                            </p>
                        </div>

                        <div className="group bg-gray-800/30 backdrop-blur-md p-8 rounded-3xl hover:bg-gray-800/50 transition-all transform hover:-translate-y-2 border border-gray-700/50 hover:border-orange-500/50">
                            <div className="w-16 h-16 bg-gradient-to-br from-orange-500 to-red-600 rounded-2xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform shadow-lg shadow-orange-500/50">
                                <UsersIcon className="w-8 h-8 text-white" />
                            </div>
                            <h3 className="text-xl font-bold mb-3 text-white">500+ Users</h3>
                            <p className="text-gray-400 text-sm leading-relaxed">
                                Support for large-scale meetings with multiple participants
                            </p>
                        </div>
                    </div>
                </div>
            </main>

            {/* Footer */}
            <footer className="mt-24 sm:mt-32 bg-gray-900/50 backdrop-blur-xl border-t border-gray-800/50 relative z-10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                    <div className="flex flex-col items-center justify-center space-y-6">
                        <div className="flex items-center space-x-3">
                            <div className="p-2.5 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-lg shadow-blue-500/50">
                                <Video className="w-6 h-6 text-white" />
                            </div>
                            <div>
                                <p className="text-lg font-bold text-white">VideoMeet</p>
                                <p className="text-xs text-gray-400">Professional Video Conferencing</p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-gray-400">
                            <span className="flex items-center space-x-2">
                                <Shield className="w-4 h-4 text-purple-400" />
                                <span>Secure</span>
                            </span>
                            <span className="flex items-center space-x-2">
                                <Zap className="w-4 h-4 text-green-400" />
                                <span>Fast</span>
                            </span>
                            <span className="flex items-center space-x-2">
                                <Globe className="w-4 h-4 text-blue-400" />
                                <span>Global</span>
                            </span>
                            <span className="flex items-center space-x-2">
                                <UsersIcon className="w-4 h-4 text-orange-400" />
                                <span>500+ Users</span>
                            </span>
                        </div>
                        <div className="h-px w-full max-w-md bg-gradient-to-r from-transparent via-gray-700 to-transparent"></div>
                        <div className="text-center space-y-2">
                            <p className="text-sm text-gray-400">
                                Built with <span className="text-red-500">❤️</span> by <span className="font-bold text-blue-400">Ayush</span>
                            </p>
                            <p className="text-xs text-gray-500">
                                © {new Date().getFullYear()} • Powered by Next.js, WebRTC & P2P Technology
                            </p>
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    )
}
