# 🛠️ Chiussi Services - Dépannage Informatique

Plateforme web pour gérer les demandes de dépannage informatique et assistance administrative dans le Golfe de Saint-Tropez.

## 📋 État du Projet

🟡 **En Amélioration** - Les corrections critiques de sécurité et de qualité sont en cours d'implémentation.

Pour le détail complet, voir:
- 📊 [AUDIT.md](./AUDIT.md) - Audit exhaustif détaillé
- 🔐 [SECURITY.md](./SECURITY.md) - Guide de sécurité et meilleures pratiques
- 📋 [IMPLEMENTATION_TODOS.md](./IMPLEMENTATION_TODOS.md) - Checklist des corrections

---

## 🚀 Stack Technologique

- **Frontend:** Next.js 15, React 19, TypeScript, Tailwind CSS
- **Backend:** Supabase (PostgreSQL + Auth)
- **Deployment:** Vercel
- **Icons:** Lucide React
- **Calendar:** FullCalendar (v6) - À upgrader
- **Email:** Resend (future use)

---

## 📁 Structure du Projet

```
chiussi-services/
├── app/                          # Next.js App Router
│   ├── page.js                  # Homepage
│   ├── layout.js                # Root layout + metadata
│   ├── globals.css              # Global styles
│   ├── api/
│   │   └── tickets/route.js    # API (deprecated)
│   ├── (admin)/                 # Protected routes
│   │   ├── login/page.js       # Login page
│   │   └── dashboard/page.tsx  # Admin dashboard
│   ├── mentions/page.js         # Mentions légales
│   └── tickets/page.js          # Formulaire client
├── components/
│   ├── AdminCalendar.tsx        # Calendar pour admin
│   └── shared/Header.js         # Header (unused)
├── lib/
│   ├── supabase.ts             # Client Supabase (UNIQUE SOURCE)
│   └── validation.ts           # Validation formulaire
├── styles/
│   └── globals.css
├── __tests__/                   # Tests (À créer)
├── .env.example                 # Template env vars
├── .env.local                   # Secrets (git ignored)
├── .gitignore
├── next.config.js              # Next.js configuration
├── tsconfig.json               # TypeScript config
├── tailwind.config.js          # Tailwind config
├── postcss.config.js           # PostCSS config
├── middleware.ts               # Auth middleware
├── package.json
├── SECURITY.md                 # Guide de sécurité
├── AUDIT.md                    # Audit exhaustif
└── IMPLEMENTATION_TODOS.md     # Checklist à faire

```

---

## 🏃 Démarrer en Local

### Prérequis
- Node.js 18+
- npm ou yarn
- Compte Supabase (gratuit)

### Installation

```bash
# 1. Cloner le repo
git clone <repo-url>
cd chiussi-services

# 2. Installer les dépendances
npm install

# 3. Configurer l'environnement
cp .env.example .env.local
# Éditer .env.local avec vos clés Supabase

# 4. Lancer le serveur dev
npm run dev
```

La page d'accueil est accessible à: **http://localhost:3000**

### Scripts Disponibles

```bash
npm run dev      # Démarrer le serveur dev
npm run build    # Build pour production
npm start        # Démarrer le serveur production
npm test         # Lancer les tests (À configurer)
npm run lint     # Lancer ESLint (À configurer)
```

---

## 🔐 Configuration Supabase

### Tables Requises

#### Table `tickets`
```sql
CREATE TABLE tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMP DEFAULT now(),
  service_type TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  city TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT DEFAULT 'nouveau'
);
```

#### Table `appointments` (pour le calendrier)
```sql
CREATE TABLE appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID REFERENCES tickets(id),
  start_time TIMESTAMP NOT NULL,
  end_time TIMESTAMP NOT NULL,
  status TEXT DEFAULT 'prevu',
  description TEXT
);
```

### RLS Policies à Configurer

```sql
-- Permettre l'insert public (formulaire client)
CREATE POLICY "Allow public inserts"
  ON public.tickets
  FOR INSERT
  WITH CHECK (true);

-- Permettre SELECT aux admin authentifiés
CREATE POLICY "Allow authenticated SELECT"
  ON public.tickets
  FOR SELECT
  USING (auth.role() = 'authenticated');
```

### Variables d'Environnement

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
```

⚠️ **IMPORTANT:** Ces clés sont intentionnellement publiques (NEXT_PUBLIC_). Elles ont des permissions limitées (anon user).

---

## 📝 Pages & Fonctionnalités

### 🏠 Accueil (`/`)
- Présentation des services
- Tarifs et propositions
- Contact & FAQ
- Mode dark/light toggle

### 🎫 Formulaire Tickets (`/tickets`)
- Sélection du type de service
- Formulaire de demande validé
- Soumission à Supabase
- Confirmation utilisateur

### 🔐 Login Admin (`/(admin)/login`)
- Authentification Supabase Auth
- Redirection vers le dashboard

### 📊 Dashboard Admin (`/(admin)/dashboard`)
- Liste des tickets en temps réel
- Calendrier pour planifier les RDV
- Drag & drop tickets → calendrier
- Gestion du statut (nouveau/prévu/terminé)
- Recherche et filtrage

### ⚖️ Mentions Légales (`/mentions`)
- RGPD et protection des données
- Contact & transparence

---

## 🔐 Sécurité - Points Clés

✅ **Implémenté:**
- Middleware d'authentification pour `/admin`
- Validation complète des données formulaire
- Gestion d'erreurs sécurisée (pas d'exposition technique)
- TypeScript strict mode
- Headers de sécurité HTTP
- Sanitization des inputs

⚠️ **À FAIRE:**
- Rotation des clés Supabase
- Rate limiting sur formulaire
- Tests de sécurité (XSS, SQL injection)
- CSP headers avancés

Voir [SECURITY.md](./SECURITY.md) pour le guide complet.

---

## 🧪 Tests

Actuellement: **0 tests** (À implémenter)

### Tests à Créer (Priorité)

1. **Unitaires** (Validation)
   ```bash
   npm install -D vitest @testing-library/react
   npm test
   ```

2. **Intégration** (Form submission)
3. **E2E** (Cypress ou Playwright)

Voir [IMPLEMENTATION_TODOS.md](./IMPLEMENTATION_TODOS.md) pour les détails.

---

## 📊 Performance & Audit

### Scores Actuels
- **Lighthouse:** À mesurer
- **Bundle Size:** À optimiser
- **Tests Coverage:** 0%

### Objectifs
- Lighthouse: > 90
- Bundle initial: < 500KB
- Tests coverage: > 80%
- Load time: < 3s

---

## 🚀 Déploiement (Vercel)

### Première Déploiement

```bash
# 1. Push vers GitHub
git push origin main

# 2. Connecter à Vercel
# - Aller sur https://vercel.com
# - Importer le repo
# - Ajouter les Environment Variables:
#   NEXT_PUBLIC_SUPABASE_URL=...
#   NEXT_PUBLIC_SUPABASE_ANON_KEY=...

# 3. Vercel déploie automatiquement
```

### Variables d'Environnement Vercel
```
NEXT_PUBLIC_SUPABASE_URL=https://...supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_...
```

---

## 📞 Support & Contact

- **Site Web:** https://chiussi-services.vercel.app/
- **Email:** alexischiussi@hotmail.com
- **Téléphone:** 06 62 04 38 91

---

## 📚 Documentation Complète

- [🔐 SECURITY.md](./SECURITY.md) - Guide de sécurité détaillé
- [📊 AUDIT.md](./AUDIT.md) - Audit exhaustif du projet
- [📋 IMPLEMENTATION_TODOS.md](./IMPLEMENTATION_TODOS.md) - Checklist des corrections

---

## 🤝 Contribution

Ce projet est maintenu par Alexis Chiussi.

Pour les suggestions ou bugs:
1. Vérifier [AUDIT.md](./AUDIT.md)
2. Consulter [IMPLEMENTATION_TODOS.md](./IMPLEMENTATION_TODOS.md)
3. Contacter: alexischiussi@hotmail.com

---

## ⚖️ License

À définir.

---

**Dernier update:** 31 Janvier 2026  
**État:** 🟡 En Amélioration - Corrections de sécurité en cours
