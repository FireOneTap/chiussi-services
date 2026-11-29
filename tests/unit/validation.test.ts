import { describe, it, expect } from 'vitest'
import { validateTicketForm, sanitizeInput } from '@/lib/validation'

describe('Validation Module', () => {
  describe('validateTicketForm', () => {
    it('should validate correct ticket form data', () => {
      const data = {
        full_name: 'Jean Dupont',
        email: 'jean@example.com',
        phone: '0662043891',
        city: 'La Garde-Freinet',
        description: 'Mon ordinateur ne démarre plus'
      }
      
      const errors = validateTicketForm(data)
      expect(Object.keys(errors).length).toBe(0)
    })

    it('should reject short full_name', () => {
      const data = {
        full_name: 'J',
        email: 'jean@example.com',
        phone: '0662043891',
        city: 'La Garde-Freinet',
        description: 'Mon ordinateur ne démarre plus'
      }
      
      const errors = validateTicketForm(data)
      expect(errors.full_name).toBeDefined()
    })

    it('should reject invalid email', () => {
      const data = {
        full_name: 'Jean Dupont',
        email: 'invalid-email',
        phone: '0662043891',
        city: 'La Garde-Freinet',
        description: 'Mon ordinateur ne démarre plus'
      }
      
      const errors = validateTicketForm(data)
      expect(errors.email).toBeDefined()
    })

    it('should reject invalid phone', () => {
      const data = {
        full_name: 'Jean Dupont',
        email: 'jean@example.com',
        phone: '123',
        city: 'La Garde-Freinet',
        description: 'Mon ordinateur ne démarre plus'
      }
      
      const errors = validateTicketForm(data)
      expect(errors.phone).toBeDefined()
    })

    it('should reject short description', () => {
      const data = {
        full_name: 'Jean Dupont',
        email: 'jean@example.com',
        phone: '0662043891',
        city: 'La Garde-Freinet',
        description: 'Oui'
      }
      
      const errors = validateTicketForm(data)
      expect(errors.description).toBeDefined()
    })
  })

  describe('sanitizeInput', () => {
    it('escapes markup so it remains text rather than an executable element', () => {
      const input = '<img src=x onerror="alert(1)">'
      const sanitized = sanitizeInput(input)
      expect(sanitized).not.toContain('<img')
      const element = document.createElement('div')
      element.innerHTML = sanitized
      expect(element.querySelector('img')).toBeNull()
      expect(element.textContent).toBe(input)
    })

    it('should keep text content', () => {
      const input = 'Mon texte normal'
      const sanitized = sanitizeInput(input)
      expect(sanitized).toBe('Mon texte normal')
    })

    it('escapes script markup without losing the customer text', () => {
      const input = '<script>alert("xss")</script>'
      const sanitized = sanitizeInput(input)
      const element = document.createElement('div')
      element.innerHTML = sanitized
      expect(element.querySelector('script')).toBeNull()
      expect(element.textContent).toBe(input)
    })
  })
})
