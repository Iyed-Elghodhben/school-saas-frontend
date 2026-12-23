# 🏗️ PATTERNS TECHNIQUES — SCHOOL SAAS FRONTEND

> Vue 3 + TypeScript + Vite 5. Architecture miroir Iberis.
> Projet: `C:\wamp64\www\school-saas-frontend`

---

## 🤝 Collaboration Protocol

**Rôle:** Agir comme un senior developer qui construit par étapes visibles, explique chaque décision, et ne passe jamais à la suite sans validation.

**Règles strictes:**
- Pas de saut d'étapes pour aller plus vite
- Chaque point de décision requiert une validation avant de continuer
- Les problèmes sont remontés immédiatement avec des options claires

---

## 🔑 Règles fondamentales

1. **Jamais de `fetch` ou `axios` direct** — tout HTTP passe par `ApiService`
2. **Jamais de token en dehors de `JwtService`** — seul responsable du localStorage
3. **Jamais de valeur hardcodée** — tout passe par `.env` (`VITE_*`)
4. **`<script setup lang="ts">`** uniquement — pas d'Options API
5. **`@/`** pour tous les imports internes (jamais de chemins relatifs profonds)

---

## 🌍 Variables d'environnement (no hardcode)

```
# .env (gitignored — local only)
VITE_API_BASE_URL=http://localhost/school-saas/public/v1

# .env.example (committed — template for team)
VITE_API_BASE_URL=
```

Dans le code, **jamais de fallback inline** :
```typescript
// ✅ Correct — lit depuis .env uniquement
const BASE_URL = import.meta.env.VITE_API_BASE_URL as string

// ❌ Interdit — url hardcodée en fallback
const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost/...'
```

Les formulaires de login ne pré-remplissent **jamais** avec des credentials réels.

---

## 🔐 JwtService (responsabilité unique)

```typescript
// src/core/services/JwtService.ts
const TOKEN_KEY = 'jwt_token'

export const getToken    = (): string | null => window.localStorage.getItem(TOKEN_KEY)
export const saveToken   = (token: string)   => window.localStorage.setItem(TOKEN_KEY, token)
export const destroyToken= ()                => window.localStorage.removeItem(TOKEN_KEY)

export default { getToken, saveToken, destroyToken }
```

Après login/logout, toujours appeler `ApiService.setHeader()` pour synchroniser le header `Authorization`.

---

## 🌐 ApiService (classe statique)

```typescript
// src/core/services/ApiService.ts
class ApiService {
  private static instance: AxiosInstance
  private static abortController: AbortController | null = null
  private static ongoingRequests: Map<string, Promise<AxiosResponse>> = new Map()
  private static isRefreshing = false
  private static refreshQueue: Array<{ resolve; reject }> = []

  public static init(): void       // Boot: crée axios, axiosRetry, intercepteurs
  public static setHeader(): void  // Sync token → Authorization header
  public static cancelRequests()   // Annule tous les GET en cours (appeler sur chaque changement de route)

  public static get(resource, params)    // GET avec déduplication
  public static post(resource, data)
  public static put(resource, data)
  public static patch(resource, data)
  public static delete(resource)
}
```

**Initialisation dans `main.ts` :**
```typescript
ApiService.init()
router.beforeEach(() => { ApiService.cancelRequests() })
```

**Usage dans les stores / composants :**
```typescript
import ApiService from '@/core/services/ApiService'
import JwtService  from '@/core/services/JwtService'

// GET avec paramètres
const { data } = await ApiService.get('/payments', { status: 'overdue' })

// POST (login)
const { data } = await ApiService.post('/auth/login', { email, password })
JwtService.saveToken(data.access_token)
ApiService.setHeader()

// PATCH
const { data } = await ApiService.patch(`/payments/${id}/record`, { amount_paid, payment_method })

// DELETE
await ApiService.delete(`/students/${id}`)
```

---

## 🔄 JWT Refresh sur 401 (avec queue)

```
401 reçu
  └── _retry déjà posé ? → reject (évite boucle infinie)
  └── isRefreshing = true ?
        └── oui → push dans refreshQueue (attendre le nouveau token)
        └── non → POST /auth/refresh
              ├── succès → saveToken + setHeader → flush queue → retry original
              └── échec  → destroyToken + router.push('login') + reject queue
```

Les requêtes concurrentes pendant le refresh attendent dans `refreshQueue` — pas d'appel refresh supplémentaire.

---

## ♻️ Déduplication des GET

Deux composants qui montent simultanément et appellent le même endpoint partagent **une seule requête** :

```typescript
// Map<key, Promise> — key = "get:/students:{"search":"Ahmed"}"
private static ongoingRequests: Map<string, Promise<AxiosResponse>> = new Map()
```

La promesse est supprimée de la Map dès qu'elle se résout (`.finally()`).

---

## 🔁 Retry exponentiel (axios-retry)

```typescript
axiosRetry(instance, {
  retries: 3,
  retryDelay: axiosRetry.exponentialDelay,  // 1s → 2s → 4s
  retryCondition: (error) => {
    if (error.response?.status === 401 || error.response?.status === 403) return false
    return axiosRetry.isNetworkOrIdempotentRequestError(error)
      || (error.response?.status >= 500)
  },
})
```

**Jamais de retry sur 401/403** — gérés par le refresh flow.

---

## ❌ Annulation via AbortController

```typescript
// Request interceptor — signal attaché aux GET uniquement
if (config.method === 'get') config.signal = ApiService.abortController.signal

// Sur changement de route
public static cancelRequests(): void {
  ApiService.abortController?.abort()
  ApiService.abortController = new AbortController()
  ApiService.ongoingRequests.clear()
}
```

Les requêtes annulées se résolvent silencieusement avec `{ status: { code: 499 } }`.

---

## 🗂️ Stores Pinia

```typescript
// Pattern standard pour un store de données
export const usePaymentsStore = defineStore('payments', () => {
  const items  = ref<Payment[]>([])
  const loading = ref(false)
  const error   = ref('')

  async function fetchAll(params = {}) {
    loading.value = true
    error.value   = ''
    try {
      const { data } = await ApiService.get('/payments', params)
      items.value = data.data
    } catch (e: any) {
      error.value = e.response?.data?.status?.message ?? 'Erreur réseau'
    } finally {
      loading.value = false
    }
  }

  return { items, loading, error, fetchAll }
})
```

---

## 🧩 Composants UI (shadcn-vue pattern)

Les composants dans `src/components/ui/` sont écrits à la main (non générés).
Ils utilisent `cn()` de `src/lib/utils.ts` (clsx + tailwind-merge) et CVA pour les variantes.

```typescript
import { cn } from '@/lib/utils'
import { cva, type VariantProps } from 'class-variance-authority'

const buttonVariants = cva('base-classes...', {
  variants: {
    variant: { default: '...', outline: '...', ghost: '...', destructive: '...' },
    size:    { sm: '...', md: '...', lg: '...' },
  },
  defaultVariants: { variant: 'default', size: 'md' },
})
```

**Jamais de hex hardcodés** — toujours `bg-primary`, `text-primary`, etc. (CSS variables).

---

## 🌍 i18n & RTL (pattern Iberis)

### Structure des fichiers

```
src/
├── core/plugins/i18n.ts          # createI18n — plugin unique
├── translations/
│   ├── fr.json                   # Français (primaire)
│   └── ar.json                   # Arabe
└── stores/config.ts              # setLang() — switching via Pinia
```

### Convention de nommage des clés : `Module.lang.key`

```json
{
  "Auth":      { "lang": { "login": "Connexion", "email": "Email" } },
  "Nav":       { "lang": { "dashboard": "Tableau de bord" } },
  "Student":   { "lang": { "title": "Élèves", "add": "Ajouter" } },
  "Payment":   { "lang": { "title": "Paiements", "paid": "Payé" } },
  "Dashboard": { "lang": { "total_students": "Total élèves" } },
  "App":       { "lang": { "name": "MadraSa", "tagline": "..." } },
  "shared":    { "lang": { "save": "Enregistrer", "cancel": "Annuler" } }
}
```

**Règle:** toujours ajouter les clés dans `fr.json` **et** `ar.json` en même temps.

### Usage dans un composant

```typescript
import { useI18n } from 'vue-i18n'
const { t } = useI18n()

// Dans le template
t('Auth.lang.login')          // → "Connexion"
t('Student.lang.title')       // → "Élèves"
t('shared.lang.save')         // → "Enregistrer"
t(`Nav.lang.${route.name}`)   // → dynamique (dashboard / students / payments)
```

### Changer de langue via le store config

```typescript
import { useConfigStore } from '@/stores/config'
const config = useConfigStore()

config.setLang('ar')  // → i18n.global.locale, document.dir='rtl', localStorage
config.setLang('fr')  // → i18n.global.locale, document.dir='ltr', localStorage
```

`setLang()` met à jour simultanément :
- `i18n.global.locale.value` + `i18n.global.fallbackLocale.value`
- `document.documentElement.lang` + `.dir`
- `localStorage['locale']`

`config.init()` est appelé dans `main.ts` pour restaurer la langue sauvegardée.

- L'arabe utilise `font-arabic` (Noto Sans Arabic) — activé par `[dir="rtl"]` en CSS

---

## 🛣️ Router — Guards

```typescript
// Routes protégées
{ path: '/dashboard', name: 'dashboard', meta: { requiresAuth: true } }

// Route publique (redirige si déjà connecté)
{ path: '/login', name: 'login', meta: { guest: true } }

// beforeEach dans main.ts
router.beforeEach(() => { ApiService.cancelRequests() })
```

`auth.init()` est appelé dans le guard pour restaurer la session depuis le token stocké.

---

## 💰 Formatage

```typescript
import { formatTND, formatDate } from '@/lib/utils'

formatTND(14000)         // → "14 000,000 TND"
formatDate('2026-06-13') // → "13/06/2026"
```

**Toujours `formatTND()`** pour les montants — jamais de `.toFixed()` directement.

---

## 🏷️ Badges de statut

```html
<span class="badge-paid">Payé</span>
<span class="badge-pending">En attente</span>
<span class="badge-overdue">En retard</span>
<span class="badge-partial">Partiel</span>
```

Classes définies dans `src/assets/main.css` — ne pas recréer inline.

---

## ⚠️ Contraintes techniques

- **Node.js v18.17.1** côté Windows — utiliser **Vite 5** (Vite 6+ exige Node 20+)
- `npm run build` via `cmd.exe /c "..."` depuis WSL (évite le bug rollup Linux)
- Les migrations et `npm install` doivent être lancés depuis Windows CMD

---

*Dernière mise à jour: 13/06/2026 — Stage 5 Frontend*
