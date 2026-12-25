import { describe, expect, it } from 'vitest'
import { parseRestEnd, secondsLeft, shouldBuzz } from './rest'

const now = 1_000_000

describe('descanso', () => {
  it('recupera un descanso que sigue corriendo', () => {
    expect(parseRestEnd(String(now + 5000), now)).toBe(now + 5000)
  })

  it('ignora lo vencido, vacío o roto', () => {
    expect(parseRestEnd(String(now), now)).toBe(null)
    expect(parseRestEnd('', now)).toBe(null)
    expect(parseRestEnd(null, now)).toBe(null)
    expect(parseRestEnd('hola', now)).toBe(null)
    expect(parseRestEnd('Infinity', now)).toBe(null)
  })

  it('redondea para arriba y no baja de cero', () => {
    expect(secondsLeft(now + 90_000, now)).toBe(90)
    expect(secondsLeft(now + 1, now)).toBe(1)
    expect(secondsLeft(now - 5000, now)).toBe(0)
  })

  it('vibra al terminar, no si se vuelve a la app mucho después', () => {
    expect(shouldBuzz(now, now - 1)).toBe(false)
    expect(shouldBuzz(now, now + 200)).toBe(true)
    expect(shouldBuzz(now, now + 60_000)).toBe(false)
  })
})
