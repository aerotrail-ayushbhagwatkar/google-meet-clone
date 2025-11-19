# Google Meet Clone - Automated EC2 Deployment Script
# EC2 IP: 3.110.98.139

Write-Host "🚀 Starting Google Meet Clone Deployment..." -ForegroundColor Cyan
Write-Host ""

# Configuration
$EC2_IP = "3.110.98.139"
$KEY_FILE = "google-meet.pem"
$EC2_USER = "ubuntu"
$PROJECT_NAME = "google-meet-clone"

# Step 1: Set correct permissions on PEM file
Write-Host "📝 Step 1: Setting PEM file permissions..." -ForegroundColor Yellow
if (Test-Path $KEY_FILE) {
    icacls $KEY_FILE /inheritance:r
    icacls $KEY_FILE /grant:r "$($env:USERNAME):(R)"
    Write-Host "   ✅ PEM file permissions set" -ForegroundColor Green
} else {
    Write-Host "   ❌ Error: $KEY_FILE not found!" -ForegroundColor Red
    exit 1
}

# Step 2: Create deployment package
Write-Host ""
Write-Host "📦 Step 2: Creating deployment package..." -ForegroundColor Yellow
$exclude = @('node_modules', '.next', '.git', 'logs', 'pids', '*.log', '*.pem', 'deploy-to-ec2.ps1')
$files = Get-ChildItem -Exclude $exclude | Where-Object { $_.Name -notin $exclude }

Write-Host "   Creating tar.gz archive..." -ForegroundColor Gray
tar -czf meet-clone.tar.gz --exclude=node_modules --exclude=.next --exclude=.git --exclude=logs --exclude=pids --exclude=*.log --exclude=*.pem --exclude=deploy-to-ec2.ps1 *

if (Test-Path "meet-clone.tar.gz") {
    $size = [math]::Round((Get-Item "meet-clone.tar.gz").Length / 1MB, 2)
    Write-Host "   ✅ Package created: meet-clone.tar.gz ($size MB)" -ForegroundColor Green
} else {
    Write-Host "   ❌ Failed to create package" -ForegroundColor Red
    exit 1
}

# Step 3: Test SSH connection
Write-Host ""
Write-Host "🔐 Step 3: Testing SSH connection..." -ForegroundColor Yellow
$sshTarget = "${EC2_USER}@${EC2_IP}"
$sshTest = ssh -i $KEY_FILE -o ConnectTimeout=10 -o StrictHostKeyChecking=no $sshTarget "echo 'Connection successful'" 2>&1
if ($LASTEXITCODE -eq 0) {
    Write-Host "   ✅ SSH connection successful" -ForegroundColor Green
} else {
    Write-Host "   ❌ SSH connection failed!" -ForegroundColor Red
    Write-Host "   Error: $sshTest" -ForegroundColor Red
    exit 1
}

# Step 4: Upload package to EC2
Write-Host ""
Write-Host "📤 Step 4: Uploading package to EC2..." -ForegroundColor Yellow
$uploadDest = "${EC2_USER}@${EC2_IP}:/home/ubuntu/"
scp -i $KEY_FILE -o StrictHostKeyChecking=no meet-clone.tar.gz $uploadDest
if ($LASTEXITCODE -eq 0) {
    Write-Host "   ✅ Package uploaded successfully" -ForegroundColor Green
} else {
    Write-Host "   ❌ Upload failed!" -ForegroundColor Red
    exit 1
}

# Step 5: Deploy on EC2
Write-Host ""
Write-Host "🚀 Step 5: Deploying on EC2..." -ForegroundColor Yellow

$deployScript = @'
#!/bin/bash
set -e

echo "======================================"
echo "  Google Meet Clone - EC2 Deployment"
echo "======================================"
echo ""

# Update system
echo "📦 Updating system packages..."
sudo apt update -y

# Install Node.js if not present
if ! command -v node &> /dev/null; then
    echo "📥 Installing Node.js 18.x..."
    curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
    sudo apt install -y nodejs build-essential
fi

echo "✅ Node.js version: $(node --version)"
echo "✅ npm version: $(npm --version)"

# Extract project
echo ""
echo "📂 Extracting project files..."
cd /home/ubuntu
rm -rf google-meet-clone
mkdir -p google-meet-clone
tar -xzf meet-clone.tar.gz -C google-meet-clone
cd google-meet-clone

# Install dependencies
echo ""
echo "📦 Installing dependencies..."
npm install --production=false

# Build Next.js app
echo ""
echo "🔨 Building Next.js application..."
npm run build

# Create directories
mkdir -p logs pids

# Install PM2 globally
if ! command -v pm2 &> /dev/null; then
    echo ""
    echo "📥 Installing PM2..."
    sudo npm install -g pm2
fi

# Stop existing processes
echo ""
echo "🛑 Stopping existing servers..."
pm2 delete all 2>/dev/null || true

# Start servers with PM2
echo ""
echo "▶️  Starting servers with PM2..."
pm2 start ecosystem.config.js

# Save PM2 configuration
pm2 save

# Setup PM2 startup
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u ubuntu --hp /home/ubuntu 2>/dev/null || true

echo ""
echo "======================================"
echo "  ✅ Deployment Complete!"
echo "======================================"
echo ""
echo "🌐 Application URL: http://3.110.98.139:3000"
echo "🎥 SFU Server URL: http://3.110.98.139:3001"
echo ""
echo "📊 Check status: pm2 status"
echo "📋 View logs: pm2 logs"
echo "🔄 Restart: pm2 restart all"
echo ""
'@

# Upload and execute deployment script
$sshTarget = "${EC2_USER}@${EC2_IP}"
$deployScript | ssh -i $KEY_FILE $sshTarget "cat > deploy.sh && chmod +x deploy.sh && ./deploy.sh"

if ($LASTEXITCODE -eq 0) {
    Write-Host "   ✅ Deployment completed successfully!" -ForegroundColor Green
} else {
    Write-Host "   ❌ Deployment failed!" -ForegroundColor Red
    exit 1
}

# Step 6: Verify deployment
Write-Host ""
Write-Host "✅ Step 6: Verifying deployment..." -ForegroundColor Yellow
Start-Sleep -Seconds 5

$sshTarget = "${EC2_USER}@${EC2_IP}"
ssh -i $KEY_FILE $sshTarget "cd google-meet-clone && pm2 status"

# Cleanup
Write-Host ""
Write-Host "🧹 Cleaning up local files..." -ForegroundColor Yellow
Remove-Item "meet-clone.tar.gz" -Force
Write-Host "   ✅ Cleanup complete" -ForegroundColor Green

# Final message
Write-Host ""
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "  🎉 DEPLOYMENT SUCCESSFUL!" -ForegroundColor Green
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "📱 Your Google Meet Clone is live at:" -ForegroundColor White
Write-Host "   🌐 http://3.110.98.139:3000" -ForegroundColor Cyan
Write-Host ""
Write-Host "🔧 Management Commands:" -ForegroundColor White
Write-Host "   View logs:    ssh -i $KEY_FILE ubuntu@$EC2_IP 'cd google-meet-clone && pm2 logs'" -ForegroundColor Gray
Write-Host "   Check status: ssh -i $KEY_FILE ubuntu@$EC2_IP 'cd google-meet-clone && pm2 status'" -ForegroundColor Gray
Write-Host "   Restart:      ssh -i $KEY_FILE ubuntu@$EC2_IP 'cd google-meet-clone && pm2 restart all'" -ForegroundColor Gray
Write-Host ""
Write-Host "🎥 Test your video conferencing app now!" -ForegroundColor Yellow
Write-Host ""
