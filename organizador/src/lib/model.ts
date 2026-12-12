import type { ISODate } from './dates'

export type Item = {
  id: string
  kind: 'appointment' | 'task'
  title: string
  date: ISODate | null
  time: string | null // "HH:MM"
  position: number
  done: boolean
  deleted: boolean
  updated_at: number
}

export type Habit = {
  id: string
  name: string
  position: number
  deleted: boolean
  updated_at: number
}

export type HabitCheck = {
  habit_id: string
  date: ISODate
  updated_at: number
  deleted: boolean
}
