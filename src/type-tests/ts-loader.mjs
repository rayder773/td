export async function resolve(specifier, context, nextResolve) {
  if (specifier.endsWith('.css')) {
    return {
      shortCircuit: true,
      url: new URL(specifier, context.parentURL).href,
    }
  }

  try {
    return await nextResolve(specifier, context)
  } catch (error) {
    const canResolveTypeScript =
      specifier.startsWith('.') || specifier.startsWith('/')

    if (
      !canResolveTypeScript ||
      (error.code !== 'ERR_MODULE_NOT_FOUND' &&
        error.code !== 'ERR_UNSUPPORTED_DIR_IMPORT')
    ) {
      throw error
    }

    if (error.code === 'ERR_UNSUPPORTED_DIR_IMPORT') {
      return nextResolve(`${specifier}/index.ts`, context)
    }

    try {
      return await nextResolve(`${specifier}.ts`, context)
    } catch {
      return nextResolve(`${specifier}/index.ts`, context)
    }
  }
}

export async function load(url, context, nextLoad) {
  if (url.endsWith('.css')) {
    return {
      format: 'module',
      shortCircuit: true,
      source: '',
    }
  }

  return nextLoad(url, context)
}
