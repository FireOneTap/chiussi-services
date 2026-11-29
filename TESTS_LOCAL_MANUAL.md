# 🧪 TESTS LOCAUX - GUIDE D'EXÉCUTION MANUELLE

**Status:** Prêt à être testé

## Prérequis

1. **Terminal 1:** Serveur de développement
   ```bash
   npm run dev
   ```
   Attendre le message: `✓ Ready`

2. **Terminal 2:** Exécuter les tests

## Tests à Exécuter

Copier-coller chaque commande dans le Terminal 2:

### TEST 1: Middleware Authentication
```bash
# Doit rediriger vers /login (307 status)
curl -I http://localhost:3000/dashboard
```

**Résultat attendu:**
```
HTTP/1.1 307 Temporary Redirect
Location: /login
```

---

### TEST 2: Créer Ticket (Données Valides)
```bash
curl -X POST http://localhost:3000/api/tickets/create \
  -H "Content-Type: application/json" \
  -d '{
    "service_type": "menage",
    "full_name": "Jean Dupont",
    "email": "jean@test.com",
    "phone": "0612345678",
    "city": "Paris",
    "description": "Test de création"
  }'
```

**Résultat attendu:**
```json
{"success": true, "ticketId": "xxxxx"}
```

**Status Code:** 201

---

### TEST 3: Validation Zod (Service Type Invalide)
```bash
curl -X POST http://localhost:3000/api/tickets/create \
  -H "Content-Type: application/json" \
  -d '{"service_type": "invalid_service"}'
```

**Résultat attendu:**
```json
{"errors": [{"code": "invalid_enum_value", "message": "..."}]}
```

**Status Code:** 400

---

### TEST 4: Headers de Sécurité
```bash
curl -I http://localhost:3000
```

**Résultat attendu - Vérifier la présence de:**
- `x-content-type-options: nosniff`
- `x-frame-options: DENY`
- `x-xss-protection: 1; mode=block`
- `content-security-policy: default-src 'self'; ...`

---

### TEST 5: Validation Zod (Email Invalide)
```bash
curl -X POST http://localhost:3000/api/tickets/create \
  -H "Content-Type: application/json" \
  -d '{"email": "not-an-email"}'
```

**Résultat attendu:**
```json
{"errors": [...]}
```

**Status Code:** 400

---

### TEST 6: Validation Zod (Téléphone Invalide)
```bash
curl -X POST http://localhost:3000/api/tickets/create \
  -H "Content-Type: application/json" \
  -d '{
    "service_type": "menage",
    "full_name": "Test",
    "email": "test@example.com",
    "phone": "123",
    "city": "Paris",
    "description": "Test"
  }'
```

**Résultat attendu:**
```json
{"errors": [{"message": "Téléphone invalide"}]}
```

**Status Code:** 400

---

## ✅ Vérification

Si tous les tests passent:
- ✅ Middleware authentication: FONCTIONNEL
- ✅ Validation Zod: FONCTIONNELLE
- ✅ Headers de sécurité: PRÉSENTS
- ✅ Création de ticket: FONCTIONNELLE

Alors: **PRÊT POUR PRODUCTION!**

---

## 📝 Notes

- Le serveur de développement doit tourner continuellement
- Les tests se font depuis un AUTRE terminal
- Si le serveur s'arrête, relancer avec `npm run dev`
- Les résultats doivent correspondre exactement aux attentes

