import type { HtmlDslNode } from '../../../core/html-dsl'

export type HtmlSlotName = 'hud' | 'leftPanel' | 'rightPanel' | 'bottomPanel'

export type HtmlEventDeclaration = {
  type: string
  payload: unknown
}

export type HtmlElementViewModel = {
  key: string
  tag: keyof HTMLElementTagNameMap
  text?: string
  className?: string
  attributes?: Record<string, string>
  events?: Partial<Record<'click', HtmlEventDeclaration>>
}

export type HtmlViewModelValue =
  | HtmlElementViewModel
  | HtmlElementViewModel[]

export type HtmlViewModel = Record<string, HtmlViewModelValue>

export type HtmlSurfaceViewModel = {
  layout: HtmlDslNode[]
  viewModel: HtmlViewModel
}

export type HtmlSlotContribution = {
  slot: HtmlSlotName
  nodes: HtmlDslNode[]
  viewModel: HtmlViewModel
}
