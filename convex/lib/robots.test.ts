import { describe, expect, it } from 'vitest'
import { isAllowedByRobots } from './robots'

describe('isAllowedByRobots', () => {
  const robots = `
User-agent: *
Disallow: /checkout
Disallow: *?*q=*
Allow: /checkout/help$

User-agent: GPTBot
Disallow: /
`

  it.each([
    ['/rower-gravel-orbea-terra-h45-1x-pd48587/?v_Id=261903', true],
    ['/checkout/cart', false],
    ['/checkout/help', true],
    ['/szukaj?q=rower', false],
  ])('%s → %s', (path, allowed) => expect(isAllowedByRobots(robots, path)).toBe(allowed))

  it('uses our own group over "*" when one exists', () => {
    expect(isAllowedByRobots('User-agent: *\nDisallow: /\n\nUser-agent: WishlistBot\nAllow: /', '/p/1')).toBe(true)
  })

  it('allows everything when robots.txt is empty', () => {
    expect(isAllowedByRobots('', '/anything')).toBe(true)
  })
})
