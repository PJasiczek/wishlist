import { describe, expect, it } from 'vitest'
import { groupTracked } from './shopLinks'
import type { Id } from '../_generated/dataModel'

const lamp = 'p1' as Id<'products'>
const bike = 'p2' as Id<'products'>

describe('groupTracked', () => {
  it('counts a product once, with its cheapest offer at the shop', () => {
    expect(groupTracked([
      { productId: lamp, name: 'Lamp', pln: 9000, lowestHere: false },
      { productId: bike, name: 'Bike', lowestHere: false },
      { productId: lamp, name: 'Lamp', pln: 8000, lowestHere: true },
    ])).toEqual([
      { productId: bike, name: 'Bike', lowestHere: false },
      { productId: lamp, name: 'Lamp', pln: 8000, lowestHere: true },
    ])
  })
})
