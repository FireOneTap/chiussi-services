'use client'
import { useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { CheckCircle, ArrowUpRight } from 'lucide-react'
import { trackConversion } from '@/components/marketing/ConversionEvents'

const fields = [
  { name:'full_name', label:'Votre nom', type:'text', autoComplete:'name', max:100 },
  { name:'phone', label:'Téléphone', type:'tel', autoComplete:'tel', max:30 },
  { name:'email', label:'Adresse e-mail', type:'email', autoComplete:'email', max:254 },
  { name:'city', label:'Commune', type:'text', autoComplete:'address-level2', max:100 },
] as const

export default function TicketForm() {
  const [sending,setSending] = useState(false)
  const [sent,setSent] = useState(false)
  const [error,setError] = useState('')
  const [errors,setErrors] = useState<Record<string,string>>({})
  const started = useRef(false)
  const submission = useRef<{ key:string; payload:string } | null>(null)
  const busy = useRef(false)
  const message = useRef<HTMLDivElement>(null)
  const success = useRef<HTMLDivElement>(null)
  function start() { if (!started.current) { started.current=true; trackConversion('form_start','form') } }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy.current) return
    busy.current=true; setSending(true); setError(''); setErrors({})
    const form = new FormData(event.currentTarget)
    const payload = Object.fromEntries(['full_name','phone','email','city','description','service_type','website'].map(name => [name,String(form.get(name) || '').trim()]))
    const serialized = JSON.stringify(payload)
    if (!submission.current || submission.current.payload !== serialized) submission.current = { key:crypto.randomUUID(),payload:serialized }
    try {
      const response = await fetch('/api/tickets/create',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,idempotency_key:submission.current.key}),signal:AbortSignal.timeout(20000)})
      const result = await response.json()
      if (!response.ok || !result.success) {
        setErrors(result.errors || {})
        throw new Error(result.error || 'La demande n’a pas pu être envoyée. Réessayez ou appelez-nous.')
      }
      setSent(true); trackConversion('form_submit_success','form')
      requestAnimationFrame(() => success.current?.focus())
    } catch (cause) {
      setError(cause instanceof Error && cause.name !== 'TimeoutError' && cause.name !== 'TypeError' ? cause.message : 'La connexion a été interrompue. Réessayez : une même demande ne sera pas créée deux fois.')
      trackConversion('form_submit_error','form')
      requestAnimationFrame(() => message.current?.focus())
    } finally { busy.current=false; setSending(false) }
  }
  if (sent) return <div className="form-success" ref={success} tabIndex={-1} role="status"><CheckCircle size={42} aria-hidden="true" /><h2>Votre demande est bien reçue.</h2><p>Merci ! Alexis dispose des informations pour vous recontacter. L’intervention et son tarif seront convenus avec vous avant tout engagement.</p><p>Vous pouvez aussi appeler le <a href="tel:+33662043891" className="text-link" data-conversion="call_click" data-placement="form">06 62 04 38 91</a>.</p><Link href="/" className="button button-cyan">Retour à l’accueil <ArrowUpRight size={18} /></Link></div>
  return <form className="request-form" onSubmit={submit} onFocus={start} aria-label="Demande de devis">
    <fieldset><legend>Vous êtes…</legend><div className="service-options">{['Particulier','Professionnel','Administratif'].map((value,index) => <label key={value}><input name="service_type" type="radio" value={value} defaultChecked={index === 0} />{value === 'Administratif' ? 'Besoin d’aide administrative' : value}</label>)}</div></fieldset>
    <div className="form-grid">{fields.map(field => <div className="field" key={field.name}><label htmlFor={field.name}>{field.label}</label><input id={field.name} name={field.name} type={field.type} autoComplete={field.autoComplete} maxLength={field.max} minLength={field.name === 'full_name' || field.name === 'city' ? 2 : undefined} required aria-invalid={!!errors[field.name]} aria-describedby={errors[field.name] ? `${field.name}-error` : undefined} />{errors[field.name] && <p className="field-error" id={`${field.name}-error`}>{errors[field.name]}</p>}</div>)}</div>
    <div className="field"><label htmlFor="description">De quoi avez-vous besoin ?</label><textarea id="description" name="description" required minLength={10} maxLength={2000} rows={5} aria-invalid={!!errors.description} aria-describedby="description-hint description-error" placeholder="Par exemple : mon ordinateur devient très lent depuis quelques jours…" /><p id="description-hint" className="field-hint">Quelques mots suffisent. 2 000 caractères maximum. N’indiquez aucun mot de passe, code bancaire ou donnée sensible.</p><p id="description-error" className="field-error">{errors.description}</p></div>
    <div className="honeypot" aria-hidden="true"><label htmlFor="website">Votre site web (laisser vide)</label><input type="text" name="website" id="website" tabIndex={-1} autoComplete="off" /></div>
    {error && <div className="form-message" role="alert" ref={message} tabIndex={-1}>{error}</div>}
    <p className="field-hint">Tous les champs sont nécessaires pour vous répondre. Vos informations servent à traiter cette demande. <Link href="/mentions#confidentialite" className="underline">Confidentialité et vos droits</Link>.</p>
    <button className="button button-cyan submit-button" disabled={sending} aria-busy={sending}>{sending ? 'Envoi en cours…' : 'Envoyer ma demande'}<ArrowUpRight size={18} aria-hidden="true" /></button>
    <p className="field-hint">L’envoi de ce formulaire ne vous engage à aucune prestation payante.</p>
  </form>
}
