import { test, expect, type Page } from '@playwright/test'
async function refuse(page: Page) { await page.getByRole('button',{name:'Refuser',exact:true}).click() }
async function fill(page: Page) {
 await page.getByLabel('Votre nom',{exact:true}).fill('Vérification Chiussi')
 await page.getByLabel('Téléphone',{exact:true}).fill('0600000000')
 await page.getByLabel('Adresse e-mail',{exact:true}).fill('test@example.invalid')
 await page.getByLabel('Commune',{exact:true}).fill('La Garde-Freinet')
 await page.getByLabel('De quoi avez-vous besoin ?',{exact:true}).fill('Demande de test uniquement, aucun déplacement nécessaire.')
}
test('Accueil lisible, FAQ et coordonnées accessibles',async({page})=>{
 await page.goto('/'); await refuse(page)
 await expect(page.locator('h1')).toContainText('L’informatique')
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
 await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://chiussi-services.vercel.app')
 const question=page.getByText('Vous vous déplacez dans quelle zone ?', {exact:true})
 await question.click(); await expect(page.locator('details[open]')).toContainText('La Garde-Freinet')
 const phone=page.locator('a[href="tel:+33662043891"]').first(); await expect(phone).toBeVisible()
})
test('Sans accord, les contacts ne sont pas mesurés',async({page})=>{
 const calls:string[]=[]
 await page.route('**/api/conversions',async route=>{calls.push(route.request().postData()||'');await route.fulfill({json:{success:true}})})
 await page.goto('/'); await refuse(page)
 await page.locator('[data-conversion="quote_click"][data-placement="hero"]').click()
 await expect(page).toHaveURL(/\/tickets$/); await fill(page)
 expect(calls).toEqual([])
 await page.getByRole('button',{name:'Préférences de mesure',exact:true}).click()
 await expect(page.getByRole('button',{name:'Accepter',exact:true})).toBeVisible()
})
test('Avec accord, seulement des libellés de conversion sont envoyés',async({page})=>{
 const calls:Record<string,unknown>[]=[]
 await page.route('**/api/conversions',async route=>{calls.push(route.request().postDataJSON());await route.fulfill({json:{success:true}})})
 await page.goto('/'); await page.getByRole('button',{name:'Accepter',exact:true}).click()
 await page.locator('[data-conversion="quote_click"][data-placement="hero"]').click()
 await expect.poll(()=>calls.length).toBeGreaterThan(0)
 expect(calls[0]).toEqual({event:'quote_click',placement:'hero',page:'/',consent:true})
})
test('Réessayer après une panne conserve la même clé et les données',async({page})=>{
 const requests:Record<string,unknown>[]=[]
 await page.route('**/api/tickets/create',async route=>{requests.push(route.request().postDataJSON());await route.fulfill(requests.length===1?{status:503,json:{error:'Service indisponible. Réessayez.'}}:{status:201,json:{success:true,ticketId:'test'}})})
 await page.goto('/tickets'); await refuse(page); await fill(page)
 await page.getByRole('button',{name:'Envoyer ma demande',exact:true}).click()
 await expect(page.locator('.form-message[role=alert]')).toContainText('Réessayez')
 await expect(page.getByLabel('Votre nom',{exact:true})).toHaveValue('Vérification Chiussi')
 await page.getByRole('button',{name:'Envoyer ma demande',exact:true}).click()
 await expect(page.getByRole('heading',{name:'Votre demande est bien reçue.'})).toBeVisible()
 expect(requests).toHaveLength(2); expect(requests[0].idempotency_key).toBe(requests[1].idempotency_key)
})
test('Validation du navigateur avant toute transmission',async({page})=>{
 let sent=false
 await page.route('**/api/tickets/create',async route=>{sent=true;await route.fulfill({json:{success:true}})})
 await page.goto('/tickets'); await refuse(page); await fill(page)
 await page.getByLabel('Adresse e-mail',{exact:true}).fill('adresse-invalide')
 await page.getByRole('button',{name:'Envoyer ma demande',exact:true}).click()
 expect(await page.getByLabel('Adresse e-mail',{exact:true}).evaluate((el:HTMLInputElement)=>el.validity.typeMismatch)).toBe(true)
 expect(sent).toBe(false)
})
test('Administration anonyme refusée et origine externe bloquée',async({page,request})=>{
 await page.goto('/dashboard'); await expect(page).toHaveURL(/\/login$/)
 expect((await request.get('/api/admin/tickets')).status()).toBe(401)
 expect((await request.get('/api/conversions')).status()).toBe(401)
 expect((await request.post('/api/tickets/create',{headers:{Origin:'https://external.example'},data:{}})).status()).toBe(403)
 expect((await request.get('/api/debug/hostname')).status()).toBe(404)
})
test('Pages publiques et fichiers de référencement disponibles',async({request})=>{
 for(const path of ['/tarifs','/zones-intervention','/services/depannage-informatique','/services/wifi-installation','/services/accompagnement-numerique','/services/informatique-professionnels','/mentions','/robots.txt','/sitemap.xml','/opengraph-image','/icon.svg']) expect((await request.get(path)).status(),path).toBe(200)
 const robots=await(await request.get('/robots.txt')).text(); expect(robots).not.toContain('Disallow: /_next/')
 const sitemap=await(await request.get('/sitemap.xml')).text(); expect(sitemap).toContain('/services/depannage-informatique');expect(sitemap).not.toContain('/dashboard')
})
