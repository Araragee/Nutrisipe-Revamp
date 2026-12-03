interface CatalogName {
  food_item: string
  alt_name: string | null
}

function normalizeName(name: string) {
  return name.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ').replace(/\s*,\s*/g, ', ')
}

export function createPantryMatcher(names: string[], catalog: CatalogName[]) {
  const canonicalNames = new Set(catalog.map(row => normalizeName(row.food_item)))
  const aliases = new Map<string, string | null>()
  for (const row of catalog) {
    const alias = normalizeName(row.alt_name ?? '')
    if (!alias || canonicalNames.has(alias)) continue
    const canonical = normalizeName(row.food_item)
    const previous = aliases.get(alias)
    aliases.set(alias, previous === undefined || previous === canonical ? canonical : null)
  }

  function canonicalName(name: string) {
    const normalized = normalizeName(name)
    return aliases.get(normalized) ?? normalized
  }

  const available = new Set(names.map(canonicalName))
  return (ingredientsJson: string): { missingIngredient: string | null } | null => {
    let ingredients: unknown
    try {
      ingredients = JSON.parse(ingredientsJson)
    } catch {
      return null
    }
    if (!Array.isArray(ingredients) || !ingredients.length) return null

    const missing = new Map<string, string>()
    let hasMatch = false
    for (const ingredient of ingredients) {
      if (typeof ingredient?.name !== 'string' || !ingredient.name.trim()) return null
      const canonical = canonicalName(ingredient.name)
      if (available.has(canonical)) hasMatch = true
      else if (!missing.has(canonical)) missing.set(canonical, ingredient.name.trim())
      if (missing.size > 1) return null
    }

    return hasMatch ? { missingIngredient: missing.values().next().value ?? null } : null
  }
}
