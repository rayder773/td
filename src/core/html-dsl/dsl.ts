export type HtmlDslNode =
  | {
      type: 'element'
      key: string
      children: HtmlDslNode[]
    }
  | {
      type: 'list'
      key: string
    }

export type HtmlEventDeclaration = {
  type: 'building.selected'
  payload: {
    id: string
    name: string
  }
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

export function element(key: string, children: HtmlDslNode[] = []): HtmlDslNode {
  return {
    type: 'element',
    key,
    children,
  }
}

export function list(key: string): HtmlDslNode {
  return {
    type: 'list',
    key,
  }
}
