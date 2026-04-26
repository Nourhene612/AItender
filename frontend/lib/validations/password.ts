import { z } from 'zod';

// ──────────────────────────────────────────────────────────────────────────
// PASSWORD VALIDATION SCHEMA
// ──────────────────────────────────────────────────────────────────────────
// Schéma partagé pour la validation des mots de passe
// Utilisé par: Enregistrement et Acceptation d'invitation

export const passwordSchema = z
  .string()
  .min(12, '12 caractères minimum')
  .regex(/[A-Z]/, 'Une majuscule requise')
  .regex(/[0-9]/, 'Un chiffre requis')
  .regex(/[^A-Za-z0-9]/, 'Un caractère spécial requis');

export const passwordConfirmSchema = z.object({
  password: passwordSchema,
  confirmPassword: z.string(),
}).refine((d: any) => d.password === d.confirmPassword, {
  message: 'Les mots de passe ne correspondent pas',
  path: ['confirmPassword'],
});

export type PasswordData = z.infer<typeof passwordConfirmSchema>;

// Fonction pour valider un mot de passe
export function validatePassword(password: string): string[] {
  const errors: string[] = [];
  
  if (password.length < 12) {
    errors.push('12 caractères minimum');
  }
  
  if (!/[A-Z]/.test(password)) {
    errors.push('Une majuscule requise');
  }
  
  if (!/[0-9]/.test(password)) {
    errors.push('Un chiffre requis');
  }
  
  if (!/[^A-Za-z0-9]/.test(password)) {
    errors.push('Un caractère spécial requis');
  }
  
  return errors;
}
