import MeetingRoomSFU from '../../../components/MeetingRoomSFU'

export default function MeetingPage({ params }) {
    return <MeetingRoomSFU meetingId={params.id} />
}
