import { Server } from 'socket.io'

let io

export function GET(req) {
    return new Response(JSON.stringify({ message: 'Socket.io server' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    })
}

export function POST(req) {
    return new Response(JSON.stringify({ message: 'Use WebSocket connection' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    })
}
