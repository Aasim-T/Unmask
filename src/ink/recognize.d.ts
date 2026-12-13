export type Style = 'letters' | 'capitals' | 'numbers' | 'small'
export type Sample = { cells: Float32Array; ratio: number }
export type Example = { value: string; mode: Style; sample: Sample }
export type Suggestion = {
  value: string
  options: string[]
  alternatives: string[][]
  uncertain: boolean
}
export type Result = { sample: Sample; words: Suggestion[]; personal: string[]; joined: boolean }
export function recognize(image: ImageData, mode?: Style, memory?: Example[]): Result
export function distance(a: Sample, b: Sample): number
