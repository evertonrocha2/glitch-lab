// The board layout in the local JSON file: one document per account. Spread into createLocalStore.
export function createLocalBoardLayouts({ load, save }) {
  // Files saved before custom columns existed don't have the map yet.
  const layoutsOf = (data) => (data.boardLayouts ??= {})
  return {
    // The saved layout, or null when the student never changed the board.
    async getBoardLayout(userId) {
      const saved = layoutsOf(await load())[userId]
      return saved ? structuredClone(saved) : null
    },
    async saveBoardLayout(userId, layout) {
      const data = await load()
      layoutsOf(data)[userId] = structuredClone(layout)
      await save()
    },
  }
}
