// Runs vitest with an uppercase drive letter. Some Windows terminals start in
// c:\..., which makes Vite load vitest twice and every suite fails.
import { spawnSync } from 'node:child_process'

const cwd = process.cwd().replace(/^[a-z]:/, (d) => d.toUpperCase())
const r = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', ...process.argv.slice(2)], {
  cwd,
  stdio: 'inherit',
})
process.exit(r.status ?? 1)
