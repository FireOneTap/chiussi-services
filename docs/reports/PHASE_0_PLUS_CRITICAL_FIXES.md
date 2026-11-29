# 🚨 PHASE 0+ - CRITICAL FIXES (Cette semaine)
**3 Vulnérabilités à fixer avant tout déploiement en production**

---

## 1️⃣ IDEMPOTENCY - Double Soumission

### Étape 1: Modifier la table `tickets`

```sql
ALTER TABLE public.tickets 
ADD COLUMN idempotency_key UUID UNIQUE;

CREATE INDEX idx_tickets_idempotency 
ON public.tickets(idempotency_key);
```

### Étape 2: Modifier `/api/tickets/create/route.ts`

```typescript
import { v4 as uuidv4 } from 'uuid'

export async function POST(request: NextRequest) {
  const idempotencyKey = request.headers.get('idempotency-key') || uuidv4()
  
  // Vérifier si déjà traité
  const { data: existing } = await supabase
    .from('tickets')
    .select('id')
    .eq('idempotency_key', idempotencyKey)
    .single()
  
  if (existing) {
    // Retourner le ticket existant (idempotent)
    return NextResponse.json({ 
      success: true, 
      data: [existing],
      message: 'Ticket existant retourné' 
    }, { status: 200 })
  }

  // Créer le nouveau ticket
  const body = await request.json()
  const { error, data } = await supabase
    .from('tickets')
    .insert([{
      ...body,
      idempotency_key: idempotencyKey
    }])
    .select()

  if (error) {
    return NextResponse.json({ message: 'Erreur' }, { status: 500 })
  }

  return NextResponse.json({ success: true, data }, { status: 201 })
}
```

### Étape 3: Modifier `lib/ticketActions.ts`

```typescript
import { v4 as uuidv4 } from 'uuid'

export async function submitTicket(formData, idempotencyKey = uuidv4()) {
  // ...validation...

  const response = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/tickets/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey  // ← Ajouter clé
    },
    body: JSON.stringify(sanitizedData)
  })

  return result
}
```

### Étape 4: Test

```bash
# Installer uuid si manquant
npm install uuid

# Tester double soumission
curl -X POST http://localhost:3000/api/tickets/create \
  -H "Idempotency-Key: abc-123" \
  -H "Content-Type: application/json" \
  -d '{"full_name":"Test","email":"test@test.com","phone":"0612345678","city":"Paris","description":"Test long description"}'

# Soumettre 2x avec même clé = même réponse (idempotent) ✅
```

---

## 2️⃣ RATE LIMIT FAILSAFE - Mode Strict

### Modifier `lib/rateLimit.ts`

**AVANT:**
```typescript
catch (error) {
  console.error('Rate limit check failed:', error)
  return { success: true, limit: 5, remaining: 5, resetTime: Date.now() + 900000 }
  // ❌ DANGEREUX: laisse passer si Redis down
}
```

**APRÈS:**
```typescript
catch (error) {
  logger.error('Rate limit service down', error)
  // ❌ FAILSAFE STRICT: rejeter plutôt qu'accepter
  return { 
    success: false, 
    limit: 5, 
    remaining: 0, 
    resetTime: Date.now() + 60000  // Retry après 60s
  }
}
```

### Vérifier partout dans le code:

```bash
grep -r "success: true" lib/rateLimit.ts
# Doit retourner success: false en cas d'erreur
```

### Test

```bash
# Arrêter Upstash/Redis
# Puis tenter login 5x
# → Doit être rejeté ✅

# Relancer Upstash
# → Doit fonctionner ✅
```

---

## 3️⃣ DOCUMENTATION - Consolidation

### Créer `docs/` et consolider

**À FAIRE:**
```bash
mkdir -p docs

# Consolider les audits en UNE seule version
docs/ARCHITECTURE.md          # De: AUDIT_*.md
docs/SECURITY.md              # De: SECURITY.md + CRITICAL_ISSUES_ACTION_PLAN.md
docs/DEPLOYMENT.md            # De: DEPLOYMENT_GUIDE.md + PHASE_0_IMPLEMENTATION_GUIDE.md
docs/DEVELOPMENT.md           # De: DEVELOPER_QUICKSTART.md
docs/API.md                   # NOUVEAU: Routes API documentées

# Supprimer les anciens fichiers
rm AUDIT*.md
rm AUDIT_*.md
rm CHANGELOG.md
rm CI_CD_*.md
rm CORRECTIONS_SUMMARY.md
rm DATABASE_OPTIMIZATION.md
rm FINAL_SUMMARY.md
rm GITHUB_ACTIONS_SECRETS.md
rm IMPLEMENTATION_*.md
rm OPTIONAL_FUTURE_WORK.md
rm PHASE_0_CORRECTIONS_REPORT.md
rm PHASE_1_PRODUCTION_HARDENING_REPORT.md
rm PRODUCTION_ROADMAP.md
rm PROGRESS_REPORT.md
rm PROJECT_COMPLETION_SUMMARY.md
rm QUICK_DEPLOYMENT_CHECKLIST.md
rm SESSION_*.md
```

### Créer `docs/API.md`

```markdown
# API Routes Documentation

## Authentication

### POST /api/auth/login
- **Rate Limit:** 5 attempts / 15 minutes per IP
- **Body:** `{ email: string, password: string }`
- **Response:** `{ success: boolean, user: {...} }`
- **Status Codes:** 200 (ok), 400 (validation), 401 (invalid), 429 (rate limited)

## Tickets

### POST /api/tickets/create
- **Rate Limit:** 5 tickets / hour per IP
- **Idempotency:** Required (Idempotency-Key header)
- **Body:** `{ full_name, email, phone, city, description, service_type }`
- **Response:** `{ success: boolean, data: [{...}] }`
- **Status Codes:** 201 (created), 400 (validation), 429 (rate limited)

### GET /api/admin/tickets (TODO)
- **Auth:** Required (admin role)
- **Query:** `?status=nouveau&sort=created_at`
```

---

## ✅ VÉRIFICATION AVANT COMMIT

```bash
# 1. Tests passent
npm run test              # ✓ 40/40
npm run test:e2e --list   # ✓ 155 tests found

# 2. Build réussit
npm run build             # ✓ Compiled successfully

# 3. Lint OK
npm run lint              # ✓ 0 errors

# 4. Tester idempotency (manuel)
curl -X POST ... -H "Idempotency-Key: test-1"
curl -X POST ... -H "Idempotency-Key: test-1"
# → Même réponse ✅

# 5. Commit
git add -A
git commit -m "fix: Phase 0+ critical security fixes - idempotency + rate limit failsafe"
git push origin main
```

---

## 📌 CHECKLIST

- [ ] Colonne `idempotency_key` ajoutée à `tickets`
- [ ] `/api/tickets/create` implémente idempotency check
- [ ] `lib/ticketActions.ts` passe clé en header
- [ ] Rate limit failsafe: strict mode (success: false)
- [ ] `docs/` créé avec fichiers consolidés
- [ ] Anciens fichiers audit supprimés
- [ ] Tests passent (40/40)
- [ ] Build OK
- [ ] Lint OK
- [ ] Commit et push

---

## ⏱️ TEMPS ESTIMÉ

- **Idempotency:** 20 minutes
- **Rate limit fix:** 5 minutes
- **Documentation:** 15 minutes
- **Testing:** 10 minutes
- **Total:** ~50 minutes

**Target:** Terminer avant mardi 2 février
