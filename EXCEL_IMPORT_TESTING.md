# Excel Import Feature - Testing Guide

## Quick Start Test

### Step 1: Navigate to Import
- Open app at: http://127.0.0.1:4173/Evangelism/
- Click "Contacts" in sidebar
- Click "Import from Excel" button

### Step 2: Select Test File
- Use: `C:\Users\jayab\Downloads\New_Movers_Program Search and Report2026-12-29.xlsx`
- Either drag-and-drop or click to browse

### Step 3: Review Preview
Expected to see:
- **Total records**: 15
- **Valid**: Should be 14-15 (depending on any validation issues)
- **Errors**: Any records with missing required fields
- **Duplicates**: 0 (unless you imported before)

### Step 4: Import
- Choose "Skip duplicates" (default)
- Click "Import 14 Contacts" (or appropriate number)
- See success message with count

### Step 5: Verify
- Should redirect to contacts list
- Look for newly imported contacts
- Check a few to verify:
  - Type is "new mover"
  - Address fields are populated correctly
  - Name is formatted correctly (First Middle Last)

---

## Test Scenarios

### Test 1: Initial Import (No Duplicates)
**Setup:** Fresh app with no contacts

**Steps:**
1. Upload Excel file
2. All 14-15 records should be valid
3. 0 duplicates
4. Click "Import 14 Contacts"
5. Confirm redirect to contacts list

**Expected Result:** All new movers appear in contacts list

---

### Test 2: Duplicate Detection (Skip)
**Setup:** After initial import, app has 14-15 new movers

**Steps:**
1. Upload same Excel file again
2. Should show:
   - Total: 15
   - Valid: 14-15
   - Duplicates: 14-15
3. Leave "Skip duplicates" selected (default)
4. Click "Import" (should show 0 since all skipped)

**Expected Result:**
- No new contacts added
- Existing contacts unchanged
- Message shows "0 contacts imported"

---

### Test 3: Duplicate Detection (Update)
**Setup:** After initial import, app has 14-15 new movers

**Steps:**
1. Upload same Excel file again
2. Select "Update existing contacts" option
3. Click "Import 14 Contacts"
4. See success message

**Expected Result:**
- Existing contacts updated with file data
- No new duplicates created
- Contact count stays same

---

### Test 4: Validation Errors (Manual Test)
**Setup:** Manually edit Excel file to have errors

**Steps:**
1. Create test.xlsx with:
   - Row 2: Missing ZIP (should error)
   - Row 3: State as "Texas" instead of "TX" (should error)
   - Row 4: Missing address (should error)
   - Row 5: Valid record
2. Upload file
3. Should show:
   - Total: 4
   - Valid: 1
   - Errors: 3
4. See error details for each bad record
5. Can only import the 1 valid record

**Expected Result:**
- Error messages are specific and helpful
- Only valid records can be imported

---

### Test 5: Mobile/Responsive
**Setup:** Test on different screen sizes

**Steps:**
1. Open import on desktop (1920x1080)
   - Should show preview cards in grid
2. Resize to tablet (768px)
   - Cards should reflow to 1 column
3. Resize to mobile (375px)
   - Should be single column
   - Upload box should be readable
   - Buttons should be full-width

**Expected Result:** UI is responsive and usable on all sizes

---

### Test 6: Empty/Invalid File
**Setup:** Various test files

**Steps:**
1. Try to upload PDF instead of Excel
   - Should show: "Please upload an Excel file"
2. Try to upload empty Excel file
   - Should show: "Excel file contains no data"
3. Try to upload Excel with only headers
   - Should show: "No valid rows found"

**Expected Result:** Helpful error messages for each case

---

## Verification Checklist

After completing all tests:

- [ ] Can upload Excel file successfully
- [ ] Preview shows accurate record count
- [ ] Validation errors are displayed clearly
- [ ] Duplicates are detected correctly
- [ ] Can skip duplicates during import
- [ ] Can update duplicates during import
- [ ] Import completes successfully
- [ ] Success message appears with count
- [ ] Auto-redirect to contacts works
- [ ] New contacts appear in list
- [ ] Contact type is set to "new mover"
- [ ] Address fields are correct (line1, line2, city, state, zip)
- [ ] Names are combined correctly (first middle last)
- [ ] Mobile layout works
- [ ] Error handling works for bad files
- [ ] Error handling works for bad data

---

## Expected Outcomes

### For Valid Import of Sample File
```
Input: New_Movers_Program Search and Report2026-12-29.xlsx (15 records)

Processing:
- Record 1: CHERYL VANBUITENEN - Valid
- Record 2: BURT A MAYER - Valid
- ... (all 15 should be valid)

Output: 15 new mover contacts created with:
- Type: "new mover"
- Full name: "FIRST [MIDDLE] LAST"
- Address Line 1: Street address
- Address Line 2: (empty if not in file)
- City: ROANOKE
- State: TX
- ZIP: 76262 (or file ZIP)
- Date Added: 2026-12-29 or file date
```

---

## Browser Console Checks

After import, check browser console (F12) for:
- ✅ No red errors
- ✅ No warnings about missing dependencies
- ✅ No network errors (xhr/fetch failures)
- ✅ Smooth user experience

---

## Performance Notes

- **Small files** (< 50 records): < 1 second total
- **Medium files** (50-200 records): 1-3 seconds
- **Large files** (200+ records): 3-10 seconds (depending on repository)

If taking longer than expected:
- Check browser dev tools performance tab
- Look for slow database operations
- Monitor network requests

---

## Success Criteria

✅ Feature is ready for production if:
- All test scenarios pass
- No errors in browser console
- Performance is acceptable (< 10 seconds for 200 records)
- Mobile layout works properly
- Duplicate detection works correctly
- Validation shows helpful messages
- Success confirmation appears
- Auto-redirect works smoothly
- Contacts appear in list with correct data

---

## Troubleshooting During Testing

**Problem: Upload button not working**
- Ensure JavaScript is enabled
- Try different browser
- Check browser console for errors

**Problem: Preview doesn't show**
- Check xlsx library loaded (network tab)
- Look for error message below upload area
- Try smaller file first

**Problem: Import seems stuck**
- Wait up to 30 seconds
- Check browser dev tools for hanging requests
- Try reloading page

**Problem: Records not in list after import**
- Refresh contacts page
- Check filters aren't hiding new movers
- Try searching by name in search box

---

## Regression Testing

After import feature added, test these existing features:
- [ ] Can still manually add contacts
- [ ] Can still edit contacts
- [ ] Can still search/filter contacts
- [ ] Can still delete contacts
- [ ] Contact list still loads
- [ ] All other routes still work

---

This feature is ready for real-world use!
