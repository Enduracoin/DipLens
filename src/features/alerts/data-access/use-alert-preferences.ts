import { useStore } from '@nanostores/react'
import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'
import { normalizeAlertPreferences, type AlertPreferences } from './alert-preferences'
const key = 'alert-preferences-v1'
const initial = (() => {
  try {
    const storage = createMMKV({ id: 'diplens-alert-preferences' })
    const raw = storage.getString(key)
    return { storage, value: normalizeAlertPreferences(raw ? JSON.parse(raw) : null), error: false }
  } catch { return { storage: null, value: normalizeAlertPreferences(null), error: true } }
})()
const preferences = atom(initial.value)
const storageError = atom(initial.error)
function setPreferences(value: AlertPreferences) {
  const next = normalizeAlertPreferences(value)
  try {
    if (!initial.storage) throw Error('Preferences storage unavailable')
    initial.storage.set(key, JSON.stringify(next))
    storageError.set(false)
  } catch { storageError.set(true) }
  preferences.set(next)
}
export function useAlertPreferences() {
  return { preferences: useStore(preferences), storageError: useStore(storageError), setPreferences }
}
