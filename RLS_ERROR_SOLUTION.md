# ⚠️ SUPABASE RLS ERROR - SOLUTION

**Error:** `Failed to run sql query: ERROR: 42710: policy "Users can view own tickets" for table "tickets" already exists`

Cela signifie que les policies RLS existent déjà dans votre base de données.

---

## 🔧 SOLUTION

Vous avez 3 options:

### OPTION 1: Utiliser la version alternative (RECOMMANDÉE)

Si le SQL original échoue, utilisez cette version alternative qui est plus robuste:

**Fichier:** `SUPABASE_RLS_SETUP_ALTERNATIVE.sql`

1. Ouvrir le fichier
2. Copier-coller tout le contenu dans Supabase SQL Editor
3. Cliquer **Run**

Cette version:
- ✅ Désactive et réactive RLS (reset)
- ✅ Crée ou remplace les policies
- ✅ Plus robuste pour les policies existantes

---

### OPTION 2: Nettoyer manuellement d'abord (AVANCÉ)

Si vous préférez nettoyer d'abord:

```sql
-- Étape 1: Désactiver RLS pour supprimer toutes les policies
ALTER TABLE tickets DISABLE ROW LEVEL SECURITY;
ALTER TABLE profiles DISABLE ROW LEVEL SECURITY;

-- Étape 2: Puis réactiver et créer les nouvelles policies
ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;
-- ... puis exécuter le SQL original
```

---

### OPTION 3: Vérifier les policies existantes

Si vous voulez voir les policies existantes avant de continuer:

```sql
-- Lister toutes les policies
SELECT schemaname, tablename, policyname, permissive, qual
FROM pg_policies
WHERE tablename IN ('tickets', 'profiles')
ORDER BY tablename, policyname;
```

---

## ✅ SOLUTION RECOMMANDÉE

1. **Ouvrir:** `SUPABASE_RLS_SETUP_ALTERNATIVE.sql`
2. **Copier-coller** dans Supabase SQL Editor
3. **Exécuter**
4. **Vérifier** que le script s'exécute sans erreurs

Si ça marche → Passez à l'étape suivante (tests locaux)

---

## 📝 NOTES

- Les policies ne peuvent pas être dupliquées (même nom = erreur)
- La version alternative désactive/réactive RLS pour reset les policies
- Les noms des policies sont différents dans la version alternative (tickets_select au lieu de "Users can view own tickets")
- C'est normal et fonctionnellement équivalent

---

## 🚀 PROCHAINE ÉTAPE

Après avoir exécuté le SQL (quelle que soit la version):

1. Vérifier que RLS = `t` (true):
   ```sql
   SELECT tablename, rowsecurity FROM pg_tables WHERE tablename IN ('tickets', 'profiles');
   ```

2. Puis passer aux **tests locaux** (TESTS_LOCAL_MANUAL.md)

