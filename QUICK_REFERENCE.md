# ⚡ QUICK REFERENCE - CHIUSSI SERVICES

## 🚀 Déploiement Rapide

```bash
# 1. Vérifier que tout marche
npm run test -- --run
npm run lint
npm run build

# 2. Commit et déployer
git add -A
git commit -m "feat: ..."
git push origin main
# ✅ Vercel redéploiera automatiquement
```

---

## 🔐 Sécurité - Points Critiques

| Point | Status | Action |
|-------|--------|--------|
| RLS Supabase | ✅ | Aucune |
| ANON_KEY | ✅ | Aucune |
| SERVICE_KEY | ✅ | Jamais côté client |
| reCAPTCHA | ✅ | Vérifier clés domaine |
| Admin role | ✅ | Mettre à jour dans profiles |
| Secrets Vercel | ✅ | Sync env vars |

---

## 📊 Tests

```bash
# Unitaires
npm run test

# E2E (headless)
npm run test:e2e

# E2E (UI)
npm run test:e2e:ui

# Coverage
npm run test:coverage
```

**Current**: 55/55 tests passants ✅

---

## 🔗 URLs Importantes

| Route | Purpose | Auth |
|-------|---------|------|
| / | Accueil | Public |
| /tickets | Soumission ticket | Public |
| /login | Connexion admin | Public |
| /dashboard | Admin dashboard | Admin only |
| /api/admin/tickets | Lire tickets (API) | Admin only |
| /api/tickets/create | Créer ticket (API) | Public + reCAPTCHA |
| /robots.txt | SEO | Public |
| /sitemap.xml | SEO | Public |

---

## 🧾 Fichiers Key

| File | Purpose |
|------|---------|
| `lib/env.ts` | Validation vars env |
| `lib/logger.ts` | Logs structurés |
| `lib/rbac.ts` | Rôles & permissions |
| `lib/useApiData.ts` | Cache SWR |
| `middleware.ts` | Auth & RBAC |
| `.env.local` | Secrets locaux (gitignored) |
| `vitest.config.ts` | Tests config |
| `playwright.config.ts` | E2E config |

---

## 🐛 Troubleshooting

### Build échouée
```bash
npm run build
# Check les logs Vercel
```

### Tests échouent
```bash
npm run test -- --run
# Lire les erreurs détaillées
```

### Accès refusé au dashboard
→ Vérifier que l'user est dans `profiles` avec `role = 'admin'`

### reCAPTCHA fails
→ Vérifier que le domaine est autorisé dans Google Console

### Logs manquants
→ Utiliser `logger.info()` ou `logger.error()` au lieu de console.log

---

## 📈 Performance

| Metric | Value | Status |
|--------|-------|--------|
| Build time | 2.6s | ✅ Fast |
| Lighthouse | TBD | TODO |
| Test suite | 55 tests | ✅ Passing |
| Coverage | TBD | TODO |

---

## 🎯 Checklist Avant Prod

- [ ] RLS testé sur Supabase
- [ ] Variables d'env synchronisées Vercel
- [ ] Tests unitaires passent
- [ ] Build locale réussit
- [ ] Linting clean
- [ ] Tous les endpoints accessible
- [ ] Formulaire ticket fonctionne
- [ ] Admin login fonctionne
- [ ] Dashboard charge les tickets
- [ ] Pas de console errors

---

## 📞 Contacts & Resources

- **Supabase**: https://app.supabase.com
- **Vercel**: https://vercel.com/dashboard
- **GitHub**: https://github.com/FireOneTap/chiussi-services
- **reCAPTCHA**: https://www.google.com/recaptcha/admin
- **Docs**: Voir `DEPLOYMENT_GUIDE.md` et `AUDIT_FINAL_SUMMARY.md`

---

*Generated: 3 Feb 2026*
