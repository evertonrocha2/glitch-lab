// The board layout on Supabase (board_layouts): one row per account, the layout as jsonb.
// Spread into createSupabaseStore.
export function createSupabaseBoardLayouts(db) {
  const table = () => db.from('board_layouts')
  const unwrap = ({ data, error }) => {
    if (error) throw new Error(`Supabase: ${error.message}`)
    return data
  }
  return {
    async getBoardLayout(userId) {
      const row = unwrap(await table().select('layout').eq('user_id', userId).maybeSingle())
      return row?.layout ?? null
    },
    async saveBoardLayout(userId, layout) {
      unwrap(await table().upsert({ user_id: userId, layout, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }))
    },
  }
}
