const ratioToken = /^(\d{1,3}:\d{1,3})(?: \([^()]+\))?$/;

/** Match actual option values, not display strings. Only ResolutionSelector has a known label migration. */
export function resolveComfyComboValue(classType, fieldName, value, options) {
  if (options.includes(value)) return value;
  if (typeof value !== 'string') return undefined;
  const numeric = options.find((option) => typeof option === 'number' && String(option) === value);
  if (numeric !== undefined) return numeric; // Earlier T8 selects saved numeric choices as strings.
  if (classType !== 'ResolutionSelector' || fieldName !== 'aspect_ratio') return undefined;
  const ratio = value.match(ratioToken)?.[1];
  if (!ratio) return undefined;
  const aliases = options.filter((option) => typeof option === 'string'
    && option.match(ratioToken)?.[1] === ratio && (value === ratio || option === ratio));
  return aliases.length === 1 ? aliases[0] : undefined;
}
