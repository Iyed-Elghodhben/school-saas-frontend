import { defineStore } from 'pinia'
import { ref } from 'vue'
import i18n from '@/core/plugins/i18n'

export const useConfigStore = defineStore('config', () => {
  const lang = ref<string>(localStorage.getItem('locale') ?? 'fr')

  function setLang(newLang: string) {
    lang.value = newLang
    i18n.global.locale.value = newLang as 'fr' | 'ar'
    i18n.global.fallbackLocale.value = newLang as 'fr' | 'ar'
    localStorage.setItem('locale', newLang)
    document.documentElement.lang = newLang
    document.documentElement.dir = newLang === 'ar' ? 'rtl' : 'ltr'
  }

  function init() {
    setLang(lang.value)
  }

  return { lang, setLang, init }
})
