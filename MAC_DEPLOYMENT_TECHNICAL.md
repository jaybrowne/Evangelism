# macOS Deployment - Complete Setup Guide

## Overview

This project is a Bible Study Contact Manager built with React, TypeScript, and SQLite. It's configured for local deployment on a Mac without requiring development tools.

---

## 📂 Documentation Map

| File | Audience | Purpose |
|------|----------|---------|
| **DEPLOY_INDEX.md** | Everyone | Navigation guide (start here!) |
| **QUICK_START_MAC.md** | Mac user | 2-minute fast start |
| **MAC_SETUP_GUIDE.md** | Mac user | Detailed setup + troubleshooting |
| **QUICK_REFERENCE_MAC.md** | Mac user | One-page cheat sheet |
| **DISTRIBUTION.md** | Developer | How to package and share |
| **DEPLOYMENT_CHECKLIST.md** | Developer | Pre-deployment verification |
| **README_MAC_DEPLOYMENT.md** | Developer | Architecture & customization |
| **This file** | Developer | Complete technical overview |

---

## 🏗️ Architecture

```
Mac User's Computer
├── Terminal
│   └── Runs: npm run preview
│
├── Browser
│   └── Displays: http://localhost:4173
│
└── Local Storage
    └── File: local.db (SQLite database)
```

### Technology Stack
- **Frontend:** React 19 + TypeScript
- **Build:** Vite
- **Data:** SQLite (local.db)
- **Server:** Node.js + npm
- **UI:** React Hook Form + React Router

### Why This Approach?
- ✅ No installation wizard (just npm scripts)
- ✅ No app store submission needed
- ✅ No code signing required
- ✅ Works on any Mac with Node.js
- ✅ All data stays local (privacy)
- ✅ Easy to debug (web technologies)
- ✅ No Electron bloat (~1.5 GB)

---

## 🚀 Setup Process

### For Mac User (End User)

#### One-Time Setup (5-10 minutes)

```bash
# 1. Receive app folder (from ZIP, Drive, etc.)
# 2. Extract to Documents folder
# 3. Open Terminal and navigate there
cd ~/Documents/Bible\ Study\ Contact\ Manager

# 4. Run setup script (automated)
chmod +x package-for-mac.sh  # Make executable
./package-for-mac.sh          # Install dependencies & build

# 5. Done! App is ready to use
```

**What setup does:**
1. Checks if Node.js is installed (prompts to install if not)
2. Installs ~600 MB of dependencies to `node_modules/`
3. Builds the app to `dist/` folder (~2 MB)
4. Verifies everything works

#### Every Time You Use It (30 seconds)

```bash
cd ~/Documents/Bible\ Study\ Contact\ Manager
./start-mac.sh

# Then open: http://localhost:4173 in your browser
# Press Ctrl+C to stop when done
```

---

## 📦 Deployment Steps (For Developer)

### 1. Prepare Code
```bash
# Verify everything works
npm run typecheck    # No TypeScript errors
npm run lint        # No linting issues
npm test            # All tests pass
npm run build       # Build succeeds
```

### 2. Clean Up
```bash
rm -rf dist/
rm -rf node_modules/
# Optionally: rm -rf .git/

# Verify build from clean state
npm install
npm run build
```

### 3. Make Scripts Executable
```bash
chmod +x package-for-mac.sh
chmod +x start-mac.sh
ls -la *.sh  # Verify -rwxr-xr-x permissions
```

### 4. Package
Choose one:

**Option A: ZIP File**
```bash
# Windows PowerShell
Compress-Archive -Path "C:\repos\Evangelism" -DestinationPath "C:\Users\jayab\Desktop\Bible-Study-Contact-Manager-v0.1.zip"

# Or Mac
zip -r ~/Desktop/Bible-Study-Contact-Manager-v0.1.zip ~/path/to/Evangelism
```

**Option B: GitHub Release**
```bash
git tag -a v0.1.0 -m "Initial macOS release"
git push origin v0.1.0
# Go to GitHub and create release with ZIP attached
```

**Option C: Cloud Storage**
- Upload folder to Google Drive or Dropbox
- Share link with Mac user

### 5. Share
Send Mac user:
1. Link to ZIP/folder
2. QUICK_START_MAC.md (copy the text in an email)
3. Your support contact info

---

## 🔧 Configuration Files

### vite.config.ts (Server Configuration)
```typescript
export default defineConfig(({ mode }) => ({
  base: '/Evangelism/',           // Base path for app
  plugins: [react(), localDataPlugin()],
  server: { host: '127.0.0.1' },  // Dev server
  preview: { host: '127.0.0.1' }, // Preview server (npm run preview)
  test: { environment: 'jsdom' },
}));
```

**Key setting:** `preview: { host: '127.0.0.1' }` runs on `http://localhost:4173`

**To change port:**
```typescript
preview: { host: '127.0.0.1', port: 4174 }
```

### package.json (Dependencies & Scripts)
```json
{
  "name": "bible-study-contact-manager",
  "type": "module",
  "scripts": {
    "dev": "vite",           // Development mode
    "build": "tsc -b && vite build",  // Production build
    "preview": "vite preview"  // Start local server
  },
  "dependencies": {
    "react": "^19.1.1",
    "react-dom": "^19.1.1",
    "react-router-dom": "^7.9.4",
    "zod": "^4.1.12"
    // ... more dependencies
  }
}
```

---

## 💾 Data Storage

### Local Database (local.db)
- **Format:** SQLite3 database
- **Location:** App root folder
- **Size:** ~1 MB per 1000 contacts
- **Backup:** User must backup manually or enable cloud sync

### File Structure
```
local.db
├── contacts table
├── followups table
├── coordinators table
└── other tables...
```

### Backup Instructions for Mac User
```bash
# Single backup
cp local.db ~/Documents/backup-$(date +%Y%m%d).db

# Regular backups (cron job)
# Add to crontab -e for daily backups at 9 AM
0 9 * * * cp ~/Documents/Bible\ Study\ Contact\ Manager/local.db ~/Backups/contact-manager-$(date +\%Y\%m\%d).db
```

---

## 🌐 Network & Internet

| Feature | Internet? | Notes |
|---------|-----------|-------|
| App runs locally | ❌ No | Server on `localhost:4173` |
| Create/edit/delete contacts | ❌ No | All local |
| View contacts | ❌ No | Offline works |
| Google Sheets sync | ✅ Yes | Optional cloud backup |
| Email notifications | ✅ Yes | SMTP required |

---

## 🆘 Troubleshooting

### "node: command not found"
**Problem:** Node.js not installed  
**Fix:** Install from https://nodejs.org/ (LTS version)

### "npm ERR! permission denied"
**Problem:** npm cache permission issue  
**Fix:**
```bash
sudo chown -R $(whoami) ~/.npm
npm install
```

### "Port 4173 already in use"
**Problem:** Another app using port 4173  
**Fix:** 
- Option 1: Close other apps and restart Mac
- Option 2: Change port in vite.config.ts (line 10)

### "Build failed"
**Problem:** Dependencies corrupted  
**Fix:**
```bash
rm -rf node_modules/
npm install
npm run build
```

### "data.json not found" / "ENOENT" errors
**Problem:** local.db missing or corrupted  
**Fix:**
```bash
# App will recreate on first run
# Or restore from backup:
cp ~/Backups/backup-20240115.db ./local.db
```

### "npm scripts not found"
**Problem:** Wrong directory  
**Fix:**
```bash
# Confirm you're in app root (where package.json is)
pwd
ls package.json  # Should show "package.json"
```

---

## ✨ Customization

### Change App Name
Edit `package.json`:
```json
{
  "name": "my-custom-app-name"
}
```

### Change Port
Edit `vite.config.ts`:
```typescript
preview: { host: '127.0.0.1', port: 4174 }  // Changed 4173 → 4174
```

### Change Base Path
Edit `vite.config.ts`:
```typescript
base: '/my-app/'  // Changed from /Evangelism/
```

Then run:
```bash
npm run build
```

### Add Startup Launcher (macOS Desktop Icon)
Mac user creates file: `~/Desktop/Start Contact Manager.command`

```bash
#!/bin/bash
cd ~/Documents/Bible\ Study\ Contact\ Manager
./start-mac.sh
```

Then make executable:
```bash
chmod +x ~/Desktop/Start\ Contact\ Manager.command
```

Now can double-click icon on desktop to start app!

---

## 🧪 Testing

### For Developer
```bash
# Type checking
npm run typecheck

# Linting
npm run lint

# Unit tests
npm test

# Full check
npm run typecheck && npm run lint && npm test && npm run build
```

### For Mac User
No testing needed - app is pre-built and ready.

---

## 📈 Performance

| Aspect | Expected | Notes |
|--------|----------|-------|
| Startup time | 10-30 sec | First time, depends on Mac |
| App responsiveness | Instant | React SPA, all local |
| Page load | < 1 sec | No network requests |
| Database query | < 100 ms | Local SQLite |
| Total disk usage | 1-2 GB | Node modules + data |

---

## 🔐 Security

- **Data Location:** Only on Mac's hard drive
- **No cloud by default:** Data doesn't leave machine
- **No telemetry:** App doesn't track anything
- **Google Sheets:** Uses standard OAuth if enabled
- **Email:** SMTP credentials stored locally (not synced)

---

## 🚀 Future Improvements

### Short Term
- Add state dropdown (instead of free text)
- ZIP code validation
- Address geocoding (Google Maps)
- Auto-backup to iCloud

### Medium Term
- Cloud sync option (optional)
- Multi-user support
- Automatic updates
- Native macOS app (Electron)

### Long Term
- Mobile app
- Team collaboration
- Advanced analytics
- Denominational dashboard

---

## 📞 Support Contacts

**For Mac User Issues:**
1. See MAC_SETUP_GUIDE.md "Troubleshooting" section
2. Contact developer with error screenshot

**For Developer Questions:**
1. See README_MAC_DEPLOYMENT.md
2. Check DEPLOYMENT_CHECKLIST.md
3. Review vite documentation if needed

---

## 📚 Additional Resources

| Resource | Purpose | URL |
|----------|---------|-----|
| Node.js | Server runtime | https://nodejs.org/ |
| npm | Package manager | https://npmjs.com/ |
| Vite | Build tool | https://vitejs.dev/ |
| React | UI framework | https://react.dev/ |
| SQLite | Database | https://sqlite.org/ |

---

## ✅ Deployment Checklist

Before sharing with Mac user:

- [ ] Code tested and builds successfully
- [ ] All scripts executable (`chmod +x *.sh`)
- [ ] Documentation complete and accurate
- [ ] Node.js download link provided
- [ ] Support plan in place
- [ ] Contact info shared
- [ ] Backup strategy explained

---

## 🎓 Summary

**What Mac user needs to know:**
1. Run setup script once: `./package-for-mac.sh`
2. Run launcher every time: `./start-mac.sh`
3. Open http://localhost:4173 in browser
4. Close Terminal to stop app

**What developer needs to do:**
1. Verify code works (DEPLOYMENT_CHECKLIST.md)
2. Package app (DISTRIBUTION.md methods)
3. Share with Mac user
4. Provide documentation
5. Offer support during setup

**Key files:**
- `package-for-mac.sh` - Setup script
- `start-mac.sh` - Launcher script
- `local.db` - User data
- `vite.config.ts` - App configuration
- `package.json` - Dependencies

---

**Version:** 1.0  
**Last Updated:** 2024  
**For:** Bible Study Contact Manager macOS Deployment
