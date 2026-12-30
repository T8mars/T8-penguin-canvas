import spec from './banana3BudgetContract.json' with { type: 'json' };
export const banana3Budget = spec;
export const isBanana3Layers = (model) => model === spec.layers || model === spec.layersLowprice;
export const isBanana3Budget = (model) => model === spec.standard || model === spec.lowprice || isBanana3Layers(model);
const standardRatios = spec.ratios.filter(ratio => ratio !== 'auto');
export const banana3Ratios = (model) => model === spec.standard ? standardRatios : spec.ratios;
export function buildBanana3Budget(request) {
  const fail = () => { throw Object.assign(new Error('nodes:generation.banana3Budget.invalid'), { status: 400 }); };
  const { model, images = [] } = request;
  if (!isBanana3Budget(model) || !Array.isArray(images) || images.some(v => typeof v !== 'string' || !v.trim())) fail();
  const layered = isBanana3Layers(model);
  const prompt = String(request.prompt ?? '').trim();
  const ratios = banana3Ratios(model);
  const ratio = request.aspect_ratio ?? ratios[0];
  const resolution = String(request.resolution ?? (layered ? '2K' : '1K')).toUpperCase();
  if (!ratios.includes(ratio) || !(layered ? spec.layerResolutions : spec.resolutions).includes(resolution)) fail();
  if (request.output_format !== undefined || request.negative_prompt !== undefined || (request.n !== undefined && request.n !== 1)) fail();
  if (!layered) {
    if (!prompt || [...prompt].length > (model === spec.standard ? 10000 : 5000) || images.length > 14 || request.seed !== undefined) fail();
    const { background = 'opaque' } = request;
    if (!spec.backgrounds.includes(background)) fail();
    // Omission retains the exact pre-transparency request for existing workflows.
    return { payload: { model, prompt, resolution, aspect_ratio: ratio,
      ...(background === 'transparent' ? { background } : {}) }, images };
  }
  if (request.background !== undefined || images.length !== 1 || [...prompt].length > 10000) fail();
  if (request.layer_descriptions !== undefined && typeof request.layer_descriptions !== 'string') fail();
  const descriptions = (request.layer_descriptions ?? '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const count = descriptions.length || (request.num_layers ?? 4);
  if (!Number.isInteger(count) || count < 3 || count > 6 || descriptions.some(s => [...s].length > 500)) fail();
  if (model === spec.layersLowprice && request.seed !== undefined) fail();
  const seed = request.seed ?? -1;
  if (!Number.isSafeInteger(seed) || seed < -1) fail();
  const metadata = { resolution, aspect_ratio: ratio, ...(descriptions.length ? { layers: descriptions } : { num_layers: count }) };
  return { payload: { model, ...(prompt ? { prompt } : {}), ...(seed >= 0 ? { seed } : {}), metadata }, images };
}

export function readBanana3Layers(content) {
  const fail = () => { throw Object.assign(new Error('香蕉3未返回完整、有序的图层'), { status: 502 }); };
  const urls = content?.image_urls;
  if (!Array.isArray(urls) || urls.length < 3 || urls.length > 6 || urls.some(v => typeof v !== 'string' || !/^https?:\/\//i.test(v))) fail();
  if (content.layers === undefined || content.layers === null) return { urls };
  if (!Array.isArray(content.layers) || content.layers.length !== urls.length || content.layers.some(v => !Number.isInteger(v?.zindex))) fail();
  const layers = [...content.layers].sort((a, b) => a.zindex - b.zindex);
  if (layers.some((layer, index) => layer.zindex !== index || layer.url !== urls[index])) fail();
  return { urls, layers: layers.map(({ zindex, url }) => ({ zindex, url })) };
}
