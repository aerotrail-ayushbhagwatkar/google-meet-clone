import { NextResponse } from 'next/server'
import connectDB from '@/lib/mongodb'
import Meeting from '@/models/Meeting'

// Add message to meeting
export async function POST(request) {
    try {
        await connectDB()

        const { meetingId, sender, message } = await request.json()

        const meeting = await Meeting.findOneAndUpdate(
            { meetingId, isActive: true },
            {
                $push: {
                    messages: {
                        sender: sender || 'Anonymous',
                        message,
                        timestamp: new Date(),
                    },
                },
            },
            { new: true }
        )

        if (!meeting) {
            return NextResponse.json(
                { success: false, error: 'Meeting not found' },
                { status: 404 }
            )
        }

        return NextResponse.json({
            success: true,
            message: meeting.messages[meeting.messages.length - 1],
        })
    } catch (error) {
        console.error('Error adding message:', error)
        return NextResponse.json(
            { success: false, error: 'Failed to add message' },
            { status: 500 }
        )
    }
}

// Get all messages for a meeting
export async function GET(request) {
    try {
        await connectDB()

        const { searchParams } = new URL(request.url)
        const meetingId = searchParams.get('meetingId')

        const meeting = await Meeting.findOne({ meetingId, isActive: true })

        if (!meeting) {
            return NextResponse.json(
                { success: false, error: 'Meeting not found' },
                { status: 404 }
            )
        }

        return NextResponse.json({
            success: true,
            messages: meeting.messages,
        })
    } catch (error) {
        console.error('Error fetching messages:', error)
        return NextResponse.json(
            { success: false, error: 'Failed to fetch messages' },
            { status: 500 }
        )
    }
}
