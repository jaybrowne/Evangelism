# Quick Start - Bible Study Contact Manager for Mac

## 🚀 First Time Setup (Do Once)

1. **Install Node.js**: https://nodejs.org/ (LTS version)
2. **Open Terminal** and run:
   ```bash
   cd /path/to/app/folder
   chmod +x package-for-mac.sh
   ./package-for-mac.sh
   ```
   Wait for it to complete (~2-5 minutes)

---

## ▶️ Starting the App (Every Time)

**Option 1: Using the launcher script**
```bash
cd /path/to/app/folder
./start-mac.sh
```

**Option 2: Manual start**
```bash
cd /path/to/app/folder
npm run preview
```

**Option 3: Create a double-click launcher** (see MAC_SETUP_GUIDE.md)

---

## 📱 Using the App

1. Keep Terminal window **open** while using the app
2. Open browser: **http://localhost:4173**
3. All data is saved locally to `local.db`
4. Press **Ctrl+C** in Terminal to stop when done

---

## 📁 File Structure

```
Bible Study Contact Manager/
├── package-for-mac.sh       ← Run once to set up
├── start-mac.sh             ← Run every time to start
├── MAC_SETUP_GUIDE.md       ← Detailed setup instructions
├── local.db                 ← Your data (auto-created)
├── dist/                    ← Built app files
├── node_modules/            ← Dependencies (auto-installed)
└── ...
```

---

## 🆘 Need Help?

See **MAC_SETUP_GUIDE.md** for detailed troubleshooting and tips.

---

Enjoy! 🙏
