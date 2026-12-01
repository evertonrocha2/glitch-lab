// The endless arena's daily tallies in the local JSON file. Spread into createLocalStore.
export function createLocalArena({ load, save }) {
  const daysOf = (data) => (data.arenaDays ??= [])
  const copy = ({ day, right, answered }) => ({ day, right, answered })
  return {
    // One more answer on `day`: returns that day's { day, right, answered }.
    async recordArenaAnswer(userId, day, correct) {
      const data = await load()
      let row = daysOf(data).find((item) => item.userId === userId && item.day === day)
      if (!row) {
        row = { userId, day, right: 0, answered: 0 }
        daysOf(data).push(row)
      }
      row.answered += 1
      if (correct) row.right += 1
      await save()
      return copy(row)
    },
    async listArenaDays(userId) {
      return daysOf(await load())
        .filter((item) => item.userId === userId)
        .map(copy)
    },
  }
}
