# Bible Study Contact Manager - macOS Deployment

This document explains how to package and deploy this application for use on a Mac with local SQLite storage.

---

## 📚 Documentation Guide

| Document | Purpose | Audience |
|----------|---------|----------|
| **QUICK_START_MAC.md** | 2-minute setup overview | Mac users (quick reference) |
| **MAC_SETUP_GUIDE.md** | Detailed setup & troubleshooting | Mac users (comprehensive guide) |
| **DISTRIBUTION.md** | How to package and share | Developers/coordinators |
| This file | Deployment overview | Everyone |

---

## 🎯 For Your Mac User: Start Here

**If you're setting up the app on a Mac:**

1. Read **QUICK_START_MAC.md** (2 minutes)
2. Follow the setup steps (5-10 minutes)
3. Use the app! 🎉

If you hit any issues, see **MAC_SETUP_GUIDE.md** troubleshooting section.

---

## 👨‍💻 For Developers: Packaging & Distribution

### Quick Prep (Do This First)

```bash
# Clean up development files
rm -rf dist/ node_modules/ .git/

# Verify build works
npm install
npm run build
```

### Sharing the App

**Choose one method:**

**Option 1: ZIP File** (Easiest)
- Compress the app folder
- Send via email, Drive, Dropbox, or USB
- Mac user extracts and runs setup script

**Option 2: GitHub Release**
- Create release with ZIP attachment
- Share link with team
- Provides version history

**Option 3: Cloud Storage**
- Upload to Google Drive or Dropbox
- Share folder link
- Easy updates (replace folder)

**See DISTRIBUTION.md** for detailed steps.

---

## 📋 System Requirements for Mac

- **macOS**: 10.15 or newer
- **Node.js**: LTS version (auto-install link provided)
- **RAM**: 4 GB minimum
- **Disk**: 1-2 GB available
- **Internet**: Optional (only for Google Sheets sync)

---

## 🚀 App Architecture

### Local Mode (Configured)
```
Mac User's Machine
├── Node.js (runs the server)
├── Browser (displays app)
├── Local SQLite Database (stores data)
└── No internet required (except for Google Sheets)
```

### Key Files
- `package-for-mac.sh` - One-time setup automation
- `start-mac.sh` - Launch script for every use
- `dist/` - Built React application
- `local.db` - User's data storage
- `vite.config.ts` - App configuration

---

## ✅ Setup Process Overview

### Step 1: Mac User Receives App
- Download/extract ZIP or cloud folder
- Ends up with folder like: `~/Documents/Bible Study Contact Manager/`

### Step 2: Install Dependencies (Once)
```bash
./package-for-mac.sh
```
Installs ~600 MB Node dependencies and builds the app (~2-5 min)

### Step 3: Launch App (Every Time)
```bash
./start-mac.sh
```
Starts local server on `http://localhost:4173`

### Step 4: Use in Browser
- Keep Terminal open
- Open browser to `http://localhost:4173`
- Create/manage contacts
- All data saved to `local.db`

### Step 5: Stop App
- Press `Ctrl+C` in Terminal
- Close browser tab

---

## 💾 Data & Backups

### Where Data Lives
- File: `local.db` (SQLite database)
- Location: App root folder
- Size: Grows as contacts are added (~1 MB per 1000 contacts)

### Backup Strategy
```bash
# Manual backup
cp local.db ~/Backups/contact-manager-backup-$(date +%Y%m%d).db

# Or backup entire folder
cp -r ~/Documents/Bible\ Study\ Contact\ Manager ~/Backups/
```

### No Cloud Backup by Default
- Data stays on Mac only
- User must back up manually
- Or enable optional Google Sheets sync for cloud backup

---

## 🔧 Customization for Your Workflow

### Modify Port (If 4173 is taken)
Edit `vite.config.ts`:
```typescript
preview: { host: '127.0.0.1', port: 4174 }, // Change 4173 to 4174
```

### Add Startup Launcher
Mac user can create double-click launcher:
```bash
cat > ~/Desktop/Start\ Contact\ Manager.command << 'EOF'
#!/bin/bash
cd ~/Documents/Bible\ Study\ Contact\ Manager
./start-mac.sh
EOF
chmod +x ~/Desktop/Start\ Contact\ Manager.command
```

### Customize Branding
- App name: Edit `package.json` "name" field
- Base path: Edit `vite.config.ts` "base" field
- Colors: Edit `src/styles.css` CSS variables

---

## 🐛 Common Issues & Solutions

| Issue | Solution |
|-------|----------|
| "npm not found" | Install Node.js from nodejs.org |
| "Port 4173 in use" | Change port in vite.config.ts or restart Mac |
| "Build failed" | Delete node_modules, run `npm install` again |
| "Data disappeared" | Check if `local.db` exists in app folder |
| "App won't start" | Check Terminal for error message, see troubleshooting |

**Full troubleshooting**: See MAC_SETUP_GUIDE.md

---

## 📞 Support Workflow

### For Mac User Issues

1. **User encounters problem**
2. **Check Terminal output** - error message usually shows the fix
3. **Refer to MAC_SETUP_GUIDE.md** troubleshooting section
4. **If needed**: Share Terminal screenshot with developer

### Common Fixes
- Port conflict? → Change port
- Node not found? → Install/restart Terminal
- Permissions error? → Run with `sudo` or fix permissions
- Build failed? → Clean and reinstall dependencies

---

## 📈 Future Enhancements

### Possible Improvements
- **Auto-update mechanism** - Check for new versions automatically
- **Electron wrapper** - Native macOS app bundle
- **Cloud sync** - Two-way sync with Google Sheets
- **Team features** - Multi-user access with shared data

### Implementation Notes
- Currently optimized for single-user local deployment
- Cloud/team features would require architecture changes
- Electron packaging would simplify installation

---

## 🚢 Release Checklist

Before deploying to Mac user:

**Code Quality**
- [ ] All tests passing: `npm test`
- [ ] No TypeScript errors: `npm run typecheck`
- [ ] Linting clean: `npm run lint`
- [ ] Build succeeds: `npm run build`

**Documentation**
- [ ] QUICK_START_MAC.md is clear
- [ ] MAC_SETUP_GUIDE.md has troubleshooting
- [ ] Scripts are executable: `ls -la *.sh`
- [ ] README files mention macOS

**Packaging**
- [ ] Remove build artifacts
- [ ] Remove git history (optional)
- [ ] Create clean ZIP or upload to cloud
- [ ] Test on actual Mac if possible

**Deployment**
- [ ] Share via secure method (Drive, GitHub, etc.)
- [ ] Provide setup instructions link
- [ ] Confirm Mac user received file
- [ ] Offer support contact info

---

## 📞 Questions?

Refer to these docs:
- **Quick start?** → QUICK_START_MAC.md
- **Installation help?** → MAC_SETUP_GUIDE.md  
- **Packaging app?** → DISTRIBUTION.md
- **Technical details?** → This file

---

## 🙏 Summary

**For Mac User:**
1. Extract folder
2. Run `./package-for-mac.sh` once
3. Run `./start-mac.sh` to start app
4. Open `http://localhost:4173` in browser
5. Done! All data saved locally.

**For Developer:**
1. Code and test locally
2. Clean up and prepare package
3. Create ZIP or push to cloud
4. Share with Mac user
5. Provide support docs

---

Happy deploying! 🚀
