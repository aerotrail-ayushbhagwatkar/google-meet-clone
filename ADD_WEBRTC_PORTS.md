# ⚠️ CRITICAL: Add WebRTC Ports to Security Group

## Current Status
✅ Port 22 (SSH) - Open
✅ Port 3000 (Next.js) - Open  
✅ Port 3001 (SFU Server) - Open
❌ **Ports 10000-10100 (WebRTC Media) - MISSING** ⚠️

## Why You Need This
**Without ports 10000-10100, video/audio will NOT work!**
These ports are used for WebRTC media streaming between users.

---

## 🔧 ADD THESE RULES NOW

### Go to AWS Console:
1. **EC2 Dashboard** → **Instances** → Select your instance `i-0530397eccecd2843`
2. Click **Security** tab
3. Click security group: `sg-049de576c44c43436 (launch-wizard-1)`
4. Click **Edit inbound rules**

### Add These 2 Rules:

#### Rule 1: WebRTC TCP
```
Type:        Custom TCP
Port Range:  10000-10100
Source:      0.0.0.0/0
Description: WebRTC Media TCP
```

#### Rule 2: WebRTC UDP
```
Type:        Custom UDP
Port Range:  10000-10100
Source:      0.0.0.0/0
Description: WebRTC Media UDP
```

### Click **Save rules**

---

## ✅ After Adding Rules, Your Security Group Should Have:

| Type | Protocol | Port Range | Source | Description |
|------|----------|------------|--------|-------------|
| SSH | TCP | 22 | 0.0.0.0/0 | SSH Access |
| Custom TCP | TCP | 3000 | 0.0.0.0/0 | Next.js App |
| Custom TCP | TCP | 3001 | 0.0.0.0/0 | SFU Server |
| **Custom TCP** | **TCP** | **10000-10100** | **0.0.0.0/0** | **WebRTC TCP** ⚠️ |
| **Custom UDP** | **UDP** | **10000-10100** | **0.0.0.0/0** | **WebRTC UDP** ⚠️ |

---

## 🚀 Then Run Deployment

After adding the rules, run:
```powershell
.\deploy-to-ec2.ps1
```

**This is mandatory for video/audio to work!** 🎥🔊
