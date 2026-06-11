import { AppShell } from './AppShell'
import { Camera } from './Camera'
import { World } from './World'
import type { AppShellModel } from './AppShell'
import type { CameraModel } from './Camera'
import type { WorldConfig, WorldModel } from './World'

export type AppConfig = WorldConfig & {
  title: string
}

export type AppRuntime = {
  getViewportSize: () => { width: number; height: number }
}

export type TowerDefenceApp = {
  appShell: AppShellModel
  world: WorldModel
  camera: CameraModel
  start: () => Promise<void>
  stop: () => void
}

export function createTowerDefenceApp(
  config: Partial<AppConfig> = {},
  runtime: Partial<AppRuntime> = {},
): TowerDefenceApp {
  const world = World()
  const appShell = AppShell()
  const camera = Camera()

  const { title = 'Tower Defence', ...worldConfig } = config
  const getViewportSize = runtime.getViewportSize ?? getBrowserViewportSize

  world.setDeps({
    ...worldConfig,
    viewport: getViewportSize(),
    onGeneratedWorldObjectClick: (payload) => {
      console.log('World tile clicked', payload)
    },
  })

  camera.setDeps({
    getWorldSize: world.getWorldSize,
    getViewportSize,
    onViewportResize: world.resize,
  })

  appShell.setDeps({
    title,
    getCameraState: camera.getState,
    getCanvasNodes: () => [world.getView()],
    getWindowEvents: camera.getView,
  })

  return {
    appShell,
    world,
    camera,
    async start(): Promise<void> {
      world.start()
      camera.start()

      try {
        await appShell.start()
      } catch (error) {
        camera.stop()
        world.stop()
        throw error
      }
    },
    stop(): void {
      appShell.stop()
      camera.stop()
      world.stop()
    },
  }
}

function getBrowserViewportSize(): { width: number; height: number } {
  return {
    width: window.innerWidth,
    height: window.innerHeight,
  }
}
