import type { FormConfig } from '@/presentation/surfaces/form/form.types'
import {
  loginSchema,
  registerSchema,
  recoverSchema,
  recoverConfirmSchema,
  type LoginInput,
  type RegisterInput,
} from '@/domain/entities/user/user.schema'
import type { z } from 'zod'

export function buildLoginFormConfig(): FormConfig<LoginInput> {
  return {
    mode: 'create',
    title: 'Sign in',
    submitLabel: 'Sign in',
    schema: loginSchema,
    sections: [
      {
        id: 'credentials',
        fields: [
          { name: 'email', label: 'Email', type: 'email', required: true, voice: false },
          { name: 'password', label: 'Password', type: 'password', required: true, voice: false },
        ],
      },
    ],
  }
}

export function buildRegisterFormConfig(): FormConfig<RegisterInput> {
  return {
    mode: 'create',
    title: 'Create account',
    submitLabel: 'Register',
    schema: registerSchema,
    sections: [
      {
        id: 'credentials',
        fields: [
          { name: 'email', label: 'Email', type: 'email', required: true, voice: false },
          { name: 'password', label: 'Password', type: 'password', required: true, voice: false },
        ],
      },
    ],
  }
}

export function buildRecoverFormConfig(): FormConfig<z.infer<typeof recoverSchema>> {
  return {
    mode: 'create',
    title: 'Recover account',
    submitLabel: 'Send recovery',
    schema: recoverSchema,
    sections: [
      {
        id: 'email',
        fields: [{ name: 'email', label: 'Email', type: 'email', required: true, voice: false }],
      },
    ],
  }
}

export function buildRecoverConfirmFormConfig(): FormConfig<z.infer<typeof recoverConfirmSchema>> {
  return {
    mode: 'create',
    title: 'Set new password',
    submitLabel: 'Update password',
    schema: recoverConfirmSchema,
    sections: [
      {
        id: 'reset',
        fields: [
          { name: 'token', label: 'Recovery token', type: 'text', required: true, voice: false },
          { name: 'newPassword', label: 'New password', type: 'password', required: true, voice: false },
        ],
      },
    ],
  }
}
