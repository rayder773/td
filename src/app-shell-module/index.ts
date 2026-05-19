import { createGameModule } from '../game-module'
import { createHtmlModule } from '../html-module'
import './styles.css'

export function createAppShellModule(root: HTMLElement): void {
  const shell = document.createElement('div')
  shell.className = 'app-shell'
  const gameModule = createGameModule()
  const htmlModule = createHtmlModule()

  htmlModule.eventOrchestrator.subscribe('building.selected', (payload) => {
    gameModule.eventOrchestrator.dispatch('building.selected', payload)
  })

  shell.append(gameModule.canvas, htmlModule.element)
  root.append(shell)
}
