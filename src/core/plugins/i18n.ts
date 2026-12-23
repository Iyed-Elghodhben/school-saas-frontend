import { createI18n } from 'vue-i18n'
import frTranslations from '@/translations/fr.json'
import arTranslations from '@/translations/ar.json'

const messages = {
  fr: frTranslations,
  ar: arTranslations,
}

const i18n = createI18n({
  legacy: false,
  locale: 'fr',
  fallbackLocale: 'fr',
  messages,
})

export default i18n
