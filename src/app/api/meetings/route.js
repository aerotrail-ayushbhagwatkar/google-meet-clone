import { NextResponse } from 'next/server'
import connectDB from '@/lib/mongodb'
import Meeting from '@/models/Meeting'

// Create a new meeting
export async function POST(request) {
    try {
        await connectDB()

        const { meetingId, hostName } = await request.json()

        const meeting = await Meeting.create({
            meetingId,
            hostName: hostName || 'Anonymous',
            isActive: true,
        })

        return NextResponse.json({
            success: true,
            meeting: {
                meetingId: meeting.meetingId,
                startedAt: meeting.startedAt,
            },
        })
    } catch (error) {
        console.error('Error creating meeting:', error)
        return NextResponse.json(
            { success: false, error: 'Failed to create meeting' },
            { status: 500 }
        )
    }
}

// Get meeting details
export async function GET(request) {
    try {
        await connectDB()

        const { searchParams } = new URL(request.url)
        const meetingId = searchParams.get('meetingId')

        if (!meetingId) {
            return NextResponse.json(
                { success: false, error: 'Meeting ID is required' },
                { status: 400 }
            )
        }

        const meeting = await Meeting.findOne({ meetingId, isActive: true })

        if (!meeting) {
            return NextResponse.json(
                { success: false, error: 'Meeting not found' },
                { status: 404 }
            )
        }

        return NextResponse.json({
            success: true,
            meeting: {
                meetingId: meeting.meetingId,
                participantCount: meeting.participants.length,
                startedAt: meeting.startedAt,
                messages: meeting.messages,
            },
        })
    } catch (error) {
        console.error('Error fetching meeting:', error)
        return NextResponse.json(
            { success: false, error: 'Failed to fetch meeting' },
            { status: 500 }
        )
    }
}
