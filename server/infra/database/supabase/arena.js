// The endless arena's daily tallies on Supabase (arena_days). Spread into createSupabaseStore.
// The tally is read and written back; two answers landing in the same instant could lose one count,
// which only ever costs a practice tally, never anything else.
export function createSupabaseArena(db) {
  const table = () => db.from('arena_days')
  const unwrap = ({ data, error }) => {
    if (error) throw new Error(`Supabase: ${error.message}`)
    return data
  }
  return {
    async recordArenaAnswer(userId, day, correct) {
      const row = unwrap(await table().select('right_count, answered').eq('user_id', userId).eq('day', day).maybeSingle())
      const next = { user_id: userId, day, right_count: (row?.right_count ?? 0) + (correct ? 1 : 0), answered: (row?.answered ?? 0) + 1 }
      unwrap(await table().upsert(next, { onConflict: 'user_id,day' }))
      return { day, right: next.right_count, answered: next.answered }
    },
    async listArenaDays(userId) {
      const rows = unwrap(await table().select('day, right_count, answered').eq('user_id', userId))
      return (rows ?? []).map((row) => ({ day: row.day, right: row.right_count, answered: row.answered }))
    },
  }
}
