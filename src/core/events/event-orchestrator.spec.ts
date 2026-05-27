import { assertEqual } from '../../type-tests/assert'
import { EventOrchestrator } from '../event-orchestrator'

type TestEvents = {
  foo: { value: number }
  bar: { value: string }
}

export function runEventOrchestratorSpecs(): void {
  const events = new EventOrchestrator<TestEvents>()
  const seen: string[] = []

  const unregister = events.register({
    foo: ({ value }) => {
      seen.push(`foo:${value}`)
    },
    bar: ({ value }) => {
      seen.push(`bar:${value}`)
    },
  })

  events.dispatch('foo', { value: 3 })
  events.dispatch('bar', { value: 'x' })
  unregister()
  events.dispatch('foo', { value: 9 })

  assertEqual(seen.join(','), 'foo:3,bar:x', 'registers object listeners once')
}
