import MeetingRoom from '../../../components/MeetingRoom'

export default function MeetingPage({ params }) {
    return <MeetingRoom meetingId={params.id} />
}
