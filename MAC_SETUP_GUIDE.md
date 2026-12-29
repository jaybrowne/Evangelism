# Bible Study Contact Manager - macOS Setup Guide

## Overview
This application runs locally on your Mac with data stored in a local SQLite database. No internet connection required (except for initial setup and Google Sheets integration if desired).

---

## Prerequisites

### Step 1: Install Node.js

1. Visit **https://nodejs.org/**
2. Download the **LTS (Long Term Support)** version
3. Run the installer and follow the prompts
4. Open Terminal and verify installation:
   ```bash
   node --version
   npm --version
   ```

You should see version numbers like `v20.11.0` and `10.2.4`.

---

## Installation

### Step 2: Prepare the Application

1. **Extract** the application folder to your Mac (e.g., `~/Documents/Bible Study Contact Manager/`)

2. **Open Terminal** and navigate to the app folder:
   ```bash
   cd ~/Documents/Bible\ Study\ Contact\ Manager
   ```

3. **Run the setup script:**
   ```bash
   chmod +x package-for-mac.sh
   ./package-for-mac.sh
   ```

   This will:
   - Check your Node.js installation
   - Install all dependencies (~200 MB)
   - Build the application
   - Display next steps

   ⏱️ This takes 2-5 minutes on first run.

---

## Running the Application

### Every time you want to use the app:

1. **Open Terminal** and navigate to the app folder:
   ```bash
   cd ~/Documents/Bible\ Study\ Contact\ Manager
   ```

2. **Start the application:**
   ```bash
   chmod +x start-mac.sh
   ./start-mac.sh
   ```

   Or manually:
   ```bash
   npm run preview
   ```

3. **Open your browser** and go to:
   ```
   http://localhost:4173
   ```

4. **To stop** the application, press `Ctrl+C` in Terminal

### Optional: Create a Quick Launcher

To make it easier, create a reusable launcher:

1. **Open Terminal** and run:
   ```bash
   cat > ~/Documents/Start\ Contact\ Manager.command << 'EOF'
   #!/bin/bash
   cd ~/Documents/Bible\ Study\ Contact\ Manager
   ./start-mac.sh
   EOF
   ```

2. **Make it executable:**
   ```bash
   chmod +x ~/Documents/Start\ Contact\ Manager.command
   ```

3. **Now you can double-click** `Start Contact Manager.command` from Finder to launch the app!

---

## Usage

### Local Data Storage

- All contacts and data are saved to `local.db` in the app folder
- **No cloud sync** - data only exists on this Mac
- **Back up regularly**: Copy the app folder or just the `local.db` file to another location

### Demo Mode (Practice)

- On startup, you can choose "Use sample data instead" to practice without affecting real data
- Sample data resets each session

### Google Sheets Integration (Optional)

If you want to sync with Google Sheets:

1. Click **Settings** in the app
2. Click **Connect to Google Sheets**
3. Sign in with your Google account
4. Grant the requested permissions
5. Select the spreadsheet to use

---

## Troubleshooting

### "Command not found: npm"
- Node.js wasn't installed or Terminal needs to be restarted
- Restart Terminal and try again, or reinstall Node.js

### "npm ERR! code EACCES"
- File permissions issue
- Try: `sudo chown -R $(whoami) ~/.npm`

### Port 4173 is already in use
- Another app is using that port
- Either close the other app, or modify `vite.config.ts` to use a different port

### Application won't start
- Delete `node_modules` folder: `rm -rf node_modules`
- Reinstall: `npm install`
- Rebuild: `npm run build`

---

## Updating the Application

If you receive an updated version:

1. Download and extract the new version to a new folder
2. Copy your `local.db` file from the old folder to the new one
3. Use the new folder going forward

---

## Support

If you encounter issues:

1. Check the Terminal output for error messages
2. Take a screenshot of any errors
3. Share: app folder location, Terminal output, and what you were doing when the error occurred

---

## Tips

- **Keep Terminal window open** while using the app
- **Don't close the Terminal** until you're done with the app
- **Bookmark** `http://localhost:4173` for quick access
- **Back up regularly** - copy the app folder periodically to external storage

---

Enjoy using Bible Study Contact Manager! 🙏
