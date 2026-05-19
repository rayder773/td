import { createGameModule } from '../game-module'

export function createAppShellModule(root: HTMLElement): void {
  const shell = document.createElement('div')
  shell.className = 'app-shell'

  shell.append(createGameModule())
  root.append(shell)
}
