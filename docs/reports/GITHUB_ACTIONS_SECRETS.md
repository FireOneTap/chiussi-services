# GitHub Actions Setup - Environment Secrets Configuration

**Date:** January 31, 2026

---

## 🔐 REQUIRED REPOSITORY SECRETS

Add these secrets to enable the CI/CD pipeline to work properly.

### How to Add Secrets

1. Go to your GitHub repository
2. Click **Settings** (top navigation)
3. Select **Secrets and variables** → **Actions**
4. Click **New repository secret**
5. Add each secret below

---

## 🔑 MANDATORY SECRETS (Required for Pipeline)

### 1. NEXT_PUBLIC_SUPABASE_URL
**Purpose:** Supabase project URL for database and authentication

**Value:** Your Supabase project URL  
**Example:** `https://abcdefghijklmnop.supabase.co`

**How to find:**
1. Go to https://supabase.com
2. Select your project
3. Click **Settings** → **API**
4. Copy **Project URL**

---

### 2. NEXT_PUBLIC_SUPABASE_ANON_KEY
**Purpose:** Public Supabase API key for client-side operations

**Value:** Your Supabase anon key  
**Example:** `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`

**How to find:**
1. Go to Supabase dashboard
2. Select your project
3. Click **Settings** → **API**
4. Copy **anon key** (labeled as public key)

**⚠️ Security Note:** This key is public (used in browser), but ensure:
- Database policies are correctly configured
- Only allow authorized operations
- Never expose private/service keys

---

## 🚀 OPTIONAL SECRETS (For Vercel Deployment)

### 3. VERCEL_TOKEN (Optional - for production deployments)
**Purpose:** Vercel API token for automated deployments

**Value:** Your Vercel authentication token  
**Example:** `gho_16C7e42F292c6912E7710c838347Ae178B4a`

**How to find:**
1. Go to https://vercel.com
2. Click your profile → **Settings**
3. Select **Tokens**
4. Click **Create**
5. Give it a name (e.g., "GitHub Actions")
6. Copy the token

---

### 4. VERCEL_ORG_ID (Optional)
**Purpose:** Your Vercel organization ID

**Value:** Your Vercel organization ID  
**Example:** `team_U123456789ABC`

**How to find:**
1. Go to https://vercel.com/account/settings/organizations
2. Select your organization
3. Copy the ID from the URL or settings

---

### 5. VERCEL_PROJECT_ID (Optional)
**Purpose:** Your Vercel project ID for Chiussi Services

**Value:** Your Vercel project ID  
**Example:** `prj_U123456789ABC`

**How to find:**
1. Go to your Vercel project
2. Click **Settings**
3. Copy the **Project ID**

---

## ✅ VERIFICATION CHECKLIST

After adding secrets:

```bash
# 1. Verify secrets exist (they won't show values)
# GitHub Settings → Secrets and variables → Actions

# 2. Push to trigger CI/CD
git add .
git commit -m "ci: add github actions"
git push origin main

# 3. Check GitHub Actions tab
# Watch for pipeline to complete successfully
```

---

## 🔄 CI/CD FLOW WITH SECRETS

```
Push to GitHub
    ↓
GitHub Actions triggers
    ↓
Reads secrets from repository
    ↓
Sets as environment variables
    ↓
npm run build (uses secrets)
    ↓
Vercel deployment (if enabled)
    ↓
Email notification
```

---

## 🛡️ SECURITY BEST PRACTICES

### ✅ DO:
- ✅ Use environment-specific keys (dev vs production)
- ✅ Rotate keys periodically
- ✅ Limit key permissions (anon key should be public)
- ✅ Use branch-specific environment secrets for sensitive operations
- ✅ Enable secret masking (GitHub does this automatically)

### ❌ DON'T:
- ❌ Commit secrets to git repository
- ❌ Share secrets in chat or email
- ❌ Use the same key across environments
- ❌ Expose private/service keys in public code
- ❌ Keep old/unused secrets active

---

## 🔀 BRANCH-SPECIFIC SECRETS (Advanced)

For different secrets on different branches:

1. Go to **Settings** → **Environments**
2. Create environment for each branch (e.g., "staging", "production")
3. Add branch-specific secrets
4. Reference in workflow: `environment: production`

**Example for multiple environments:**
```yaml
deploy:
  environment: production
  env:
    SUPABASE_URL: ${{ secrets.PROD_SUPABASE_URL }}
```

---

## 📝 SECRETS MANAGEMENT

### Adding New Secrets
1. Settings → Secrets and variables → Actions
2. Click "New repository secret"
3. Enter name and value
4. Click "Add secret"

### Updating Secrets
1. Go to the secret
2. Click edit icon
3. Update value
4. Click save

### Removing Secrets
1. Click the delete icon next to secret
2. Confirm deletion

---

## 🚨 TROUBLESHOOTING

### Pipeline fails with "Secret not found"
**Solution:** Verify secret name matches exactly in workflow file

### Build fails with "Cannot find NEXT_PUBLIC_SUPABASE_URL"
**Solution:** Check both secrets are added:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### Deployment fails on Vercel integration
**Solution:** Check Vercel secrets are correct:
- `VERCEL_TOKEN` exists
- `VERCEL_ORG_ID` is set
- `VERCEL_PROJECT_ID` is correct

### What if I leaked a secret?
**Immediately:**
1. Go to Supabase/Vercel dashboard
2. Regenerate the leaked key
3. Update the GitHub secret
4. Delete the leaked key from provider

---

## 📊 SECRET USAGE IN CI/CD

**Where secrets are used in workflow:**

1. **Build Step**
   ```yaml
   env:
     NEXT_PUBLIC_SUPABASE_URL: ${{ secrets.NEXT_PUBLIC_SUPABASE_URL }}
     NEXT_PUBLIC_SUPABASE_ANON_KEY: ${{ secrets.NEXT_PUBLIC_SUPABASE_ANON_KEY }}
   ```

2. **Vercel Deployment**
   ```yaml
   with:
     vercel-token: ${{ secrets.VERCEL_TOKEN }}
     vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
     vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
   ```

---

## 🔍 VERIFY SECRETS WORK

After adding secrets, run this test:

```bash
# 1. Push a test commit
git add .
git commit -m "test: verify secrets in ci"
git push

# 2. Watch GitHub Actions
# Should see build complete successfully

# 3. Check logs
# Click workflow run → build job → logs
# Should NOT display actual secret values (they're masked)
```

**Expected output (secrets are masked):**
```
env:
  NEXT_PUBLIC_SUPABASE_URL: ***
  NEXT_PUBLIC_SUPABASE_ANON_KEY: ***
```

---

## 📚 REFERENCE

### Supabase Documentation
- API Keys: https://supabase.com/docs/guides/api
- Connection Strings: https://supabase.com/docs/guides/database/connecting

### Vercel Documentation
- API Tokens: https://vercel.com/docs/rest-api#authentication
- Project Settings: https://vercel.com/docs/projects/overview

### GitHub Secrets
- GitHub Secrets: https://docs.github.com/en/actions/security-guides/using-secrets-in-github-actions
- Environment Secrets: https://docs.github.com/en/actions/deployment/environments

---

## ✨ COMPLETE SECRETS SETUP

| Secret Name | Required | Where to Get | Type |
|------------|----------|-------------|------|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ Yes | Supabase Settings | URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ Yes | Supabase Settings | API Key |
| `VERCEL_TOKEN` | ⏳ Optional | Vercel Settings | API Token |
| `VERCEL_ORG_ID` | ⏳ Optional | Vercel Settings | Organization ID |
| `VERCEL_PROJECT_ID` | ⏳ Optional | Vercel Settings | Project ID |

---

## 🎯 NEXT STEPS

1. ✅ Navigate to GitHub repository settings
2. ✅ Add NEXT_PUBLIC_SUPABASE_URL
3. ✅ Add NEXT_PUBLIC_SUPABASE_ANON_KEY
4. ✅ (Optional) Add Vercel secrets
5. ✅ Push code to trigger pipeline
6. ✅ Monitor first run in Actions tab
7. ✅ Verify all jobs pass

---

**Status:** 🟢 **READY FOR SECRET CONFIGURATION**

**All CI/CD infrastructure is in place. Add secrets to complete setup!**
