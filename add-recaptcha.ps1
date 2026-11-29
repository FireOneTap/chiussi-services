# Add NEXT_PUBLIC_RECAPTCHA_SITE_KEY to Vercel production environment
$siteKey = "6LcnV18sAAAAAOzkIHkvCE_pCvYSfR-WYIeeSjvm"
$env:RECAPTCHA_SITE_KEY = $siteKey

# Use echo with pipe to vercel env add
"6LcnV18sAAAAAOzkIHkvCE_pCvYSfR-WYIeeSjvm" | vercel env add NEXT_PUBLIC_RECAPTCHA_SITE_KEY production
