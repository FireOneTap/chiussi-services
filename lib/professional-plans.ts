import 'server-only'

export type ProfessionalPlan = {
  name: string
  monthlyHours: string
  devices: string
  audience: string
  included: readonly string[]
}

type InternalProfessionalPlanPrice = {
  plan: ProfessionalPlan['name']
  monthlyPrice: number
}

// Prix validés le 27 novembre 2026. Cette configuration reste côté serveur et
// n'est volontairement jamais transmise au composant marketing : la TVA n'est
// pas confirmée, donc aucun montant professionnel n'est publié.
export const professionalPricePublicationEnabled = false

export const internalProfessionalPlanPrices: readonly InternalProfessionalPlanPrice[] = [
  { plan: 'Pro Essentiel', monthlyPrice: 89 },
  { plan: 'Pro Confort', monthlyPrice: 169 },
  { plan: 'Pro Partenaire', monthlyPrice: 269 },
]

export const professionalPlans: readonly ProfessionalPlan[] = [
  {
    name: 'Pro Essentiel',
    monthlyHours: '2 h 30 par mois',
    devices: 'Jusqu’à 2 postes',
    audience: 'Pour les artisans et indépendants',
    included: [
      'Aide à l’utilisation de vos logiciels de devis et de factures',
      'Messagerie, documents et photos',
      'Temps partagé entre assistance, conseils et entretien à distance',
    ],
  },
  {
    name: 'Pro Confort',
    monthlyHours: '5 h par mois',
    devices: 'Jusqu’à 4 postes',
    audience: 'Pour les petites équipes, agences, commerces et conciergeries',
    included: [
      'Postes de travail, messagerie et imprimantes',
      'Fichiers et sauvegardes déjà en place',
      'Temps partagé entre assistance, conseils et entretien à distance',
    ],
  },
  {
    name: 'Pro Partenaire',
    monthlyHours: '8 h par mois',
    devices: 'Jusqu’à 6 postes',
    audience: 'Pour les activités avec davantage de besoins ou de temps d’accompagnement',
    included: [
      'Priorités définies ensemble selon votre activité',
      'Suivi des usages, postes et outils déjà en place',
      'Temps partagé entre assistance, conseils et entretien à distance',
    ],
  },
]

export const professionalPlanTerms = {
  priceLabel: 'Forfait sur devis',
  availability: 'Sur rendez-vous : du lundi au vendredi de 17 h 30 à 19 h 30, et le week-end de 14 h à 19 h 30.',
  time: 'Le temps mensuel est partagé entre assistance, conseils et entretien à distance. Il n’est pas reporté au mois suivant.',
  exclusions: 'Les visites, déplacements, installations initiales, créations de sites, matériel, licences et services cloud font l’objet d’un devis distinct.',
  overage: 'Toute demande au-delà du temps prévu est discutée et validée avec vous avant intervention.',
  serviceLevel: 'Ces forfaits ne comprennent ni astreinte, ni délai d’intervention garanti, ni assistance illimitée.',
} as const

// Référence serveur conservée pour la préparation d’un devis ; elle n’est pas
// exportée vers les pages ni les métadonnées tant que la publication est désactivée.

