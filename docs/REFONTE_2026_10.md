# Refonte Chiussi Services Numériques — octobre 2026

Le site public est préparé dans le dépôt local : accueil, quatre pages services, tarifs, zone du Golfe, formulaire, mentions et métadonnées. Les informations commerciales viennent du dirigeant ou de l'ancien site. Aucun avis, certification, historique commercial ni déclaration SAP n'est inventé.

## Installation et exploitation

- `npm ci`, puis renseigner les variables de `.env.example` dans `.env.local`.
- Appliquer les migrations SQL dans l'ordre sur un nouvel environnement. Elles ont déjà été appliquées au projet existant `sufzhxxqbcskuestxqrk` ; les noms locaux sont synchronisés avec l'historique distant.
- `SUPABASE_SERVICE_ROLE_KEY` est obligatoire côté serveur. Elle ne doit jamais être publiée dans le navigateur, les journaux ou le dépôt. Les clés publiques seules ne donnent pas accès aux demandes.
- Les limites de requêtes sont partagées dans Supabase ; Redis reste facultatif. Le serveur de production refuse les nouvelles requêtes limitées si la protection partagée ne répond plus.
- Les comptes administrateurs continuent à utiliser `/login`. Les rôles proviennent de `public.profiles`, jamais des métadonnées utilisateur. Le calendrier et les demandes utilisent les API protégées.
- `/statistiques` présente les actions consenties sur 30 jours. Un clic téléphone ne prouve pas un appel abouti ; ce compteur ne représente pas la totalité des demandes, car le formulaire fonctionne aussi sans accord de mesure.

## Validation

Build de production et TypeScript réussis. 75 tests unitaires/intégration, 14 scénarios Playwright ordinateur/mobile. Parcours réel avec un ticket synthétique : formulaire, idempotence, session administrateur vérifiée, calendrier, modification, renouvellement de session, statistiques et déconnexion. Le ticket et le rendez-vous de test ont été supprimés.

L'audit des dépendances de production ne signale aucune vulnérabilité connue. Cinq alertes de développement restent dans la chaîne ESLint/fast-glob/micromatch/braces, sans correctif non destructif proposé par npm ; ne pas exécuter `npm audit fix --force` qui rétrograderait Next. La vérification lint n'a pas d'erreur ; les avertissements restants concernent des utilitaires anciens.

La CI ne contacte pas les données clients et ne contient aucun mot de passe : réponses de soumission simulées, vérifications réelles des routes publiques et refus d'accès. Les anciens messages affirmant une conformité WCAG sans test ont été supprimés.

## Informations à compléter par le dirigeant

Les mentions ne peuvent être considérées comme complètes avant ajout du SIREN/SIRET, de l'adresse professionnelle exacte et des coordonnées du médiateur choisi. Régime TVA à confirmer ; aucun texte de franchise TVA n'est inventé. Prix particuliers affichés comme prix à payer ; prestations professionnelles sur devis. Le déplacement est inclus à La Garde-Freinet et chiffré avant accord pour les autres communes.

La politique de conservation nécessite une revue régulière des demandes : supprimer celles sans suite après trois ans au plus tard et traiter les pièces comptables séparément. Cette revue n'est pas un export automatique de données clients. Les compteurs statistiques et de sécurité disposent de purges dans leurs fonctions SQL.

Fiche Google Business Profile et accès Search Console à retrouver ou valider avec le dirigeant ; aucune fiche en doublon ni faux avis ne doit être créé. Pas de publicité payante lancée dans cette phase.

## Dépôt distant

Au contrôle du 4 octobre, `origin/main` et le dépôt local avaient des historiques divergents (93 commits locaux et 58 distants). Aucun écrasement forcé de l'historique distant n'a été réalisé. La publication est faite depuis le code local vérifié via le projet Vercel existant. Une réconciliation Git doit précéder tout futur déploiement automatique depuis une ancienne branche distante.
