const TOKEN_KEY = 'jwt_token'

const isValid = (token: string | null): boolean =>
  typeof token === 'string' && token.startsWith('eyJ')

export const getToken = (): string | null => {
  const token = window.localStorage.getItem(TOKEN_KEY)
  if (!isValid(token)) {
    if (token !== null) window.localStorage.removeItem(TOKEN_KEY)
    return null
  }
  return token
}

export const saveToken = (token: string): void => {
  window.localStorage.setItem(TOKEN_KEY, token)
}

export const destroyToken = (): void => {
  window.localStorage.removeItem(TOKEN_KEY)
}

export default { getToken, saveToken, destroyToken }
