'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { ArrowRight, AlertCircle, CheckCircle } from 'lucide-react'
import TenderAILogo from '@/components/ui/TenderAILogo'
import { extractErrorMessage } from '@/lib/api'
import { validatePassword } from '@/lib/validations/password'

interface AcceptInvitationForm {
  token: string
  first_name: string
  last_name: string
  password: string
  password_confirm: string
}

export default function AcceptInvitationPage(): JSX.Element {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get('token')

  const [form, setForm] = useState<AcceptInvitationForm>({
    token: token || '',
    first_name: '',
    last_name: '',
    password: '',
    password_confirm: '',
  })

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isLoading, setIsLoading] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [success, setSuccess] = useState(false)
  const [isLoadingEmail, setIsLoadingEmail] = useState(true)

  useEffect(() => {
    if (!token) {
      setSubmitError('Token d\'invitation manquant. Vérifiez votre lien.')
      setIsLoadingEmail(false)
      return
    }

    // Fetch the email from the token
    const fetchInvitationEmail = async () => {
      try {
        const response = await fetch(`/api/v1/auth/invite/validate?token=${token}`)
        if (!response.ok) {
          const data = await response.json()
          setSubmitError(data.detail || 'Token d\'invitation invalide ou expiré')
          setIsLoadingEmail(false)
          return
        }

        const data = await response.json()
        // Pre-fill form with email from token
        setForm(prev => ({
          ...prev,
          token: token || '',
          last_name: data.recipient_email, // Set email in the last_name field
        }))
        setIsLoadingEmail(false)
      } catch (error) {
        console.error('Error fetching invitation email:', error)
        setSubmitError('Erreur lors de la récupération de l\'invitation')
        setIsLoadingEmail(false)
      }
    }

    fetchInvitationEmail()
  }, [token])

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {}

    if (!form.first_name.trim()) {
      newErrors.first_name = 'Le prénom est requis'
    }
    if (!form.last_name.trim() || !form.last_name.includes('@')) {
      newErrors.last_name = 'Email d\'invitation invalide'
    }
    
    // Validate password using shared validation function
    if (!form.password) {
      newErrors.password = 'Le mot de passe est requis'
    } else {
      const passwordErrors = validatePassword(form.password)
      if (passwordErrors.length > 0) {
        newErrors.password = passwordErrors[0]
      }
    }
    
    if (form.password !== form.password_confirm) {
      newErrors.password_confirm = 'Les mots de passe ne correspondent pas'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
    if (errors[name]) {
      setErrors(prev => {
        const newErrors = { ...prev }
        delete newErrors[name]
        return newErrors
      })
    }
  }

  const getPasswordRequirementStatus = (password: string) => {
    return {
      minLength: password.length >= 12,
      hasUppercase: /[A-Z]/.test(password),
      hasDigit: /[0-9]/.test(password),
      hasSpecial: /[^A-Za-z0-9]/.test(password),
    }
  }

  const requirements = form.password ? getPasswordRequirementStatus(form.password) : null

  const PasswordRequirementItem = ({ met, text }: { met: boolean; text: string }) => (
    <div className="flex items-center gap-2 text-xs">
      <div
        className="w-4 h-4 rounded-full flex items-center justify-center"
        style={{
          backgroundColor: met ? '#10B981' : 'var(--color-border-tertiary, #E5E0D8)',
          color: 'white',
          fontSize: '10px',
        }}
      >
        {met ? '✓' : ''}
      </div>
      <span style={{ color: met ? '#059669' : 'var(--color-text-secondary, #6B6560)' }}>
        {text}
      </span>
    </div>
  )

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    if (!validateForm()) {
      return
    }

    setIsLoading(true)
    setSubmitError('')

    try {
      const response = await fetch('/api/v1/auth/invite/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          token: form.token,
          full_name: `${form.first_name} ${form.last_name}`,
          password: form.password,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.detail || 'Erreur lors de l\'acceptation de l\'invitation')
      }

      setSuccess(true)

      // Redirect to 2FA setup in 1 second
      setTimeout(() => {
        router.push('/register/setup-2fa')
      }, 1000)
    } catch (err) {
      const errorMsg = extractErrorMessage(err)
      setSubmitError(errorMsg || 'Une erreur est survenue lors de l\'acceptation de l\'invitation')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex">
      {/* Left Panel */}
      <div
        className="hidden lg:flex lg:w-1/2 flex-col items-center justify-center p-12"
        style={{ backgroundColor: 'var(--navy, #0F1C35)' }}
      >
        <div className="text-center max-w-md">
          <div className="mb-8">
            <TenderAILogo size="lg" theme="light" />
          </div>
          <h1
            className="text-4xl font-heading font-bold mb-4"
            style={{ color: 'white' }}
          >
            Bienvenue à bord !
          </h1>
          <p className="text-lg" style={{ color: 'rgba(255,255,255,0.8)' }}>
            Vous avez été invité à rejoindre une organisation sur TenderAI. Créez votre compte pour commencer.
          </p>
        </div>
      </div>

      {/* Right Panel - Form */}
      <div className="w-full lg:w-1/2 flex flex-col items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <h2
              className="text-3xl font-heading font-bold"
              style={{ color: 'var(--navy, #0F1C35)' }}
            >
              Accepter l'invitation
            </h2>
            <p className="text-sm" style={{ color: 'var(--color-text-secondary, #6B6560)' }}>
              Remplissez le formulaire pour créer votre compte
            </p>
          </div>

          {/* Success State */}
          {success && (
            <div
              className="mb-6 p-4 rounded-lg flex gap-3 shadow-card hover:shadow-card-hover border border-green-200 transition-all"
              style={{
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                borderLeft: '4px solid #10B981',
              }}
            >
              <CheckCircle size={20} style={{ color: '#10B981' }} />
              <div>
                <p className="font-semibold" style={{ color: '#10B981' }}>
                  Bienvenue !
                </p>
                <p className="text-sm" style={{ color: '#059669' }}>
                  Votre compte a été créé avec succès. Redirection en cours...
                </p>
              </div>
            </div>
          )}

          {/* Error State */}
          {submitError && (
            <div
              className="mb-6 p-4 rounded-lg flex gap-3 shadow-card hover:shadow-card-hover border border-red-200 transition-all"
              style={{
                backgroundColor: '#FCEAEA',
                borderLeft: '4px solid #E24B4A',
              }}
            >
              <AlertCircle size={20} style={{ color: '#E24B4A' }} />
              <div>
                <p className="font-semibold" style={{ color: '#E24B4A' }}>
                  Erreur
                </p>
                <p className="text-sm" style={{ color: '#C1393D' }}>
                  {submitError}
                </p>
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* First Name */}
            <div>
              <label
                className="block text-xs font-medium mb-2"
                style={{ color: 'var(--color-text-secondary, #6B6560)' }}
              >
                Prénom *
              </label>
              <input
                type="text"
                name="first_name"
                value={form.first_name}
                onChange={handleChange}
                placeholder="Jean"
                className="w-full rounded-lg border px-4 py-3 text-sm outline-none transition-colors focus:ring-2"
                style={{
                  borderColor: errors.first_name ? '#E24B4A' : 'var(--color-border-tertiary, #E5E0D8)',
                  color: 'var(--navy, #0F1C35)',
                }}
                disabled={isLoading || success}
              />
              {errors.first_name && (
                <p className="mt-1 text-xs font-medium" style={{ color: '#E24B4A' }}>
                  {errors.first_name}
                </p>
              )}
            </div>

            {/* Last Name / Email (readonly) */}
            <div>
              <label
                className="block text-xs font-medium mb-2"
                style={{ color: 'var(--color-text-secondary, #6B6560)' }}
              >
                Email (invitation) *
              </label>
              <input
                type="text"
                name="last_name"
                value={form.last_name}
                onChange={handleChange}
                placeholder="Dupont"
                className="w-full rounded-lg border px-4 py-3 text-sm outline-none transition-colors focus:ring-2"
                style={{
                  borderColor: errors.last_name ? '#E24B4A' : 'var(--color-border-tertiary, #E5E0D8)',
                  color: isLoadingEmail ? '#999' : 'var(--navy, #0F1C35)',
                  backgroundColor: isLoadingEmail ? '#f5f5f5' : 'white',
                }}
                disabled={isLoading || success || isLoadingEmail}
                readOnly={!isLoadingEmail && form.last_name.includes('@')}
              />
              {isLoadingEmail && (
                <p className="mt-1 text-xs" style={{ color: '#999' }}>
                  Chargement de l'email d'invitation...
                </p>
              )}
              {errors.last_name && (
                <p className="mt-1 text-xs font-medium" style={{ color: '#E24B4A' }}>
                  {errors.last_name}
                </p>
              )}
            </div>

            {/* Password */}
            <div>
              <label
                className="block text-xs font-medium mb-2"
                style={{ color: 'var(--color-text-secondary, #6B6560)' }}
              >
                Mot de passe *
              </label>
              <input
                type="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="••••••••"
                className="w-full rounded-lg border px-4 py-3 text-sm outline-none transition-colors focus:ring-2"
                style={{
                  borderColor: errors.password ? '#E24B4A' : 'var(--color-border-tertiary, #E5E0D8)',
                  color: 'var(--navy, #0F1C35)',
                }}
                disabled={isLoading || success}
              />
              
              {/* Password Requirements */}
              {form.password && (
                <div className="mt-3 p-3 rounded-lg space-y-2 shadow-card transition-all" style={{ backgroundColor: 'rgba(0,0,0,0.02)', border: '1px solid rgba(0,0,0,0.05)' }}>
                  <PasswordRequirementItem met={requirements?.minLength || false} text="12 caractères minimum" />
                  <PasswordRequirementItem met={requirements?.hasUppercase || false} text="Une majuscule" />
                  <PasswordRequirementItem met={requirements?.hasDigit || false} text="Un chiffre" />
                  <PasswordRequirementItem met={requirements?.hasSpecial || false} text="Un caractère spécial" />
                </div>
              )}
              
              {errors.password && (
                <p className="mt-1 text-xs font-medium" style={{ color: '#E24B4A' }}>
                  {errors.password}
                </p>
              )}
            </div>

            {/* Confirm Password */}
            <div>
              <label
                className="block text-xs font-medium mb-2"
                style={{ color: 'var(--color-text-secondary, #6B6560)' }}
              >
                Confirmer le mot de passe *
              </label>
              <input
                type="password"
                name="password_confirm"
                value={form.password_confirm}
                onChange={handleChange}
                placeholder="••••••••"
                className="w-full rounded-lg border px-4 py-3 text-sm outline-none transition-colors focus:ring-2"
                style={{
                  borderColor: errors.password_confirm ? '#E24B4A' : 'var(--color-border-tertiary, #E5E0D8)',
                  color: 'var(--navy, #0F1C35)',
                }}
                disabled={isLoading || success}
              />
              {errors.password_confirm && (
                <p className="mt-1 text-xs font-medium" style={{ color: '#E24B4A' }}>
                  {errors.password_confirm}
                </p>
              )}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading || success || !form.token}
              className="w-full py-3 rounded-lg font-semibold text-white transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              style={{
                backgroundColor: 'var(--navy, #0F1C35)',
              }}
            >
              {isLoading ? 'Création du compte...' : 'Créer mon compte'}
              {!isLoading && <ArrowRight size={18} />}
            </button>
          </form>

          {/* Login Link */}
          <p
            className="mt-6 text-center text-sm"
            style={{ color: 'var(--color-text-secondary, #6B6560)' }}
          >
            Vous avez déjà un compte ?{' '}
            <Link href="/login" className="font-semibold hover:underline" style={{ color: 'var(--navy, #0F1C35)' }}>
              Se connecter
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
