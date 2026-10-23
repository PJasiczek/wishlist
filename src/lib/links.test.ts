import { describe, expect, it } from 'vitest'
import { toPageUrl } from './links'

describe('toPageUrl', () => {
  it.each([
    ['https://www.x-kom.pl/p/747460.html', 'https://www.x-kom.pl/p/747460.html'],
    ['x-kom.pl/p/747460.html', 'https://x-kom.pl/p/747460.html'],
  ])('%s is a link', (input, url) => expect(toPageUrl(input)).toBe(url))

  it.each(['4548736132610', 'sony wh-1000xm5', 'x-kom.pl'])('%s is not a product link', (input) =>
    expect(toPageUrl(input)).toBeUndefined(),
  )
})
