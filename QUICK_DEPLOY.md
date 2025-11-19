# 🚀 QUICK DEPLOYMENT GUIDE - Google Meet Clone

## ⚡ FASTEST DEPLOYMENT (5 Minutes)

### Prerequisites
- AWS EC2 Instance (Ubuntu 22.04, t2.medium)
- SSH access to EC2
- EC2 Public IP address

---

## 📝 STEP-BY-STEP INSTRUCTIONS

### 1️⃣ **Connect to EC2**
```bash
ssh -i "your-key.pem" ubuntu@YOUR_EC2_IP
```

### 2️⃣ **Install Node.js**
```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs build-essential
```

### 3️⃣ **Upload Project**
```bash
# On your local machine:
cd "E:\Aerotrail\Task Project\"
tar -czf meet-clone.tar.gz "google meet clone"
scp -i "your-key.pem" meet-clone.tar.gz ubuntu@YOUR_EC2_IP:/home/ubuntu/

# On EC2:
cd /home/ubuntu
tar -xzf meet-clone.tar.gz
cd "google meet clone"
```

### 4️⃣ **Configure Environment**
```bash
# Create .env.production file
nano .env.production
```

**Add these lines** (replace YOUR_EC2_IP):
```env
MONGODB_URI=mongodb+srv://ayushbhagwatkar89_db_user:oRyBEHoHyp9X7Upv@cluster0.mmzursp.mongodb.net/?appName=Cluster0
NEXT_PUBLIC_APP_URL=http://YOUR_EC2_IP:3000
NEXT_PUBLIC_SFU_URL=http://YOUR_EC2_IP:3001
SERVER_IP=YOUR_EC2_IP
NODE_ENV=production
```

Press `Ctrl+O`, `Enter`, `Ctrl+X` to save.

### 5️⃣ **Install & Build**
```bash
npm install
npm run build
mkdir -p logs pids
```

### 6️⃣ **Start Application**

**Option A: Using PM2 (Recommended)**
```bash
sudo npm install -g pm2
pm2 start ecosystem.config.js
pm2 save
pm2 startup
pm2 logs
```

**Option B: Using Scripts**
```bash
chmod +x start-servers.sh stop-servers.sh
./start-servers.sh
```

### 7️⃣ **Configure AWS Security Group**

In AWS Console → EC2 → Security Groups → Add Inbound Rules:
```
Port 3000   TCP   0.0.0.0/0
Port 3001   TCP   0.0.0.0/0
Port 10000-10100   TCP   0.0.0.0/0
Port 10000-10100   UDP   0.0.0.0/0
```

### 8️⃣ **Test It!**
Open browser: `http://YOUR_EC2_IP:3000`

---

## ✅ VERIFICATION

Check if servers are running:
```bash
pm2 status
curl http://localhost:3000
curl http://localhost:3001
```

View logs:
```bash
pm2 logs
```

---

## 🎉 DONE!

Your app is live at: **http://YOUR_EC2_IP:3000**

Start a meeting and test video/audio with another device!

---

## 🔧 COMMON COMMANDS

```bash
# View logs
pm2 logs

# Restart servers
pm2 restart all

# Stop servers
pm2 stop all

# Delete servers
pm2 delete all

# Monitor resources
pm2 monit
```

---

## 🐛 TROUBLESHOOTING

**Problem: Can't access app**
```bash
# Check Security Group in AWS Console
# Make sure ports 3000, 3001, 10000-10100 are open
```

**Problem: Video not working**
```bash
# Check .env.production has correct SERVER_IP
cat .env.production | grep SERVER_IP

# Should show your EC2 public IP
```

**Problem: Servers not running**
```bash
# Check status
pm2 status

# Restart
pm2 restart all

# View errors
pm2 logs --err
```

---

## 📞 NEED HELP?

1. Check logs: `pm2 logs`
2. Verify .env.production has correct IP
3. Verify AWS Security Group rules
4. Make sure EC2 public IP hasn't changed

---

## 🎊 SUCCESS CHECKLIST

✅ Node.js installed
✅ Project uploaded
✅ .env.production configured with EC2 IP
✅ npm install completed
✅ npm run build completed
✅ PM2 started
✅ AWS Security Group configured
✅ Can access http://YOUR_EC2_IP:3000
✅ Video/audio working

**You're ready to rock! 🚀**
