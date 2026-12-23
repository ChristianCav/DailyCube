import { memo } from 'react'

type Vector = [number, number, number]
const faces = 'ULFRBD'
const colors = ['#f3f6ff', '#ff913e', '#35d489', '#ff5359', '#528fff', '#ffda45']
// Sticker coordinates use +x right, +y up, +z toward the viewer.
function point(face: number, x: number, y: number): Vector {
  const positions: Vector[] = [
    [x, 1, y], [-1, -y, x], [x, -y, 1],
    [1, -y, -x], [-x, -y, -1], [x, -1, -y],
  ]
  return positions[face]
}

function rotate(vector: Vector, axis: number, direction: number) {
  const a = (axis + 1) % 3
  const b = (axis + 2) % 3
  const old = vector[a]
  vector[a] = direction * vector[b]
  vector[b] = -direction * old
}

export const Cube = memo(function Cube({ scramble }: { scramble: string }) {
  const stickers = Array.from({ length: 54 }, (_, index) => {
    const face = Math.floor(index / 9)
    return {
      color: colors[face],
      position: point(face, index % 3 - 1, Math.floor(index % 9 / 3) - 1),
      normal: point(face, 0, 0),
    }
  })
  const key = (s: typeof stickers[number]) => s.position.join() + '/' + s.normal.join()
  const slots = stickers.map(key)
  for (const move of scramble.split(/\s+/)) {
    const normal = point(faces.indexOf(move[0]), 0, 0)
    const axis = normal.findIndex(Boolean)
    const turns = move.endsWith('2') ? 2 : 1
    const direction = move.endsWith("'") ? -normal[axis] : normal[axis]
    for (const sticker of stickers) {
      if (sticker.position[axis] !== normal[axis]) continue
      for (let i = 0; i < turns; i++) {
        rotate(sticker.position, axis, direction)
        rotate(sticker.normal, axis, direction)
      }
    }
  }
  const result = new Map(stickers.map(s => [key(s), s.color]))
  return <div className="cube" role="img" aria-label="Scrambled cube with white center up and green center front">
    {Array.from(faces, (face, i) =>
      <div key={face} style={{ gridArea: face }}>
        {slots.slice(i * 9, i * 9 + 9).map(slot =>
          <i key={slot} style={{ backgroundColor: result.get(slot) }} />
        )}
      </div>
    )}
  </div>
})
