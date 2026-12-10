import { useSyncExternalStore } from 'react'
export type Step = 'task' | 'quiz' | 'message' | 'live' | 'material' | 'nexa'
export type State = { step: Step; phase: number; cycle: number; reduced: boolean; playing: boolean }
let state: State = { step: 'task', phase: 0, cycle: 0, reduced: false, playing: false }
const listeners = new Set<() => void>()
export const snapshot = () => state
export const update = (next: State) => { state = next; listeners.forEach(fn => fn()) }
export const useDemo = () => useSyncExternalStore(fn => { listeners.add(fn); return () => { listeners.delete(fn) } }, snapshot)
export const noop = () => {}
