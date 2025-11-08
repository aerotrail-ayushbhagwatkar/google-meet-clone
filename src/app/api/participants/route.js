import { NextResponse } from 'next/server'
import connectDB from '@/lib/mongodb'
import Meeting from '@/models/Meeting'

// Add participant to meeting
export async function POST(request) {
    try {
        await connectDB()

        const { meetingId, participantName, socketId } = await request.json()

        const meeting = await Meeting.findOneAndUpdate(
            { meetingId, isActive: true },
            {
                $push: {
                    participants: {
                        name: participantName || 'Anonymous',
                        socketId,
                        joinedAt: new Date(),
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
            participantCount: meeting.participants.length,
        })
    } catch (error) {
        console.error('Error adding participant:', error)
        return NextResponse.json(
            { success: false, error: 'Failed to add participant' },
            { status: 500 }
        )
    }
}

// Remove participant from meeting
export async function DELETE(request) {
    try {
        await connectDB()

        const { searchParams } = new URL(request.url)
        const meetingId = searchParams.get('meetingId')
        const socketId = searchParams.get('socketId')

        const meeting = await Meeting.findOneAndUpdate(
            { meetingId, isActive: true },
            {
                $pull: {
                    participants: { socketId },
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
            participantCount: meeting.participants.length,
        })
    } catch (error) {
        console.error('Error removing participant:', error)
        return NextResponse.json(
            { success: false, error: 'Failed to remove participant' },
            { status: 500 }
        )
    }
}
