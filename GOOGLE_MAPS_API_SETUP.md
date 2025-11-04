# 🗺️ Google Maps API Setup Guide

## 📋 **Quick Start** (5 Minutes)

### **Step 1: Access Google Cloud Console**

Go to: **https://console.cloud.google.com/**

*(Use your Gmail account)*

---

### **Step 2: Create a New Project**

1. Click **"Select a Project"** (top navigation bar)
2. Click **"NEW PROJECT"**
3. **Project name:** `Property Management Platform`
4. Click **"CREATE"**
5. Wait for project to be created (15 seconds)

---

### **Step 3: Enable Required APIs**

#### **Enable Places API:**
1. In left sidebar: Click **"APIs & Services"** → **"Library"**
2. Search: **"Places API"**
3. Click on **"Places API"** card
4. Click **"ENABLE"** button
5. Wait for confirmation ✅

#### **Enable Maps JavaScript API:**
1. Click **"Library"** again (to go back)
2. Search: **"Maps JavaScript API"**
3. Click on **"Maps JavaScript API"** card
4. Click **"ENABLE"** button
5. Wait for confirmation ✅

---

### **Step 4: Create API Key**

1. In left sidebar: **"APIs & Services"** → **"Credentials"**
2. Click **"+ CREATE CREDENTIALS"** (top)
3. Select **"API key"**
4. ✅ **API key created!** - You'll see a popup with your key

**COPY YOUR API KEY NOW!** It looks like:
```
AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
```

---

### **Step 5: Secure Your API Key** ⚠️ **IMPORTANT**

1. In the popup, click **"EDIT API KEY"** (or "Close" then edit from list)
2. **Scroll to "Application restrictions"**
   - Select: **"HTTP referrers (web sites)"**
   - Click **"+ ADD AN ITEM"**
   - Add: `localhost:*`
   - Click **"+ ADD AN ITEM"** again
   - Add: `127.0.0.1:*`
   - (Later, add your production domain: `yourdomain.com/*`)

3. **Scroll to "API restrictions"**
   - Select: **"Restrict key"**
   - Check ✅ **"Places API"**
   - Check ✅ **"Maps JavaScript API"**

4. Click **"SAVE"** at bottom

---

### **Step 6: Enable Billing** 💳

**⚠️ Required (but you won't be charged!)**

1. In left sidebar: **"Billing"**
2. Click **"LINK A BILLING ACCOUNT"**
3. Click **"CREATE BILLING ACCOUNT"**
4. Enter your payment details
5. Click **"START MY FREE TRIAL"** or **"SUBMIT AND ENABLE BILLING"**

**Why billing is required:**
- Google requires payment method for verification
- You get **$200 FREE credit/month**
- Plus **1,000 free requests/month**
- With your usage: **You'll pay $0**

**Monthly free tier:**
- Places Autocomplete: 1,000 free requests
- Maps JavaScript API: 28,000 free map loads
- Geocoding API: 40,000 free requests

**Your expected usage:** ~100-500 requests/month = **$0 💰**

---

### **Step 7: Add API Key to Your Project**

1. **Open your project folder**

2. **Find the `.env` file** (or create it if it doesn't exist)

3. **Add this line:**
   ```env
   VITE_GOOGLE_MAPS_API_KEY=AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
   ```
   ⚠️ **Replace with YOUR actual API key!**

4. **Save the file**

5. **Restart your development server:**
   ```bash
   # Press Ctrl+C to stop current server
   # Then run:
   npm run dev
   ```

---

## ✅ **Verification**

### **Test if API key is working:**

1. Open your app: `http://localhost:5173`
2. Go to **"Add Property"** page
3. You should see **"Property Address"** field
4. Start typing an address
5. ✅ **If Google suggestions appear** → Success!
6. ❌ **If you see error** → Check steps below

---

## 🐛 **Troubleshooting**

### **Problem: "Google Maps failed to load"**

**Solution:**
1. Check `.env` file has the correct key
2. Restart dev server: `Ctrl+C` then `npm run dev`
3. Clear browser cache: `Ctrl+Shift+Delete`
4. Check key hasn't expired in Google Cloud Console

---

### **Problem: "This page can't load Google Maps correctly"**

**Solution:**
1. Enable billing in Google Cloud Console
2. Check API key restrictions allow `localhost`
3. Verify both APIs are enabled (Places + Maps JavaScript)

---

### **Problem: "API key not valid"**

**Solution:**
1. Check for typos in `.env` file
2. No extra spaces before/after key
3. Key starts with `AIza`
4. Try creating a new API key

---

### **Problem: "RefererNotAllowedMapError"**

**Solution:**
1. Go to Google Cloud Console
2. Edit API key restrictions
3. Add `localhost:*` and `127.0.0.1:*`
4. Save and wait 5 minutes for changes to apply

---

## 📊 **Monitor Your Usage**

**Check how many API calls you're making:**

1. Go to Google Cloud Console
2. **"APIs & Services"** → **"Dashboard"**
3. You'll see graphs of API usage
4. Set up alerts if you want (optional)

**Set spending limit (optional):**

1. **"Billing"** → **"Budgets & alerts"**
2. Create budget: `$10/month`
3. Get email if spending approaches limit

---

## 🔒 **Security Best Practices**

### **✅ DO:**
- Store API key in `.env` file
- Add `.env` to `.gitignore` (should already be there)
- Use HTTP referrer restrictions
- Restrict to only needed APIs
- Set up billing alerts

### **❌ DON'T:**
- Commit API key to git repository
- Share API key publicly
- Use same key for multiple projects
- Leave key unrestricted

---

## 🌐 **For Production Deployment**

When deploying to production:

1. **Create separate API key** for production
2. **Add production domain** to HTTP referrers:
   - Example: `yourdomain.com/*`
   - Example: `*.yourdomain.com/*` (for subdomains)
3. **Use environment variables** in hosting platform:
   - Vercel: Add to "Environment Variables"
   - Netlify: Add to "Build environment variables"
   - Render: Add to "Environment"
4. **Never expose** API key in client-side code directly

---

## 💰 **Cost Calculator**

**Estimated monthly usage:**

| Feature | Requests/Month | Cost per 1000 | Total Cost |
|---------|----------------|---------------|------------|
| Add Property (Autocomplete) | 100 | $2.83 | **$0** (free tier) |
| Edit Property (Autocomplete) | 20 | $2.83 | **$0** (free tier) |
| Map Loads | 50 | $7.00 | **$0** (free tier) |
| **TOTAL** | **170** | | **$0.00** ✅ |

**Even with 1,000 properties/month:** ~$15-20/month

---

## 📞 **Need Help?**

### **Google Cloud Support:**
- Documentation: https://cloud.google.com/maps-platform/docs
- Support: https://cloud.google.com/support

### **Common Questions:**

**Q: Do I need a credit card?**
A: Yes, but you won't be charged within free tier limits.

**Q: Will I be charged automatically?**
A: Only if you exceed free tier (1,000 requests/month). You'll get email warning first.

**Q: Can I use same key for multiple projects?**
A: Technically yes, but not recommended for security.

**Q: How do I delete API key?**
A: Google Cloud Console → Credentials → Click key → Delete

**Q: My key stopped working?**
A: Check if billing is still enabled, APIs are enabled, and restrictions are correct.

---

## ✅ **Checklist**

Before moving forward, confirm:

- [ ] Google Cloud project created
- [ ] Places API enabled
- [ ] Maps JavaScript API enabled
- [ ] API key created
- [ ] API key secured (HTTP referrers + API restrictions)
- [ ] Billing enabled
- [ ] API key added to `.env` file
- [ ] Dev server restarted
- [ ] Address autocomplete working in app

---

**🎉 Once all checked, you're ready to go!**

Your property management platform now has professional-grade address management! 🚀

