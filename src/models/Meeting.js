import mongoose from 'mongoose'

const MeetingSchema = new mongoose.Schema(
    {
        meetingId: {
            type: String,
            required: true,
            unique: true,
            index: true,
        },
        hostName: {
            type: String,
            default: 'Anonymous',
        },
        participants: [
            {
                name: String,
                socketId: String,
                joinedAt: {
                    type: Date,
                    default: Date.now,
                },
            },
        ],
        messages: [
            {
                sender: String,
                message: String,
                timestamp: {
                    type: Date,
                    default: Date.now,
                },
            },
        ],
        isActive: {
            type: Boolean,
            default: true,
        },
        startedAt: {
            type: Date,
            default: Date.now,
        },
        endedAt: {
            type: Date,
        },
    },
    {
        timestamps: true,
    }
)

// Prevent model recompilation in development
export default mongoose.models.Meeting || mongoose.model('Meeting', MeetingSchema)
