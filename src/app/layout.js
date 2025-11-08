import './globals.css'

export const metadata = {
    title: 'Google Meet Clone',
    description: 'A simple video conferencing app built with Next.js',
}

export default function RootLayout({ children }) {
    return (
        <html lang="en">
            <body>{children}</body>
        </html>
    )
}
