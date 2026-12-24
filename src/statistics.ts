import type { Solve } from './sessions'

export function format(ms: number) {
  if (!Number.isFinite(ms)) return '—'
  const minutes = Math.floor(ms / 60000)
  const seconds = String(Math.floor(ms / 1000) % 60)
  const fraction = String(Math.floor(ms / 10) % 100).padStart(2, '0')
  return (minutes ? minutes + ':' + seconds.padStart(2, '0') : seconds) + '.' + fraction
}

export function resultTime(solve: Solve) {
  if (solve.penalty === 'DNF') return Infinity
  return solve.ms + (solve.penalty === '+2' ? 2000 : 0)
}

export function result(solve: Solve) {
  if (solve.penalty === 'DNF') return 'DNF'
  return format(resultTime(solve)) + (solve.penalty === '+2' ? '+' : '')
}

export function averageLabel(time: number | null) {
  if (time === null) return '—'
  return time === Infinity ? 'DNF' : format(time)
}

// Input is newest first. A DNF sorts last, so only one can be trimmed.
function rolling(times: number[], size: 5 | 12) {
  let current: number | null = null
  let best: number | null = null
  for (let start = 0; start + size <= times.length; start++) {
    const window = times.slice(start, start + size).sort((a, b) => a - b)
    let sum = 0
    for (let i = 1; i < size - 1; i++) {
      sum += Math.floor(window[i] / 10)
    }
    // Use displayed hundredths for each single and round the trimmed average.
    const average = Math.round(sum / (size - 2)) * 10
    if (start === 0) current = average
    if (best === null || average < best) best = average
  }
  return { current, best }
}

export function statistics(solves: Solve[]) {
  const times = solves.map(resultTime)
  const valid = times.filter(Number.isFinite)
  return {
    completed: valid.length,
    best: valid.reduce((a, b) => Math.min(a, b), Infinity),
    mean: valid.reduce((a, b) => a + b, 0) / valid.length,
    ao5: rolling(times, 5),
    ao12: rolling(times, 12),
  }
}
