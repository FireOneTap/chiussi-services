# 🧪 PHASE 4 - TESTS LOCAUX - EXÉCUTION RAPIDE

**Status:** RLS Supabase ✅ Exécuté | Tests: ⏳ À faire

---

## 📋 INSTRUCTIONS RAPIDES

### ÉTAPE 1: Ouvrir 2 Terminaux

**Terminal 1:** Démarrer le serveur
```bash
cd c:\Users\FireOneTap\Desktop\chiussi-services
npm run dev
```

Attendre le message: `✓ Ready in XXXms`

**Terminal 2:** Exécuter les tests (depuis ce terminal!)

---

### ÉTAPE 2: Exécuter les 6 Tests

Copier-coller chaque commande dans **Terminal 2** et vérifier le résultat:

---

## ✅ TEST 1: Middleware Authentication

**Commande:**
```bash
curl -I http://localhost:3000/dashboard
```

**Résultat attendu:**
```
HTTP/1.1 307 Temporary Redirect
Location: /login
```

**Status:** ✅ PASS si vous voyez 307 et Location: /login

---

## ✅ TEST 2: Create Ticket (Valid Data)

**Commande:**
```bash
curl -X POST http://localhost:3000/api/tickets/create ^
  -H "Content-Type: application/json" ^
  -d "{\"service_type\":\"menage\",\"full_name\":\"Jean\",\"email\":\"jean@test.com\",\"phone\":\"0612345678\",\"city\":\"Paris\",\"description\":\"Test ticket\"}"
```

**Résultat attendu:**
```json
{"success":true,"ticketId":"xxxxx"}
```

**Status:** ✅ PASS si vous voyez success: true

---

## ✅ TEST 3: Invalid Service Type (Validation)

**Commande:**
```bash
curl -X POST http://localhost:3000/api/tickets/create ^
  -H "Content-Type: application/json" ^
  -d "{\"service_type\":\"invalid_type\"}"
```

**Résultat attendu:**
```json
{"errors":[...]}
```

**Status Code:** 400 (Bad Request)

**Status:** ✅ PASS si vous voyez errors (400)

---

## ✅ TEST 4: Security Headers

**Commande:**
```bash
curl -I http://localhost:3000
```

**Résultat attendu - Chercher ces headers:**
```
x-content-type-options: nosniff
x-frame-options: DENY
x-xss-protection: 1; mode=block
content-security-policy: default-src 'self'; ...
```

**Status:** ✅ PASS si tous les headers sont présents

---

## ✅ TEST 5: Invalid Email (Validation)

**Commande:**
```bash
curl -X POST http://localhost:3000/api/tickets/create ^
  -H "Content-Type: application/json" ^
  -d "{\"email\":\"not-an-email\"}"
```

**Résultat attendu:**
```json
{"errors":[...]}
```

**Status Code:** 400

**Status:** ✅ PASS si vous voyez errors (400)

---

## ✅ TEST 6: Invalid Phone (Validation)

**Commande:**
```bash
curl -X POST http://localhost:3000/api/tickets/create ^
  -H "Content-Type: application/json" ^
  -d "{\"service_type\":\"menage\",\"full_name\":\"Test\",\"email\":\"test@example.com\",\"phone\":\"123\",\"city\":\"Paris\",\"description\":\"Test\"}"
```

**Résultat attendu:**
```json
{"errors":[...]}
```

**Status Code:** 400

**Status:** ✅ PASS si vous voyez errors (400)

---

## 📊 RÉSUMÉ DES TESTS

| # | Test | Commande | Résultat Attendu | Status |
|---|------|----------|------------------|--------|
| 1 | Middleware Auth | curl -I /dashboard | 307 + Location: /login | ⏳ |
| 2 | Create Valid | POST valid data | 201 + success: true | ⏳ |
| 3 | Invalid Service | POST invalid type | 400 + errors | ⏳ |
| 4 | Security Headers | curl -I / | CSP, X-Frame, etc. | ⏳ |
| 5 | Invalid Email | POST invalid email | 400 + errors | ⏳ |
| 6 | Invalid Phone | POST invalid phone | 400 + errors | ⏳ |

---

## ✅ SI TOUS LES TESTS PASSENT

Si vous voyez tous les résultats attendus:

```
✓ Middleware authentication: FONCTIONNEL
✓ Validation Zod: FONCTIONNELLE
✓ Headers de sécurité: PRÉSENTS
✓ Création de ticket: FONCTIONNELLE

=> PRÊT POUR PRODUCTION!
```

**Passez à Phase 5: VERCEL DEPLOYMENT**

---

## ⚠️ SI UN TEST ÉCHOUE

**Problem 1: "Connection refused"**
- Terminal 1: npm run dev s'est arrêté?
- Solution: Redémarrer avec `npm run dev`

**Problem 2: "Not found" (404)**
- Les routes ne sont pas activées
- Vérifier que middleware.ts est correct

**Problem 3: Headers manquants**
- Vérifier que next.config.js est correct
- Faire `npm run build` et redémarrer

---

## 🚀 PROCHAINE ÉTAPE

Après les tests:

1. Si ✅ 6/6 tests PASSENT → Aller à Phase 5 (Vercel)
2. Si ❌ Tests échouent → Lire RLS_ERROR_SOLUTION.md

**Phase 5:** DEPLOYER SUR VERCEL (25 min)

---

**Généré:** 3 février 2026  
**Phase:** 4/5  
**Prochaine étape:** Vercel Deployment

