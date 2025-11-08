'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Video, Plus, Keyboard } from 'lucide-react'

export default function HomePage() {
    const router = useRouter()
    const [meetingCode, setMeetingCode] = useState('')
    const [showJoinInput, setShowJoinInput] = useState(false)

    const generateMeetingId = () => {
        return Math.random().toString(36).substring(2, 15) +
            Math.random().toString(36).substring(2, 15)
    }

    const handleCreateMeeting = async () => {
        const meetingId = generateMeetingId()

        // Try to save to database, but continue even if it fails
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

        // Always navigate to meeting room
        router.push(`/meeting/${meetingId}`)
    }

    const handleJoinMeeting = (e) => {
        e.preventDefault()
        if (meetingCode.trim()) {
            router.push(`/meeting/${meetingCode.trim()}`)
        }
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
            {/* Header */}
            <header className="bg-white shadow-sm">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                            <Video className="w-8 h-8 text-primary" />
                            <h1 className="text-2xl font-bold text-gray-900">Meet Clone</h1>
                        </div>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                <div className="grid md:grid-cols-2 gap-8 items-center">
                    {/* Left Side - Info */}
                    <div className="space-y-6">
                        <h2 className="text-4xl md:text-5xl font-bold text-gray-900">
                            Video calls and meetings for everyone
                        </h2>
                        <p className="text-lg text-gray-600">
                            Connect, collaborate and celebrate from anywhere with Meet Clone
                        </p>

                        {/* Action Buttons */}
                        <div className="space-y-4">
                            <button
                                onClick={handleCreateMeeting}
                                className="w-full md:w-auto flex items-center justify-center space-x-2 bg-primary hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium transition-colors shadow-md"
                            >
                                <Plus className="w-5 h-5" />
                                <span>New Meeting</span>
                            </button>

                            <div className="flex items-center space-x-4">
                                <button
                                    onClick={() => setShowJoinInput(!showJoinInput)}
                                    className="flex items-center space-x-2 text-primary hover:bg-blue-50 px-6 py-3 rounded-lg font-medium transition-colors border-2 border-primary"
                                >
                                    <Keyboard className="w-5 h-5" />
                                    <span>Join with Code</span>
                                </button>
                            </div>

                            {/* Join Meeting Input */}
                            {showJoinInput && (
                                <form onSubmit={handleJoinMeeting} className="mt-4">
                                    <div className="flex flex-col sm:flex-row gap-3">
                                        <input
                                            type="text"
                                            value={meetingCode}
                                            onChange={(e) => setMeetingCode(e.target.value)}
                                            placeholder="Enter meeting code"
                                            className="flex-1 px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-primary"
                                        />
                                        <button
                                            type="submit"
                                            className="bg-primary hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium transition-colors"
                                        >
                                            Join
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>
                    </div>

                    {/* Right Side - Illustration */}
                    <div className="hidden md:block">
                        <div className="bg-white rounded-2xl shadow-xl p-8">
                            <div className="aspect-video bg-gradient-to-br from-blue-100 to-indigo-200 rounded-xl flex items-center justify-center">
                                <Video className="w-24 h-24 text-primary opacity-50" />
                            </div>
                            <div className="mt-6 space-y-3">
                                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                                <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Features Section */}
                <div className="mt-20 grid md:grid-cols-3 gap-8">
                    <div className="bg-white p-6 rounded-xl shadow-md">
                        <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                            <Video className="w-6 h-6 text-primary" />
                        </div>
                        <h3 className="text-xl font-semibold mb-2">HD Video Quality</h3>
                        <p className="text-gray-600">
                            Crystal clear video quality for seamless communication
                        </p>
                    </div>

                    <div className="bg-white p-6 rounded-xl shadow-md">
                        <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-4">
                            <Plus className="w-6 h-6 text-green-600" />
                        </div>
                        <h3 className="text-xl font-semibold mb-2">Easy to Use</h3>
                        <p className="text-gray-600">
                            Create or join meetings with just one click
                        </p>
                    </div>

                    <div className="bg-white p-6 rounded-xl shadow-md">
                        <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mb-4">
                            <Keyboard className="w-6 h-6 text-purple-600" />
                        </div>
                        <h3 className="text-xl font-semibold mb-2">Secure & Free</h3>
                        <p className="text-gray-600">
                            Your meetings are secure and completely free to use
                        </p>
                    </div>
                </div>
            </main>

            {/* Footer */}
            <footer className="mt-20 bg-white border-t">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
                    <p className="text-center text-gray-600">
                        © 2024 Meet Clone. Built with Next.js & WebRTC
                    </p>
                </div>
            </footer>
        </div>
    )
}
