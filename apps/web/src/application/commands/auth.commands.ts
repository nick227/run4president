import {
  useLogin,
  useRegister,
  useLogout,
  useRequestAccountRecovery,
  useConfirmAccountRecovery,
} from '@project/sdk'

export function useLoginCommand() {
  return useLogin()
}

export function useRegisterCommand() {
  return useRegister()
}

export function useLogoutCommand() {
  return useLogout()
}

export function useRequestRecoveryCommand() {
  return useRequestAccountRecovery()
}

export function useConfirmRecoveryCommand() {
  return useConfirmAccountRecovery()
}
