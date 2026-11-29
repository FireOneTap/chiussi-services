export const business = {
  name: 'Chiussi Services Numériques',
  owner: 'Alexis Chiussi',
  siret: '10158382100018',
  siretDisplay: '101 583 821 00018',
  phone: '06 62 04 38 91',
  phoneHref: 'tel:+33662043891',
  email: 'alexischiussi@hotmail.com',
  city: 'La Garde-Freinet',
  postalCode: '83680',
  timeZone: 'Europe/Paris',
  appointmentNote: 'Sur rendez-vous, chez vous ou à distance. Aucun accueil sur place.',
  openingHours: [
    { label: 'Lundi au vendredi', days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '17:30', closes: '19:30', display: '17 h 30 – 19 h 30' },
    { label: 'Samedi et dimanche', days: ['Saturday', 'Sunday'], opens: '14:00', closes: '19:30', display: '14 h – 19 h 30' },
  ],
  url: 'https://chiussi-services.vercel.app',
  googleMapsUrl: 'https://www.google.com/maps/place/Chiussi+Services+Num%C3%A9riques/@43.314383,6.5486579,11z/data=!3m1!4b1!4m6!3m5!1s0x8c7fe079db47e6e3:0x61aff0dc6cf424de!8m2!3d43.314383!4d6.5486579!16s%2Fg%2F11yx7wggts',
  areas: ['La Garde-Freinet', 'Grimaud', 'Cogolin', 'Gassin', 'Sainte-Maxime', 'Saint-Tropez'],
} as const

export const homeFaqs = [
  { question: 'Vous vous déplacez dans quelle zone ?', answer: 'Je suis basé à La Garde-Freinet et me déplace sur rendez-vous dans le Golfe de Saint-Tropez : Grimaud, Cogolin, Gassin, Sainte-Maxime et Saint-Tropez. Le déplacement est inclus à La Garde-Freinet. Ailleurs, son montant est annoncé avant votre accord.' },
  { question: 'À quels horaires peut-on prendre rendez-vous ?', answer: `Je suis disponible du lundi au vendredi de ${business.openingHours[0].display.replace(' – ', ' à ')}, ainsi que le samedi et le dimanche de ${business.openingHours[1].display.replace(' – ', ' à ')}, en heure de France. Les interventions se font sur rendez-vous chez vous ou à distance, selon le besoin. Je n’ai pas de local accueillant les clients. Vous pouvez envoyer votre demande en ligne à tout moment ; nous convenons ensuite d’un créneau.` },
  { question: 'Combien va coûter mon dépannage ?', answer: 'Le dépannage à domicile pour les particuliers est à 49 € par heure. L’assistance à distance est à 39 € par heure. Selon le problème, un diagnostic à 39 € ou un forfait peut être proposé. Le périmètre, la durée facturable et le total estimé, déplacement compris, sont précisés avant toute intervention. Aucun supplément sans votre accord.' },
  { question: 'Pouvez-vous m’aider à distance ?', answer: 'Oui, si votre ordinateur démarre et dispose d’une connexion Internet. Après un premier échange, nous vérifions si votre problème peut être traité à distance. Vous autorisez la connexion et pouvez l’arrêter à tout moment.' },
  { question: 'Dois-je déjà savoir d’où vient le problème ?', answer: 'Non. Décrivez simplement ce qui se passe : ordinateur lent, écran bloqué, connexion instable ou message d’erreur. Je vous aide à identifier la suite adaptée. N’envoyez aucun mot de passe dans le formulaire.' },
  { question: 'Intervenez-vous aussi pour les professionnels ?', answer: 'Oui, pour les indépendants, commerces et petites entreprises : assistance aux postes de travail, messagerie, imprimantes, réseau et sauvegardes. Une intervention ponctuelle ou les formules Pro Essentiel, Pro Confort et Pro Partenaire sont proposées sur devis selon vos outils et votre équipe. Le périmètre et le montant sont précisés avant votre accord.' },
  { question: 'Un crédit d’impôt est-il inclus dans les prix ?', answer: 'Non. Aucun avantage fiscal lié aux services à la personne n’est annoncé ou déduit des tarifs. L’assistance informatique à domicile obéit à des conditions spécifiques ; le dépannage, la réparation et l’assistance à distance n’entrent pas dans ce périmètre.' },
]

export const professionalFaqs = [
  { question: 'À quoi sert le temps mensuel ?', answer: 'Il est partagé entre l’assistance, les conseils et l’entretien à distance, selon les priorités définies ensemble pour votre activité.' },
  { question: 'Le temps non utilisé est-il reporté ?', answer: 'Non. Le temps mensuel est prévu pour le mois concerné et n’est pas reporté au mois suivant.' },
  { question: 'Puis-je demander une intervention en urgence ?', answer: 'Les forfaits sont réalisés sur rendez-vous. Ils ne comprennent ni astreinte, ni délai d’intervention garanti, ni assistance illimitée.' },
  { question: 'Qu’est-ce qui fait l’objet d’un devis séparé ?', answer: 'Les visites, déplacements, installations initiales, créations de sites, matériel, licences et services cloud sont étudiés dans un devis distinct.' },
]

export const services = [
  { slug: 'depannage-informatique', label: 'Dépannage & optimisation', short: 'Un ordinateur qui retrouve son rythme.', description: 'Panne, lenteur, message d’erreur : comprendre le problème, vous expliquer les options et remettre votre équipement en route.', price: '49 € / h à domicile', icon: 'laptop' },
  { slug: 'wifi-installation', label: 'Wi-Fi & installation', short: 'Tout connecter. Sans vous compliquer la vie.', description: 'Box, connexion Wi-Fi, imprimante ou nouvel ordinateur : une installation configurée et testée avec vous.', price: 'Box & Wi-Fi dès 59 €', icon: 'wifi' },
  { slug: 'accompagnement-numerique', label: 'Accompagnement numérique', short: 'Prendre confiance, à votre rythme.', description: 'Apprendre les bons gestes, organiser vos documents et être plus à l’aise au quotidien, sans jargon.', price: 'Accompagnement seniors : 39 € / h', icon: 'heart' },
  { slug: 'informatique-professionnels', label: 'Solutions pour les pros', short: 'Votre activité mérite une informatique fiable.', description: 'Devis et factures, messagerie, postes et fichiers : un accompagnement à distance pour les indépendants et les petites équipes, ou une intervention ponctuelle sur devis.', price: 'Une solution sur devis', icon: 'building' },
] as const
