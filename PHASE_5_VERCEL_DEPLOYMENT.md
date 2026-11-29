# 🚀 PHASE 5 - VERCEL DEPLOYMENT (25 MIN)

**Status:** Si Phase 4 ✅ (6/6 tests passent) → Commencez Phase 5

---

## 🎯 OBJECTIF

Déployer le code en production sur Vercel avec:
- ✅ Corrections de sécurité
- ✅ RLS Supabase activé
- ✅ Tests locaux validés

---

## ⏱️ TIMELINE

- ÉTAPE 1: Config Vercel (10 min)
- ÉTAPE 2: Push vers Git (5 min)
- ÉTAPE 3: Vérifier production (10 min)

**Total: ~25 minutes**

---

## 📋 ÉTAPE 1: CONFIGURER VERCEL ENVIRONMENT VARIABLES (10 MIN)

### 1.1 Ouvrir Vercel Dashboard

1. Aller sur: https://vercel.com/dashboard
2. Sélectionner votre projet: **chiussi-services**
3. Cliquer **Settings**

### 1.2 Ajouter les Variables

Aller à: **Settings → Environment Variables**

Ajouter ces variables (remplacer les valeurs par vos clés réelles):

```
# Supabase
NEXT_PUBLIC_SUPABASE_URL = https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY = sb_publishable_xxxxx

# reCAPTCHA
NEXT_PUBLIC_RECAPTCHA_SITE_KEY = your_site_key
RECAPTCHA_SECRET_KEY = your_secret_key

# Redis (optionnel)
UPSTASH_REDIS_REST_URL = https://your-redis.upstash.io
UPSTASH_REDIS_REST_TOKEN = eyJ...

# Environment
NODE_ENV = production
```

**⚠️ IMPORTANT:**
- ✅ Variables dans Vercel Dashboard
- ❌ PAS dans le code
- ❌ PAS en plaintext

### 1.3 Vérifier les Secrets

1. Aller à: **Settings → Secrets**
2. Vérifier que **TOUS** les secrets (RECAPTCHA_SECRET_KEY, etc.) sont là
3. Les secrets ne doivent **PAS** apparaître dans le code source

---

## 📌 ÉTAPE 2: PUSH VERS GIT (5 MIN)

### 2.1 Vérifier que tout est commité

```bash
cd c:\Users\FireOneTap\Desktop\chiussi-services
git status
```

**Attendu:**
```
On branch main
nothing to commit, working tree clean
```

### 2.2 Si des changements sont restants

```bash
# Voir les changements
git status

# Committer si nécessaire
git add .
git commit -m "final: ready for production deployment"
```

### 2.3 Push vers main

```bash
git push origin main
```

**Attendu:**
```
Total 0 (delta 0), reused 0 (delta 0), pack-reused 0
To github.com:your-username/chiussi-services.git
   main -> main
```

---

## 🔄 ÉTAPE 3: VÉRIFIER LA PRODUCTION (10 MIN)

### 3.1 Attendre le Build Vercel

1. Aller sur Vercel Dashboard
2. Cliquer sur votre projet
3. Voir l'onglet **Deployments**
4. Attendre que le nouveau déploiement termine (2-3 min)
5. Status doit être: ✅ **Successful**

### 3.2 Tester les Headers en Production

```bash
curl -I https://your-domain.vercel.app
```

**Vérifier la présence de:**
```
x-content-type-options: nosniff
x-frame-options: DENY
x-xss-protection: 1; mode=block
content-security-policy: default-src 'self'; ...
```

### 3.3 Tester l'Authentification

```bash
# Doit rediriger vers /login
curl -L https://your-domain.vercel.app/dashboard
```

### 3.4 Tester la Création de Ticket

```bash
curl -X POST https://your-domain.vercel.app/api/tickets/create \
  -H "Content-Type: application/json" \
  -d '{"service_type":"menage","full_name":"Test","email":"test@example.com","phone":"0612345678","city":"Paris","description":"Test"}'
```

**Attendu:**
```json
{"success":true,"ticketId":"xxxxx"}
```

### 3.5 Vérifier les Logs Vercel

1. Aller sur Vercel Dashboard
2. Cliquer sur votre projet
3. Onglet **Deployments** → Cliquer le déploiement récent
4. Onglet **Logs**
5. Chercher des erreurs
6. ✅ Pas d'erreurs visibles = Good!

---

## ✅ CHECKLIST FINAL

- [ ] Environment variables ajoutées dans Vercel
- [ ] Secrets configurés (RECAPTCHA_SECRET_KEY, etc.)
- [ ] git push origin main réussi
- [ ] Build Vercel réussi (✅ Successful)
- [ ] Headers sécurité présents
- [ ] /dashboard redirection fonctionne
- [ ] Création ticket fonctionne
- [ ] Pas d'erreurs dans les logs Vercel

---

## 🎉 SI TOUT PASSE

```
✅ DÉPLOIEMENT RÉUSSI!
✅ Production-ready!
✅ Sécurité: 7.5/10 ✓
✅ Tests: 6/6 passent ✓
✅ Confiance: 95% ✓

PROCHAINE ÉTAPE: Monitoring & maintenance
```

---

## ⚠️ TROUBLESHOOTING

### Erreur: Build Failed

1. Vérifier les logs Vercel (Deployments → Logs)
2. Vérifier que npm run build marche en local
3. Vérifier que les variables d'environnement sont correct

### Erreur: 404 Not Found

- Middleware n'est pas activé
- Vérifier que middleware.ts est à la racine (PAS dans app/)

### Erreur: Headers manquants

- Vérifier que next.config.js est correct
- Attendre 5 min que le cache Vercel se clear
- Force refresh: Ctrl+Shift+R

### Erreur: Secrets leakage

- Chercher les clés en plaintext dans le code
- Les variables doivent être dans Vercel Dashboard SEULEMENT

---

## 📞 RESSOURCES

| Question | Document |
|----------|----------|
| Build échoue? | DEPLOYMENT_GITHUB_PRODUCTION.md |
| Tests échouent? | PHASE_4_LOCAL_TESTS.md |
| RLS problèmes? | RLS_ERROR_SOLUTION.md |
| Sécurité? | AUDIT_COMPLET_PRODUCTION_2026.md |

---

```
╔════════════════════════════════════════════════════════════════════╗
║                                                                    ║
║              🚀 PHASE 5: VERCEL DEPLOYMENT 🚀                     ║
║                                                                    ║
║  Étape 1: Config Vercel (10 min)                                  ║
║  Étape 2: git push (5 min)                                        ║
║  Étape 3: Vérify production (10 min)                              ║
║                                                                    ║
║  Total: ~25 minutes                                               ║
║                                                                    ║
║  Status: IMMÉDIAT (après Phase 4 réussi)                          ║
║                                                                    ║
╚════════════════════════════════════════════════════════════════════╝
```

---

**Généré:** 3 février 2026  
**Phase:** 5/5 (Dernière)  
**Après déploiement:** ✅ PRODUCTION LIVE

