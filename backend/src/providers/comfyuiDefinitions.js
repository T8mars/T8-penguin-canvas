const { isAllowedComfyuiUrl } = require('./comfyuiAccess');

const MAX_CLASSES = 64;
const MAX_FIELDS = 2048;
const MAX_DEFINITION_BYTES = 512 * 1024;
const MAX_TOTAL_BYTES = 2 * 1024 * 1024;
const DEFINITION_TIMEOUT_MS = 4500;

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value);
}

function own(recordValue, key) {
  return record(recordValue) && Object.hasOwn(recordValue, key) ? recordValue[key] : undefined;
}

function groupTargets(targets) {
  const grouped = new Map();
  let count = 0;
  for (const entry of Array.isArray(targets) ? targets.slice(0, MAX_FIELDS) : []) {
    const { classType, fieldName } = entry || {};
    // A single path segment, never a path or an encoded escape supplied by a caller.
    if (typeof classType !== 'string' || !classType.trim() || classType.length > 160
      || /[/\\%\x00-\x1f\x7f]/u.test(classType) || classType === '.' || classType === '..'
      || typeof fieldName !== 'string' || !fieldName || fieldName.length > 160) continue;
    if (!grouped.has(classType)) {
      if (grouped.size >= MAX_CLASSES) continue;
      grouped.set(classType, new Set());
    }
    grouped.get(classType).add(fieldName);
    if (++count >= MAX_FIELDS) break;
  }
  return grouped;
}

async function readNodeDefinition(url, signal, fetchImpl, budget) {
  const res = await fetchImpl(url, { method: 'GET', signal, redirect: 'error', cache: 'no-store' });
  if (!res.ok || !res.body || res.redirected || Number(res.headers?.get?.('content-length')) > MAX_DEFINITION_BYTES) {
    await res.body?.cancel();
    return null;
  }
  const reader = res.body.getReader();
  const chunks = [];
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      budget.remaining -= value.byteLength;
      if (bytes > MAX_DEFINITION_BYTES || budget.remaining < 0) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function comboOptions(descriptor) {
  if (!Array.isArray(descriptor)) return undefined;
  const [type, config] = descriptor;
  // Media filenames are handled by the upload path; remote and multi widgets need their own contract.
  if (config?.image_upload || config?.video_upload || config?.audio_upload
    || config?.remote || config?.multiselect || config?.forceInput || config?.rawLink
    || (typeof type === 'string' && type.startsWith('COMFY_DYNAMIC'))) return undefined;
  const list = Array.isArray(type) ? type : type === 'COMBO' ? config?.options : null;
  if (type !== 'COMBO' && !Array.isArray(type)) return null; // Known live input, not a dropdown.
  if (!Array.isArray(list) || !list.every((value) => typeof value === 'string' || Number.isFinite(value))) return undefined;
  return [...new Set(list)];
}

async function readComfyuiCombos(baseUrl, provider, targets, { signal, fetchImpl = fetch } = {}) {
  const fields = Object.create(null);
  const groups = [...groupTargets(targets)];
  if (!groups.length) return { status: 'ready', fields };
  if (!isAllowedComfyuiUrl(baseUrl, { allowRemote: !!provider?.allowRemote })) return { status: 'unavailable', fields };
  const url = new URL(baseUrl);
  if (url.username || url.password || url.search || url.hash) return { status: 'unavailable', fields };
  const controller = new AbortController();
  const combinedSignal = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;
  const timer = setTimeout(() => controller.abort(), DEFINITION_TIMEOUT_MS);
  const budget = { remaining: MAX_TOTAL_BYTES };
  let next = 0;
  let found = 0;
  try {
    await Promise.all(Array.from({ length: Math.min(4, groups.length) }, async () => {
      while (!combinedSignal.aborted && budget.remaining > 0 && next < groups.length) {
        const [classType, names] = groups[next++];
        try {
          const endpoint = `${url.href.replace(/\/+$/, '')}/object_info/${encodeURIComponent(classType)}`;
          const response = await readNodeDefinition(endpoint, combinedSignal, fetchImpl, budget);
          const input = own(own(response, classType), 'input');
          if (!record(input)) continue;
          found++;
          const entries = Object.create(null);
          for (const fieldName of names) {
            const descriptor = own(own(input, 'required'), fieldName) ?? own(own(input, 'optional'), fieldName);
            const options = comboOptions(descriptor);
            if (options !== undefined) entries[fieldName] = options;
          }
          fields[classType] = entries;
        } catch {
          // Old/custom servers can omit this endpoint. Never fabricate authoritative options.
        }
      }
    }));
  } finally {
    clearTimeout(timer);
  }
  return { status: found === groups.length ? 'ready' : found ? 'partial' : 'unavailable', fields };
}

async function applyComfyuiCombos(prompt, baseUrl, provider, options) {
  const scalarInputs = Object.entries(prompt).flatMap(([nodeId, node]) => {
    if (typeof node?.class_type !== 'string' || !record(node.inputs)) return [];
    return Object.entries(node.inputs)
      .filter(([, value]) => typeof value === 'string' || Number.isFinite(value))
      .map(([fieldName, value]) => ({ nodeId, classType: node.class_type, fieldName, value }));
  });
  const isRatio = ({ classType, fieldName }) => classType === 'ResolutionSelector' && fieldName === 'aspect_ratio';
  const { fields } = await readComfyuiCombos(baseUrl, provider, [
    ...scalarInputs.filter(isRatio),
    ...scalarInputs.filter((entry) => !isRatio(entry)),
  ], options);
  const { resolveComfyComboValue } = await import('../shared/comfyuiComboValue.mjs');
  for (const { nodeId, classType, fieldName, value } of scalarInputs) {
    const choices = fields[classType]?.[fieldName];
    if (!Array.isArray(choices)) continue;
    const matched = resolveComfyComboValue(classType, fieldName, value, choices);
    // ComfyUI owns graph reachability and custom validation. Pass unknown values through
    // rather than blocking an unrelated/disconnected branch or choosing a different option.
    if (matched !== undefined) prompt[nodeId].inputs[fieldName] = matched;
  }
}

module.exports = { readComfyuiCombos, applyComfyuiCombos };
