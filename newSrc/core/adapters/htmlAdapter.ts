import { effect } from '../reactivity'
import type {
  BlockChild,
  BlockNode,
  ButtonNode,
  DomEvent,
  DomPrimitive,
  DomValue,
  HtmlNode,
  RepeatKey,
  RepeatNode,
  TextNode,
  WindowEventDescriptor,
} from '../dom'

export type DisposeHtml = () => void

type MountedNode = {
  readonly type: BlockChild['type']
  readonly first: Node
  readonly last: Node
  update(node: BlockChild): void
  dispose(): void
}

type MountedBlock = MountedNode & { readonly type: 'block' }

type EventTargetWithMaps = HTMLElement | Window

type EventDescriptor = DomEvent | WindowEventDescriptor

const structuralJobs = new Set<() => void>()
let structuralFlushPending = false

export function mountHtml(view: HtmlNode, target: HTMLElement = document.body): DisposeHtml {
  const mountedRoots: MountedBlock[] = []
  let disposeWindowEvents: DisposeHtml = () => undefined
  const previousTitle = document.title
  let appliedTitle: string | undefined
  let stopTitle: DisposeHtml | undefined
  let isDisposed = false

  const dispose = () => {
    if (isDisposed) {
      return
    }

    isDisposed = true
    stopTitle?.()
    disposeWindowEvents()

    for (const root of mountedRoots) {
      root.dispose()
    }

    if (appliedTitle !== undefined && document.title === appliedTitle) {
      document.title = previousTitle
    }
  }

  try {
    for (const root of view.roots) {
      mountedRoots.push(mountBlock(root, target, null))
    }

    disposeWindowEvents = bindEvents(window, view.windowEvents)
    stopTitle =
      view.title === undefined
        ? undefined
        : bindValue(view.title, (value) => {
            appliedTitle = toText(value)
            document.title = appliedTitle
          })
  } catch (error) {
    dispose()
    throw error
  }

  return dispose
}

function mountChild(node: BlockChild, parent: Node, before: Node | null): MountedNode {
  switch (node.type) {
    case 'block':
      return mountBlock(node, parent, before)
    case 'button':
      return mountButton(node, parent, before)
    case 'canvas':
      return mountCanvas(parent, before)
    case 'repeat':
      return mountRepeat(node, parent, before)
    case 'text':
      return mountText(node, parent, before)
  }
}

function mountBlock(node: BlockNode, parent: Node, before: Node | null): MountedBlock {
  const element = document.createElement('div')
  parent.insertBefore(element, before)

  let currentNode = node
  let children: MountedNode[] = []
  let disposeEvents: DisposeHtml = () => undefined
  let disposeWindowEvents: DisposeHtml = () => undefined
  let isDisposed = false

  const mounted: MountedBlock = {
    type: 'block',
    first: element,
    last: element,
    update(nextChild) {
      if (isDisposed || nextChild.type !== 'block' || nextChild === currentNode) {
        return
      }

      const nextNode = nextChild
      currentNode = nextNode
      disposeEvents()
      disposeWindowEvents()
      disposeEvents = bindEvents(element, nextNode.events)
      disposeWindowEvents = bindEvents(window, nextNode.windowEvents)
      children = reconcileChildren(element, children, nextNode.children)
    },
    dispose() {
      if (isDisposed) {
        return
      }

      isDisposed = true
      disposeEvents()
      disposeWindowEvents()

      for (const child of children) {
        child.dispose()
      }

      element.remove()
    },
  }

  try {
    for (const child of node.children) {
      children.push(mountChild(child, element, null))
    }

    disposeEvents = bindEvents(element, node.events)
    disposeWindowEvents = bindEvents(window, node.windowEvents)
  } catch (error) {
    mounted.dispose()
    throw error
  }

  return mounted
}

function mountText(node: TextNode, parent: Node, before: Node | null): MountedNode {
  const textNode = document.createTextNode('')
  parent.insertBefore(textNode, before)

  let currentNode = node
  let stopContent = bindValue(node.content, (value) => {
    textNode.data = toText(value)
  })
  let disposeWindowEvents = bindEvents(window, node.windowEvents)
  let isDisposed = false

  return {
    type: 'text',
    first: textNode,
    last: textNode,
    update(nextChild) {
      if (isDisposed || nextChild.type !== 'text' || nextChild === currentNode) {
        return
      }

      currentNode = nextChild
      stopContent()
      disposeWindowEvents()
      stopContent = bindValue(nextChild.content, (value) => {
        textNode.data = toText(value)
      })
      disposeWindowEvents = bindEvents(window, nextChild.windowEvents)
    },
    dispose() {
      if (isDisposed) {
        return
      }

      isDisposed = true
      stopContent()
      disposeWindowEvents()
      textNode.remove()
    },
  }
}

function mountButton(node: ButtonNode, parent: Node, before: Node | null): MountedNode {
  const element = document.createElement('button')
  parent.insertBefore(element, before)

  let currentNode = node
  let stopLabel = bindValue(node.label, (value) => {
    element.textContent = toText(value)
  })
  let disposeEvents = bindEvents(element, node.events)
  let disposeWindowEvents = bindEvents(window, node.windowEvents)
  let isDisposed = false

  return {
    type: 'button',
    first: element,
    last: element,
    update(nextChild) {
      if (isDisposed || nextChild.type !== 'button' || nextChild === currentNode) {
        return
      }

      currentNode = nextChild
      stopLabel()
      disposeEvents()
      disposeWindowEvents()
      stopLabel = bindValue(nextChild.label, (value) => {
        element.textContent = toText(value)
      })
      disposeEvents = bindEvents(element, nextChild.events)
      disposeWindowEvents = bindEvents(window, nextChild.windowEvents)
    },
    dispose() {
      if (isDisposed) {
        return
      }

      isDisposed = true
      stopLabel()
      disposeEvents()
      disposeWindowEvents()
      element.remove()
    },
  }
}

function mountCanvas(parent: Node, before: Node | null): MountedNode {
  const element = document.createElement('canvas')
  parent.insertBefore(element, before)
  let isDisposed = false

  return {
    type: 'canvas',
    first: element,
    last: element,
    update() {},
    dispose() {
      if (isDisposed) {
        return
      }

      isDisposed = true
      element.remove()
    },
  }
}

function mountRepeat<TItem>(
  node: RepeatNode<TItem>,
  parent: Node,
  before: Node | null,
): MountedNode {
  const start = document.createComment('repeat:start')
  const end = document.createComment('repeat:end')
  parent.insertBefore(start, before)
  parent.insertBefore(end, before)

  let currentNode: RepeatNode<TItem> = node
  let entries = new Map<RepeatKey, MountedBlock>()
  let disposeWindowEvents = bindEvents(window, node.windowEvents)
  let isDisposed = false
  let stopItems: DisposeHtml = () => undefined

  function bindRepeatItems(items: DomValue<readonly TItem[]>): DisposeHtml {
    return bindValue(
      items,
      (value) => {
        const snapshot = Array.from(value)
        reconcileEntries(snapshot)
      },
      scheduleStructuralJob,
    )
  }

  function reconcileEntries(items: readonly TItem[]): void {
    if (isDisposed) {
      return
    }

    const descriptions = items.map((item, index) => ({
      item,
      key: currentNode.keySelector(item, index),
      node: currentNode.renderItem(item, index),
    }))
    assertUniqueKeys(descriptions.map(({ key }) => key))

    const nextEntries = new Map<RepeatKey, MountedBlock>()

    for (const description of descriptions) {
      const mounted = entries.get(description.key)

      if (mounted === undefined) {
        nextEntries.set(description.key, mountBlock(description.node, parent, end))
      } else {
        mounted.update(description.node)
        nextEntries.set(description.key, mounted)
      }
    }

    for (const [key, mounted] of entries) {
      if (!nextEntries.has(key)) {
        mounted.dispose()
      }
    }

    let reference: Node = end

    for (const description of [...descriptions].reverse()) {
      const mounted = nextEntries.get(description.key)

      if (mounted !== undefined) {
        moveRangeBefore(parent, mounted.first, mounted.last, reference)
        reference = mounted.first
      }
    }

    entries = nextEntries
  }

  const mounted: MountedNode = {
    type: 'repeat',
    first: start,
    last: end,
    update(nextChild) {
      if (isDisposed || nextChild.type !== 'repeat' || nextChild === currentNode) {
        return
      }

      currentNode = nextChild as RepeatNode<TItem>
      stopItems()
      disposeWindowEvents()
      disposeWindowEvents = bindEvents(window, currentNode.windowEvents)
      stopItems = bindRepeatItems(currentNode.items)
    },
    dispose() {
      if (isDisposed) {
        return
      }

      isDisposed = true
      stopItems()
      disposeWindowEvents()

      for (const mounted of entries.values()) {
        mounted.dispose()
      }

      entries.clear()
      start.remove()
      end.remove()
    },
  }

  try {
    stopItems = bindRepeatItems(node.items)
  } catch (error) {
    mounted.dispose()
    throw error
  }

  return mounted
}

function reconcileChildren(
  parent: Node,
  mountedChildren: MountedNode[],
  nextChildren: BlockChild[],
): MountedNode[] {
  const nextMounted: MountedNode[] = []
  const sharedLength = Math.min(mountedChildren.length, nextChildren.length)

  for (let index = 0; index < sharedLength; index += 1) {
    const mounted = mountedChildren[index]
    const nextChild = nextChildren[index]

    if (mounted === undefined || nextChild === undefined) {
      continue
    }

    if (mounted.type === nextChild.type) {
      mounted.update(nextChild)
      nextMounted.push(mounted)
      continue
    }

    const replacement = mountChild(nextChild, parent, mounted.first)
    mounted.dispose()
    nextMounted.push(replacement)
  }

  for (let index = sharedLength; index < nextChildren.length; index += 1) {
    const child = nextChildren[index]

    if (child !== undefined) {
      nextMounted.push(mountChild(child, parent, null))
    }
  }

  for (let index = sharedLength; index < mountedChildren.length; index += 1) {
    mountedChildren[index]?.dispose()
  }

  let reference = parent.firstChild

  for (const mounted of nextMounted) {
    if (mounted.first !== reference) {
      moveRangeBefore(parent, mounted.first, mounted.last, reference)
    }

    reference = mounted.last.nextSibling
  }

  return nextMounted
}

function bindValue<T>(
  source: DomValue<T>,
  apply: (value: T) => void,
  scheduler?: (run: () => void) => void,
): DisposeHtml {
  return effect(
    () => apply(isReactiveValue(source) ? source.value : source),
    scheduler === undefined ? {} : { scheduler },
  )
}

function bindEvents(
  target: EventTargetWithMaps,
  descriptors: readonly EventDescriptor[],
): DisposeHtml {
  for (const descriptor of descriptors) {
    target.addEventListener(
      descriptor.event,
      descriptor.handler as EventListenerOrEventListenerObject,
    )
  }

  return () => {
    for (const descriptor of descriptors) {
      target.removeEventListener(
        descriptor.event,
        descriptor.handler as EventListenerOrEventListenerObject,
      )
    }
  }
}

function isReactiveValue<T>(value: DomValue<T>): value is Readonly<{ value: T }> {
  return typeof value === 'object' && value !== null && 'value' in value
}

function toText(value: DomPrimitive): string {
  return String(value)
}

function assertUniqueKeys(keys: readonly RepeatKey[]): void {
  const uniqueKeys = new Set<RepeatKey>()

  for (const key of keys) {
    if (uniqueKeys.has(key)) {
      throw new Error(`repeat() received duplicate key: ${String(key)}`)
    }

    uniqueKeys.add(key)
  }
}

function moveRangeBefore(parent: Node, first: Node, last: Node, before: Node | null): void {
  if (last.nextSibling === before) {
    return
  }

  const nodes: Node[] = []
  let current: Node | null = first

  while (current !== null) {
    nodes.push(current)

    if (current === last) {
      break
    }

    current = current.nextSibling
  }

  for (const node of nodes) {
    parent.insertBefore(node, before)
  }
}

function scheduleStructuralJob(run: () => void): void {
  structuralJobs.add(run)

  if (structuralFlushPending) {
    return
  }

  structuralFlushPending = true
  queueMicrotask(() => {
    structuralFlushPending = false
    const jobs = [...structuralJobs]
    structuralJobs.clear()

    for (const job of jobs) {
      job()
    }
  })
}
