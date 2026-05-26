export function assertEqual<T>(
  actual: T,
  expected: T,
  message: string,
): void {
  if (!Object.is(actual, expected)) {
    throw new Error(`${message}: expected ${String(expected)}, got ${String(actual)}`)
  }
}

export function assertDeepEqual<T>(
  actual: T,
  expected: T,
  message: string,
): void {
  const actualJson = JSON.stringify(actual)
  const expectedJson = JSON.stringify(expected)

  if (actualJson !== expectedJson) {
    throw new Error(`${message}: expected ${expectedJson}, got ${actualJson}`)
  }
}

export function assertTrue(value: boolean, message: string): void {
  if (!value) {
    throw new Error(message)
  }
}
