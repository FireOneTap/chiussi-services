# 🔴 CRITICAL ISSUES - ACTION PLAN
## 3 Problèmes à Résoudre AVANT Déploiement

---

## ISSUE #1: Row Level Security (RLS) Non Implémenté
**Sévérité:** 🔴 **CRITIQUE** | **Temps:** 15 min | **Risque:** Fuite de données

### Le Problème

Actuellement, **un utilisateur authentifié peut accéder à TOUS les tickets** via la base de données:

```typescript
// App/admin/dashboard/page.tsx (ligne 20)
const { data } = await supabase.from('tickets').select('*')  // ← NO RLS!
```

**Attaque possible:**
```typescript
// Un utilisateur peut faire:
const { data } = await supabase
  .from('tickets')
  .select('*')
  .eq('status', 'nouveau')

// Resultat: Accès à TOUS les emails, téléphones, descriptions
// → Fuite RGPD → Amende 10,000€ - 100,000€
```

### Solution (15 minutes)

#### Étape 1: Aller dans Supabase Dashboard
```
1. https://app.supabase.com
2. Sélectionner project
3. SQL Editor → New Query
```

#### Étape 2: Copier-coller ce SQL

```sql
-- 1. Activer RLS pour la table tickets
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;

-- 2. Créer politique: Admin peut voir tous
CREATE POLICY "Admin can view all tickets" ON public.tickets
FOR SELECT
USING (
  auth.jwt() ->> 'email' = 'alexischiussi@hotmail.com' OR
  (auth.jwt() ->> 'role') = 'admin'
);

-- 3. Créer politique: Utilisateurs peuvent INSÉRER
CREATE POLICY "Users can insert tickets" ON public.tickets
FOR INSERT
WITH CHECK (true);

-- 4. Créer politique: Bloquer UPDATE/DELETE sauf admin
CREATE POLICY "Only admin can update tickets" ON public.tickets
FOR UPDATE
USING (
  auth.jwt() ->> 'email' = 'alexischiussi@hotmail.com'
)
WITH CHECK (
  auth.jwt() ->> 'email' = 'alexischiussi@hotmail.com'
);

CREATE POLICY "Only admin can delete tickets" ON public.tickets
FOR DELETE
USING (
  auth.jwt() ->> 'email' = 'alexischiussi@hotmail.com'
);
```

#### Étape 3: Exécuter et vérifier
```
1. Click "Run" (Ctrl+Enter)
2. Voir message: "Query executed successfully"
3. Dans Table Editor, vérifier "RLS" badge
```

#### Étape 4: Tester que ça marche

```typescript
// Test 1: User public peut insérer (✅ should work)
const { data } = await supabase
  .from('tickets')
  .insert([{ full_name: 'Test', email: 'test@example.com', ... }])

// Test 2: User non-admin CANNOT read (✅ should fail)
const { data, error } = await supabase
  .from('tickets')
  .select('*')

console.log(error)  // Should say "new row violates row-level security"
```

### Pourquoi c'est critique

- 🔴 **RGPD Violation:** Données personnelles exposées
- 🔴 **Fuite d'emails:** Spamming possible
- 🔴 **Fuite de téléphones:** Social engineering
- 🔴 **Amende:** 10,000€ - 100,000€ minimum

---

## ISSUE #2: Rate Limiting sur Login Manquant
**Sévérité:** 🔴 **CRITIQUE** | **Temps:** 30 min | **Risque:** Brute force attack

### Le Problème

Page de login N'A PAS de rate limiting:

```typescript
// app/(admin)/login/page.js (ligne 16)
const handleLogin = async (e) => {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  // ← NO RATE LIMIT!
}
```

**Attaque possible (Brute Force):**
```bash
# Attaquant peut tenter 100,000 combinaisons par heure:
for i in {1..100000}; do
  curl -X POST "https://chiussi.vercel.app/login" \
    -d "email=admin@example.com&password=attempt$i"
done
# → Probabilité élevée de trouver le mot de passe
```

### Solution (30 minutes)

#### Étape 1: Créer une API route pour login

**Créer fichier:** `app/api/auth/login/route.ts`

```typescript
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { checkLoginRateLimit } from '@/lib/rateLimit'
import { logAuthEvent } from '@/lib/auditLog'

export async function POST(request: NextRequest) {
  try {
    // 1. Extraire IP de la requête
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
               request.headers.get('x-real-ip') ||
               'unknown'

    // 2. Vérifier rate limit
    const rateLimit = await checkLoginRateLimit(ip)
    if (!rateLimit.success) {
      await logAuthEvent('LOGIN_FAILED', ip, 'rate-limited')
      return NextResponse.json(
        { error: 'Too many login attempts. Try again later.' },
        { status: 429, headers: { 'Retry-After': '900' } }
      )
    }

    // 3. Récupérer credentials
    const { email, password } = await request.json()

    // 4. Essayer login
    const { error, data } = await supabase.auth
      .signInWithPassword({ email, password })

    // 5. Logger
    if (error) {
      await logAuthEvent('LOGIN_FAILED', ip, email)
      return NextResponse.json(
        { error: 'Invalid credentials' },
        { status: 401 }
      )
    }

    // 6. Succès
    await logAuthEvent('LOGIN_SUCCESS', ip, email)
    return NextResponse.json(
      { 
        success: true, 
        message: 'Login successful',
        user: data.user 
      },
      { status: 200 }
    )
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json(
      { error: 'Server error' },
      { status: 500 }
    )
  }
}
```

#### Étape 2: Mettre à jour login page

**Modifier:** `app/(admin)/login/page.js`

```javascript
// Remplacer handleLogin:

const handleLogin = async (e) => {
  e.preventDefault()
  setLoading(true)
  setError(null)

  try {
    // Appeler API route (avec rate limit) au lieu de Supabase direct
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    })

    const result = await response.json()

    if (!response.ok) {
      if (response.status === 429) {
        setError('Trop de tentatives. Essayez dans 15 minutes.')
      } else if (response.status === 401) {
        setError('Email ou mot de passe incorrect')
      } else {
        setError(result.error || 'Erreur serveur')
      }
      return
    }

    // Succès - rediriger
    router.push('/dashboard')
  } catch (err) {
    setError('Erreur de connexion')
    console.error(err)
  } finally {
    setLoading(false)
  }
}
```

#### Étape 3: Vérifier que les imports existent

Vérifier que fichiers existent:
```bash
cd c:\Users\FireOneTap\Desktop\chiussi-services
ls lib/rateLimit.ts   # Should exist ✅
ls lib/auditLog.ts    # Should exist ✅
```

Si manquants, ils ont été créés dans l'audit précédent.

#### Étape 4: Tester localement

```bash
npm run dev

# Test 1: Login valide → devrait passer
curl -X POST "http://localhost:3000/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com", "password":"correct_password"}'
# → 200 { success: true }

# Test 2: 6 tentatives rapides → 6ème doit échouer avec 429
for i in {1..6}; do
  curl -X POST "http://localhost:3000/api/auth/login" \
    -H "Content-Type: application/json" \
    -d '{"email":"admin@example.com", "password":"wrong'$i'"}'
done
# → Dernière = 429 Too Many Requests
```

#### Étape 5: Déployer

```bash
git add app/api/auth/login/route.ts
git commit -m "feat: Add rate limiting to login endpoint"
git push origin main
# → Vercel auto-déploie
```

### Pourquoi c'est critique

- 🔴 **Brute Force:** Attaquant peut tester 1000s de passwords
- 🔴 **DoS:** Peut overload Supabase Auth service
- 🔴 **Unauthorized Access:** Peut accéder au /dashboard admin

---

## ISSUE #3: GitHub Actions Secrets Non Configurés
**Sévérité:** 🔴 **CRITIQUE** | **Temps:** 10 min | **Risque:** CI/CD Broken

### Le Problème

CI/CD pipeline existe mais secrets ne sont pas configurés:

```yaml
# .github/workflows/ci.yml
- name: Deploy to Vercel
  env:
    VERCEL_TOKEN: ${{ secrets.VERCEL_TOKEN }}  # ← MANQUANT!
    VERCEL_PROJECT_ID: ${{ secrets.VERCEL_PROJECT_ID }}  # ← MANQUANT!
```

**Résultat:**
```
❌ CI/CD Pipeline will FAIL
❌ Auto-deployments WON'T WORK
❌ Manual deploys needed
```

### Solution (10 minutes)

#### Étape 1: Obtenir Vercel Project ID

```bash
# Option A: CLI
vercel project ls

# Option B: Dashboard
# https://vercel.com/dashboard
# Sélectionner project → Settings → Project ID
# Copier l'ID (ex: prj_abcd1234)
```

#### Étape 2: Créer Vercel Token

```
1. https://vercel.com/account/tokens
2. Click "Create Token"
3. Name: "GitHub Actions"
4. Scope: "Full Account"
5. Copier le token (commence par "vercel_")
```

#### Étape 3: Ajouter secrets GitHub

```
1. https://github.com/username/chiussi-services
2. Settings → Secrets and variables → Actions
3. Click "New repository secret"

Ajouter 3 secrets:

Name: VERCEL_TOKEN
Value: (token copié à Étape 2)

Name: VERCEL_PROJECT_ID
Value: (ID copié à Étape 1)

Name: VERCEL_ORG_ID
Value: (obtenir via "vercel whoami --org")
```

#### Étape 4: Ajouter Vercel Environment Variables

```
1. https://vercel.com/dashboard/chiussi-services/settings/environment-variables
2. Click "Add New"

Ajouter:

Name: NEXT_PUBLIC_SUPABASE_URL
Value: https://your-project.supabase.co
Environments: Production, Preview

Name: NEXT_PUBLIC_SUPABASE_ANON_KEY
Value: eyJ...
Environments: Production, Preview

Name: UPSTASH_REDIS_REST_URL
Value: https://your-redis.upstash.io
Environments: Production, Preview

Name: UPSTASH_REDIS_REST_TOKEN
Value: ...
Environments: Production, Preview
```

#### Étape 5: Vérifier que CI/CD fonctionne

```bash
# Push un commit
git add .
git commit -m "test: Verify CI/CD"
git push origin main

# Vérifier:
# 1. GitHub → Actions → Voir workflow running
# 2. Attendre ~5 minutes pour completion
# 3. Si ✅, déploiement automatique vers Vercel
# 4. Vérifier: https://vercel.com/dashboard
```

### Checklist Secrets

- [ ] VERCEL_TOKEN généré et ajouté
- [ ] VERCEL_PROJECT_ID trouvé et ajouté
- [ ] VERCEL_ORG_ID trouvé et ajouté
- [ ] NEXT_PUBLIC_SUPABASE_URL dans Vercel
- [ ] NEXT_PUBLIC_SUPABASE_ANON_KEY dans Vercel
- [ ] UPSTASH_REDIS_REST_URL dans Vercel (optional)
- [ ] UPSTASH_REDIS_REST_TOKEN dans Vercel (optional)
- [ ] Test push déclenche CI/CD ✅

---

## ✅ RECAP PHASE 0

Une fois ces 3 problèmes résolus (1-2 heures max):

```bash
# Phase 0 Completion:
npm run lint      # 0 errors ✅
npm run build     # SUCCESS ✅
npm run test      # 51/51 passing ✅
npm run test:e2e  # 25/25 passing ✅

# Déployer:
git push origin main
# → Auto-déploie vers Vercel
# → CI/CD pipeline runs
# → All tests pass
# → Live en production! 🚀
```

**Après Phase 0:**
- ✅ Production ready
- ✅ Sécurité améliorée
- ✅ CI/CD automatisé
- ✅ Monitoring en place

---

## ⚠️ Si vous avez des questions

Chaque problème:
1. Est clairement expliqué
2. A une solution détaillée
3. Peut être fait en <1 heure
4. Est 100% reproductible

**N'hésitez pas à me demander si quelque chose n'est pas clair!**

