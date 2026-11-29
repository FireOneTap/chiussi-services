# 📋 IMPLEMENTATION TODOS - Chiussi Services

État de mise à jour suite à l'audit du 31 Jan 2026.

## 🔴 CRITIQUES - À FAIRE IMMÉDIATEMENT

- [x] Créer middleware d'authentification (`middleware.ts`)
- [x] Centraliser client Supabase dans `lib/supabase.ts`
- [x] Ajouter validation formulaire (`lib/validation.ts`)
- [x] Améliorer gestion d'erreurs
- [x] Créer `next.config.js` avec headers de sécurité
- [x] Créer `.env.example` pour documentation
- [x] Améliorer `tsconfig.json` en strict mode
- [x] Améliorer `.gitignore`
- [ ] **ROTATION OBLIGATOIRE des clés Supabase**
  - Vérifier l'historique Git pour `.env.local` commité
  - Générer une nouvelle ANON_KEY dans Supabase Console
  - Remplacer dans `.env.local`
  - Tester que tout fonctionne
  - Déployer sur Vercel avec nouvelles clés

---

## 🟠 IMPORTANTS - Semaine 1

### Architecture & Code
- [ ] Tester que middleware fonctionne (redirect to login si pas auth)
- [ ] Tester que formulaire envoie sans l'API route
- [ ] Supprimer ou finir l'implémentation de `@fullcalendar/interaction`
- [ ] Créer Context pour dark mode (éviter duplication)
  - Créer `app/providers.tsx`
  - Créer `lib/useTheme.ts` hook
  - Remplacer dans tous les fichiers
  - Ajouter localStorage persistence

### Tests Minimum
- [ ] Installer Vitest: `npm install -D vitest @testing-library/react`
- [ ] Créer `__tests__/unit/validation.test.ts`
  - Test: Invalid email rejected
  - Test: Invalid phone rejected
  - Test: Description too short rejected
  - Test: Valid data passes
- [ ] Créer `__tests__/integration/form.test.tsx`
  - Test: Form submission success
  - Test: Form shows validation errors
  - Test: Form shows success message

### Documentation
- [ ] Créer `DEVELOPMENT.md` (setup, running, deployment)
- [ ] Créer `ARCHITECTURE.md` (structure du projet)
- [ ] Créer `API.md` (si API routes seront utilisées)

---

## 💛 AMÉLIORATION - Semaine 2

### Accessibilité & SEO
- [ ] Fix all `<label>` to have `htmlFor`
- [ ] Add `aria-label` to icon buttons
- [ ] Add `aria-label` to theme toggle
- [ ] Fix color contrast issues
- [ ] Move theme button to not cover content
- [ ] Create `sitemap.ts` for dynamic routes
- [ ] Create `robots.ts` for SEO
- [ ] Add LocalBusiness schema.json

### Performance
- [ ] Lazy load home page sections (images)
- [ ] Add dynamic import for heavy components
- [ ] Implement pagination for dashboard (if > 100 tickets)
- [ ] Add debounce to search input
- [ ] Optimize images (convert to WebP)
- [ ] Consider TanStack Table instead of FullCalendar

### Code Quality
- [ ] Remove unused `Header.js` component
- [ ] Add ESLint config
- [ ] Add Prettier config
- [ ] Setup pre-commit hooks (husky)
- [ ] Add GitHub Actions for CI/CD

---

## 🔄 À DÉCIDER - Backlog

### Features à Clarifier
- [ ] Email notifications when ticket status changes
  - Implémenter via Resend API
  - Template d'email
  - Trigger: quand admin change status
  
- [ ] Calendar integration (improve AdminCalendar)
  - Supprimer FullCalendar deprecated
  - Utiliser composant custom ou TanStack Table
  
- [ ] Admin panel features
  - Export tickets to CSV
  - Filter/sort avancé
  - Bulk actions

- [ ] Client features
  - Voir l'état de leur ticket
  - Reçevoir notifications
  - Historique des demandes

### Infrastructure
- [ ] Setup automated backups (Supabase)
- [ ] Setup monitoring (Vercel Analytics, Sentry)
- [ ] Setup error tracking (Sentry)
- [ ] Setup logging (structured logs)
- [ ] Database migrations strategy

---

## ✅ VÉRIFIER AVANT PRODUCTION

### Sécurité
- [ ] Clés Supabase rotées
- [ ] RLS policies vérifiées
- [ ] HTTPS enforced
- [ ] CORS configured (if needed)
- [ ] Rate limiting implémenté
- [ ] CSP headers configurés

### Performance
- [ ] Lighthouse score > 90
- [ ] Load time < 3s
- [ ] Mobile friendly
- [ ] Bundle size < 500KB (initial)

### Fonctionnalité
- [ ] Form submission works end-to-end
- [ ] Login/logout works
- [ ] Dashboard loads tickets
- [ ] Admin can view/edit/delete tickets
- [ ] Dark mode works
- [ ] Mobile responsive

### Tests
- [ ] Unit tests: > 80% coverage
- [ ] Integration tests: key user flows
- [ ] E2E tests: critical paths

---

## 📚 Documentation à Créer

- [ ] `DEVELOPMENT.md` - Setup & local development
- [ ] `DEPLOYMENT.md` - Vercel deployment checklist
- [ ] `DATABASE.md` - Supabase schema & RLS policies
- [ ] `API.md` - API routes documentation (if applicable)
- [ ] `COMPONENTS.md` - Component library documentation
- [ ] `CONTRIBUTING.md` - How to contribute

---

## 🚀 Release Checklist

Avant chaque déploiement en production:

- [ ] Tous les tests passent (`npm test`)
- [ ] Build réussit (`npm run build`)
- [ ] Pas de warnings TypeScript
- [ ] Lighthouse score > 90
- [ ] Sécurité audit OK
- [ ] Performance check OK
- [ ] Smoke tests manuels OK
- [ ] Version bumped (CHANGELOG)
- [ ] Git tag créé
- [ ] Déploiement via Vercel

---

## 📊 Métriques à Tracker

- **Lighthouse Score:** [Goal: >90]
- **Bundle Size:** [Goal: <500KB]
- **Test Coverage:** [Goal: >80%]
- **Performance:** [Goal: <3s load time]
- **Uptime:** [Goal: 99.9%]
- **Error Rate:** [Goal: <0.1%]

---

Dernier update: 31 Janvier 2026  
Responsable: Audit Automatisé  
Status: 🟢 En cours de mise en place
