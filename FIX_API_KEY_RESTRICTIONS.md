# 🔧 Fix API Key Restrictions Error

## ❌ **Error You're Seeing:**

```
ApiTargetBlockedMapError: This API key is not authorized to use this service or API
```

## 🎯 **What This Means:**

Your API key restrictions are **blocking** the Places API. The API key is set up, but the **restrictions** are too strict.

---

## 🔧 **Quick Fix** (2 Minutes)

### **Step 1: Go to Google Cloud Console**

https://console.cloud.google.com/

### **Step 2: Edit Your API Key**

1. **APIs & Services** → **Credentials**
2. **Click your API key** (edit icon)
3. **Scroll to "API restrictions"**

### **Step 3: Fix API Restrictions**

**Current (WRONG):**
- ❌ Maybe too restrictive or missing Places API

**Should be:**
- ✅ Select: **"Restrict key"**
- ✅ Check ALL of these:
  - ✅ **Maps JavaScript API**
  - ✅ **Places API** (the OLD one - required!)
  - ✅ **Places API (New)**

### **Step 4: Verify Application Restrictions**

**Make sure:**
- ✅ **"HTTP referrers (web sites)"** is selected
- ✅ Has: `localhost:*` and `localhost:5173`
- ✅ Later: Add your production domain

### **Step 5: Save & Wait**

1. Click **"SAVE"**
2. **Wait 2-3 minutes** for changes to propagate
3. **Refresh your app** (hard refresh: Ctrl+Shift+R)

---

## ✅ **What Should Work After:**

- ✅ No more `ApiTargetBlockedMapError`
- ✅ Address suggestions appear
- ✅ Clicking a suggestion auto-fills all fields
- ✅ No deprecation errors (just warnings)

---

## 🐛 **If Still Not Working:**

1. **Check API restrictions** - Make sure "Places API" (old) is checked
2. **Wait 5 minutes** - Google can take time to propagate
3. **Clear browser cache** - Ctrl+Shift+Delete
4. **Try incognito mode** - Rule out cache issues
5. **Check console** - Look for any other errors

---

## 📋 **Quick Checklist:**

- [ ] API restrictions: Maps JavaScript API ✅
- [ ] API restrictions: Places API ✅ (OLD one!)
- [ ] API restrictions: Places API (New) ✅
- [ ] Application restrictions: HTTP referrers ✅
- [ ] Application restrictions: localhost:* added ✅
- [ ] Saved changes ✅
- [ ] Waited 2-3 minutes ✅
- [ ] Refreshed app ✅

---

**This should fix the API error and make auto-fill work!** 🚀

