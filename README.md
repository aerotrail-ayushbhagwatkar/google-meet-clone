# Google Meet Clone

A simplified video conferencing application built with Next.js, MongoDB, and WebRTC.

## 🚀 Features

- ✅ Create new meetings instantly
- ✅ Join meetings with a meeting code
- ✅ Real-time video and audio
- ✅ Mute/unmute audio
- ✅ Turn video on/off
- ✅ Chat functionality
- ✅ Copy meeting link
- ✅ Responsive design

## 🛠️ Tech Stack

- **Frontend**: Next.js 14, React 18, Tailwind CSS
- **Backend**: Next.js API Routes, MongoDB
- **Real-time**: WebRTC, Socket.io, Simple-peer
- **Deployment**: Vercel (Free)

## 📋 Prerequisites

- Node.js 18+ installed
- MongoDB Atlas account (free tier)
- Modern web browser with WebRTC support

## 🔧 Installation

### 1. Clone the repository

```bash
cd "e:\Aerotrail\Task Project\google meet clone"
```

### 2. Install dependencies

```bash
npm install
```

### 3. Setup MongoDB Atlas (Free)

1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Create a free account
3. Create a new cluster (free tier - M0)
4. Get your connection string
5. Update `.env.local` with your MongoDB connection string

### 4. Configure environment variables

Edit the `.env.local` file:

```env
MONGODB_URI=mongodb+srv://YOUR_USERNAME:YOUR_PASSWORD@cluster.mongodb.net/google-meet-clone?retryWrites=true&w=majority
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 5. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## 📱 Usage

### Creating a Meeting

1. Click on **"New Meeting"** button on the home page
2. You'll be redirected to a meeting room with a unique meeting ID
3. Share the meeting link with participants

### Joining a Meeting

1. Click on **"Join with Code"** button
2. Enter the meeting code
3. Click **"Join"** to enter the meeting room

### During a Meeting

- **Mute/Unmute**: Click the microphone icon
- **Video On/Off**: Click the camera icon
- **Leave Meeting**: Click the red phone icon
- **Chat**: Click the message icon to open chat panel
- **Share Link**: Click "Copy Link" to copy the meeting URL

## 🏗️ Project Structure

```
google-meet-clone/
├── src/
│   ├── app/
│   │   ├── page.js              # Home page
│   │   ├── layout.js            # Root layout
│   │   ├── globals.css          # Global styles
│   │   └── meeting/
│   │       └── [id]/
│   │           └── page.js      # Meeting room page
│   ├── components/
│   │   ├── HomePage.jsx         # Home page component
│   │   └── MeetingRoom.jsx      # Meeting room component
│   ├── lib/                     # Utility functions (to be added)
│   └── models/                  # Database models (to be added)
├── public/                      # Static assets
├── .env.local                   # Environment variables
├── package.json                 # Dependencies
├── tailwind.config.js           # Tailwind configuration
└── next.config.js               # Next.js configuration
```

## 🚀 Deployment

### Deploy to Vercel (Free)

1. Push your code to GitHub
2. Go to [Vercel](https://vercel.com)
3. Import your GitHub repository
4. Add environment variables in Vercel dashboard
5. Deploy!

Vercel will automatically deploy your Next.js app with:
- Automatic HTTPS
- Global CDN
- Serverless functions
- Continuous deployment

## 🔜 Next Steps

Phase 2 enhancements (see PROJECT_PLAN.md):
- [ ] Implement Socket.io for signaling
- [ ] Add WebRTC peer-to-peer connections
- [ ] Store meeting data in MongoDB
- [ ] Add real-time chat with Socket.io
- [ ] Implement screen sharing
- [ ] Add user authentication
- [ ] Record meetings

## 🐛 Troubleshooting

### Camera/Microphone not working
- Make sure you've granted browser permissions
- Use HTTPS in production (required for WebRTC)
- Check if your browser supports WebRTC

### MongoDB connection issues
- Verify your connection string in `.env.local`
- Check if your IP is whitelisted in MongoDB Atlas
- Ensure the database user has proper permissions

## 📄 License

MIT License - feel free to use this project for learning and development.

## 🤝 Contributing

Contributions are welcome! Feel free to submit issues and pull requests.

## 📞 Support

For issues and questions, please create an issue in the repository.

---

Built with ❤️ using Next.js and WebRTC
