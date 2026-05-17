import './style.css'
import { createGameModule } from './game-module'

const app = document.querySelector<HTMLDivElement>('#app')

if (app === null) {
  throw new Error('App root was not found')
}

createGameModule(app)
