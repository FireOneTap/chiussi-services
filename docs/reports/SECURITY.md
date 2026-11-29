# SECURITY.md - Guide de Sécurité et Meilleures Pratiques

## 🔐 Problèmes de Sécurité Critiques Corrigés

### ✅ 1. Client Supabase Centralisé
- **Avant:** Instanciation multiple du client Supabase dans 3 fichiers
- **Après:** Source unique dans `lib/supabase.ts` avec validation des env variables
- **Impact:** Facilite les mises à jour, réduit les bugs, meilleure maintenabilité

### ✅ 2. Middleware d'Authentification
- **Créé:** `middleware.ts` pour protéger les routes `/admin/*`
- **Fonction:** Redirige automatiquement vers `/login` si pas de session active
- **Impact:** Empêche l'accès direct au dashboard sans authentification

### ✅ 3. Validation des Données
- **Créé:** `lib/validation.ts` avec validation client complète
- **Validations:** 
  - Nom: 2-100 caractères
  - Email: Format RFC 5322
  - Téléphone: Format français (06-07-09 + 8 chiffres)
  - Description: 10-2000 caractères
- **Sanitization:** Suppression de balises HTML, limitation de longueur

### ✅ 4. Gestion d'Erreurs Sécurisée
- **Avant:** `alert()` exposait les détails techniques
- **Après:** Messages d'erreur génériques pour l'utilisateur, logs structurés côté serveur
- **Impact:** Pas de fuite d'informations sensibles

### ✅ 5. Configuration TypeScript Stricte
- **Changé:** `strict: false` → `strict: true`
- **Ajoutés:** `noImplicitAny`, `strictNullChecks`, `strictFunctionTypes`, etc.
- **Impact:** Détecte les bugs à la compilation, pas à runtime

### ✅ 6. Headers de Sécurité HTTP
- **Créé:** `next.config.js` avec headers de sécurité
- **Headers:** 
  - `X-Frame-Options: DENY` (protège contre clickjacking)
  - `X-Content-Type-Options: nosniff` (protège contre MIME sniffing)
  - `Strict-Transport-Security` (force HTTPS)
  - `Referrer-Policy` (limite les données de référent)

---

## 🚨 Secrets API - À FAIRE IMMÉDIATEMENT

### Les clés dans `.env.local` sont intentionnellement publiques
Ce sont des **NEXT_PUBLIC_** clés Supabase avec permissions d'**anon** (anonyme) limitées.

**CEPENDANT, des risques existent:**

1. **Historique Git:** Si `.env.local` était commité avant, les secrets restent dans l'historique
   ```bash
   # Vérifier l'historique
   git log --all --oneline -- .env.local
   
   # Si trouvé, nettoyer avec git-filter-branch
   git filter-branch --force --index-filter \
     "git rm -r --cached --ignore-unmatch .env.local" \
     --prune-empty --tag-name-filter cat -- --all
   ```

2. **En Production (Vercel):**
   - ✅ Les secrets doivent être dans Vercel Environment Variables
   - ❌ Ne JAMAIS commiter `.env.local` ou `.env.production.local`
   - ✅ Utiliser le `.env.example` pour la documentation

3. **Monitoring Supabase:**
   - Vérifier les "API Keys" dans Supabase Console
   - Activer le "SQL Audit" pour les requêtes anormales
   - Vérifier les "Webhooks" pour détecter les anomalies

---

## 📋 Checklist Sécurité - À FAIRE

- [ ] **Rotation des clés Supabase** (si elles ont été exposées)
  - [ ] Générer une nouvelle ANON_KEY dans Supabase Console
  - [ ] Remplacer dans `.env.local` ET Vercel
  - [ ] Déployer la nouvelle version
  
- [ ] **Vérifier RLS (Row Level Security) en Supabase:**
  ```sql
  -- Vérifier les policies actuelles
  SELECT * FROM pg_policies WHERE tablename = 'tickets';
  
  -- INSERT devrait autoriser les anon users
  -- SELECT devrait restreindre aux admin authentifiés
  ```

- [ ] **Ajouter rate limiting sur le formulaire** (TODO - en backlog)

- [ ] **Implémenter les tests de sécurité**
  - [ ] XSS: Injection de balises HTML
  - [ ] SQLi: Impossible avec Supabase JS client (parameterized queries)
  - [ ] CSRF: Ajouter CSRF tokens si besoin

- [ ] **Configurer CSP (Content Security Policy)** (TODO)

- [ ] **Activer 2FA pour Supabase Admin**
  - Dans Supabase Settings → Authentication → Two Factor

---

## 🔒 Pratiques de Développement Sécurisé

### 1. Variables d'Environnement
```bash
# ✅ BON
NEXT_PUBLIC_SUPABASE_URL=...    # Peut être exposé
NEXT_PUBLIC_SUPABASE_ANON_KEY=..# Permissions limitées

# ❌ MAUVAIS
SUPABASE_SERVICE_KEY=...        # Ne pas exposer au client
DATABASE_PASSWORD=...            # Secrets sensibles

# EN PRODUCTION (Vercel)
# Utiliser Environment Variables (pas de .env.local)
```

### 2. Gestion des Erreurs
```typescript
// ❌ MAUVAIS - Expose les détails techniques
alert("Erreur: " + err.message)

// ✅ BON - Message générique + log sécurisé
setError("Une erreur est survenue. Contactez le support.")
console.error('Detailed error:', { code: err.code, ... })
```

### 3. Validation
```typescript
// ❌ MAUVAIS - Aucune validation
const data = await form.json()
db.insert(data)

// ✅ BON - Valider AVANT d'insérer
const errors = validateTicketForm(data)
if (Object.keys(errors).length > 0) return error

// Sanitize
const sanitized = sanitizeInput(data.description)
db.insert(sanitized)
```

### 4. Authentification
```typescript
// ✅ BON - Utiliser Supabase Auth
const { data, error } = await supabase.auth.signInWithPassword({...})

// ❌ MAUVAIS - Mots de passe en plain text ou mal hachés
const user = db.query(`SELECT * FROM users WHERE password = '${input}'`)
```

### 5. Autorisation
```typescript
// ✅ BON - RLS (Row Level Security) en DB
CREATE POLICY "Users see own data"
  ON public.tickets
  FOR SELECT
  USING (auth.uid() = user_id);

// ✅ BON - Vérifier en code aussi
async function getDashboard(userId) {
  const { data } = await supabase
    .from('tickets')
    .select('*')
    .eq('user_id', userId)
}
```

---

## 🧪 Tests de Sécurité Recommandés

### 1. Tests XSS
```typescript
describe('XSS Prevention', () => {
  it('should escape HTML in descriptions', () => {
    const input = '<img src=x onerror="alert(1)">'
    const sanitized = sanitizeInput(input)
    expect(sanitized).not.toContain('<img')
  })
})
```

### 2. Tests de Validation
```typescript
describe('Form Validation', () => {
  it('should reject invalid emails', () => {
    const errors = validateTicketForm({ email: 'invalid' })
    expect(errors.email).toBeDefined()
  })
})
```

### 3. Tests d'Authentification
```typescript
describe('Authentication', () => {
  it('should redirect to login if not authenticated', () => {
    // Voir tests e2e avec Playwright/Cypress
  })
})
```

---

## 📞 Contacts de Sécurité

Si une vulnérabilité est découverte:
1. **NE PAS** la publier
2. Contactez le responsable du projet
3. Attendre une correction avant divulgation responsable

---

## 📚 Ressources de Sécurité

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Supabase Security Documentation](https://supabase.com/docs/guides/auth)
- [Next.js Security Best Practices](https://nextjs.org/docs/going-to-production#security)
- [TypeScript Strict Mode](https://www.typescriptlang.org/tsconfig#strict)
