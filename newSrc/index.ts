function ref<T>(initialValue: T): { value: T } {
  return { value: initialValue }
}

function reactive<T extends object>(initialValue: T): T {
  return initialValue
}

function computed<T>(getter: () => T): { value: T } {
  return { value: getter() }
}

function readOnly<T>(value: T): T {
  return value
}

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

// Mock dependencies

function createSomeFeature() {
  const deps = ref({
    someAnotherFeature1,
    someAnotherFeature2,
  })
  const state = reactive({
    someName: 'someValue',
    age: 0,
  })
  const viewData = computed(() => {
    const { someAnotherFeature1, someAnotherFeature2 } = deps.value
    return {
      htmlButton: {
        text: `Age: ${state.age}`,
      },
      canvasButton: {
        text: `Click me! ${state.someName}`,
      },
      htmlList: {
        items: someAnotherFeature1
          .getItems()
          .map((item) => `${item} (${someAnotherFeature2.getItemDetails(item)}) ${state.someName}`),
      },
    }
  })

  const utils = {
    getRandomName() {
      return `Name${Math.floor(Math.random() * 100)}`
    },
  }

  const actions = {
    incrementAge() {
      return (state.age += 1)
    },
  }

  const handlers = {
    onButtonClick() {
      state.name = utils.getRandomName()
    },
    onListItemClick(item: string) {
      const newAge = actions.incrementAge()
      state.age = newAge
    },
  }

  const view = computed(() => {
    return {
      ownTree: block(
        text('some text'),
        button(text(viewData.value.htmlButton.text)),
        on('click', handlers.onButtonClick),
        repeat(viewData.value.htmlList.items, (item) =>
          block(
            text(item),
            on('click', () => handlers.onListItemClick(item)),
          ),
        ),
      ),
      anotherCanvasBlock: block(
        circle(50, viewData.value.canvasButton.text),
        on('click', handlers.onButtonClick),
      ),
    }
  })

  const baseModel = (deps, view, viewData, state) => ({
    setDeps(newDeps: typeof deps.value) {
      deps.value = newDeps
    },
    getView() {
      return readOnly(view.value)
    },
    getViewData() {
      return readOnly(viewData.value)
    },
    getState() {
      return readOnly(state)
    },
  })

  const model = {
    ...baseModel(deps, view, viewData, state),
  }

  return model
}
