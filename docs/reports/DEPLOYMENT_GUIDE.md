# 🚀 GUIDE DE DÉPLOIEMENT PRODUCTION

**Date:** 31 Janvier 2026  
**Status:** ✅ Prêt pour déploiement  
**Durée estimée:** 15 min (setup) + 5 min (déploiement)

---

## ✅ PRÉ-DÉPLOIEMENT CHECKLIST

### 1. Vérifier les Secrets

```bash
# ✅ Vérifier que .env.local n'est PAS dans git
git status | grep .env
# Devrait être VIDE (fichier dans .gitignore)

# ✅ Vérifier que Supabase credentials sont configurés
cat .env.local | grep SUPABASE_URL
# Devrait afficher votre URL Supabase

# ✅ Vérifier que .env.local n'a PAS été commité
git log --all -- ".env.local" | head
# Devrait être VIDE
```

### 2. Vérifier la Build Locale

```bash
npm run build
# Doit afficher: "✓ Compiled successfully"

npm run lint
# Doit afficher: "0 errors, 0 warnings"

npm run test -- --run
# Doit afficher: "26 passed"
```

### 3. Tester les Routes Critiques

```bash
# Terminal 1:
npm run dev

# Terminal 2 (après que le serveur soit prêt):
curl -s http://localhost:3000/tickets | grep -i "form\|ticket"
# Doit afficher le formulaire

curl -X POST http://localhost:3000/api/tickets/create \
  -H "Content-Type: application/json" \
  -d '{"full_name":"Test","email":"test@test.com"}'
# Doit retourner 400 (données manquantes) ou 429 (rate limit)
```

---

## 🔧 CONFIGURATION UPSTASH (Optionnel)

### Si vous voulez du Rate Limiting en Production:

1. **Créer un compte Upstash**
   ```
   https://upstash.com
   → Sign up (gratuit)
   → Create Redis Database
   ```

2. **Obtenir les credentials**
   ```
   Dashboard → Redis Database → REST API
   → Copy "UPSTASH_REDIS_REST_URL"
   → Copy "UPSTASH_REDIS_REST_TOKEN"
   ```

3. **Ajouter à Vercel**
   ```
   Vercel dashboard
   → Settings → Environment Variables
   → Add "UPSTASH_REDIS_REST_URL"
   → Add "UPSTASH_REDIS_REST_TOKEN"
   ```

4. **Redéployer**
   ```bash
   git push origin main
   # Vercel redéploie automatiquement
   ```

### Sans Upstash:
- ✅ Tout fonctionne normalement
- ⚠️ Rate limiting dégradé (pas de limite stricte)
- ℹ️ Logs d'audit continuent de fonctionner
- 💡 Recommandé d'ajouter plus tard

---

## 📤 DÉPLOIEMENT VERCEL

### Option 1: Git Push (Recommandé - Automatique)

```bash
# 1. S'assurer que tout est commité
git status
# Doit afficher "working tree clean"

# 2. Push vers main
git push origin main

# 3. Vercel déploie automatiquement
# Vérifier: https://vercel.com/dashboard
# → chiussi-services → Deployments
```

### Option 2: Deploy CLI (Manuel)

```bash
# Installer la CLI Vercel
npm i -g vercel

# Se connecter
vercel login

# Déployer
vercel --prod

# Vérifier
vercel env pull
```

### Vérifier le Déploiement

```bash
# Attendre que Vercel finisse (visible dans le dashboard)
# Puis tester:

curl https://chiussi-services.vercel.app
# Doit retourner la homepage

curl https://chiussi-services.vercel.app/tickets
# Doit retourner le formulaire

# Vérifier les headers de sécurité
curl -I https://chiussi-services.vercel.app
# Doit voir: CSP, X-Frame-Options, HSTS, etc
```

---

## 🔍 VÉRIFICATIONS POST-DÉPLOIEMENT

### 1. Sécurité

```bash
# Vérifier les headers
curl -I https://chiussi-services.vercel.app

# Vérifier que vous voyez:
# ✅ Content-Security-Policy
# ✅ X-Frame-Options: DENY
# ✅ X-Content-Type-Options: nosniff
# ✅ Strict-Transport-Security
```

### 2. Fonctionnalité

```bash
# Test formulaire (créer un ticket)
# 1. Accéder à https://chiussi-services.vercel.app/tickets
# 2. Remplir le formulaire
# 3. Soumettre
# 4. Vérifier réception dans Supabase dashboard

# Test admin (protected route)
# 1. Accéder à https://chiussi-services.vercel.app/dashboard
# 2. Devrait rediriger vers /login (pas authentifié)
```

### 3. Performance

```bash
# Tester avec Lighthouse
# https://pagespeed.web.dev/
# → Entrer l'URL
# → Analyser
# Vérifier score de sécurité = 100
```

### 4. Logs

```bash
# Vérifier les logs Vercel:
# https://vercel.com/dashboard
# → chiussi-services
# → Deployments → Latest
# → Functions (logs)

# Chercher des erreurs (None expected)
```

---

## 📋 ROLLBACK (Si problème)

### Option 1: Redéployer une version antérieure

```bash
# Vercel dashboard
# → chiussi-services
# → Deployments
# → Cliquer sur un ancien déploiement
# → Click "Promote to Production"
```

### Option 2: Revert git

```bash
git revert HEAD
git push origin main
# Vercel redéploie automatiquement
```

---

## 📊 MONITORING POST-PRODUCTION

### Checklist Hebdomadaire

- [ ] Vérifier les logs d'audit (Sentry si configuré)
- [ ] Vérifier les erreurs Vercel
- [ ] Vérifier les performances (Lighthouse)
- [ ] Vérifier les violations CSP
- [ ] Vérifier les rate limits (Upstash)

### Alertes à Configurer

**Optionnel (Phase 2):**
```
1. Sentry (error tracking)
   → Configure alertes email
   
2. Upstash (rate limit)
   → Monitor la base de données
   
3. Vercel (deployment)
   → Notifications email
```

---

## 🚨 TROUBLESHOOTING

### Problème: "SUPABASE_URL not found"
```
Solution:
1. Vérifier que .env.local existe
2. Vérifier que les variables sont correctes
3. Dans Vercel: Settings → Environment Variables
   → Ajouter NEXT_PUBLIC_SUPABASE_URL
   → Ajouter NEXT_PUBLIC_SUPABASE_ANON_KEY
4. Redéployer
```

### Problème: "Rate limit exceeded"
```
Solution:
1. Si Upstash non configuré: Normal, fallback activé
2. Si Upstash configuré:
   → Vérifier les credentials Upstash
   → Vérifier quota Redis (1000 req/jour free)
   → Optionnellement augmenter le plan
```

### Problème: "CSP violation"
```
Solution:
1. Vérifier la console du navigateur
2. Voir quel resource est bloqué
3. Ajouter à la liste blanche dans next.config.js
4. Redéployer
```

### Problème: "Auth redirect boucle infinie"
```
Solution:
1. Vérifier que middleware.ts est correct
2. Vérifier que /login est accessible sans auth
3. Vérifier les cookies Supabase
4. Test: curl -v https://chiussi-services.vercel.app/dashboard
```

---

## 🎓 BONNES PRATIQUES

### Commits
```bash
# Avant de pousser vers production:
git log --oneline -5
# Vérifier que les commits sont lisibles

# Message standard:
git commit -m "feat: add rate limiting and audit logging"
```

### Secrets
```bash
# ✅ BON:
# Dans Vercel Environment Variables
# Pas dans le code
# Pas dans .env.local

# ❌ MAUVAIS:
# Hardcodé dans le code
# Commité dans git
# Dans .env.local publié
```

### Versioning
```bash
# Considérer un système de versioning:
# MAJOR.MINOR.PATCH
# 1.0.0 → 1.0.1 (patch, fix)
# 1.0.0 → 1.1.0 (minor, feature)
# 1.0.0 → 2.0.0 (major, breaking)

# Ajouter à package.json:
"version": "1.0.0"

# Créer un git tag:
git tag v1.0.0
git push origin v1.0.0
```

---

## 📚 RESSOURCES UTILES

### Documentation
- [Next.js Deployment](https://nextjs.org/docs/deployment)
- [Vercel Docs](https://vercel.com/docs)
- [Supabase Docs](https://supabase.com/docs)
- [Upstash Redis](https://upstash.com/docs/redis/overall/getstarted)

### Outils
- [Vercel CLI](https://vercel.com/cli)
- [Lighthouse](https://pagespeed.web.dev/)
- [SSL Labs](https://www.ssllabs.com/ssltest/)
- [Security Headers](https://securityheaders.com/)

### Monitoring
- [Vercel Analytics](https://vercel.com/analytics)
- [Sentry](https://sentry.io/) (optionnel)
- [Upstash Console](https://console.upstash.com/)

---

## ✅ CHECKLIST FINAL

- [ ] Tous les tests passent localement
- [ ] .env.local n'est pas commité
- [ ] Package.json déploiement configuré
- [ ] Vercel project configuré
- [ ] Supabase env vars dans Vercel
- [ ] CNAME/DNS configuré (si domaine custom)
- [ ] HTTPS activé (automatique avec Vercel)
- [ ] Headers de sécurité vérifiés
- [ ] Tests fonctionnels passent
- [ ] Logs Vercel monitorés

---

**🚀 PRÊT POUR PRODUCTION!**

Déployer avec confiance:
```bash
git push origin main
```

Vercel redéploie automatiquement en quelques secondes.
Vérifier le statut sur https://vercel.com/dashboard
