export const options = {
  representation: ['garden', 'dots'],
  spacing: ['usual', 'wide'],
  motion: ['full', 'reduced'],
  input: ['together', 'sequential'],
  audio: [false, true],
  theme: ['light', 'dark'],
  scan: [0, 1200, 2000, 3200],
} as const
export type Preferences = { version: 1 } & {
  [K in keyof typeof options]: (typeof options)[K][number]
}
export const defaultPreferences: Preferences = {
  version: 1,
  representation: 'garden',
  spacing: 'usual',
  motion: 'full',
  input: 'together',
  audio: false,
  theme: 'light',
  scan: 0,
}
export const keys = Object.keys(options) as (keyof typeof options)[]
export const sizeLimit = 1024
export function parsePreferences(text: string): Preferences {
  if (text.length > sizeLimit) throw Error('File is too large')
  const raw: unknown = JSON.parse(text)
  if (
    !raw ||
    typeof raw !== 'object' ||
    Array.isArray(raw) ||
    Object.keys(raw).length !== keys.length + 1 ||
    !('version' in raw) ||
    raw.version !== 1
  )
    throw Error('Expected Unmask preferences, version 1')
  const value = raw as Preferences
  for (const k of keys) {
    if (!Object.hasOwn(value, k) || !(options[k] as readonly unknown[]).includes(value[k]))
      throw Error('Unsupported setting')
  }
  return Object.fromEntries(
    ['version', ...keys].map((k) => [k, value[k as keyof Preferences]]),
  ) as Preferences
}
export function serializePreferences(p: Preferences) {
  // Even if a caller supplied extra properties, nothing else can leave this tab.
  const data = Object.fromEntries(keys.map((k) => [k, p[k]]))
  return JSON.stringify(parsePreferences(JSON.stringify({ version: 1, ...data })), null, 2)
}
export function sameSettings(a: Preferences, b: Preferences, ignoreSpacing = false) {
  return keys.every((k) => (ignoreSpacing && k === 'spacing') || a[k] === b[k])
}
export function describe(p: Preferences) {
  return [
    p.representation === 'dots' ? 'Simple dots' : 'Garden',
    p.spacing === 'wide' ? 'More space' : 'Usual spacing',
    p.input === 'sequential' ? 'One at a time' : 'Together',
    p.motion === 'reduced' ? 'Reduced motion' : 'Full motion',
    p.audio ? 'Sound on' : 'Sound off',
    p.theme === 'dark' ? 'Dark' : 'Light',
    p.scan ? 'Scan every ' + p.scan / 1000 + ' s' : 'Touch or keyboard',
  ].join(' · ')
}
