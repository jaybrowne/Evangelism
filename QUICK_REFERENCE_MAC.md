# Bible Study Contact Manager - Quick Reference Card

**Print this page or save it for quick reference!**

---

## 🚀 Starting the App

```bash
cd ~/Documents/Bible\ Study\ Contact\ Manager
./start-mac.sh
```

Then open browser to: **http://localhost:4173**

---

## 🛑 Stopping the App

Press **Ctrl + C** in the Terminal window

---

## 💾 Backing Up Your Data

```bash
# Backup your data file
cp local.db ~/Documents/contact-manager-backup-$(date +%Y%m%d).db
```

---

## 🔧 If App Won't Start

**Step 1:** Check error message in Terminal
- Read the red error text carefully
- Usually tells you what's wrong

**Step 2:** Try these fixes:
```bash
rm -rf node_modules/
npm install
npm run build
./start-mac.sh
```

**Step 3:** Still stuck?
- See MAC_SETUP_GUIDE.md "Troubleshooting" section
- Contact developer with screenshot of error

---

## 🌐 Network/Internet

| Feature | Needs Internet? |
|---------|-----------------|
| View/create/edit contacts | ❌ No |
| Assign follow-ups | ❌ No |
| View workflow | ❌ No |
| Google Sheets sync | ✅ Yes |
| Email notifications | ✅ Yes (SMTP) |

---

## 📱 Browser Tips

**Best browsers:** Chrome, Firefox, Safari, Edge

**If page doesn't load:**
1. Confirm Terminal shows "VITE v..." (server running)
2. Try different browser
3. Try refreshing with Cmd+R
4. Check http://localhost:4173 (not https)

---

## 🆘 Common Quick Fixes

| Problem | Fix |
|---------|-----|
| "Cannot find module" | `npm install` then `./start-mac.sh` |
| "Port 4173 in use" | Kill other apps using port 4173, or restart Mac |
| "npm not found" | Download/install Node.js from nodejs.org |
| "Database locked" | Close other instances of app |
| White blank page | Wait 10 seconds, refresh browser (Cmd+R) |

---

## 📂 Important Files

| File | Purpose |
|------|---------|
| `local.db` | Your data (back this up!) |
| `start-mac.sh` | App launcher |
| `QUICK_START_MAC.md` | Full setup guide |
| `MAC_SETUP_GUIDE.md` | Detailed troubleshooting |

---

## 💡 Tips

✅ Keep Terminal window open while using app  
✅ Bookmark http://localhost:4173 in browser  
✅ Back up local.db regularly  
✅ Check Terminal for error messages  
✅ Restart Mac if things get stuck  

---

## 🆘 Get Help

1. **Quick questions?** → See MAC_SETUP_GUIDE.md
2. **Can't start app?** → Check Terminal error message
3. **Lost data?** → Look for local.db in app folder
4. **Still stuck?** → Contact developer with:
   - Screenshot of error
   - Terminal output
   - What you were doing

---

## 📋 Setup Reminder

**Did you run this once?**
```bash
./package-for-mac.sh
```

If not, do it before using the app!

---

**Save this file or print it for quick reference.** 📌
