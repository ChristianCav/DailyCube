import { useMemo, useState } from 'react'
import type { Solve } from './sessions'
import { averageLabel, format, result, resultTime, type statistics } from './statistics'

function Progress({ solves }: { solves: Solve[] }) {
  const [selected, setSelected] = useState(solves.length - 1)
  const { path, points, ticks } = useMemo(() => {
    const times = solves.map(resultTime).reverse()
    const valid = times.filter(Number.isFinite)
    const min = valid.reduce((a, b) => Math.min(a, b), Infinity)
    const max = valid.reduce((a, b) => Math.max(a, b), 0)
    const low = Math.max(0, Math.min(min - 100, max - 500))
    const high = Math.max(max + 100, low + 1000)
    const ticks = valid.length ? [high, (high + low) / 2, low] : []
    const points = times.map((time, i) => ({
      x: times.length === 1 ? 50 : 100 * i / (times.length - 1),
      y: Number.isFinite(time) ? 100 * (high - time) / (high - low) : null,
    }))
    const path = points.map(({ x, y }, i) => {
      if (y === null) return ''
      const command = points[i - 1]?.y == null ? 'M' : 'L'
      return command + x + ' ' + y
    }).join(' ')
    return { path, points, ticks }
  }, [solves])
  const point = points[selected]
  const label = '#' + (selected + 1) + ' · ' + result(solves[solves.length - selected - 1])

  return <section>
    <div className="row"><h3>Solve times</h3><output>{label}</output></div>
    <div className="plot" onPointerMove={event => {
      const bounds = event.currentTarget.getBoundingClientRect()
      const fraction = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width))
      setSelected(Math.round(fraction * (points.length - 1)))
    }}>
      {ticks.map((time, i) => <div className="tick" key={i} style={{ top: i * 50 + '%' }}>
        <span>{format(time)}</span>
      </div>)}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d={path} vectorEffect="non-scaling-stroke"/>
      </svg>
      {points.map(({ x, y }, i) => <span key={i}
        className={y === null ? 'miss' : 'dot'}
        style={{ left: x + '%', top: (y ?? 50) + '%' }}>{y === null ? '×' : ''}</span>)}
      <div className="cursor" style={{ left: point.x + '%' }}/>
      <input type="range" min={1} max={solves.length} value={selected + 1}
        aria-label="Inspect solve" aria-valuetext={label}
        onChange={event => setSelected(Number(event.target.value) - 1)}/>
    </div>
    <div className="row axis"><span>#1</span>{solves.length > 1 && <span>#{solves.length}</span>}</div>
  </section>
}

export function Statistics({ solves, stats, name }: {
  solves: Solve[], stats: ReturnType<typeof statistics>, name?: string
}) {
  return <div className="details">
    <p>{name} · {stats.completed} of {solves.length} completed
      {stats.completed < solves.length && <span className="dnfs"> × {solves.length - stats.completed} DNF</span>}
    </p>
    <table>
      <thead><tr><th>Result</th><th>Current</th><th>Best</th></tr></thead>
      <tbody>
        <tr><th>Single</th><td>{solves.length ? result(solves[0]) : '—'}</td><td>{format(stats.best)}</td></tr>
        <tr><th>Ao5</th><td>{averageLabel(stats.ao5.current)}</td><td>{averageLabel(stats.ao5.best)}</td></tr>
        <tr><th>Ao12</th><td>{averageLabel(stats.ao12.current)}</td><td>{averageLabel(stats.ao12.best)}</td></tr>
      </tbody>
    </table>
    {solves.length ? <Progress solves={solves}/> : <p>Record a solve to see your progress.</p>}
    <small>Each average drops the fastest and slowest result. One DNF counts as the slowest. Two or more make the average DNF.</small>
  </div>
}
