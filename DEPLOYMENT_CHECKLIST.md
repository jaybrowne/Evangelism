# macOS Deployment Checklist

Use this checklist before packaging and sharing the application with your Mac user.

---

## 📋 Pre-Deployment Testing (Local Machine)

### Code Quality
- [ ] No TypeScript errors: `npm run typecheck`
- [ ] Linting passes: `npm run lint`
- [ ] All tests pass: `npm test`
- [ ] Build succeeds: `npm run build`

### Functional Testing
- [ ] Can create a new contact
- [ ] Can save contact to local.db
- [ ] Can view contacts list
- [ ] Can edit existing contact
- [ ] Can delete contact
- [ ] Form validations work
- [ ] Address fields display correctly (5 fields: line 1, line 2, city, state, zip)
- [ ] Can filter/search contacts
- [ ] Can assign follow-ups
- [ ] Can view workflow/status

### UI Testing
- [ ] No console errors (press F12 in browser)
- [ ] No broken layouts on different screen sizes
- [ ] Toast notifications appear for successful actions
- [ ] Warning banner only shows in test/demo modes (not 'live' mode)
- [ ] All navigation links work
- [ ] Forms are user-friendly

### Data Integrity
- [ ] New contact saves to local.db
- [ ] Edited contact persists after page refresh
- [ ] Deleted contact is gone
- [ ] No orphaned data in database
- [ ] CSV export includes all address fields
- [ ] Google Sheets sync works (if enabled)

---

## 🧹 Cleanup Before Packaging

```bash
# Remove development artifacts
rm -rf dist/
rm -rf node_modules/
rm -rf .git/  # Optional: remove if sharing via GitHub

# Verify build works from clean state
npm install
npm run build

# Confirm scripts are executable (do this on Mac if possible)
chmod +x package-for-mac.sh
chmod +x start-mac.sh
ls -la *.sh  # Verify -rwxr-xr-x permissions
```

---

## 📦 Package Contents Verification

After cleanup, confirm the folder contains:

```
Bible Study Contact Manager/
├── src/                      # Source code
├── dist/                      # (empty after cleanup)
├── node_modules/              # (empty after cleanup)
├── package.json               # Dependencies list
├── package-lock.json          # Dependency lock file
├── vite.config.ts             # Vite configuration
├── tsconfig.json              # TypeScript configuration
├── eslint.config.js           # Linting configuration
├── vitest.config.ts           # Test configuration
│
├── package-for-mac.sh         # ✅ Setup script (must be executable)
├── start-mac.sh               # ✅ Launcher script (must be executable)
│
├── QUICK_START_MAC.md         # ✅ 2-minute guide for Mac user
├── MAC_SETUP_GUIDE.md         # ✅ Detailed setup instructions
├── README_MAC_DEPLOYMENT.md   # ✅ Deployment overview
├── DISTRIBUTION.md            # ✅ Sharing instructions for developer
│
├── README.md                  # (existing project README)
├── .gitignore                 # Git ignore rules
│
└── local.db                   # (empty or with sample data - optional)
```

**Critical files for Mac user:**
- ✅ `package-for-mac.sh` (executable)
- ✅ `start-mac.sh` (executable)
- ✅ `QUICK_START_MAC.md` (readable)
- ✅ All source files in `src/`

---

## 🚀 Creation Methods

### Method 1: ZIP File (Recommended)

```bash
# On Windows (PowerShell)
Compress-Archive -Path "C:\repos\Evangelism" -DestinationPath "C:\Users\jayab\Desktop\Bible-Study-Contact-Manager-v0.1.zip"

# Or use:
# 1. Right-click folder → Send to → Compressed (zipped) folder
# 2. Rename to: Bible-Study-Contact-Manager-v0.1.zip
```

**Result:** Single file ~15 MB (after cleanup)

**Share via:**
- Email (if < 25 MB)
- Google Drive
- Dropbox
- USB drive

### Method 2: GitHub Release

```bash
git add .
git commit -m "v0.1.0 - Ready for macOS deployment"
git tag -a v0.1.0 -m "Initial release for macOS"
git push origin main
git push origin v0.1.0
```

Then go to GitHub → Releases → Create Release → Upload ZIP

### Method 3: Google Drive

1. Create folder: "Bible Study Contact Manager"
2. Upload entire app folder
3. Share link with Mac user
4. They download and extract

---

## ✉️ Share Instructions with Mac User

**Email/Message template:**

```
Hi [User],

I've prepared the Bible Study Contact Manager app for your Mac. Here's how to get started:

1. Download the file from: [link]

2. Extract the ZIP file to your Documents folder (or preferred location)

3. Open Terminal and navigate to the app folder:
   cd ~/Documents/Bible\ Study\ Contact\ Manager

4. Run the setup script (one time only):
   chmod +x package-for-mac.sh
   ./package-for-mac.sh
   (This takes 5-10 minutes and installs dependencies)

5. After setup completes, start the app:
   ./start-mac.sh

6. Open your browser to: http://localhost:4173

7. For detailed instructions, see QUICK_START_MAC.md in the app folder

If you hit any issues, see MAC_SETUP_GUIDE.md for troubleshooting.

Let me know if you have questions!
```

---

## 🔍 Verification Steps (Optional: Test on Actual Mac if Possible)

If you have access to a Mac, verify:

- [ ] Download/extract ZIP successfully
- [ ] Terminal opens without issues
- [ ] Node.js installation link works
- [ ] `chmod +x package-for-mac.sh` succeeds
- [ ] `./package-for-mac.sh` runs without errors
- [ ] `./start-mac.sh` starts the app
- [ ] Browser opens to `http://localhost:4173`
- [ ] Can create a test contact
- [ ] Can stop app with Ctrl+C
- [ ] Documentation is clear and helpful

---

## 🎯 Pre-Launch Checklist (Day Before Release)

- [ ] All code tested locally
- [ ] Build verified clean
- [ ] Cleanup scripts run successfully
- [ ] Scripts are executable (`chmod +x`)
- [ ] ZIP file created and tested (extract and verify)
- [ ] Documentation proofread
- [ ] Node.js download link works
- [ ] Support plan in place
- [ ] Contact info shared with Mac user
- [ ] Backup strategy explained

---

## 🚀 Launch Day

- [ ] Share ZIP/link with Mac user
- [ ] Send setup instructions
- [ ] Confirm they received file
- [ ] Be available for first-use support
- [ ] Monitor for any issues
- [ ] Collect feedback for improvements

---

## 📊 Success Criteria

After Mac user completes setup:

✅ App launches at http://localhost:4173  
✅ Can create and save contacts  
✅ Data persists after refresh  
✅ No error messages in Terminal  
✅ No "node not found" errors  
✅ Setup took < 10 minutes  
✅ Instructions were clear  

---

## 🛠️ Common Deployment Issues & Fixes

| Issue | Fix |
|-------|-----|
| Scripts not executable | Run: `chmod +x *.sh` |
| Node.js not found | Provide: https://nodejs.org/ link |
| npm ERR! permission denied | Different Node.js install method needed |
| "package.json not found" | Confirm user is in correct folder |
| Port 4173 in use | Edit vite.config.ts, change port |
| "Build failed" | Delete node_modules, run `npm install` again |
| Zip file corrupted | Use different compression tool |

---

## 📞 Support Handoff

Document for Mac user:

**When issues occur:**
1. Check Terminal output (usually shows the problem)
2. See MAC_SETUP_GUIDE.md troubleshooting section
3. Take screenshot of error
4. Contact developer with screenshot

**For you as developer:**
- Ask Mac user to share Terminal output
- Review error message
- Provide fix or workaround
- Update documentation if needed

---

## ✨ Post-Launch

### Gather Feedback
- Did setup work smoothly?
- Any error messages?
- Was documentation clear?
- Any feature requests?

### Update Documentation
- Add any missing troubleshooting steps
- Clarify confusing instructions
- Document any workarounds discovered

### Plan Next Release
- Version number for next update
- Document breaking changes
- Plan migration strategy for database schema changes

---

## 🎓 Documentation Maintenance

Keep these files up-to-date:

| File | Update When |
|------|------------|
| QUICK_START_MAC.md | Setup steps change |
| MAC_SETUP_GUIDE.md | Troubleshooting discovers new issues |
| DISTRIBUTION.md | Packaging/sharing method changes |
| README_MAC_DEPLOYMENT.md | Architecture or requirements change |
| DEPLOYMENT_CHECKLIST.md | New verification steps discovered |

---

## ✅ You're Ready!

If you've completed all items in this checklist, your app is ready for Mac deployment. 🎉

**Next steps:**
1. Create package (Method 1, 2, or 3)
2. Share with Mac user
3. Provide documentation
4. Offer support during setup

Good luck! 🙏
