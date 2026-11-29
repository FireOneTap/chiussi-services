# Administration et base de données — 8 octobre 2026

## Utilisation

Le panel est accessible sur https://chiussi-services.vercel.app/dashboard avec le compte existant. La page de connexion reste `/login`.

Pour retirer une demande : ouvrez sa fiche et choisissez **Mettre à la corbeille**, puis confirmez. Elle quitte le carnet, et ses rendez-vous sont masqués dans le planning. Ses coordonnées, notes, dates et historique sont conservés.

Pour la récupérer : ouvrez **Corbeille**, puis la fiche et **Restaurer la demande**. Ses rendez-vous réapparaissent. Vérifiez leurs horaires si la demande est ancienne.

Pour l’effacer : depuis sa fiche dans la corbeille, choisissez **Supprimer définitivement**, puis saisissez exactement **SUPPRIMER**. Cette action efface uniquement cette demande, ses rendez-vous, ses notes et son historique. Elle est irréversible depuis le panel. Les autres demandes restent intactes. La corbeille et ces actions sont réservées au rôle administrateur ; les droits sont contrôlés par le serveur.

## Fonctions ajoutées et améliorées

- Fiche en trois sections : **Suivi**, **Coordonnées et besoin**, **Historique**. Les coordonnées et le besoin peuvent être corrigés ; leurs copies sur les rendez-vous liés sont synchronisées.
- Historique daté des créations, changements de coordonnées, avancement, notes, relances, rendez-vous, corbeille et restauration. Il commence à la mise en place de la fonction : aucun événement passé n’est inventé. Les 100 dernières actions sont affichées avec une indication si d’autres existent. Le journal n’enregistre pas de copie des coordonnées ou du texte des notes.
- Recherche dans l’ensemble des demandes, pagination de 25 lignes, filtres combinés et compteurs globaux. Les accents et les séparateurs usuels des numéros de téléphone sont pris en compte. La limite précédente aux 1 000 dernières demandes chargées est supprimée du tableau de bord.
- Export explicitement limité à la page affichée. Les descriptions et notes internes sont exclues, et les cellules pouvant être interprétées comme des formules sont neutralisées.
- Protection du brouillon à la fermeture, à la planification et au départ de la page. Si une autre fenêtre modifie la même fiche, la sauvegarde est refusée avec un message explicite ; le brouillon reste disponible jusqu’au rechargement volontaire.
- Conservation des fonctions existantes : demande manuelle avec téléphone ou e-mail, notes internes, date de relance, planning, export calendrier, statistiques de contact et gestion des accès. Les relances n’envoient pas de message automatique.

## Audit Supabase et changements appliqués

Projet contrôlé : `chiussi-db`, région `eu-west-1`, état actif. L’audit initial n’a trouvé aucune demande ni aucun rendez-vous existant, aucune relation orpheline et aucune valeur incompatible avec les contraintes ajoutées. Les parcours réels utilisent uniquement des fiches synthétiques, nettoyées après vérification.

Les tables métier ont RLS activé. Les accès directs anonymes ou authentifiés aux demandes, rendez-vous, compteurs privés et historique sont refusés ; les API serveur vérifient session, rôle, permission et origine des écritures. La clé de service reste exclusivement côté serveur. Les profils ne disposent que de la lecture de leur propre profil par accès direct. Aucune vue publique ni fonction `SECURITY DEFINER` n’a été trouvée dans ce périmètre.

Deux index d’idempotence redondants ont été retirés tout en conservant la contrainte unique d’origine, qui empêche les créations en double. Des contraintes de statut, de présence d’un contact et de cohérence des horaires ont été ajoutées. Les index de recherche chronologique, relance et historique accompagnent les requêtes du panel. Les modifications sensibles verrouillent la demande et s’exécutent dans une transaction. La suppression des rendez-vous et de l’historique découle uniquement de la suppression de leur demande par clé étrangère.

Les trois migrations sont enregistrées localement et dans l’historique distant :

- `20261007203019_admin_ticket_lifecycle.sql`
- `20261007203021_admin_ticket_listing.sql`
- `20261008041334_admin_ticket_conflict_response.sql`

La dernière utilise `PT409` pour les conflits de version métier afin de retourner immédiatement une réponse HTTP 409 ; ce cas n’est pas une transaction à réessayer. Voir la [documentation PostgREST des erreurs personnalisées](https://docs.postgrest.org/en/stable/references/errors.html).

## Vérifications

- Compilation de production et contrôle TypeScript.
- Lint : aucune erreur ; 10 avertissements préexistants dans les anciens utilitaires.
- 155 tests unitaires et d’API réussis : validation, autorisations, recherche, pagination, conflits, suppression, rendez-vous, dates et exports.
- 44 tests navigateur réussis sur la version compilée, sur ordinateur et mobile : site public, administration et planning, avec API simulées pour les scénarios répétitifs.
- Trois scripts SQL transactionnels vérifient le cycle complet et les permissions, puis annulent toutes leurs données avec `ROLLBACK`.
- Parcours connecté à la vraie base : création manuelle, reprise sans doublon, notes/relance/statut, conflit, rendez-vous, clôture, correction des coordonnées, historique, formulaire public, corbeille, restauration, suppression ciblée, statistiques, session et déconnexion. Les fiches synthétiques sont retirées à la fin.
- 49 vues contrôlées sur la version compilée avec axe-core aux largeurs 390, 768 et 1 440 pixels : aucun débordement horizontal, erreur JavaScript ou violation A/AA détecté. Les captures de démonstration utilisent des données fictives. L’absence de violation automatique ne constitue pas une certification d’accessibilité.

La version applicative `2abc011` a été publiée sur Vercel le 8 octobre 2026 et reliée à l’adresse publique habituelle. Après publication, le parcours réel complet ci-dessus a réussi sur le site en ligne, y compris restauration et suppression définitive. Les données synthétiques ont été nettoyées. Les 14 contrôles navigateur du site public ont également réussi sur l’adresse de production.

## Points de maintenance identifiés

L’analyse Supabase signale encore la **protection contre les mots de passe compromis désactivée**. Cette fonction nécessite un abonnement Pro ou supérieur selon la [documentation Supabase](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection). Aucun changement d’abonnement n’a été effectué.

La version relevée du moteur est `17.6.1.063`. Une maintenance vers une version corrigée proposée par Supabase reste à planifier ; elle n’est pas incluse dans les migrations applicatives ci-dessus. Supabase documente les précautions pour les versions 17.11 et ultérieures dans son [guide de mise à niveau](https://supabase.com/docs/guides/platform/upgrading). Les extensions `ltree` et `btree_gist` et les opérateurs personnalisés concernés n’étaient pas présents lors de l’audit. Aucun usage applicatif du chiffrement pgcrypto avec anciens algorithmes n’a été trouvé. La disponibilité d’une sauvegarde restaurable et la durée d’interruption doivent être vérifiées avant cette maintenance ; aucun test de restauration complète n’a été effectué ici.

Les avis informatifs « RLS sans politique » sur les tables privées correspondent à l’architecture d’accès par API serveur : ajouter une politique publique ouvrirait des accès qui ne sont pas souhaités. Voir le [diagnostic Supabase](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy). Les avis d’index encore inutilisés ne justifient pas leur suppression sur une base sans trafic représentatif ; voir le [diagnostic des index inutilisés](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index).

Les historiques Git local et distant divergent depuis avant cette intervention. La publication utilise le projet local lié à Vercel, sans réécrire l’historique distant.
