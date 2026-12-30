import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: { passWithNoTests: true, exclude: [...configDefaults.exclude, '.scratch/**', '.claude/**'] },
})
