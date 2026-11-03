import { copyFileSync } from 'node:fs'

// CLAUDE.md is the source of truth for both agents' instructions.
copyFileSync(
  new URL('../CLAUDE.md', import.meta.url),
  new URL('../AGENTS.md', import.meta.url),
)
