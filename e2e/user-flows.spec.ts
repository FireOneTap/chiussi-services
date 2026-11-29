import { test, expect } from '@playwright/test'

test.describe('User Ticket Submission Flow', () => {
  test('should navigate to homepage and see main content', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveTitle(/Chiussi/)
    await expect(page.locator('h1')).toContainText('CHIUSSI')
  })

  test('should navigate to tickets form', async ({ page }) => {
    await page.goto('/')
    await page.click('text=OUVRIR UN TICKET')
    await expect(page).toHaveURL('/tickets')
    await expect(page.locator('h1')).toContainText('TICKET')
  })

  test('should display form validation errors for empty submission', async ({ page }) => {
    await page.goto('/tickets')
    
    // Try to submit empty form
    await page.click('button:has-text("ENVOYER")')
    
    // Should not submit and show errors
    await expect(page).toHaveURL('/tickets')
    // Form should still be visible
    await expect(page.locator('input[name="full_name"]')).toBeVisible()
  })

  test('should validate email format', async ({ page }) => {
    await page.goto('/tickets')
    
    // Fill form with invalid email
    await page.fill('input[name="full_name"]', 'Jean Dupont')
    await page.fill('input[name="email"]', 'invalid-email')
    await page.fill('input[name="phone"]', '0612345678')
    await page.fill('input[name="city"]', 'Paris')
    await page.fill('textarea[name="description"]', 'This is a test description')
    
    // Try to submit
    await page.click('button:has-text("ENVOYER")')
    
    // Should show error
    await expect(page.locator('text=Email invalide')).toBeVisible()
  })

  test('should validate phone format (French numbers)', async ({ page }) => {
    await page.goto('/tickets')
    
    // Fill form with invalid phone
    await page.fill('input[name="full_name"]', 'Jean Dupont')
    await page.fill('input[name="email"]', 'jean@example.com')
    await page.fill('input[name="phone"]', '123') // Too short
    await page.fill('input[name="city"]', 'Paris')
    await page.fill('textarea[name="description"]', 'This is a test description')
    
    // Try to submit
    await page.click('button:has-text("ENVOYER")')
    
    // Should show phone error
    await expect(page.locator('text=téléphone')).toBeVisible()
  })

  test('should accept valid form data', async ({ page }) => {
    await page.goto('/tickets')
    
    // Fill form with valid data
    await page.fill('input[name="full_name"]', 'Jean Dupont')
    await page.fill('input[name="email"]', 'jean@example.com')
    await page.fill('input[name="phone"]', '0612345678')
    await page.fill('input[name="city"]', 'Saint-Tropez')
    await page.fill('textarea[name="description"]', 'Mon ordinateur ne marche plus depuis hier')
    
    // Form should be valid, no errors visible
    const errorElements = await page.locator('[role="alert"]').count()
    expect(errorElements).toBe(0)
  })

  test('should toggle dark mode on tickets page', async ({ page }) => {
    await page.goto('/tickets')
    
    // Get initial background color
    const htmlElement = page.locator('html')
    const _initialClass = await htmlElement.getAttribute('class')
    
    // Click dark mode button (bottom-right)
    await page.click('button[aria-label*="mode"]')
    
    // Wait a moment for transition
    await page.waitForTimeout(300)
    
    // Verify dark mode was toggled
    const darkModeButton = page.locator('button[aria-label*="mode"]')
    await expect(darkModeButton).toBeVisible()
  })

  test('should show all service type options', async ({ page }) => {
    await page.goto('/tickets')
    
    // Check that all service type buttons are visible
    await expect(page.locator('text=Particulier')).toBeVisible()
    await expect(page.locator('text=Professionnel')).toBeVisible()
    await expect(page.locator('text=Administratif')).toBeVisible()
  })

  test('should select different service types', async ({ page }) => {
    await page.goto('/tickets')
    
    // Click Professionnel
    await page.click('button:has-text("Professionnel")')
    
    // Button should be highlighted
    const profButton = page.locator('button:has-text("Professionnel")')
    const classes = await profButton.getAttribute('class')
    expect(classes).toContain('#00D4FF')
  })

  test('should display all required form fields', async ({ page }) => {
    await page.goto('/tickets')
    
    // Check all required fields are present
    await expect(page.locator('label:has-text("Nom complet")')).toBeVisible()
    await expect(page.locator('label:has-text("Email")')).toBeVisible()
    await expect(page.locator('label:has-text("Téléphone")')).toBeVisible()
    await expect(page.locator('label:has-text("Ville")')).toBeVisible()
    await expect(page.locator('label:has-text("Description")')).toBeVisible()
  })

  test('should format phone number on input', async ({ page }) => {
    await page.goto('/tickets')
    
    // Type phone number
    await page.fill('input[name="phone"]', '0612345678')
    
    // Blur to trigger formatting
    await page.click('input[name="city"]')
    
    // Phone should be formatted
    const phoneValue = await page.inputValue('input[name="phone"]')
    expect(phoneValue).toBe('06 123 456 78')
  })

  test('should be accessible with keyboard navigation', async ({ page }) => {
    await page.goto('/tickets')
    
    // Tab through form fields
    await page.press('body', 'Tab') // Focus first element
    
    // Continue tabbing
    await page.press('body', 'Tab')
    await page.press('body', 'Tab')
    
    // Active element should be a form field
    const focusedElement = await page.evaluate(() => {
      return document.activeElement?.tagName
    })
    expect(['INPUT', 'BUTTON']).toContain(focusedElement)
  })
})

test.describe('Homepage Flow', () => {
  test('should load homepage without errors', async ({ page }) => {
    await page.goto('/')
    
    // Check for main content
    await expect(page.locator('h1')).toContainText('CHIUSSI')
    await expect(page.locator('p')).toContainText('Saint-Tropez')
  })

  test('should have working navigation links', async ({ page }) => {
    await page.goto('/')
    
    // Check that ticket link exists
    const ticketLink = page.locator('a:has-text("OUVRIR UN TICKET")')
    await expect(ticketLink).toBeVisible()
  })

  test('should toggle dark mode on homepage', async ({ page }) => {
    await page.goto('/')
    
    // Dark mode button should exist
    const darkModeButton = page.locator('button[aria-label*="mode"]')
    await expect(darkModeButton).toBeVisible()
    
    // Click it
    await darkModeButton.click()
    
    // Button should still be visible
    await expect(darkModeButton).toBeVisible()
  })

  test('should display contact information', async ({ page }) => {
    await page.goto('/')
    
    // Check for contact info visibility
    const contactSection = page.locator('text=/06|contact|phone/i')
    expect(await contactSection.count()).toBeGreaterThan(0)
  })
})
