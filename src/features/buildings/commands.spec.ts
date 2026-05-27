import { assertDeepEqual, assertEqual } from '../../type-tests/assert'
import { World } from '../../core/world'
import { createBuilding } from './commands'
import { createGameComponentStores, type GameComponentMap } from './components'

export function runBuildingsCommandSpecs(): void {
  const world = new World<GameComponentMap>(createGameComponentStores())

  createBuilding(world, {
    definitionId: 'tower',
    anchorTile: { x: 2, y: 3 },
    footprintTiles: [
      { x: 2, y: 3 },
      { x: 3, y: 3 },
    ],
  })

  const snapshot = world.snapshot()
  assertEqual(snapshot.entities.length, 1, 'creates one building entity')
  assertDeepEqual(
    snapshot.components.building[0]?.value,
    { definitionId: 'tower' },
    'stores building definition id',
  )
  assertDeepEqual(
    snapshot.components.footprint[0]?.value,
    {
      cells: [
        { x: 2, y: 3 },
        { x: 3, y: 3 },
      ],
    },
    'stores footprint cells',
  )
}
