import { LocalDataSource } from './local'
import type { DataSource } from './source'

/** Hier wird später die Supabase-Umsetzung eingesetzt. */
export const dataSource: DataSource = new LocalDataSource()

export type { DataSource } from './source'
