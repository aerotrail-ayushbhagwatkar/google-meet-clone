# 🚀 MANUAL DEPLOYMENT GUIDE - EC2

Your EC2 is ready! Follow these simple commands:

**EC2 IP:** `3.110.98.139`

---

## Step 1: Fix PEM Permissions (ALREADY DONE ✅)

The PEM file is ready to use!

---

## Step 2: Create Deployment Package

```powershell
# Create package (exclude large folders)
tar -czf meet-clone.tar.gz --exclude=node_modules --exclude=.next --exclude=.git --exclude=logs --exclude=pids --exclude=*.log --exclude=deploy-to-ec2.ps1 *
```

---

## Step 3: Upload to EC2

```powershell
# Upload the package
scp -i google-meet.pem meet-clone.tar.gz ubuntu@3.110.98.139:/home/ubuntu/
```

---

## Step 4: Connect to EC2 & Deploy

```powershell
# Connect to EC2
ssh -i google-meet.pem ubuntu@3.110.98.139
```

Once connected, run these commands:

```bash
# Update system
sudo apt update -y

# Install Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs build-essential

# Verify installation
node --version
npm --version

# Extract project
cd /home/ubuntu
rm -rf google-meet-clone
mkdir google-meet-clone
tar -xzf meet-clone.tar.gz -C google-meet-clone
cd google-meet-clone

# Install dependencies
npm install

# Build the app
npm run build

# Create directories
mkdir -p logs pids

# Install PM2
sudo npm install -g pm2

# Start servers
pm2 start ecosystem.config.js

# Save PM2 configuration
pm2 save

# Setup PM2 to start on boot
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u ubuntu --hp /home/ubuntu

# Check status
pm2 status
pm2 logs
```

---

## Step 5: Access Your App

Open browser: **http://3.110.98.139:3000**

---

## ⚠️ CRITICAL: Add WebRTC Ports

Go to AWS Console and add these security group rules:

1. **Custom TCP** → Port Range: `10000-10100` → Source: `0.0.0.0/0`
2. **Custom UDP** → Port Range: `10000-10100` → Source: `0.0.0.0/0`

**Without these ports, video/audio will NOT work!**

See `ADD_WEBRTC_PORTS.md` for detailed instructions.

---

## 🔧 Management Commands

```bash
# View logs
pm2 logs

# Restart servers
pm2 restart all

# Stop servers
pm2 stop all

# Check status
pm2 status

# Monitor resources
pm2 monit
```

---

## ✅ Done!

Your Google Meet Clone is live at: **http://3.110.98.139:3000**

Test it with multiple devices to verify video/audio works!
