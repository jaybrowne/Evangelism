# Distribution Guide - Bible Study Contact Manager

## For Mac Users (Local Deployment)

This guide explains how to prepare and share the application with Mac users who will run it locally.

---

## Preparation Checklist

Before sharing with your team, ensure:

### 1. **Code is ready**
- [ ] All features tested and working
- [ ] No broken builds: `npm run build` completes successfully
- [ ] Tests pass: `npm test` (or accepted failures)

### 2. **Environment is clean**
```bash
# Remove build artifacts
rm -rf dist/
rm -rf node_modules/

# Rebuild to verify
npm install
npm run build
```

### 3. **Documentation is complete**
- [ ] `QUICK_START_MAC.md` - Quick reference
- [ ] `MAC_SETUP_GUIDE.md` - Detailed setup instructions
- [ ] This file - `DISTRIBUTION.md`

---

## Packaging for Distribution

### Option 1: ZIP File (Easiest)

1. **Prepare the folder:**
   ```bash
   cd /path/to/repo
   rm -rf dist/ node_modules/ .git/
   ```

2. **Create ZIP:**
   - Right-click the app folder in Finder
   - Select "Compress" to create a ZIP file
   - Name it: `Bible-Study-Contact-Manager-v1.0.zip`

3. **Share the ZIP** to your Mac user via:
   - Email (if < 25 MB)
   - Google Drive
   - Dropbox
   - GitHub Releases
   - USB drive

### Option 2: GitHub Releases

1. **Create a GitHub release:**
   ```bash
   git tag -a v1.0 -m "Initial release"
   git push origin v1.0
   ```

2. **Go to GitHub** > Releases > Create Release
3. Upload the ZIP as an asset
4. Add setup instructions in the release notes

### Option 3: Google Drive or Dropbox

1. Create a folder: "Bible Study Contact Manager v1.0"
2. Upload the entire app folder
3. Share the link with Mac user
4. They download and extract to `~/Documents/`

---

## Setup Instructions for Mac User

After sharing, provide them with **QUICK_START_MAC.md** which has:

1. **One-time setup** (5-10 minutes):
   ```bash
   chmod +x package-for-mac.sh
   ./package-for-mac.sh
   ```

2. **Starting the app** (every time):
   ```bash
   ./start-mac.sh
   ```

3. **Opening in browser**: `http://localhost:4173`

---

## What Gets Installed

When the Mac user runs `package-for-mac.sh`:

| Item | Size | Purpose |
|------|------|---------|
| `node_modules/` | ~600 MB | JavaScript dependencies |
| `dist/` | ~2 MB | Built application files |
| `local.db` | Grows | Local data storage |

**Total initial disk space needed**: ~1 GB

---

## Data Management

### Backup Instructions for Mac User

```bash
# Backup just the data
cp local.db ~/Documents/contact-manager-backup-$(date +%Y%m%d).db

# Or backup the entire app folder
cp -r ~/Documents/Bible\ Study\ Contact\ Manager ~/Backups/
```

### Migration to New Version

1. Download and extract new version
2. Copy `local.db` from old version to new version
3. Use new version going forward

---

## Network & Google Sheets Integration

### Local Mode (No Internet Required)
- ✅ All data stored locally in `local.db`
- ✅ Works offline completely
- ✅ Fast performance
- ⚠️ No cloud backup (user must back up)

### Google Sheets Integration (Optional)
- Requires internet connection
- Requires Google account
- Can sync data to Google Sheets for backup/team access
- Configured in app Settings

---

## Troubleshooting Guide

### Common Issues on Mac

**Problem: "command not found: node"**
- Solution: Install Node.js from https://nodejs.org/

**Problem: "Port 4173 already in use"**
- Solution: Close other apps or use different port in vite config

**Problem: "npm ERR! permission denied"**
- Solution: `sudo chown -R $(whoami) ~/.npm`

**Problem: App won't start**
- Solution: 
  ```bash
  rm -rf node_modules/
  npm install
  npm run build
  ```

See **MAC_SETUP_GUIDE.md** for more troubleshooting steps.

---

## System Requirements

- **macOS**: 10.15 or newer
- **RAM**: 4 GB minimum (8 GB recommended)
- **Storage**: 1-2 GB available
- **Internet**: Optional (only for Google Sheets sync)

---

## Support Plan

### Documentation Provided
1. ✅ QUICK_START_MAC.md - 2-minute overview
2. ✅ MAC_SETUP_GUIDE.md - Detailed instructions & troubleshooting
3. ✅ package-for-mac.sh - Automated setup script
4. ✅ start-mac.sh - Automated launcher

### For Issues
- Mac user follows troubleshooting in MAC_SETUP_GUIDE.md
- Screenshots of errors help diagnose problems
- Terminal output usually contains the solution

---

## Future Updates

### For Next Release

1. Update version in `package.json`
2. Run full test suite: `npm test`
3. Build: `npm run build`
4. Document changes in release notes
5. Create new ZIP/release as above

### Automatic Updates
Currently: Manual updates only (download new version)
Future: Could implement auto-update if needed

---

## Security Notes

- **Local Data**: Only accessible to users with Mac access
- **Google Sheets**: Uses standard OAuth (secure)
- **Email**: SMTP credentials stored in settings (not synced)
- **No telemetry**: App doesn't track or send data anywhere

---

## Checklist for Sharing

Before sending to Mac user:

- [ ] Application builds without errors
- [ ] All features tested in local mode
- [ ] Scripts are executable (`chmod +x *.sh`)
- [ ] README/setup docs are clear and complete
- [ ] User has Node.js installation link
- [ ] Contact info provided for support
- [ ] Backup strategy communicated

---

That's it! Your Mac user should be ready to go. 🙏
