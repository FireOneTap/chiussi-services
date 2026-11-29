'use client'

import { useState } from 'react'
import Link from 'next/link'
import { LogOut, Menu, X } from 'lucide-react'
import { useAuth } from '@/lib/useAuth'

export function Header() {
  const { user, isAdmin, logout, loading, error } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)

  if (loading) {
    return null // Don't render until auth is loaded
  }

  if (!user) {
    return null // Only show header for authenticated users
  }

  return (
    <header className="bg-[#1A2E44] border-b border-white/10 text-white">
      <div className="max-w-[98%] mx-auto px-4 md:px-8 py-4">
        <div className="flex justify-between items-center">
          {/* Logo/Title */}
          <Link href="/dashboard" className="text-2xl font-black italic uppercase tracking-tighter">
            ADMIN <span className="text-[#00D4FF]">CONSOLE</span>
          </Link>

          {/* Desktop Menu */}
          <div className="hidden md:flex items-center gap-8">
            {/* User Info */}
            <div className="text-sm">
              <p className="text-gray-300">Connecté en tant que:</p>
              <p className="font-bold text-[#00D4FF]">{user.email}</p>
              {isAdmin && <p className="text-xs text-yellow-400">👑 Administrateur</p>}
            </div>

            {/* Admin Link */}
            {isAdmin && (
              <Link
                href="/users"
                className="text-sm font-bold uppercase tracking-widest text-[#00D4FF] hover:text-white transition"
              >
                Gestion Utilisateurs
              </Link>
            )}

            <Link href="/statistiques" className="text-sm font-bold text-[#00D4FF]">Statistiques</Link>

            {/* Logout Button */}
            <button
              onClick={() => logout()}
              className="flex items-center gap-2 bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg font-bold uppercase text-xs transition"
            >
              <LogOut size={16} />
              Déconnexion
            </button>
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={menuOpen ? 'Fermer le menu administrateur' : 'Ouvrir le menu administrateur'}
            aria-expanded={menuOpen}
            className="md:hidden text-white hover:text-[#00D4FF] transition"
          >
            {menuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {/* Mobile Menu */}
        {menuOpen && (
          <div className="md:hidden mt-4 pt-4 border-t border-white/10 space-y-4">
            <div className="text-sm">
              <p className="text-gray-300">Connecté en tant que:</p>
              <p className="font-bold text-[#00D4FF]">{user.email}</p>
              {isAdmin && <p className="text-xs text-yellow-400 mt-1">👑 Administrateur</p>}
            </div>

            {isAdmin && (
              <Link
                href="/users"
                className="block text-sm font-bold uppercase tracking-widest text-[#00D4FF] hover:text-white transition"
              >
                Gestion Utilisateurs
              </Link>
            )}

            <Link href="/statistiques" className="block text-sm font-bold text-[#00D4FF]">Statistiques</Link>

            <button
              onClick={() => {
                logout()
                setMenuOpen(false)
              }}
              className="w-full flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg font-bold uppercase text-xs transition"
            >
              <LogOut size={16} />
              Déconnexion
            </button>
          </div>
        )}
        {error && <p role="alert" className="text-red-200 mt-3">{error}</p>}
      </div>
    </header>
  )
}
