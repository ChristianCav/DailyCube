import assert from 'node:assert/strict'
import test from 'node:test'
import { statistics } from '../src/statistics'

function session(...seconds: (number | 'DNF')[]) {
  return seconds.map((time, i) => ({
    id: String(i), date: '', scramble: '',
    ms: time === 'DNF' ? 0 : Math.round(time * 1000),
    penalty: time === 'DNF' ? 'DNF' as const : 'OK' as const,
  }))
}

test('short sessions have no rolling average', () => {
  for (const length of [0, 1, 4]) {
    const stats = statistics(session(...Array(length).fill(10)))
    assert.deepEqual(stats.ao5, { current: null, best: null })
    assert.deepEqual(stats.ao12, { current: null, best: null })
  }
})

test('a +2 changes which time gets trimmed before rounding', () => {
  const solves = session(9, 10, 11, 12.029, 13)
  const stats = statistics([{ ...solves[0], penalty: '+2' }, ...solves.slice(1)])
  assert.equal(stats.best, 10000)
  assert.equal(stats.ao5.current, 11340)
})

test('one DNF is dropped and two invalidate only affected windows', () => {
  const stats = statistics(session('DNF', 'DNF', 10, 11, 12, 13))
  assert.equal(stats.completed, 4)
  assert.deepEqual(stats.ao5, { current: Infinity, best: 12000 })
  assert.equal(statistics(session(...Array(12).fill('DNF'))).ao12.best, Infinity)
})

test('all overlapping windows count, including an interior best', () => {
  const stats = statistics(session(50, 50, ...Array(12).fill(10), 50, 50))
  assert.deepEqual(stats.ao12, { current: 14000, best: 10000 })
  assert.deepEqual(stats.ao5, { current: 23330, best: 10000 })
  assert.equal(statistics(session('DNF', ...Array(11).fill(10))).ao12.current, 10000)
})
