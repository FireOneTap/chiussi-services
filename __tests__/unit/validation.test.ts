import { describe, it, expect } from 'vitest'
import { validateTicketForm, sanitizeInput, formatPhoneNumber } from '../../lib/validation'

describe('Validation Functions', () => {
  // ===== FULL NAME VALIDATION =====
  describe('validateTicketForm - full_name', () => {
    it('should reject empty full_name', () => {
      const result = validateTicketForm({
        full_name: '',
        email: 'test@example.com',
        phone: '0612345678',
        city: 'Paris',
        description: 'Test description'
      })
      expect(result.full_name).toBeDefined()
    })

    it('should reject full_name with less than 2 characters', () => {
      const result = validateTicketForm({
        full_name: 'A',
        email: 'test@example.com',
        phone: '0612345678',
        city: 'Paris',
        description: 'Test description'
      })
      expect(result.full_name).toBeDefined()
    })

    it('should reject full_name longer than 100 characters', () => {
      const longName = 'A'.repeat(101)
      const result = validateTicketForm({
        full_name: longName,
        email: 'test@example.com',
        phone: '0612345678',
        city: 'Paris',
        description: 'Test description'
      })
      expect(result.full_name).toBeDefined()
    })

    it('should accept valid full_name', () => {
      const result = validateTicketForm({
        full_name: 'Jean Dupont',
        email: 'test@example.com',
        phone: '0612345678',
        city: 'Paris',
        description: 'Test description'
      })
      expect(result.full_name).toBeUndefined()
    })
  })

  // ===== EMAIL VALIDATION =====
  describe('validateTicketForm - email', () => {
    it('should reject empty email', () => {
      const result = validateTicketForm({
        full_name: 'Jean Dupont',
        email: '',
        phone: '0612345678',
        city: 'Paris',
        description: 'Test description'
      })
      expect(result.email).toBeDefined()
    })

    it('should reject invalid email format', () => {
      const invalidEmails = [
        'invalid',
        'invalid@',
        '@example.com',
        'invalid@.com',
        'invalid @example.com',
      ]

      invalidEmails.forEach(email => {
        const result = validateTicketForm({
          full_name: 'Jean Dupont',
          email,
          phone: '0612345678',
          city: 'Paris',
          description: 'Test description'
        })
        expect(result.email).toBeDefined()
      })
    })

    it('should accept valid email', () => {
      const result = validateTicketForm({
        full_name: 'Jean Dupont',
        email: 'jean@example.com',
        phone: '0612345678',
        city: 'Paris',
        description: 'Test description'
      })
      expect(result.email).toBeUndefined()
    })
  })

  // ===== PHONE VALIDATION =====
  describe('validateTicketForm - phone', () => {
    it('should reject empty phone', () => {
      const result = validateTicketForm({
        full_name: 'Jean Dupont',
        email: 'test@example.com',
        phone: '',
        city: 'Paris',
        description: 'Test description'
      })
      expect(result.phone).toBeDefined()
    })

    it('should reject invalid phone format', () => {
      const invalidPhones = [
        '123',                  // too short
        '001234567890',         // invalid prefix
        '06-1234567',           // missing digits
        '06 12 34 56',          // incomplete (8 digits instead of 10)
      ]

      invalidPhones.forEach(phone => {
        const result = validateTicketForm({
          full_name: 'Jean Dupont',
          email: 'test@example.com',
          phone,
          city: 'Paris',
          description: 'Test description'
        })
        expect(result.phone).toBeDefined()
      })
    })

    it('should accept valid French phone numbers', () => {
      const validPhones = [
        '0612345678',
        '0712345678',
        '0912345678',
        '+33612345678',
      ]

      validPhones.forEach(phone => {
        const result = validateTicketForm({
          full_name: 'Jean Dupont',
          email: 'test@example.com',
          phone,
          city: 'Paris',
          description: 'Test description'
        })
        expect(result.phone).toBeUndefined()
      })
    })
  })

  // ===== CITY VALIDATION =====
  describe('validateTicketForm - city', () => {
    it('should reject empty city', () => {
      const result = validateTicketForm({
        full_name: 'Jean Dupont',
        email: 'test@example.com',
        phone: '0612345678',
        city: '',
        description: 'Test description'
      })
      expect(result.city).toBeDefined()
    })

    it('should reject city shorter than 2 characters', () => {
      const result = validateTicketForm({
        full_name: 'Jean Dupont',
        email: 'test@example.com',
        phone: '0612345678',
        city: 'A',
        description: 'Test description'
      })
      expect(result.city).toBeDefined()
    })

    it('should accept valid city', () => {
      const result = validateTicketForm({
        full_name: 'Jean Dupont',
        email: 'test@example.com',
        phone: '0612345678',
        city: 'Paris',
        description: 'Test description'
      })
      expect(result.city).toBeUndefined()
    })
  })

  // ===== DESCRIPTION VALIDATION =====
  describe('validateTicketForm - description', () => {
    it('should reject empty description', () => {
      const result = validateTicketForm({
        full_name: 'Jean Dupont',
        email: 'test@example.com',
        phone: '0612345678',
        city: 'Paris',
        description: ''
      })
      expect(result.description).toBeDefined()
    })

    it('should reject description shorter than 10 characters', () => {
      const result = validateTicketForm({
        full_name: 'Jean Dupont',
        email: 'test@example.com',
        phone: '0612345678',
        city: 'Paris',
        description: 'too short'
      })
      expect(result.description).toBeDefined()
    })

    it('should reject description longer than 2000 characters', () => {
      const longDesc = 'A'.repeat(2001)
      const result = validateTicketForm({
        full_name: 'Jean Dupont',
        email: 'test@example.com',
        phone: '0612345678',
        city: 'Paris',
        description: longDesc
      })
      expect(result.description).toBeDefined()
    })

    it('should accept valid description', () => {
      const result = validateTicketForm({
        full_name: 'Jean Dupont',
        email: 'test@example.com',
        phone: '0612345678',
        city: 'Paris',
        description: 'This is a valid description'
      })
      expect(result.description).toBeUndefined()
    })
  })

  // ===== COMPLETE FORM VALIDATION =====
  describe('validateTicketForm - complete validation', () => {
    it('should accept fully valid form', () => {
      const result = validateTicketForm({
        full_name: 'Jean Dupont',
        email: 'jean@example.com',
        phone: '0612345678',
        city: 'La Garde-Freinet',
        description: 'Mon ordinateur est trop lent depuis quelques jours'
      })
      expect(Object.keys(result).length).toBe(0)
    })

    it('should return multiple errors for invalid form', () => {
      const result = validateTicketForm({
        full_name: 'A',
        email: 'invalid',
        phone: '123',
        city: 'P',
        description: 'short'
      })
      expect(Object.keys(result).length).toBeGreaterThan(3)
    })
  })

  // ===== SANITIZE INPUT =====
  describe('sanitizeInput', () => {
    it('should remove HTML tags', () => {
      const dirty = '<img src=x onerror="alert(1)">'
      const clean = sanitizeInput(dirty)
      expect(clean).not.toContain('<')
      expect(clean).not.toContain('>')
    })

    it('should trim whitespace', () => {
      const result = sanitizeInput('  test  ')
      expect(result).toBe('test')
    })

    it('should limit length to 500 characters', () => {
      const long = 'A'.repeat(600)
      const result = sanitizeInput(long)
      expect(result.length).toBeLessThanOrEqual(500)
    })

    it('should preserve normal text', () => {
      const normal = 'Mon ordinateur ne marche plus'
      const result = sanitizeInput(normal)
      expect(result).toBe(normal)
    })
  })

  // ===== FORMAT PHONE NUMBER =====
  describe('formatPhoneNumber', () => {
    it('should format French phone number correctly', () => {
      const result = formatPhoneNumber('0612345678')
      expect(result).toBe('06 123 456 78')
    })

    it('should return original if not 10 digits', () => {
      const invalid = '061234'
      const result = formatPhoneNumber(invalid)
      expect(result).toBe(invalid)
    })

    it('should handle phone with spaces', () => {
      const result = formatPhoneNumber('06 12 34 56 78')
      expect(result).toBe('06 123 456 78')
    })
  })
})
