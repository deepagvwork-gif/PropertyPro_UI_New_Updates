# 🔧 Google Maps API Troubleshooting

## 🚨 **Common Issues & Solutions**

---

## ❌ **Issue 1: "You must use an API key"**

### **Error Message:**
```
You must use an API key to authenticate each request to Google Maps Platform APIs
NoApiKeys error
```

### **Solution:**

#### **Step 1: Verify `.env` File Exists**

Check if `.env` file exists in project root:

```bash
ls -la | grep .env
```

Should show: `.env`

#### **Step 2: Check `.env` Contents**

Open `.env` file and verify:

```env
VITE_GOOGLE_MAPS_API_KEY=AIzaSyDFFeWl0gm55FirA9C9EfeYBis0dJ4PBnA
```

⚠️ **Common Mistakes:**
- ❌ File named `env` (missing the dot!)
- ❌ File in wrong location (should be in project root)
- ❌ Key name wrong (must start with `VITE_`)
- ❌ Extra spaces: `VITE_GOOGLE_MAPS_API_KEY = key` (wrong)
- ✅ Correct: `VITE_GOOGLE_MAPS_API_KEY=key` (no spaces)

#### **Step 3: Restart Dev Server**

```bash
# MUST restart after changing .env
# Press Ctrl+C to stop
npm run dev
```

#### **Step 4: Verify Key Loaded**

Open browser console and run:

```javascript
console.log(import.meta.env.VITE_GOOGLE_MAPS_API_KEY)
```

- ✅ Should show: `AIzaSy...` (your key)
- ❌ Shows `undefined`: `.env` not loaded correctly

---

## ⚠️ **Issue 2: Deprecation Warning**

### **Error Message:**
```
google.maps.places.Autocomplete is not available to new customers
Please use google.maps.places.PlaceAutocompleteElement instead
```

### **What This Means:**
- Your code WILL continue to work
- Google recommends migrating to newer API
- Old API will be supported for at least 12 months
- No immediate action required

### **Solution (Optional):**

Enable the newer "Places API (New)":

1. Go to: https://console.cloud.google.com/
2. **APIs & Services** → **Library**
3. Search: **"Places API (New)"**
4. Click **"ENABLE"**

This enables the newer API alongside the old one.

---

## 🔑 **Issue 3: API Key Restrictions**

### **Error Message:**
```
This API key is not authorized to use this service or API
RefererNotAllowedMapError
```

### **Solution:**

1. Go to Google Cloud Console
2. **APIs & Services** → **Credentials**
3. Click your API key
4. **Application restrictions:**
   - Select: "HTTP referrers (web sites)"
   - Add: `localhost:*`
   - Add: `127.0.0.1:*`
   - Add: `localhost:5173` (Vite default port)
5. **API restrictions:**
   - Select: "Restrict key"
   - Check: ✅ **Places API**
   - Check: ✅ **Maps JavaScript API**
   - Check: ✅ **Places API (New)** (if enabled)
6. Click **"Save"**
7. Wait 5 minutes for changes to take effect

---

## 💳 **Issue 4: Billing Not Enabled**

### **Error Message:**
```
This API project is not authorized to use this API
```

### **Solution:**

1. Go to Google Cloud Console
2. **Billing** → **Link a billing account**
3. Add payment method
4. You get **$200 FREE credit/month**
5. Plus **1,000 free requests/month**
6. With your usage: **$0/month**

---

## 🌐 **Issue 5: CORS / Network Errors**

### **Error Message:**
```
Failed to load resource
net::ERR_BLOCKED_BY_CLIENT
```

### **Possible Causes:**
1. Ad blocker blocking Google Maps
2. Browser extension interfering
3. Firewall/network restrictions

### **Solution:**
1. Disable ad blockers temporarily
2. Try in incognito mode
3. Try different browser
4. Check network connection

---

## ✅ **Verification Checklist**

Run through this checklist:

### **1. Environment File**
- [ ] `.env` file exists in project root
- [ ] File contains: `VITE_GOOGLE_MAPS_API_KEY=your_key`
- [ ] No typos in variable name
- [ ] No extra spaces
- [ ] Dev server restarted after adding key

### **2. Google Cloud Console**
- [ ] Project created
- [ ] **Places API** enabled
- [ ] **Maps JavaScript API** enabled
- [ ] **Places API (New)** enabled (optional)
- [ ] API key created
- [ ] API key restrictions set (HTTP referrers + API list)
- [ ] Billing enabled

### **3. Browser Console**
- [ ] Run: `console.log(import.meta.env.VITE_GOOGLE_MAPS_API_KEY)`
- [ ] Shows your API key (not `undefined`)
- [ ] No CORS errors
- [ ] No red error messages about API key

### **4. Application**
- [ ] Address autocomplete field appears
- [ ] Typing shows "Loading..." or suggestions
- [ ] No error messages in console
- [ ] Can select address from dropdown

---

## 🧪 **Debug Steps**

If still not working, try these debug steps:

### **1. Check if Vite is reading .env**

Create a test file: `src/test-env.ts`

```typescript
console.log('All env vars:', import.meta.env);
console.log('Google Maps Key:', import.meta.env.VITE_GOOGLE_MAPS_API_KEY);
```

Import in your app and check console.

### **2. Hardcode API Key (Temporary Testing)**

⚠️ **ONLY FOR TESTING! REMOVE AFTER!**

In `AddressAutocomplete.tsx`:

```typescript
// TEMPORARY - REMOVE AFTER TESTING
const GOOGLE_MAPS_API_KEY = 'AIzaSyDFFeWl0gm55FirA9C9EfeYBis0dJ4PBnA';
```

If this works, the issue is with `.env` loading.

### **3. Check Network Tab**

1. Open browser DevTools → Network tab
2. Filter: `maps.googleapis.com`
3. Type in address field
4. See if requests are made
5. Check request status:
   - ✅ Status 200: Working
   - ❌ Status 403: API key/billing issue
   - ❌ Status 404: Wrong API endpoint

---

## 📞 **Still Not Working?**

### **Quick Fixes to Try:**

1. **Clear Browser Cache**
   ```
   Ctrl+Shift+Delete → Clear cache
   ```

2. **Try Different Browser**
   - Chrome/Edge/Firefox/Safari

3. **Check .gitignore**
   Make sure `.env` is in `.gitignore`:
   ```
   .env
   .env.local
   ```

4. **Verify API Key is Valid**
   Go to Google Cloud Console → Credentials
   Check if key is enabled (not disabled/deleted)

5. **Wait 5 Minutes**
   After making changes in Google Cloud Console,
   changes can take up to 5 minutes to propagate

---

## 🎯 **Expected Behavior**

When working correctly:

1. **Browser Console:**
   ```
   ✅ Google Maps API key loaded: AIzaSyDFFe...
   ```

2. **Address Field:**
   - Type "123 MG Road"
   - See dropdown with suggestions
   - Click suggestion → Fields auto-filled

3. **No Errors:**
   - No red errors in console
   - No "NoApiKeys" error
   - No "not authorized" errors

---

## 📚 **Reference Links**

- **Google Maps Error Messages:** https://developers.google.com/maps/documentation/javascript/error-messages
- **API Key Best Practices:** https://developers.google.com/maps/api-security-best-practices
- **Places API Migration:** https://developers.google.com/maps/documentation/javascript/places-migration-overview
- **Vite Environment Variables:** https://vitejs.dev/guide/env-and-mode.html

---

## 💡 **Pro Tips**

1. **Always restart dev server** after changing `.env`
2. **Don't commit API keys** to git
3. **Use separate keys** for dev and production
4. **Set up billing alerts** in Google Cloud
5. **Monitor usage** in Google Cloud Console dashboard

---

**Most common issue:** Forgetting to restart dev server after adding `.env` file!

**Second most common:** Typo in environment variable name (must be `VITE_GOOGLE_MAPS_API_KEY`)

---

Good luck! 🚀

