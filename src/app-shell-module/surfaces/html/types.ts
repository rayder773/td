import type {
  HtmlDslNode,
  HtmlElementViewModel as CoreHtmlElementViewModel,
  HtmlEventDeclaration as CoreHtmlEventDeclaration,
  HtmlViewModel as CoreHtmlViewModel,
  HtmlViewModelValue as CoreHtmlViewModelValue,
} from '../../../core/html-dsl'

export type HtmlSlotName = 'hud' | 'leftPanel' | 'rightPanel' | 'bottomPanel'

export type HtmlEventDeclaration = CoreHtmlEventDeclaration
export type HtmlElementViewModel = CoreHtmlElementViewModel
export type HtmlViewModelValue = CoreHtmlViewModelValue
export type HtmlViewModel = CoreHtmlViewModel

export type HtmlSurfaceViewModel = {
  layout: HtmlDslNode[]
  viewModel: HtmlViewModel
}

export type HtmlSlotContribution = {
  slot: HtmlSlotName
  nodes: HtmlDslNode[]
  viewModel: HtmlViewModel
}
