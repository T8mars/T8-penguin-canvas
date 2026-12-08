export function happyWanProfile(contract, model) {
  if (!contract.models.includes(model)) return null;
  const mode = model.slice(-3);
  const prime = model.includes('-prime-');
  return {
    mode, prime,
    inputKinds: mode === 'r2v' ? ['text','image','video','audio'] : mode === 'i2v' ? ['text','image'] : ['text'],
    operations: mode === 'r2v' ? (prime ? ['reference', 'edit', 'extend'] : ['reference', 'edit']) : [],
    images: mode === 'i2v' ? contract.reference.frameImages : mode === 'r2v' ? contract.reference.images : 0,
    videos: mode === 'r2v' ? contract.reference.videos : 0,
    audios: mode === 'r2v' ? contract.reference.audios : 0,
  };
}

export function buildHappyWanPayload(contract, request) {
  const fail = (reason, message) => { throw Object.assign(new Error(message), { status: 400, code: 'happywan_' + reason }); };
  const profile = happyWanProfile(contract, request.model);
  if (!profile) fail('model', 'Unknown HappyWan model');
  if (typeof request.prompt !== 'string' || !request.prompt.trim() || [...request.prompt.trim()].length > contract.maxPromptCharacters) {
    fail('prompt', 'HappyWan requires a prompt of at most 20000 characters');
  }
  const operation = request.operation ?? (profile.mode === 'r2v' ? 'reference' : undefined);
  if (operation !== undefined && !profile.operations.includes(operation)) fail('operation', 'Invalid HappyWan reference operation');
  const ratio = request.ratio ?? 'adaptive';
  const resolution = request.resolution ?? '720p';
  const duration = request.duration ?? (operation === 'edit' ? -1 : contract.duration.default);
  const generateAudio = request.generateAudio ?? true;
  if (!contract.ratios.includes(ratio) || ((operation === 'edit' || operation === 'extend') && ratio !== 'adaptive')) {
    fail('ratio', 'HappyWan Edit and Extend require adaptive aspect ratio');
  }
  if (!contract.resolutions.includes(resolution)) fail('resolution', 'Invalid HappyWan resolution');
  if (typeof generateAudio !== 'boolean') fail('audio', 'Invalid HappyWan audio switch');
  if ((operation === 'edit' && duration !== -1)
      || (duration === -1 && !profile.prime && operation !== 'edit')
      || (duration !== -1 && (!Number.isInteger(duration) || duration < contract.duration.min || duration > contract.duration.max))) {
    fail('duration', 'Invalid HappyWan duration for this model and operation');
  }
  const references = {};
  for (const kind of ['images', 'videos', 'audios']) {
    const values = request[kind] ?? [];
    if (!Array.isArray(values) || values.length > profile[kind] || values.some(value => typeof value !== 'string' || !value.trim())) {
      fail('references', 'HappyWan input types or reference counts do not match this model');
    }
    references[kind] = values;
  }
  if (profile.mode === 'i2v' && !references.images.length) fail('frame', 'HappyWan needs a first frame');
  if (profile.mode === 'r2v' && !Object.values(references).some(values => values.length)) fail('reference', 'HappyWan needs at least one reference');
  if ((operation === 'edit' || operation === 'extend') && !references.videos.length) fail('video', 'HappyWan Edit and Extend need a reference video');
  const metadata = { ratio, resolution, generate_audio: generateAudio };
  if (operation) metadata.reference_task_type = operation;
  if (duration === -1) metadata.duration = -1;
  return {
    payload: { model: request.model, prompt: request.prompt.trim(), ...(duration === -1 ? {} : { seconds: String(duration) }), metadata },
    references,
    taskType: operation ? profile.mode + ':' + operation : profile.mode,
  };
}
