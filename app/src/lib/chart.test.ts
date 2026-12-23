import { describe, expect, it } from 'vitest'
import { nearestIndex, niceTicks, scale } from './chart'

describe('scale', () => {
  it('pasa de un rango a otro, también invertido como el eje Y del SVG', () => {
    expect(scale(5, [0, 10], [0, 200])).toBe(100)
    expect(scale(10, [0, 10], [150, 10])).toBe(10)
  })

  it('un solo dato va al medio', () => {
    expect(scale(7, [7, 7], [0, 100])).toBe(50)
  })
})

describe('niceTicks', () => {
  it('marcas redondas que cubren todo el rango', () => {
    expect(niceTicks(0, 100)).toEqual([0, 50, 100])
    expect(niceTicks(31, 38)).toEqual([30, 32, 34, 36, 38])
  })

  it('decimales sin error de coma flotante', () => {
    expect(niceTicks(0.1, 0.5)).toEqual([0.1, 0.2, 0.3, 0.4, 0.5])
  })

  it('todos los valores iguales, incluso cero', () => {
    expect(niceTicks(20, 20)).toEqual([19, 19.5, 20, 20.5, 21])
    expect(niceTicks(0, 0, 1)).toEqual([0, 1])
  })

  it('respeta el salto mínimo: no hay medias series', () => {
    expect(niceTicks(0, 2, 1)).toEqual([0, 1, 2])
  })
})

describe('nearestIndex', () => {
  it('elige el dato más cercano, también fuera de los bordes', () => {
    expect(nearestIndex([10, 20, 60], 38)).toBe(1)
    expect(nearestIndex([10, 20, 60], 500)).toBe(2)
    expect(nearestIndex([10, 20, 60], -5)).toBe(0)
  })
})
