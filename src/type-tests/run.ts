type TestCase = {
  name: string
  run: () => void
}

const tests: TestCase[] = []

for (const test of tests) {
  test.run()
  console.log(`PASS ${test.name}`)
}
