import { effect } from '../reactivity'
import { mountCanvasAdapter } from './canvasAdapter'
import type {
  BlockChild,
  BlockNode,
  ButtonNode,
  CanvasMountNode,
  DomEvent,
  DomEventMap,
  DomPrimitive,
  DomValue,
  HtmlNode,
  ReactiveSource,
  RepeatKey,
  RepeatNode,
  TextNode,
  WindowEventDescriptor,
  WindowEventMap,
} from '../dom'
import type { MountedCanvas } from './canvasAdapter'

export type DisposeHtml = () => void

type MountedNode = {
  readonly type: BlockChild['type']
  readonly first: Node
  readonly last: Node
  update(node: BlockChild): Promise<void>
  dispose(): void
}

type MountedBlock = MountedNode & { readonly type: 'block' }

type EventTargetWithMaps = HTMLElement | Window

type EventDescriptor = DomEvent | WindowEventDescriptor

const structuralJobs = new Set<() => void | Promise<void>>()
let structuralFlushPending = false

export async function mountHtml(
  source: ReactiveSource<HtmlNode>,
  target: HTMLElement = document.body,
): Promise<DisposeHtml> {
  const start = document.createComment('html:start')
  const end = document.createComment('html:end')
  target.append(start, end)
  const mountedRoots: MountedBlock[] = []
  let disposeWindowEvents: DisposeHtml = () => undefined
  const previousTitle = document.title
  let appliedTitle: string | undefined
  let stopTitle: DisposeHtml = () => undefined
  let stopView: DisposeHtml = () => undefined
  let isDisposed = false
  let currentView = resolveSource(source)
  let pendingView = currentView

  const bindCurrentTitle = (titleSource: DomValue<DomPrimitive> | undefined): DisposeHtml => {
    if (titleSource === undefined) {
      if (appliedTitle !== undefined && document.title === appliedTitle) {
        document.title = previousTitle
      }

      appliedTitle = undefined
      return () => undefined
    }

    return bindValue(titleSource, (value) => {
      appliedTitle = toText(value)
      document.title = appliedTitle
    })
  }

  const dispose = () => {
    if (isDisposed) {
      return
    }

    isDisposed = true
    stopView()
    stopTitle()
    disposeWindowEvents()

    for (const root of mountedRoots) {
      root.dispose()
    }

    start.remove()
    end.remove()

    if (appliedTitle !== undefined && document.title === appliedTitle) {
      document.title = previousTitle
    }
  }

  const updateView = async (): Promise<void> => {
    if (isDisposed || pendingView === currentView) {
      return
    }

    currentView = pendingView
    stopTitle()
    disposeWindowEvents()
    stopTitle = bindCurrentTitle(currentView.title)
    disposeWindowEvents = bindEvents(window, currentView.windowEvents)
    const nextRoots = await reconcileRoots(target, mountedRoots, currentView.roots, end)

    mountedRoots.splice(0, mountedRoots.length, ...nextRoots)
  }

  try {
    for (const root of currentView.roots) {
      mountedRoots.push(await mountBlock(root, target, end))
    }

    disposeWindowEvents = bindEvents(window, currentView.windowEvents)
    stopTitle = bindCurrentTitle(currentView.title)
    let isInitialRun = true
    stopView = effect(() => {
      pendingView = resolveSource(source)

      if (isInitialRun) {
        isInitialRun = false
        return
      }

      scheduleStructuralJob(updateView)
    })
  } catch (error) {
    dispose()
    throw error
  }

  return dispose
}

async function reconcileRoots(
  parent: Node,
  mountedRoots: MountedBlock[],
  nextRoots: BlockNode[],
  end: Node,
): Promise<MountedBlock[]> {
  const nextMounted: MountedBlock[] = []
  const sharedLength = Math.min(mountedRoots.length, nextRoots.length)

  for (let index = 0; index < sharedLength; index += 1) {
    const mounted = mountedRoots[index]
    const nextRoot = nextRoots[index]

    if (mounted === undefined || nextRoot === undefined) {
      continue
    }

    await mounted.update(nextRoot)
    nextMounted.push(mounted)
  }

  for (let index = sharedLength; index < nextRoots.length; index += 1) {
    const root = nextRoots[index]

    if (root !== undefined) {
      nextMounted.push(await mountBlock(root, parent, end))
    }
  }

  for (let index = sharedLength; index < mountedRoots.length; index += 1) {
    mountedRoots[index]?.dispose()
  }

  let reference = end

  for (const mounted of [...nextMounted].reverse()) {
    moveRangeBefore(parent, mounted.first, mounted.last, reference)
    reference = mounted.first
  }

  return nextMounted
}

async function mountChild(
  node: BlockChild,
  parent: Node,
  before: Node | null,
): Promise<MountedNode> {
  switch (node.type) {
    case 'block':
      return mountBlock(node, parent, before)
    case 'button':
      return mountButton(node, parent, before)
    case 'canvasMount':
      return mountCanvas(node, parent, before)
    case 'repeat':
      return mountRepeat(node, parent, before)
    case 'text':
      return mountText(node, parent, before)
  }
}

async function mountBlock(
  node: BlockNode,
  parent: Node,
  before: Node | null,
): Promise<MountedBlock> {
  const element = document.createElement('div')
  parent.insertBefore(element, before)

  let currentNode = node
  let children: MountedNode[] = []
  let stopClassName: DisposeHtml = () => undefined
  let disposeEvents: DisposeHtml = () => undefined
  let disposeWindowEvents: DisposeHtml = () => undefined
  let isDisposed = false

  const mounted: MountedBlock = {
    type: 'block',
    first: element,
    last: element,
    async update(nextChild) {
      if (isDisposed || nextChild.type !== 'block' || nextChild === currentNode) {
        return
      }

      const nextNode = nextChild
      currentNode = nextNode
      stopClassName()
      disposeEvents()
      disposeWindowEvents()
      stopClassName = bindClassName(element, nextNode.className)
      disposeEvents = bindEvents(element, nextNode.events)
      disposeWindowEvents = bindEvents(window, nextNode.windowEvents)
      children = await reconcileChildren(element, children, nextNode.children)
    },
    dispose() {
      if (isDisposed) {
        return
      }

      isDisposed = true
      stopClassName()
      disposeEvents()
      disposeWindowEvents()

      for (const child of children) {
        child.dispose()
      }

      element.remove()
    },
  }

  try {
    stopClassName = bindClassName(element, node.className)

    for (const child of node.children) {
      children.push(await mountChild(child, element, null))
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
    async update(nextChild) {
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
  let stopSelected = bindSelected(element, node.selected)
  let disposeEvents = bindEvents(element, node.events)
  let disposeWindowEvents = bindEvents(window, node.windowEvents)
  let isDisposed = false

  return {
    type: 'button',
    first: element,
    last: element,
    async update(nextChild) {
      if (isDisposed || nextChild.type !== 'button' || nextChild === currentNode) {
        return
      }

      currentNode = nextChild
      stopLabel()
      stopSelected()
      disposeEvents()
      disposeWindowEvents()
      stopLabel = bindValue(nextChild.label, (value) => {
        element.textContent = toText(value)
      })
      stopSelected = bindSelected(element, nextChild.selected)
      disposeEvents = bindEvents(element, nextChild.events)
      disposeWindowEvents = bindEvents(window, nextChild.windowEvents)
    },
    dispose() {
      if (isDisposed) {
        return
      }

      isDisposed = true
      stopLabel()
      stopSelected()
      disposeEvents()
      disposeWindowEvents()
      element.remove()
    },
  }
}

async function mountCanvas(
  node: CanvasMountNode,
  parent: Node,
  before: Node | null,
): Promise<MountedNode> {
  const element = document.createElement('canvas')
  parent.insertBefore(element, before)
  let mountedCanvas: MountedCanvas
  let isDisposed = false

  try {
    mountedCanvas = await mountCanvasAdapter(element, node)
  } catch (error) {
    element.remove()
    throw error
  }

  return {
    type: 'canvasMount',
    first: element,
    last: element,
    async update(nextChild) {
      if (isDisposed || nextChild.type !== 'canvasMount') {
        return
      }

      mountedCanvas.update(nextChild)
    },
    dispose() {
      if (isDisposed) {
        return
      }

      isDisposed = true
      mountedCanvas.dispose()
      element.remove()
    },
  }
}

async function mountRepeat<TItem>(
  node: RepeatNode<TItem>,
  parent: Node,
  before: Node | null,
): Promise<MountedNode> {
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
    let isInitialRun = true

    return effect(
      () => {
        const snapshot = Array.from(resolveValue(items))

        if (isInitialRun) {
          isInitialRun = false
          return
        }

        scheduleStructuralJob(() => reconcileEntries(snapshot))
      },
      { scheduler: (run) => scheduleStructuralJob(run) },
    )
  }

  async function reconcileEntries(items: readonly TItem[]): Promise<void> {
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
        nextEntries.set(description.key, await mountBlock(description.node, parent, end))
      } else {
        await mounted.update(description.node)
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
    async update(nextChild) {
      if (isDisposed || nextChild.type !== 'repeat' || nextChild === currentNode) {
        return
      }

      currentNode = nextChild as RepeatNode<TItem>
      stopItems()
      disposeWindowEvents()
      disposeWindowEvents = bindEvents(window, currentNode.windowEvents)
      await reconcileEntries(Array.from(resolveValue(currentNode.items)))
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
    await reconcileEntries(Array.from(resolveValue(node.items)))
    stopItems = bindRepeatItems(node.items)
  } catch (error) {
    mounted.dispose()
    throw error
  }

  return mounted
}

async function reconcileChildren(
  parent: Node,
  mountedChildren: MountedNode[],
  nextChildren: BlockChild[],
): Promise<MountedNode[]> {
  const nextMounted: MountedNode[] = []
  const sharedLength = Math.min(mountedChildren.length, nextChildren.length)

  for (let index = 0; index < sharedLength; index += 1) {
    const mounted = mountedChildren[index]
    const nextChild = nextChildren[index]

    if (mounted === undefined || nextChild === undefined) {
      continue
    }

    if (mounted.type === nextChild.type) {
      await mounted.update(nextChild)
      nextMounted.push(mounted)
      continue
    }

    const replacement = await mountChild(nextChild, parent, mounted.first)
    mounted.dispose()
    nextMounted.push(replacement)
  }

  for (let index = sharedLength; index < nextChildren.length; index += 1) {
    const child = nextChildren[index]

    if (child !== undefined) {
      nextMounted.push(await mountChild(child, parent, null))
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

function bindClassName(element: HTMLElement, source: DomValue<string> | undefined): DisposeHtml {
  if (source === undefined) {
    element.removeAttribute('class')
    return () => undefined
  }

  return bindValue(source, (value) => {
    element.className = value
  })
}

function bindSelected(
  element: HTMLButtonElement,
  source: DomValue<boolean> | undefined,
): DisposeHtml {
  if (source === undefined) {
    element.removeAttribute('aria-selected')
    return () => undefined
  }

  return bindValue(source, (value) => {
    element.setAttribute('aria-selected', String(value))
  })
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

function resolveValue<T>(source: DomValue<T>): T {
  return isReactiveValue(source) ? source.value : source
}

function resolveSource<T>(source: ReactiveSource<T>): T {
  if (typeof source === 'function') {
    return (source as () => T)()
  }

  return isReactiveValue(source) ? source.value : source
}

function bindEvents(
  target: EventTargetWithMaps,
  descriptors: readonly EventDescriptor[],
): DisposeHtml {
  const listeners = descriptors.map((descriptor) => {
    const listener = (event: Event): void => {
      descriptor.handler(normalizeEvent(descriptor, event))
    }

    target.addEventListener(
      descriptor.event,
      listener,
      descriptor.type === 'windowEvent' ? descriptor.options : undefined,
    )
    return { descriptor, listener }
  })

  return () => {
    for (const { descriptor, listener } of listeners) {
      target.removeEventListener(
        descriptor.event,
        listener,
        descriptor.type === 'windowEvent' ? descriptor.options : undefined,
      )
    }
  }
}

function normalizeEvent(
  descriptor: EventDescriptor,
  event: Event,
): DomEventMap[keyof DomEventMap] | WindowEventMap[keyof WindowEventMap] {
  const preventDefault = () => event.preventDefault()

  if (descriptor.type === 'event') {
    return { preventDefault }
  }

  if (descriptor.event === 'keydown') {
    return {
      key: (event as KeyboardEvent).key,
      preventDefault,
    }
  }

  if (descriptor.event === 'wheel') {
    const wheelEvent = event as WheelEvent

    return {
      deltaX: wheelEvent.deltaX,
      deltaY: wheelEvent.deltaY,
      preventDefault,
    }
  }

  return { preventDefault }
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

function scheduleStructuralJob(run: () => void | Promise<void>): void {
  structuralJobs.add(run)

  if (structuralFlushPending) {
    return
  }

  structuralFlushPending = true
  queueMicrotask(() => {
    structuralFlushPending = false
    const jobs = [...structuralJobs]
    structuralJobs.clear()

    void Promise.all(jobs.map((job) => job()))
  })
}
