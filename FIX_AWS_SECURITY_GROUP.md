# 🔥 URGENT: Fix AWS Security Group to Allow Website Access

## Problem
Your website is running perfectly on the server, but AWS Security Group is **blocking incoming connections** on ports 80 and 443 from your IP address.

## Current Status
✅ Nginx is running and listening on ports 80 and 443  
✅ Next.js app is working  
✅ P2P server is working  
❌ **AWS Security Group is blocking external connections**

---

## Solution: Update AWS Security Group Rules

### Step 1: Go to AWS Console
1. Open https://console.aws.amazon.com/ec2/
2. Log in to your AWS account
3. Select **ap-south-1 (Mumbai)** region from top-right dropdown

### Step 2: Navigate to Security Groups
1. In the left sidebar, click **"Network & Security"** → **"Security Groups"**
2. Find your security group: **sg-049de576c44c43436**
3. Click on the security group ID

### Step 3: Check Inbound Rules
Look at the **Inbound rules** tab. You should see these rules:

**REQUIRED RULES (Add if missing):**

| Type | Protocol | Port Range | Source | Description |
|------|----------|------------|--------|-------------|
| SSH | TCP | 22 | 0.0.0.0/0 | SSH access |
| HTTP | TCP | 80 | **0.0.0.0/0** | HTTP web traffic |
| HTTPS | TCP | 443 | **0.0.0.0/0** | HTTPS web traffic |
| Custom TCP | TCP | 3000 | 0.0.0.0/0 | Next.js (optional) |
| Custom TCP | TCP | 3001 | 0.0.0.0/0 | P2P Signaling (optional) |
| Custom TCP | TCP | 10000-10100 | 0.0.0.0/0 | WebRTC |
| Custom UDP | UDP | 10000-10100 | 0.0.0.0/0 | WebRTC |

**CRITICAL:** Ports 80 and 443 **MUST** have source `0.0.0.0/0` (anywhere) or `::/0` (IPv6)

### Step 4: Add Missing Rules
If ports 80 or 443 are missing or restricted:

1. Click **"Edit inbound rules"** button
2. Click **"Add rule"** button
3. For HTTP (port 80):
   - **Type:** HTTP
   - **Port Range:** 80
   - **Source:** Custom → `0.0.0.0/0`
   - **Description:** Allow HTTP from anywhere
4. For HTTPS (port 443):
   - **Type:** HTTPS
   - **Port Range:** 443
   - **Source:** Custom → `0.0.0.0/0`
   - **Description:** Allow HTTPS from anywhere
5. Click **"Save rules"**

### Step 5: Verify Changes
After saving, wait 10-20 seconds, then test:

**Test from Command Line:**
```powershell
curl.exe -k https://3.110.98.139 -I --connect-timeout 10
```

**Test in Browser:**
Open: https://3.110.98.139

---

## Quick Verification Commands

### Check if website responds:
```powershell
Test-NetConnection -ComputerName 3.110.98.139 -Port 443
```

### Check from server side (should work):
```powershell
ssh -i "google-meet.pem" ubuntu@3.110.98.139 "curl -k https://localhost:443 -I"
```

---

## Alternative: Add Only Your IP (Less Secure but Faster)

If you don't want to allow all IPs, you can add just your IP:

1. Find your public IP: https://whatismyipaddress.com/
2. In AWS Security Group, add rule:
   - **Type:** HTTPS
   - **Port:** 443
   - **Source:** Custom → `YOUR_IP/32` (e.g., `203.192.123.45/32`)

**Note:** This is less convenient because your IP might change.

---

## Common Issues

### Issue 1: Rules exist but still blocked
- **Solution:** Check if there's a **Network ACL** blocking traffic
- Go to **VPC** → **Network ACLs** → Check inbound rules

### Issue 2: Port 443 shows as "in use"
- **Solution:** Already fixed! Nginx is now properly configured

### Issue 3: Connection timeout
- **Cause:** Security group blocking
- **Fix:** Follow steps above to allow 0.0.0.0/0 on port 443

---

## Expected Result After Fix

You should be able to:
1. ✅ Open https://3.110.98.139 in browser
2. ✅ See SSL warning (click Advanced → Proceed)
3. ✅ See beautiful landing page
4. ✅ Click "Start New Meeting"
5. ✅ Use video calling features

---

## Still Not Working?

If the website still doesn't load after fixing security group:

### Check 1: Verify Nginx is running
```bash
ssh -i "google-meet.pem" ubuntu@3.110.98.139 "sudo systemctl status nginx"
```

### Check 2: Restart Nginx
```bash
ssh -i "google-meet.pem" ubuntu@3.110.98.139 "sudo systemctl restart nginx"
```

### Check 3: Check for errors
```bash
ssh -i "google-meet.pem" ubuntu@3.110.98.139 "sudo journalctl -xeu nginx.service --no-pager | tail -50"
```

---

## Contact Support
If you're still having issues after following these steps, check:
1. AWS WAF (Web Application Firewall) settings
2. VPC Network ACLs
3. Instance-level firewall (iptables) - already verified as open

---

**🎯 Bottom Line:** The server is working perfectly. You just need to update the AWS Security Group to allow incoming traffic on ports 80 and 443 from anywhere (0.0.0.0/0).
