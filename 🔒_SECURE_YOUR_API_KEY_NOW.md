# 🔒 SECURE YOUR API KEY (5 Minutes)

## ⚠️ **IMPORTANT: Do This Now!**

Your API key is **meant** to be visible in the browser, but you MUST set restrictions!

---

## 🚀 **Quick Security Setup** (5 Minutes)

### **Step 1: Go to Google Cloud Console**

https://console.cloud.google.com/

### **Step 2: Find Your API Key**

1. Click **"APIs & Services"** (left sidebar)
2. Click **"Credentials"**
3. Find your API key in the list
4. Click the **pencil icon** (Edit)

### **Step 3: Set HTTP Referrer Restrictions** ⭐ CRITICAL

**Application restrictions section:**
1. Select: **"HTTP referrers (web sites)"**
2. Click **"+ ADD AN ITEM"**
3. Add these referrers:

```
localhost:*
127.0.0.1:*
```

4. **(Later, for production):** Add:
```
https://yourdomain.com/*
*.yourdomain.com/*
```

### **Step 4: Set API Restrictions**

**API restrictions section:**
1. Select: **"Restrict key"**
2. Check ONLY these:
   - ✅ **Maps JavaScript API**
   - ✅ **Places API (New)**

### **Step 5: Save**

1. Scroll down
2. Click **"SAVE"**
3. Wait 2-3 minutes for changes to take effect

---

## ✅ **What This Does**

### **HTTP Referrer Restrictions:**
```
✅ Your website (localhost, your domain) → Key works
❌ Other websites → Key blocked
❌ Postman/curl → Key blocked
❌ Attacker's site → Key blocked
```

### **API Restrictions:**
```
✅ Maps JavaScript API → Allowed
✅ Places API (New) → Allowed
❌ Any other Google API → Blocked
```

---

## 🧪 **Test After Setting Restrictions**

1. **Restart your dev server:**
   ```bash
   npm run dev
   ```

2. **Test address field** - should still work ✅

3. **Try from another domain** - should fail ❌ (this is good!)

---

## 🎯 **Why This is Safe**

### **"But the key is visible in the browser!"**

✅ **This is BY DESIGN!**  
✅ **Every website does this:**
- Airbnb - API key visible
- Uber - API key visible  
- Zillow - API key visible
- Your bank - API key visible

### **How they're protected:**
1. ✅ HTTP referrer restrictions
2. ✅ API restrictions
3. ✅ Usage quotas
4. ✅ Billing alerts

**You're protected the same way!** (once you set restrictions)

---

## 💰 **Cost Protection**

Even if somehow someone uses your key:

1. **Free tier:** 1,000 requests/month = $0
2. **Your usage:** ~100-500/month = $0  
3. **Billing alerts:** Email if approaching limit
4. **Quotas:** Can set daily maximums

---

## 🚨 **What to Never Expose**

### **Safe to be visible:**
- ✅ Google Maps API key (with restrictions)
- ✅ Supabase Anon key (with RLS policies)

### **NEVER expose:**
- ❌ Supabase Service key
- ❌ OpenAI API key
- ❌ Payment gateway keys
- ❌ Admin passwords

**Your setup is correct!** ✅

---

## 📚 **Read More**

Full explanation: **`API_KEY_SECURITY_EXPLAINED.md`**

- Why it's safe
- How other sites handle it
- Technical details
- Best practices

---

## ✅ **Quick Checklist**

- [ ] Go to Google Cloud Console
- [ ] Edit API key
- [ ] Add HTTP referrer restrictions (localhost:*)
- [ ] Add API restrictions (Maps + Places only)
- [ ] Save
- [ ] Wait 2-3 minutes
- [ ] Test that address autocomplete still works

---

**Once restrictions are set, your API key is as secure as Airbnb's!** 🔒✨

**Do this now, then restart your dev server to test the timing fix!** 🚀

