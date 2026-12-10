export function createSeedanceDiscountContract(contract) {
  function profile(model) {
    if (!contract.models.includes(model)) return undefined;
    const v25 = model.startsWith('seedance-2.5-'), mode = model.split('-').at(-1);
    const max = v25 ? 30 : 15;
    return { model, mode, v25, max, durations: [-1, ...Array.from({ length: max - 3 }, (_, i) => i + 4)],
      ratios: mode === 'i2v' ? ['adaptive'] : contract.ratios, defaultRatio: mode === 'i2v' ? 'adaptive' : '16:9',
      resolutions: !v25 && mode !== 't2v' ? [...contract.resolutions, ...contract.higherResolutions] : contract.resolutions,
      limits: mode === 'multi' ? (v25 ? contract.limits25 : contract.limits20) : { images: mode === 'i2v' ? 2 : 0, videos: 0, audios: 0, total: mode === 'i2v' ? 2 : 0 } };
  }
  function build(request) {
    const info = profile(request.model);
    const fail = (reason) => { throw Object.assign(new Error(reason), { status: 400, code: 'SEEDANCE_DISCOUNT_INVALID' }); };
    if (!info) fail('Unknown Seedance Discount model');
    const prompt = String(request.prompt ?? '').trim();
    if (!prompt || prompt.length > 20480) fail('Seedance Discount requires a prompt (up to 20480 characters)');
    const items = (value) => {
      if (value === undefined) return [];
      if (!Array.isArray(value) || value.some(item => typeof item !== 'string' || !item.trim())) fail('Invalid Seedance Discount references');
      return value.map(item => item.trim());
    };
    if (request.lastFrame && !request.firstFrame) fail('A last frame requires a first frame');
    const frames = items([request.firstFrame, request.lastFrame].filter(v => v !== undefined && v !== ''));
    const refs = items(request.refImages), videos = items(request.videos), audios = items(request.audios);
    const images = [...frames, ...refs];
    if ((frames.length && (info.mode !== 'i2v' || refs.length)) || images.length > info.limits.images
      || videos.length > info.limits.videos || audios.length > info.limits.audios
      || (info.mode === 'i2v' && !images.length) || (info.mode === 'multi' && !(images.length + videos.length + audios.length))) fail('Reference count or media type is incompatible with this Seedance Discount mode');
    const resolution = String(request.resolution ?? contract.defaults.resolution).toLowerCase();
    const duration = Number(request.duration ?? contract.defaults.duration), ratio = request.ratio ?? info.defaultRatio;
    if (!info.resolutions.includes(resolution) || !info.durations.includes(duration) || !info.ratios.includes(ratio)) fail('Invalid Seedance Discount resolution, duration or ratio');
    if (request.generate_audio === false || request.return_last_frame === true || request.draft === true
      || !['auto', ...(info.mode === 'multi' ? ['reference'] : [])].includes(request.omni_reference_task_type ?? 'auto')) fail('Seedance Discount always generates audio and does not support last-frame output, drafts, editing or extension');
    // The gateway accepts unknown metadata without proving it is applied. Do not forward seed/output_format.
    const metadata = { resolution, ratio, ...(duration === -1 ? { duration } : {}),
      ...(info.v25 && info.mode === 'multi' && request.omni_reference_task_type === 'reference' ? { omni_reference_task_type: 'reference' } : {}) };
    const payload = { model: info.model, prompt, ...(duration === -1 ? {} : { seconds: String(duration) }), metadata };
    return { payload, info, images, videos, audios };
  }
  return { profile, build };
}
