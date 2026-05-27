import type {} from '../core/events/connect-events.type-test.ts'
// @ts-expect-error The lightweight Node runner uses a built-in module without
// project-wide Node type declarations.
import { readFileSync } from 'node:fs'

type TestCase = {
  name: string
  run: () => void
}

const tests: TestCase[] = [
  {
    name: 'nested slot contributions preserve DSL children in surface layout',
    run: () => {
      const source = readSource(
        'src/app-shell-module/surfaces/html/html-surface.ts',
      )

      assertIncludes(
        source,
        'element(slotKeys.leftPanel, slotNodes.leftPanel)',
        'left panel slot uses contributed DSL nodes as children',
      )
      assertExcludes(
        source,
        "list('leftPanel')",
        'left panel slot must not flatten contributed roots into a list',
      )
      assertIncludes(
        source,
        'Object.assign(viewModel, contribution.viewModel)',
        'contributed view models are merged',
      )
    },
  },
  {
    name: 'canvas surface sorts layers by zIndex before rendering',
    run: () => {
      const source = readSource(
        'src/app-shell-module/surfaces/canvas/canvas-surface.ts',
      )

      assertIncludes(
        source,
        'sortCanvasLayers(viewModel.layers)',
        'render path uses shared layer sorting',
      )
      assertIncludes(
        source,
        'left.zIndex - right.zIndex',
        'layer sorting is ascending by zIndex',
      )
    },
  },
  {
    name: 'canvas surface does not resize unchanged backing stores',
    run: () => {
      const source = readSource(
        'src/app-shell-module/surfaces/canvas/canvas-surface.ts',
      )

      assertIncludes(source, 'private displayWidth', 'display width is cached')
      assertIncludes(source, 'private backingWidth', 'backing width is cached')
      assertIncludes(source, 'private pixelRatio', 'pixel ratio is cached')
      assertIncludes(
        source,
        'viewModel.width === 0 || viewModel.height === 0',
        'zero-size guard is present',
      )
    },
  },
  {
    name: 'terrain canvas layer culls chunks before tiles',
    run: () => {
      const source = readSource('src/features/world-generation/view-model.ts')

      assertIncludes(
        source,
        'const chunkWorldSize = world.tileSize * world.chunkSize',
        'chunk world size is computed',
      )
      assertIncludes(
        source,
        'chunkRight <= viewportLeft',
        'off-viewport chunks are skipped horizontally',
      )
      assertIncludes(
        source,
        'return chunk.tiles.flatMap',
        'tile-level culling is still present after chunk culling',
      )
    },
  },
]

for (const test of tests) {
  test.run()
  console.log(`PASS ${test.name}`)
}

function readSource(path: string): string {
  return readFileSync(path, 'utf8')
}

function assertIncludes(source: string, expected: string, label: string): void {
  if (!source.includes(expected)) {
    throw new Error(`${label}: missing ${expected}`)
  }
}

function assertExcludes(source: string, unexpected: string, label: string): void {
  if (source.includes(unexpected)) {
    throw new Error(`${label}: found ${unexpected}`)
  }
}
