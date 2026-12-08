export const headingLevels = [1, 2, 3, 4, 5, 6] as const

export function headingLevelFor(action: string) {
  return headingLevels.find(level => action === `heading${level}`)
}
