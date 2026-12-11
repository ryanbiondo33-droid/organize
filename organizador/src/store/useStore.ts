import { useSyncExternalStore } from 'react'
import { createStore } from './store'

export const store = createStore()

export function useStore() {
  return useSyncExternalStore(store.subscribe, store.getState)
}
