# ✅ QUICK DEPLOYMENT CHECKLIST

**Dernière mise à jour:** 31 Janvier 2026

---

## 🚀 PRÉ-DÉPLOIEMENT (5 MIN)

- [ ] Tous les fichiers locaux sont commitées
  ```bash
  git status  # Doit être "working tree clean"
  ```

- [ ] Derniers tests passent
  ```bash
  npm test -- --run        # 26 passing
  npm run lint             # 0 errors, 0 warnings
  npm run build            # Compiled successfully
  ```

- [ ] .env.local n'est PAS commité
  ```bash
  git log --all -- ".env.local" | wc -l  # Doit être 0
  ```

- [ ] Supabase env vars dans .env.local (local test)
  ```bash
  grep SUPABASE .env.local  # Doit afficher les URLs
  ```

---

## 📤 DÉPLOIEMENT VERCEL (2 MIN)

**Option A - Automatique (Recommandé):**
```bash
git push origin main
# Vercel détecte et déploie automatiquement
# Vérifier: https://vercel.com/dashboard
```

**Option B - CLI:**
```bash
npm i -g vercel
vercel login
vercel --prod
```

---

## ✅ POST-DÉPLOIEMENT (3 MIN)

- [ ] Homepage charge
  ```bash
  curl https://chiussi-services.vercel.app | grep -i "chiussi"
  ```

- [ ] Formulaire accessible
  ```bash
  curl https://chiussi-services.vercel.app/tickets | grep -i "form"
  ```

- [ ] Admin redirect works
  ```bash
  curl -I https://chiussi-services.vercel.app/dashboard
  # Doit retourner 307 ou 302 (redirect vers /login)
  ```

- [ ] Headers de sécurité présents
  ```bash
  curl -I https://chiussi-services.vercel.app | grep -E "CSP|X-Frame|HSTS"
  # Doit afficher les 3 headers
  ```

- [ ] Logs Vercel OK
  ```
  Vercel dashboard → chiussi-services → Deployments
  → Latest → Functions → Pas d'erreurs
  ```

---

## 🔧 CONFIGURATION OPTIONNELLE (10 MIN)

### Si vous voulez Rate Limiting:

1. Aller à https://upstash.com
2. Créer une base Redis (gratuit)
3. Copier les URLs dans Vercel:
   ```
   Settings → Environment Variables
   → UPSTASH_REDIS_REST_URL
   → UPSTASH_REDIS_REST_TOKEN
   ```
4. Redéployer (git push)

### Si vous voulez Sentry (Error Tracking):

1. Aller à https://sentry.io
2. Créer un projet Next.js
3. Copier le DSN
4. À configurer ultérieurement (Phase 2)

---

## 📋 VARIABLES REQUISES EN PRODUCTION

**Dans Vercel Environment Variables:**

```env
# Supabase (OBLIGATOIRE)
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=xxx

# Application
NEXT_PUBLIC_APP_URL=https://chiussi-services.vercel.app
NODE_ENV=production

# Upstash (OPTIONNEL - Rate limiting)
UPSTASH_REDIS_REST_URL=https://xxx.upstash.io
UPSTASH_REDIS_REST_TOKEN=xxx
```

---

## 🔙 ROLLBACK D'URGENCE (1 MIN)

**Si quelque chose casse en production:**

```bash
# Option 1: Revert git
git revert HEAD
git push origin main

# Option 2: Vercel redeploy ancien déploiement
# Vercel dashboard → Deployments → Click ancien → "Promote to Production"
```

---

## 📊 VÉRIFICATIONS POST-DÉPLOIEMENT (5 MIN)

- [ ] Test formulaire en production
  - Accéder à https://chiussi-services.vercel.app/tickets
  - Remplir et soumettre
  - Vérifier dans Supabase dashboard → tickets table

- [ ] Test auth
  - Accéder à https://chiussi-services.vercel.app/dashboard
  - Devrait rediriger vers /login

- [ ] Lighthouse score
  - https://pagespeed.web.dev/
  - Entrer l'URL
  - Score sécurité doit être 100

- [ ] Security headers
  - https://securityheaders.com/
  - Entrer l'URL
  - Doit avoir A+ grade

---

## ⏱️ TIMING TOTAL

```
Pré-déploiement:          5 min
Déploiement:              2 min
Post-déploiement:         3 min
Configuration (optional): 10 min
Vérifications:            5 min
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
TOTAL:                    25 min (avec config Upstash)
ou 15 min (sans config)
```

---

## 🎯 DÉCISION MATRIX

| Situation | Action |
|-----------|--------|
| Première fois | Lire DEPLOYMENT_GUIDE.md d'abord |
| Urgent | Utiliser ce checklist + git push |
| Production critique | Faire staging test d'abord |
| Rate limiting voulu | Setup Upstash après (Phase 2) |
| Problème après déploiement | Rollback avec git revert |

---

## 📞 EN CAS DE PROBLÈME

| Problème | Solution |
|----------|----------|
| Build échoue | `npm run build` en local + git push |
| Env vars manquantes | Vercel → Settings → Environment Variables |
| 500 errors | Vercel logs → Functions → Debug |
| Rate limit 429 | Upstash non configuré (normal) |
| Auth ne fonctionne pas | Vérifier Supabase URLs dans env |
| CSP violation | Vérifier browser console pour details |

---

## ✨ PRÊT?

```bash
git push origin main
```

Vercel déploie automatiquement en 30-60 secondes.

Monitoring: https://vercel.com/dashboard

---

**Production-Ready ✅**
