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

export { computed, reactive, readOnly, ref }
