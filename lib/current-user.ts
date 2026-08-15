/**
 * Usuário da sessão atual.
 * Hoje fixo em id=1; depois troca por auth (cookie/session).
 */
export const DEFAULT_USER_ID = 1

export const DEFAULT_USER = {
  id: DEFAULT_USER_ID,
  name: "Usuário padrão",
  email: null as string | null,
} as const

export async function getCurrentUserId(): Promise<number> {
  return DEFAULT_USER_ID
}
