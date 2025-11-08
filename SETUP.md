# Quick Setup Guide 🚀

## Step 1: Install Dependencies
```bash
npm install
```

## Step 2: Setup MongoDB Atlas (FREE)

1. **Create Account**: Go to https://www.mongodb.com/cloud/atlas/register
2. **Create Cluster**: 
   - Choose FREE tier (M0)
   - Select a cloud provider & region near you
   - Click "Create Cluster"
3. **Create Database User**:
   - Go to Database Access
   - Add new database user
   - Remember username & password
4. **Whitelist IP**:
   - Go to Network Access
   - Add IP Address
   - Choose "Allow access from anywhere" (0.0.0.0/0) for development
5. **Get Connection String**:
   - Click "Connect" on your cluster
   - Choose "Connect your application"
   - Copy the connection string
   - Replace `<password>` with your database user password

## Step 3: Configure Environment Variables

Edit `.env.local`:
```env
MONGODB_URI=mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/google-meet-clone?retryWrites=true&w=majority
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Step 4: Run Development Server
```bash
npm run dev
```

Visit: http://localhost:3000

## Step 5: Test the App

1. Click "New Meeting" - You should see your camera
2. Copy the meeting link
3. Open in another browser tab/window to test with yourself
4. Test mute, video off, chat features

## Common Issues:

### Camera Permission Denied
- Click the camera icon in browser address bar
- Allow camera and microphone access

### MongoDB Connection Error
- Double-check your connection string
- Make sure you replaced `<password>` with actual password
- Verify IP is whitelisted in MongoDB Atlas

### Dependencies Installation Error
```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install
```

## Next Phase: Add WebRTC

After basic UI works, we'll add:
- Socket.io server for signaling
- WebRTC peer connections
- Multiple participant support
- Real-time chat functionality

## Free Services Used:
✅ Vercel - Hosting (Free tier)
✅ MongoDB Atlas - Database (512MB free)
✅ WebRTC - P2P video/audio (Free, browser native)

That's it! You now have a working Google Meet clone UI! 🎉
