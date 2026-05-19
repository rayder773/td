import './style.css'
import { createAppShellModule } from './app-shell-module'

const app = document.querySelector<HTMLDivElement>('#app')

if (app === null) {
  throw new Error('App root was not found')
}

createAppShellModule(app)
