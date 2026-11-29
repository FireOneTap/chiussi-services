import Link from 'next/link'
export default function PageHero({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <section className="page-hero"><div className="container"><nav className="breadcrumbs" aria-label="Fil d’Ariane"><Link href="/">Accueil</Link> / {eyebrow}</nav><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div></section>
}
