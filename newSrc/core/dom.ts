function block(...children: any[]) {
  return { type: 'block', children }
}

function text(content: string) {
  return { type: 'text', content }
}

function button(...children: any[]) {
  return { type: 'button', children }
}

function circle(radius: number, label: string) {
  return { type: 'circle', radius, label }
}

function on(event: string, handler: () => void) {
  return { type: 'event', event, handler }
}

function repeat(items: any[], renderItem: (item: any) => any) {
  return items.map(renderItem)
}

function onWindow<K extends keyof WindowEventMap>(
  event: K,
  handler: (event: WindowEventMap[K]) => void,
) {
  return { type: 'windowEvent', event, handler }
}

export { block, button, circle, on, onWindow, repeat, text }
