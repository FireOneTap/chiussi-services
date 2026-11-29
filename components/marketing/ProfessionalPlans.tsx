import Link from 'next/link'
import { ArrowUpRight, Check } from 'lucide-react'
import { professionalFaqs } from '@/lib/business'
import { professionalPlans, professionalPlanTerms } from '@/lib/professional-plans'

type ProfessionalPlansProps = {
  compact?: boolean
}

export default function ProfessionalPlans({ compact = false }: ProfessionalPlansProps) {
  return <section className={`professional-plans${compact ? ' professional-plans-compact' : ''}`} aria-labelledby="forfaits-pro">
    <div className="professional-plans-heading">
      <div>
        <span className="eyebrow">Accompagnement professionnel</span>
        <h2 id="forfaits-pro">Un appui qui suit<br /><span>le rythme de votre activité.</span></h2>
      </div>
      <p>Choisissez un cadre adapté à vos outils et à votre équipe. Le périmètre est précisé ensemble avant votre accord.</p>
    </div>

    <div className="professional-plan-grid">
      {professionalPlans.map((plan, index) => <article className={`professional-plan-card${index === 1 ? ' is-featured' : ''}`} key={plan.name}>
        <div className="professional-plan-top">
          <span>0{index + 1}</span>
          <strong>{professionalPlanTerms.priceLabel}</strong>
        </div>
        <h3>{plan.name}</h3>
        <p className="professional-plan-audience">{plan.audience}</p>
        <dl className="professional-plan-facts">
          <div><dt>Temps mensuel</dt><dd>{plan.monthlyHours}</dd></div>
          <div><dt>Équipements suivis</dt><dd>{plan.devices}</dd></div>
        </dl>
        <ul>
          {plan.included.map(item => <li key={item}><Check size={16} aria-hidden="true" />{item}</li>)}
        </ul>
      </article>)}
    </div>

    <div className="professional-plan-terms">
      <div><strong>Disponibilités</strong><p>{professionalPlanTerms.availability}</p></div>
      <div><strong>Un temps clair</strong><p>{professionalPlanTerms.time}</p></div>
      <div><strong>Au-delà du forfait</strong><p>{professionalPlanTerms.overage}</p></div>
    </div>

    {!compact && <>
      <div className="professional-plan-boundaries">
        <h3>Ce qui se prépare séparément</h3>
        <p>{professionalPlanTerms.exclusions}</p>
        <p>{professionalPlanTerms.serviceLevel}</p><p>L’aide aux outils de devis et de factures porte sur leur utilisation ; elle ne comprend pas de prestation comptable ni de déclaration fiscale.</p>
      </div>
      <div className="professional-plan-faq" aria-label="Questions sur les forfaits professionnels">
        {professionalFaqs.map((item, index) => <details key={item.question}><summary><span>0{index + 1}</span>{item.question}<b aria-hidden="true">+</b></summary><p>{item.answer}</p></details>)}
      </div>
    </>}

    <div className="professional-plan-cta">
      <div><span className="eyebrow">Parlons de vos outils</span><h3>Votre besoin mérite un cadre clair.</h3><p>Décrivez votre activité, vos équipements et ce que vous souhaitez améliorer. Le formulaire permet de choisir « Professionnel ».</p></div>
      <Link href="/tickets" className="button button-cyan" data-conversion="quote_click" data-placement="professional_plans">Décrire mon besoin professionnel <ArrowUpRight size={18} aria-hidden="true" /></Link>
    </div>
  </section>
}
