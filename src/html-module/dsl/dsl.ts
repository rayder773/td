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
