import { normalizeBackendOrigin } from './backendUrl'

export const BACKEND_ORIGIN = import.meta.env.DEV
  ? ''
  : normalizeBackendOrigin(import.meta.env.VITE_CINEMA_API_BASE_URL)

export const BACKEND_API_URL = `${BACKEND_ORIGIN}/api`
export const BACKEND_CHAT_URL = import.meta.env.DEV ? '/chatbot/chat' : `${BACKEND_ORIGIN}/chat`
