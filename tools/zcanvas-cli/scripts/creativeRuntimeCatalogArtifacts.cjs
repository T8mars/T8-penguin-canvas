const grok15Edit = require('../../../backend/src/shared/grok15ImageEditContract.json');
const dec24 = require('../../../backend/src/shared/dec24MediaContract.json');
const dec19 = require('../../../backend/src/providers/dec19Media');
const { contract: dec06, current: dec16, dec18, kling45Models, imageModels: dec06Images, videoModels: dec06Videos, relay, ben } = require('../../../backend/src/providers/dec06Media');
const happyWan = require('../../../backend/src/shared/happyWanContract.json');
const magi2 = require('../../../backend/src/shared/magi2Contract.json');
const nov21=require('../../../backend/src/shared/nov21ModelsContract.json');
const seedTts3=require('../../../backend/src/shared/seedTts3Contract.json');
const dec02=require('../../../backend/src/providers/dec02Media');
const pmf = require('../../../backend/src/shared/previewMuseFluxContract.json');
const newModels=require('../../../backend/src/providers/g26Krea3d');
const tripo3d = require('../../../backend/src/providers/tripo3d');
'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const ts = require('typescript');
const {
  canonicalTextBytes,
} = require('../src/canonicalTextDigest.cjs');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const MODEL_SOURCE = path.join(ROOT, 'src', 'providers', 'models.ts');
const SEEDANCE_SOURCE = path.join(ROOT, 'src', 'config', 'seedance.ts');
const MIDJOURNEY_SOURCE = path.join(ROOT, 'src', 'utils', 'midjourneyNz.ts');
const SEEDANCE_NZ_LLM_SOURCE = path.join(ROOT, 'backend', 'src', 'shared', 'seedanceNzLlmModels.json');
const SEEDANCE_NZ_PROVIDER_SOURCE = path.join(ROOT, 'backend', 'src', 'providers', 'seedanceNz.js');
const SEEDREAM_NZ_CONTRACT_SOURCE = path.join(ROOT, 'backend', 'src', 'shared', 'seedreamNzContract.json');
const BACKEND_TARGET = path.join(ROOT, 'backend', 'src', 'shared', 'creativeModelCatalog.json');
const CLI_TARGET = path.join(ROOT, 'tools', 'zcanvas-cli', 'generated', 'creative-runtime-catalog.json');

const SOURCE_PATHS = [
  path.join(ROOT,'backend/src/shared/grok15ImageEditContract.json'),
  path.join(ROOT, 'backend/src/shared/relayBenContract.json'), path.join(ROOT, 'backend/src/shared/dec06MediaContract.json'), path.join(ROOT, 'backend/src/providers/dec06Media.js'),
  path.join(ROOT,'backend/src/shared/happyWanContract.json'), path.join(ROOT,'backend/src/shared/happyWanContract.mjs'),
  path.join(ROOT,'backend/src/shared/magi2Contract.json'), path.join(ROOT,'backend/src/shared/magi2Contract.mjs'),
  path.join(ROOT,'backend/src/shared/nov21ModelsContract.json'),path.join(ROOT,'backend/src/shared/nov21ModelsContract.mjs'),path.join(ROOT,'backend/src/providers/miora3d.js'),
  path.join(ROOT,'backend/src/shared/nov19ModelsContract.json'),path.join(ROOT,'backend/src/shared/nov19ModelsContract.mjs'),path.join(ROOT,'backend/src/shared/qwenAudio31Voices.json'),
  MODEL_SOURCE,
  SEEDANCE_SOURCE,
  MIDJOURNEY_SOURCE,
  path.join(ROOT, 'backend', 'src', 'shared', 'midjourneyNzVersionContract.json'),
  SEEDANCE_NZ_LLM_SOURCE,
  SEEDANCE_NZ_PROVIDER_SOURCE,
  SEEDREAM_NZ_CONTRACT_SOURCE,
  path.join(ROOT, 'backend', 'src', 'shared', 'nb21FluxViduQ4Contract.json'),
  path.join(ROOT, 'backend', 'src', 'shared', 'maiImageContract.json'),
  path.join(ROOT, 'backend', 'src', 'shared', 'mossImageContract.json'),
  path.join(ROOT, 'backend', 'src', 'shared', 'previewMuseFluxContract.json'),
  path.join(ROOT,'backend','src','shared','g26Krea3dContract.json'),
  path.join(ROOT,'backend','src','shared','dec02MediaContract.json'),
  path.join(ROOT,'backend','src','providers','dec02Media.js'),
  path.join(ROOT,'backend','src','shared','tripo3dContract.json'),
  path.join(ROOT,'backend','src','shared','seedream55DraftContract.json'),
  path.join(ROOT,'backend','src','shared','seedream55DraftContract.mjs'),
  path.join(ROOT,'backend','src','shared','dec24MediaContract.json'),
  path.join(ROOT,'backend','src','shared','h3TurboContract.json'),
  path.join(ROOT,'backend','src','shared','h3TurboContract.mjs'),
  path.join(ROOT,'backend','src','shared','seedance25FlashContract.json'),
  path.join(ROOT,'backend','src','shared','seedance25FlashContract.mjs'),
  path.join(ROOT,'backend','src','shared','seedanceDiscountContract.json'),
  path.join(ROOT,'backend','src','shared','seedanceDiscountContract.mjs'),
  path.join(ROOT,'backend','src','shared','tripo3dContract.mjs'),
  path.join(ROOT,'backend','src','providers','tripo3d.js'),
  path.join(ROOT,'backend','src','shared','flashVideoContract.json'),
  path.join(ROOT, 'backend', 'src', 'shared', 'nbLowpriceDoubaoContract.json'),
];

const PLATFORM_META = Object.freeze({
  zhenzhen: {
    label: '贞贞的AI工坊',
    description: '贞贞海外模型与内置生成能力。',
  },
  'seedance-nz': {
    label: '贞贞的平价AI小屋',
    description: 'api.seedance.nz 的国内/平价模型与创作动作。',
  },
  fal: {
    label: 'FAL',
    description: '现有 FAL 兼容模型。',
  },
  'grok-oauth': {
    label: 'Grok OAuth',
    description: '本地 Grok OAuth 工作台的语音能力。',
  },
});

function loadTypeScriptModule(filename) {
  const source = fs.readFileSync(filename, 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
    },
    fileName: filename,
    reportDiagnostics: true,
  });
  const diagnostics = compiled.diagnostics || [];
  if (diagnostics.some((item) => item.category === ts.DiagnosticCategory.Error)) {
    throw new Error(`cannot transpile runtime catalog source ${path.relative(ROOT, filename)}`);
  }
  const loaded = new Module(filename, module);
  loaded.filename = filename;
  loaded.paths = Module._nodeModulePaths(path.dirname(filename));
  loaded._compile(compiled.outputText, filename);
  return loaded.exports;
}

function sourceDigest() {
  const digest = crypto.createHash('sha256');
  for (const filename of SOURCE_PATHS) {
    digest.update(path.relative(ROOT, filename).replace(/\\/g, '/'));
    digest.update('\0');
    digest.update(canonicalTextBytes(fs.readFileSync(filename)));
    digest.update('\0');
  }
  return digest.digest('hex');
}

function compact(value) {
  if (Array.isArray(value)) return value.map(compact);
  if (!value || typeof value !== 'object') return value;
  const output = {};
  for (const [key, item] of Object.entries(value)) {
    if (item === undefined || typeof item === 'function') continue;
    output[key] = compact(item);
  }
  return output;
}

function platformLabel(provider) {
  return PLATFORM_META[provider]?.label || provider;
}

function optionProvider(option, fallback, budgetModels) {
  const value = String(option?.value || option?.id || '').trim();
  const label = String(option?.label || '').trim();
  if (budgetModels.has(value)) return 'seedance-nz';
  if (/-fal$/i.test(value) || /\bFAL\b/i.test(label)) return 'fal';
  return fallback;
}

function modelEntry(kind, provider, model, label, family, parameters = {}, available = true) {
  const normalizedProvider = String(provider || '').trim();
  const normalizedModel = String(model || '').trim();
  return {
    id: `${kind}:${normalizedProvider}:${normalizedModel}`,
    provider: normalizedProvider,
    platformLabel: platformLabel(normalizedProvider),
    model: normalizedModel,
    label: String(label || normalizedModel).trim(),
    family: String(family || '').trim(),
    available: available !== false,
    parameters: compact({
      label: String(label || normalizedModel).trim(),
      platformLabel: platformLabel(normalizedProvider),
      family: String(family || '').trim(),
      available: available !== false,
      ...parameters,
    }),
  };
}

function actionEntry(kind, provider, action, label, family, resultKind, parameters = {}) {
  const normalizedProvider = String(provider || '').trim();
  const normalizedAction = String(action || '').trim();
  return {
    id: `${kind}:${normalizedProvider}:${normalizedAction}`,
    kind,
    provider: normalizedProvider,
    platformLabel: platformLabel(normalizedProvider),
    action: normalizedAction,
    label: String(label || normalizedAction).trim(),
    family: String(family || '').trim(),
    resultKind: String(resultKind || '').trim(),
    parameters: compact(parameters),
  };
}

function deduplicate(items) {
  const unique = new Map();
  for (const item of items) {
    if (!item?.id || (!item.model && !item.action)) continue;
    unique.set(item.id, item);
  }
  return [...unique.values()].sort((left, right) => left.id.localeCompare(right.id));
}

function buildRuntimeCatalog() {
  const models = loadTypeScriptModule(MODEL_SOURCE);
  const seedance = loadTypeScriptModule(SEEDANCE_SOURCE);
  const midjourney = loadTypeScriptModule(MIDJOURNEY_SOURCE);
  const seedanceNz = require(SEEDANCE_NZ_PROVIDER_SOURCE);
  const seedanceNzLlmModels = JSON.parse(fs.readFileSync(SEEDANCE_NZ_LLM_SOURCE, 'utf8'));
  const h3Turbo = require(path.join(ROOT,'backend/src/shared/h3TurboContract.json'));
  const budgetImageModels = new Set([h3Turbo.minimax.model,h3Turbo.qwen.model,
    ...(models.ZHENZHEN_BUDGET_IMAGE_MODELS || []),
    ...(models.QWEN_ALL_MODELS || []),
    ...dec06Images,
    ...(models.SEEDREAM_LAYER_DECOMPOSITION_MODELS || []),
    ...(models.WAN27_GLOBAL_IMAGE_MODELS || []),
  ].map(String));
  const budgetVideoModels = new Set([
    ...(seedanceNz.ZHENZHEN_APIMART_VIDEO_MODELS || []),
    dec06.video.flux31.model,
  ].map(String));
  const seedanceNzVideoKinds = new Set(['wan', 'happyhorse', 'hailuo', 'vidu', 'kling', 'upscaler', 'seedance25', 'seedance26', 'h3-lowprice', 'heygen', 'magi', 'muse', 'vivix', 'pixverse', 'happywan']);

  const llm = [];
  for (const item of models.LLM_MODELS || []) {
    llm.push(modelEntry(
      'llm',
      'zhenzhen',
      item.id,
      item.label,
      'llm',
      {
        vision: item.vision === true,
        imageOutput: item.imageOutput === true,
        nonStreaming: item.nonStreaming === true,
        contextLength: item.contextLength,
        description: item.description,
      },
    ));
  }
  for (const model of seedanceNzLlmModels) {
    llm.push(modelEntry('llm', 'seedance-nz', model, model, 'llm'));
  }
  for (const model of seedanceNz.MINMAX_H3_CONTEXT_IR_MODELS || []) {
    llm.push(modelEntry(
      'llm',
      'seedance-nz',
      model,
      model,
      'minimax-h3-context-ir',
      {
        asynchronous: true,
        outputKind: 'text',
        inputKinds: model === seedanceNz.MINMAX_H3_CONTEXT_IR_TEXT_MODEL
          ? ['text']
          : model === seedanceNz.MINMAX_H3_CONTEXT_IR_IMAGE_MODEL
            ? ['text', 'image']
            : ['text', 'image', 'video', 'audio'],
      },
    ));
  }

  const image = [];
  for (const family of models.IMAGE_MODELS || []) {
    for (const option of family.apiModelOptions || [{ value: family.apiModel, label: family.label }]) {
      const provider = optionProvider(option, 'zhenzhen', budgetImageModels);
      const fluxVariant = pmf.flux.models.includes(option.value);
      const maxReferences = provider === 'fal' ? models.FAL_REGISTRY?.[option.value]?.maxRefs ?? option.maxReferenceImages ?? family.maxReferenceImages
        : family.paramKind==='qwen-image-3.0' ? option.value.endsWith('-t2i') ? 0 : option.value.startsWith('qwen-image-3.5-') ? 10 : 3
        : fluxVariant && option.value.endsWith('-t2i') ? 0 : option.maxReferenceImages ?? family.maxReferenceImages;
      const textOnly = maxReferences === 0;
      image.push(modelEntry(
        'image',
        provider,
        option.value,
        option.label,
        family.id,
        {
          tabLabel: family.tabLabel,
          capabilities: textOnly ? ['t2i'] : fluxVariant && option.value.endsWith('-i2i') ? ['i2i', 'edit'] : family.capabilities,
          parameterKind: option.paramKind || family.paramKind,
          aspectRatios: family.aspectRatios,
          defaultAspectRatio: family.defaultAspectRatio,
          sizes: option.sizes || family.sizes,
          defaultSize: option.sizes?.[0] || family.defaultSize,
          supportsReference: !textOnly && family.supportsReference === true,
          maxReferenceImages: maxReferences,
          description: family.description,
          ...([newModels.contract.anima.model,newModels.contract.anima.baseModel].includes(option.value) ? { ratioField: 'animaRatio', maxOutputs: 1, nativeSeed: false } : {}),
          ...(family.paramKind==='h3-turbo-image'?{seedField:'h3TurboSeed',seedRange:[-1,2147483647],originalOutput:true,outputFormats:family.id===h3Turbo.minimax.model?h3Turbo.minimax.formats:undefined,promptMaxUtf8Bytes:family.id===h3Turbo.qwen.model?8192:undefined,resolution720pRequiresReferences:family.id===h3Turbo.qwen.model,sharedParameterContract:'backend/src/shared/h3TurboContract.mjs'}:{}),
          ...(option.value === ben.model ? {
            sharedParameterContract: 'backend/src/shared/relayBenContract.json',
            endpoint: '/v1/image/generations', inputKinds: ['image'], outputKinds: ['image'],
            exactReferenceImages: 1, inputMinEdge: ben.minEdge, inputPixelLimit: ben.pixelLimit, outputFormat: 'png', transparentBackground: true,
          } : option.value === dec18.muse.image ? {
            sharedParameterContract: 'backend/src/shared/dec18MediaContract.json', endpoint: '/v1/image/generations',
            aspectRatios: dec18.muse.ratios, resolutions: dec18.muse.imageResolutions, defaultSize: '1K',
            maxOutputs: 1, maxTotalReferenceBytes: dec18.muse.maxImageBytes, outputFormat: 'webp',
          } : option.value === dec16.ideogram.model ? {
            sharedParameterContract: 'backend/src/shared/dec16MediaContract.json', endpoint: '/v1/image/generations',
            aspectRatios: dec16.ideogram.ratios, defaultAspectRatio: '3:4', resolutions: dec16.ideogram.resolutions,
            defaultSize: '1k', maxOutputs: 1, resolutionField: 'dec06Resolution', ratioField: 'dec06AspectRatio',
          } : option.value === dec06.image.wonder ? {
            sharedParameterContract: 'backend/src/shared/dec06MediaContract.json', endpoint: '/v1/image/generations',
            inputKinds: ['image'], aspectRatios: [], resolutions: dec06.image.wonderLimits.resolutions, defaultSize: '2k',
            resolutionField: 'dec06Resolution', exactReferenceImages: 1, outputFormat: 'png', maxOutputs: 1,
            inputMinEdge: dec06.image.wonderLimits.minEdge, inputMaxEdge: dec06.image.wonderLimits.maxEdge,
            inputPixelLimit: dec06.image.wonderLimits.maxPixels, maxTotalReferenceBytes: dec06.image.wonderLimits.maxBytes,
            maxAspectRatio: dec06.image.wonderLimits.maxRatio, allowAlpha: false,
          } : dec06Images.includes(option.value) ? {
            sharedParameterContract: 'backend/src/shared/dec06MediaContract.json', endpoint: '/v1/image/generations',
            aspectRatios: option.value === dec06.image.flux ? dec06.image.fluxRatios : option.value === dec06.image.recraft ? dec06.image.recraftRatios : [],
            resolutions: option.value === dec06.image.flux ? dec06.image.fluxResolutions : option.value === dec06.image.kandinsky ? dec06.image.kandinskyResolutions : [],
            ...([dec06.image.rmbg, dec06.image.kandinsky].includes(option.value) ? { exactReferenceImages: 1 } : {}),
            ...(option.value === dec06.image.rmbg ? { outputFormat: 'png', transparentBackground: true } : {}),
          } : {}),
          ...(option.value===nov21.longImage.model?{parameterKind:'kling-long-image',sharedParameterContract:'backend/src/shared/nov21ModelsContract.mjs',skills:nov21.longImage.skills,ecommerceReferences:{min:1,max:3},webpageRoles:['style','subject'],resolutions:nov21.longImage.resolutions,unsupportedFields:['n','size','width','height'],outputFormat:'png'}:{}),
        },
        option.disabled !== true,
      ));
    }
  }
  for (const option of models.BANANA3_BUDGET_OPTIONS) {
    const standard = option.value === models.BANANA3_BUDGET.standard;
    const layered = [models.BANANA3_BUDGET.layers, models.BANANA3_BUDGET.layersLowprice].includes(option.value);
    image.push(modelEntry('image', 'seedance-nz', option.value, option.label, models.BANANA3_WORKSHOP.family, {
      tabLabel: '香蕉3', capabilities: layered ? ['i2i'] : ['t2i', 'i2i', 'edit'],
      endpoint: '/v1/image/generations', sharedParameterContract: 'backend/src/shared/banana3BudgetContract.mjs',
      aspectRatios: standard ? models.BANANA3_BUDGET.ratios.filter(ratio => ratio !== 'auto') : models.BANANA3_BUDGET.ratios,
      defaultAspectRatio: standard ? '1:1' : 'auto',
      ...(!layered ? { backgrounds: models.BANANA3_BUDGET.backgrounds, defaultBackground: 'opaque' } : {}),
      sizes: option.sizes, defaultSize: layered ? '2K' : '1K',
      supportsReference: true, maxReferenceImages: layered ? 1 : 14,
      ...(layered ? { exactReferenceImages: 1, outputFormat: 'png', outputs: [3, 6], preservesAllLayers: true, promptOptional: true, nativeSeed: option.value !== models.BANANA3_BUDGET.layersLowprice } : { outputs: [1, 1] }),
    }));
  }
  for (const rawModel of seedanceNz.IMAGE_MODELS || []) {
    const model = String(rawModel || '').trim();
    if (!model || dec06Images.includes(model) || models.BANANA3_BUDGET_OPTIONS.some(option => option.value === model)) continue;
    if ([...models.QWEN35_MODELS,nov21.longImage.model,h3Turbo.minimax.model,h3Turbo.qwen.model,...newModels.imageModels,pmf.hy.model, pmf.muse.imageModel, dec18.muse.image, ...pmf.flux.models].includes(model)) continue;
    const mossPortrait = model === seedanceNz.MOSS_IMAGE_CONTRACT.portrait.model;
    const mossKrea = model === seedanceNz.MOSS_IMAGE_CONTRACT.krea.model;
    const mossJc = mossKrea || model === seedanceNz.MOSS_IMAGE_CONTRACT.jc.model;
    const family = model === seedanceNz.NOV19_CONTRACT.kling.model ? model : mossPortrait || mossJc || model === seedanceNz.MOSS_IMAGE_CONTRACT.model ? 'moss-image' : seedanceNz.MAI_IMAGE_MODELS?.has(model) ? 'mai-image-2-6' : model === seedanceNz.FLUX3_IMAGE_MODEL ? 'flux-3-image'
      : seedanceNz.QWEN_IMAGE_30_MODELS?.has(model)
      ? 'qwen-image-3.0'
      : model === seedanceNz.QWEN_IMAGE_GLOBAL_21_MODEL ? model
      : model === seedanceNz.VOSR2_IMAGE_UPSCALE_MODEL
        ? 'vosr2-image-upscale'
      : seedanceNz.SEEDREAM_LAYER_DECOMPOSITION_MODELS?.has(model)
        ? 'seedream-layer-decomposition'
        : seedanceNz.WAN27_GLOBAL_IMAGE_MODELS?.has(model)
          ? 'wan-image'
      : seedanceNz.ZHENZHEN_IMAGE_G2_MODELS?.has(model)
      || model === seedanceNz.ZHENZHEN_IMAGE_G_V2_LOWPRICE_MODEL
      || seedanceNz.ZHENZHEN_IMAGE_G25_MODELS?.has(model)
      ? 'gpt-image-2'
      : model === seedanceNz.ZHENZHEN_IMAGE_NB_PRO_MODEL
        ? 'nano-banana-pro'
        : model === seedanceNz.ZHENZHEN_IMAGE_NB_2_MODEL
          || models.NB_LOWPRICE_MODELS.includes(model)
          || model === seedanceNz.ZHENZHEN_IMAGE_NB_21_MODEL
          || model === seedanceNz.ZHENZHEN_IMAGE_NB_2_LITE_MODEL
          ? 'nano-banana-2'
      : model === seedanceNz.ZHENZHEN_IMAGE_GK_V2_MODEL
        || model === seedanceNz.ZHENZHEN_IMAGE_GK_V2_EDIT_MODEL
        || model === seedanceNz.ZHENZHEN_IMAGE_GK_V15_MODEL
        || model === seedanceNz.ZHENZHEN_IMAGE_GK_V15_EDIT_MODEL
        ? 'grok-image'
        : model === seedanceNz.ZHENZHEN_IMAGE_GK_V2_SEGMENT_MODEL
          || model === seedanceNz.ZHENZHEN_IMAGE_GK_V2_REGION_EDIT_MODEL
          ? 'grok-image-tools'
        : 'seedream-v5-pro';
    const maxReferenceImages = model === seedanceNz.QWEN_IMAGE_GLOBAL_21_MODEL ? models.QWEN_IMAGE_GLOBAL_21_MAX_REFERENCE_IMAGES
      : model === seedanceNz.NOV19_CONTRACT.kling.model ? seedanceNz.NOV19_CONTRACT.kling.maxImages
      : model === seedanceNz.ZHENZHEN_IMAGE_G_V2_LOWPRICE_MODEL ? 16
      : family === 'moss-image' ? (mossPortrait ? 0 : mossJc ? seedanceNz.MOSS_IMAGE_CONTRACT.jc.maxImages : seedanceNz.MOSS_IMAGE_CONTRACT.maxImages) : family === 'mai-image-2-6' ? 5 : family === 'flux-3-image' ? 10 : family === 'seedream-layer-decomposition' || family === 'vosr2-image-upscale'
      ? 1
      : family === 'qwen-image-3.0'
        ? (model.endsWith('-i2i') ? 3 : 0)
        : family === 'wan-image'
          ? (model === seedanceNz.WAN27_GLOBAL_T2I_MODEL ? 0 : 9)
      : model.endsWith('-t2i')
      ? 0
      : model.endsWith('-i2i')
        ? 10
        : seedanceNz.ZHENZHEN_IMAGE_G25_MODELS?.has(model)
          ? (model === seedanceNz.ZHENZHEN_IMAGE_G25_LOWPRICE_MODEL ? 15 : 16)
        : family === 'nano-banana-2' || family === 'nano-banana-pro'
          ? 14
            : model === seedanceNz.ZHENZHEN_IMAGE_GK_V2_MODEL
              || model === seedanceNz.ZHENZHEN_IMAGE_GK_V15_MODEL
            ? 0
            : model === seedanceNz.ZHENZHEN_IMAGE_GK_V15_EDIT_MODEL
              ? grok15Edit.maxReferenceImages
              : model === seedanceNz.ZHENZHEN_IMAGE_GK_V2_EDIT_MODEL
                ? 3
              : undefined;
    image.push(modelEntry(
      'image',
      'seedance-nz',
      model,
      model,
      family,
      {
        tabLabel: family === 'moss-image' ? 'Moss Image' : family === 'mai-image-2-6' ? 'Mai' : family === 'flux-3-image' ? 'Flux' : family === 'grok-image' || family === 'grok-image-tools'
          ? 'Grok'
          : family === 'wan-image'
            ? 'Wan Image'
            : family === 'qwen-image-3.0'
              ? 'Qwen Image'
              : family === seedanceNz.QWEN_IMAGE_GLOBAL_21_MODEL ? 'Qwen 2.1'
              : family === 'seedream-layer-decomposition'
                ? 'Seedream分层'
              : family === 'vosr2-image-upscale'
                ? 'Vosr2'
          : family === 'nano-banana-2'
            ? '香蕉2'
            : family === 'nano-banana-pro'
              ? '香蕉Pro'
              : family === 'seedream-v5-pro' ? 'Seedream' : 'GPT2',
        ...(models.NB_LOWPRICE_MODELS.includes(model) ? {
          aspectRatios: model === models.NB_LOWPRICE_MODELS[0] ? models.NB_LOWPRICE_DOUBAO_CONTRACT.banana.proRatios : models.NB_LOWPRICE_DOUBAO_CONTRACT.banana.nb21Ratios,
          sizes: ['1K', '2K', '4K'], defaultSize: '1K', defaultAspectRatio: '1:1', fixedOutputCount: 1,
          promptCharacters: { min: 1, max: 5000 },
        } : {}),
        capabilities: family === 'grok-image-tools'
          ? (model === seedanceNz.ZHENZHEN_IMAGE_GK_V2_SEGMENT_MODEL ? ['segment', 'metadata'] : ['region-edit', 'edit'])
          : family === 'seedream-layer-decomposition'
          ? ['i2i', 'edit']
          : family === 'vosr2-image-upscale'
            ? ['i2i']
          : model === seedanceNz.ZHENZHEN_IMAGE_GK_V15_EDIT_MODEL ? ['i2i', 'edit']
          : maxReferenceImages === 0 ? ['t2i'] : model.endsWith('-i2i') ? ['i2i', 'edit'] : ['t2i', 'i2i', 'edit'],
        ...(model === seedanceNz.ZHENZHEN_IMAGE_GK_V15_EDIT_MODEL ? { minimumReferenceImages: 1 } : {}),
        parameterKind: family === 'moss-image' ? 'moss-image' : family === 'mai-image-2-6' ? 'mai-image' : family === 'flux-3-image' ? 'flux-image' : family === 'grok-image-tools'
          ? (model === seedanceNz.ZHENZHEN_IMAGE_GK_V2_SEGMENT_MODEL ? 'grok-segment' : 'grok-region-edit')
          : seedanceNz.ZHENZHEN_IMAGE_G25_MODELS?.has(model)
            ? (model === seedanceNz.ZHENZHEN_IMAGE_G25_LOWPRICE_MODEL
              ? 'image-g-v2.5-lowprice'
              : 'image-g-v2.5-official')
          : family === seedanceNz.QWEN_IMAGE_GLOBAL_21_MODEL ? 'qwen-image-global-2.1'
          : family === 'seedream-v5-pro'
          ? 'seedream-v5'
          : family === 'qwen-image-3.0'
            ? 'qwen-image-3.0'
            : family === 'seedream-layer-decomposition'
              ? 'seedream-layer'
              : family === 'vosr2-image-upscale'
                ? 'vosr2-upscale'
              : family === 'wan-image'
                ? 'wan-image'
                : 'seedance-nz-image',
        supportsReference: maxReferenceImages !== 0,
        maxReferenceImages,
        ...(mossPortrait || mossKrea ? {promptMaxLength: seedanceNz.MOSS_IMAGE_CONTRACT.portrait.maxPrompt, inputKinds:['text'], outputFormat:'png'} : {}),
        ...(family === 'moss-image' ? { sizes: mossJc ? seedanceNz.MOSS_IMAGE_CONTRACT.jc.resolutions : [], aspectRatios: mossKrea ? seedanceNz.MOSS_IMAGE_CONTRACT.krea.ratios : seedanceNz.MOSS_IMAGE_CONTRACT.ratios,
          defaultSize: mossJc ? seedanceNz.MOSS_IMAGE_CONTRACT.jc.defaultResolution : '',
          defaultAspectRatio: mossPortrait ? seedanceNz.MOSS_IMAGE_CONTRACT.portrait.defaultRatio : mossJc ? seedanceNz.MOSS_IMAGE_CONTRACT.jc.defaultRatio : seedanceNz.MOSS_IMAGE_CONTRACT.defaultRatio, maxOutputs: 1, nativeSeed: false } : {}),
        ...(family === 'mai-image-2-6' ? { sizes: seedanceNz.MAI_IMAGE_CONTRACT.resolutions,
          aspectRatios: seedanceNz.MAI_IMAGE_CONTRACT.sizes, defaultSize: '1k', defaultAspectRatio: '1:1',
          maxOutputs: 1, referenceSizing: 'upstream-controlled', webGrounding: true, nativeSeed: false } : {}),
        ...(model === seedanceNz.FLUX3_IMAGE_MODEL || model === seedanceNz.ZHENZHEN_IMAGE_NB_21_MODEL
          ? (() => {
            const contract = require(path.join(ROOT, 'backend/src/shared/nb21FluxViduQ4Contract.json'));
            const specification = model === seedanceNz.FLUX3_IMAGE_MODEL ? contract.flux : contract.banana21;
            return { sizes: specification.resolutions, aspectRatios: specification.ratios,
              defaultSize: '1k', defaultAspectRatio: model === seedanceNz.FLUX3_IMAGE_MODEL ? 'auto' : '1:1', maxOutputs: 1 };
          })() : {}),
        ...(require('../../../backend/src/shared/seedream55DraftContract.json').imageModels.includes(model) || require('../../../backend/src/shared/seedream55DraftContract.json').layerModels.includes(model) ? {
          sharedParameterContract: 'backend/src/shared/seedream55DraftContract.mjs', promptMaxLength: model.endsWith('decomposition') ? 2000 : 5000,
          referenceMaxBytes: 30 * 1024 * 1024, layerCountRange: model.endsWith('decomposition') ? [2, 100] : undefined,
          nativeSeed: false, backgroundModes: model.endsWith('decomposition') ? undefined : ['auto','transparent','opaque'],
        } : {}),
        description: '贞贞的平价AI小屋图像模型',
      },
    ));
  }

  const video = [];
  for (const family of models.VIDEO_MODELS || []) {
    const familyBudget = seedanceNzVideoKinds.has(family.kind);
    for (const option of family.apiModelOptions || []) {
      const h3Profile = family.kind === 'h3-lowprice'
        ? Object.values(h3Turbo).find(spec => spec.model === option.value && spec.comfyMultiReference)
        : undefined;
      const provider = optionProvider(
        option,
        familyBudget ? 'seedance-nz' : 'zhenzhen',
        budgetVideoModels,
      );
      video.push(modelEntry(
        'video',
        provider,
        option.value,
        option.label,
        family.id,
        {
          nodeKind: family.kind,
          ratios: option.ratios ?? family.ratios,
          defaultRatio: option.defaultRatio ?? family.defaultRatio,
          durations: option.durations ?? family.durations,
          defaultDuration: option.defaultDuration ?? family.defaultDuration,
          resolutions: option.resolutions ?? family.resolutions,
          defaultResolution: option.defaultResolution ?? family.defaultResolution,
          supportsImages: option.supportImages ?? (family.supportImages === true),
          supportsVideos: option.supportVideos ?? (family.supportVideos === true),
          supportsAudios: option.supportAudios === true,
          maxReferenceImages: option.maxRefImages ?? family.maxRefImages,
          maxReferenceVideos: option.maxRefVideos ?? (family.supportVideos === true ? 1 : 0),
          maxReferenceAudios: option.maxRefAudios ?? 0,
          description: option.description ?? family.description,
          ...(family.kind === 'h3-lowprice' ? {sharedParameterContract:'backend/src/shared/h3TurboContract.mjs',nativeSeed:[h3Turbo.tudou.model,'minimax-h3-comfyui-charswap','minimax-h3-comfyui-wuxi'].includes(option.value),seedField:'h3ComfySeed',...(option.value === 'minimax-h3-comfyui-charswap' ? {minimumReferenceImages:h3Turbo.charswap.minImages,exactReferenceVideos:h3Turbo.charswap.minVideos,framesField:'h3ComfyFrames',durationModeField:'h3ComfyDurationMode',framesRange:{min:22,max:362,step:17}} : {})} : {}),
          ...(option.value.endsWith('-token')&&family.kind==='h3-lowprice'?{seedField:undefined,fixedResolution:'768p',minimumReferenceImages:1,audioLimitPerFile:true,...(option.value === h3Turbo.charswapToken.model?{framesField:'h3ComfyFrames',durationModeField:'h3ComfyDurationMode',framesRange:{min:22,max:362,step:17},exactReferenceVideos:1}:{}),...(option.value.includes('digital-human')?{exactReferenceAudios:1,audioMustFitDuration:true}:{})}:{}),
          ...(option.value === h3Turbo.tudou.model ? {promptMaxUtf8Bytes:10000,inputKinds:['text','image','audio'],maxRefAudios:3,maxAudioSeconds:15,aspectRatios:h3Turbo.tudou.ratios,resolutions:h3Turbo.tudou.resolutions} : {}),
          ...(option.value === dec24.upscale ? {endpoint:'/v1/video/generations',inputKinds:['video'],prompt:false,bitrateField:'aliyunBitrate',bitrateRange:[1,20],resolutions:[],defaultResolution:'',description:'Aliyun · MP4 / MOV · 2× (max 4K)'} : {}),
          ...(option.value === h3Turbo.charswapFastToken.model ? { exactReferenceImages: 1, exactReferenceVideos: 1, inputKinds: ['image', 'video'], prompt: false, durationLimitedBySource: true } : {}),
          ...(h3Profile ? {
            seedField: undefined,
            endpoint: '/v1/video/generations',
            minimumReferenceImages: h3Profile.minImages,
            imageMaxBytesPerFile: h3Profile.imageBytes,
            audioLimitPerFile: true,
            audioMaxBytesPerFile: h3Profile.audioBytes,
            ...(h3Profile.wuxiaToggle ? {wuxiaModeField:'h3ComfyWuxia',defaultWuxiaMode:false} : {}),
          } : {}),
          ...(option.value === relay.model ? {
            endpoint: '/v1/video/generations', inputKinds: ['video'], outputKinds: ['video'],
            maximumInputSeconds: relay.maxSeconds, maximumInputFps: relay.maxFps, maximumInputLongEdge: relay.longEdgeLimit,
            scaleFactor: 2, exactReferenceVideos: 1, inputFormats: ['mp4', 'mov'], detailField: 'relayVsrDetail', detail: relay.detail,
          } : {}),
          ...(dec19.videoModels.includes(option.value) ? {
            sharedParameterContract: 'backend/src/shared/dec19MediaContract.json', endpoint: '/v1/video/generations',
            ...(dec19.lowpriceModels.includes(option.value) ? {modes:['text','reference'],inputKinds:['text','image','video','audio'],promptMaxLength:dec19.contract.sd.lowpriceMaxPrompt}
              : [dec19.contract.magi,dec19.contract.magi25].includes(option.value) ? {fixedResolution:'1080p'}
              : dec19.contract.sd.discount.includes(option.value) ? {promptMaxLength:7000} : {referenceTaskTypeField:'sd26Task',globalLastFrame:option.value.includes('-global-')})
          } : {}),
          ...(option.value === dec18.muse.video ? {
            sharedParameterContract: 'backend/src/shared/dec18MediaContract.json', endpoint: '/v1/video/generations',
            inputKinds: ['text', 'image'], modes: dec18.muse.videoModes, modeField: 'muse2Mode',
            maxTotalReferenceBytes: dec18.muse.maxImageBytes, nativeAudio: true, fixedResolution: '720p',
          } : option.value === dec18.erase.model ? {
            sharedParameterContract: 'backend/src/shared/dec18MediaContract.json', endpoint: '/v1/video/generations',
            inputKinds: ['video'], exactReferenceVideos: 1, prompt: false, modes: dec18.erase.modes,
            modeField: 'volcEraseMode', eraseTypeField: 'volcEraseType', encodeModeField: 'volcEraseEncode',
          } : {}),
          ...([dec16.segment.model, dec16.pixverse.model, ...kling45Models].includes(option.value) ? {
            sharedParameterContract: 'backend/src/shared/dec16MediaContract.json', endpoint: '/v1/video/generations',
            ...(option.value === dec16.segment.model ? {
              inputKinds: ['video'], outputKinds: ['video'], exactReferenceVideos: 1, inputFormats: ['mp4', 'mov'],
              maximumInputSeconds: dec16.segment.maxSeconds, orderedVideoOutputs: true, prompt: false,
            } : option.value === dec16.pixverse.model ? {
              inputKinds: ['text', 'image', 'video', 'audio'], modes: ['auto', ...dec16.pixverse.modes], modeField: 'pixverseV7Mode',
              audioField: 'pixverseV7GenerateAudio', defaultGenerateAudio: false, nsfwField: 'pixverseV7Nsfw', promptMaxLength: dec16.pixverse.maxPrompt,
            } : option.value === dec16.kling.draft ? {
              inputKinds: [], prompt: false, draftTaskIdField: 'kling45DraftId', outputResolution: '1080p',
            } : {
              inputKinds: option.value === dec16.kling.image ? ['text', 'image'] : ['text'],
              minimumReferenceImages: option.value === dec16.kling.image ? 1 : 0,
              ...(option.value === dec16.kling.image ? {modes:dec16.kling.modes,modeField:'kling45Mode',maxFrameImages:2,referenceRatios:dec16.kling.ratios} : {}), prompt:true, draftResolution: '480p',
            }),
          } : dec06Videos.includes(option.value) && !dec19.videoModels.includes(option.value) && option.value !== relay.model ? {
            sharedParameterContract: 'backend/src/shared/dec06MediaContract.json', endpoint: '/v1/video/generations',
            ...(option.value === dec06.video.ltxSubtitle.model ? {
              inputKinds: ['video'], outputKinds: ['video'], exactReferenceVideos: 1, inputFormats: ['mp4', 'mov'],
              minimumInputSeconds: dec06.video.ltxSubtitle.minSeconds, maximumInputSeconds: dec06.video.ltxSubtitle.maxSeconds,
            } : option.value === dec06.video.flux31.model ? {
              inputKinds: ['text', 'image', 'video', 'audio'], outputKinds: ['video'],
              modes: ['auto', ...dec06.video.flux31.modes], modeField: 'flux31Mode',
              qualityField: 'flux31Quality', qualities: dec06.video.flux31.qualities,
              maxTotalReferences: dec06.video.flux31.maxReferences, promptMaxLength: dec06.video.flux31.maxPrompt, audioAlwaysOn: true,
            } : option.value === dec06.video.flash ? {
              exactReferenceVideos: 1, inputFormats: ['mp4', 'mov'], maximumInputSeconds: 60, inputLongEdgeExclusiveMax: 2560, outputLongEdge: 2560,
            } : family.kind === 'vivix' ? { modeField: 'vivixMode', modes: ['auto', 'text', 'frame', 'reference'], seedField: 'vivixSeed' }
              : { exactReferenceImages: option.value.endsWith('-i2v') ? 1 : 0, audioField: 'pixverseGenerateAudio' }),
          } : {}),
          ...(family.kind === 'happywan' ? {
            sharedParameterContract: 'backend/src/shared/happyWanContract.mjs',
            endpoint: '/v1/video/generations', promptMaxCharacters: happyWan.maxPromptCharacters,
            audioField: 'happyWanGenerateAudio', defaultGenerateAudio: true,
            inputMode: option.value.slice(-3), minimumReferenceImages: option.value.endsWith('-i2v') ? 1 : 0,
            ...(option.value.endsWith('-r2v') ? {
              minimumReferences: 1, referenceTaskTypeField: 'happyWanOperation',
              referenceTaskTypes: option.value.includes('-prime-') ? ['reference', 'edit', 'extend'] : ['reference', 'edit'],
              referenceDurationRange: { min: happyWan.reference.minSeconds, max: happyWan.reference.maxSeconds },
            } : {}),
          } : {}),
          ...(family.kind === 'magi' && !dec19.videoModels.includes(option.value) ? {
            sharedParameterContract: 'backend/src/shared/magi2Contract.mjs',
            endpoint: '/v1/video/generations', fixedResolution: magi2.resolution,
            promptMaxCharacters: magi2.maxPromptCharacters, modeField: 'magi2Mode', modes: magi2.modes,
            audioField: 'magi2GenerateAudio', defaultGenerateAudio: true, seedField: 'magi2Seed',
            referenceDurationRange: { min: magi2.reference.minSeconds, max: magi2.reference.maxSeconds },
            maxReferenceSecondsPerKind: magi2.reference.totalSecondsPerKind,
          } : {}),
          ...(family.kind==='heygen'?{sharedParameterContract:'backend/src/shared/nov21ModelsContract.mjs',endpoint:'/v1/video/generations',durationFromInput:true,defaultDuration:undefined,promptMaxCharacters:5000,avatarField:'heygenAvatar',voiceField:'heygenVoice',motionField:'heygenMotionPrompt',audioExcludesPromptAndVoice:true}:{}),
          ...(String(option.value).includes('-discount-') && family.kind === 'seedance25' ? { sharedParameterContract: 'backend/src/shared/seedanceDiscountContract.mjs', endpoint: '/v1/videos', supportsDraft: false, audioAlwaysOn: true, supportsLastFrameOutput: false, referenceTaskTypes: option.value.endsWith('-multi') ? ['reference'] : [] } : {}),
          ...(String(option.value).includes('-flash-') && family.kind === 'seedance25' ? {sharedParameterContract:'backend/src/shared/seedance25FlashContract.mjs',supportsDraft:false,referenceTaskTypes:['auto','reference','edit','extend'],referenceTaskTypeField:'seedance25ReferenceTaskType',referenceDuration:{min:2,max:30,totalMax:30}} : {}),
          ...(option.value !== dec16.kling.draft && String(option.value).endsWith('-draft-to-video') ? { noPrompt: true, inputMode: 'completed-draft-task-id', draftTaskIdField: 'seedance25DraftTaskId', outputFormats: ['mp4','mov'], outputResolution: 'native1080p', sharedParameterContract: 'backend/src/shared/seedream55DraftContract.mjs' } : {}),
          ...(option.value === models.TOPAZ_VIDEO_UPSCALE_MODEL ? {
            restorationModels: models.TOPAZ_VIDEO_CONTRACT.qualities,
            defaultRestorationModel: models.TOPAZ_VIDEO_CONTRACT.defaultQuality,
            restorationModelField: 'topazQuality', inputVideoUrlField: 'topazVideoUrl',
            endpoint: models.TOPAZ_VIDEO_CONTRACT.submitPath, noPrompt: true,
          } : {}),
        },
        option.disabled !== true,
      ));
    }
  }
  for (const option of seedance.LEGACY_SEEDANCE_MODEL_OPTIONS || []) {
    video.push(modelEntry('video', 'zhenzhen', option.value, option.label, 'seedance-2.0', {
      apiSource: 'zhenzhen-legacy',
    }));
  }
  for (const option of seedance.SEEDANCE_NZ_MODEL_OPTIONS || []) {
    if (option.value.includes('-discount-')) continue; // Already present via the Video node family.
    video.push(modelEntry('video', 'seedance-nz', option.value, option.label, 'seedance-2.0', {
      apiSource: 'seedance-nz',
    }));
  }

  const audio = [];
  for (const item of models.AUDIO_MODELS || []) {
    audio.push(modelEntry('audio', 'zhenzhen', item.id, item.label, 'suno', {
      mode: item.mode,
      description: item.description,
    }));
  }
  audio.push(
    modelEntry('audio', 'seedance-nz', seedanceNz.SEED_AUDIO_MODEL, seedanceNz.SEED_AUDIO_MODEL, 'seed-audio'),
    modelEntry('audio', 'seedance-nz', seedanceNz.WHISPER_MODEL, seedanceNz.WHISPER_MODEL, 'whisper'),
    ...[...dec24.tts,...dec24.asr].map(model=>{
      const inworld = model.startsWith('inworld-');
      return modelEntry('audio','seedance-nz',model,inworld?'Inworld':'Voxtral',inworld?'inworld':'voxtral',
        dec24.asr.includes(model) ? {endpoint:'/v1/audio/transcriptions',inputKinds:['audio'],outputKind:'text',responseFormats:['json','verbose_json']}
          : {endpoint:'/v1/audio/generations',inputKinds:['text'],promptMaxLength:inworld?4000:5000,outputFormat:'wav',voiceCatalog:'backend/src/shared/dec24MediaContract.json'});
    }),
    modelEntry('audio', 'seedance-nz', dec19.contract.asr, 'Stepfun', 'stepfun-asr', {
      endpoint:'/v1/audio/transcriptions',synchronous:true,inputKinds:['audio'],outputKinds:['text'],responseFormats:['json'],
    }),
    modelEntry('audio', 'seedance-nz', dec19.contract.tts.model, 'Step Audio TTS', 'step-audio-tts', {
      endpoint:'/v1/audio/generations',inputKinds:['text'],voices:dec19.contract.tts.voices,outputFormat:'wav',
    }),
    modelEntry('audio', 'seedance-nz', dec06.transcribe, 'MAI Transcribe 2.5', 'mai-transcribe', {
      endpoint: '/v1/audio/transcriptions', synchronous: true, outputKinds: ['text'], responseFormats: ['json', 'verbose_json'],
      timestampGranularities: ['segment', 'word'], speakerDiarization: true,
    }),
    modelEntry('audio', 'seedance-nz', 'suno', 'Suno', 'suno'),
    modelEntry('audio', 'grok-oauth', 'xai-tts', 'Grok TTS', 'grok-oauth'),
    modelEntry('audio', 'grok-oauth', 'xai-stt', 'Grok STT', 'grok-oauth'),
  );
  audio.push(modelEntry('audio','seedance-nz','qwen-audio-4-tts','Qwen 4 TTS','qwen3-tts',{
    inputKinds:['text'], outputKinds:['audio'],endpoint:'/v1/audio/speech',formats:['wav','mp3'],promptMaxLength:2000}),
    modelEntry('audio','seedance-nz','qwen-audio-4-asr','Qwen 4 ASR','qwen3-tts',{
    inputKinds:['audio'], outputKinds:['text'],endpoint:'/v1/audio/transcriptions'}));
  for (const model of [...seedanceNz.QWEN3_TTS_MODELS,...seedanceNz.NOV19_AUDIO_MODELS]) {
    audio.push(modelEntry('audio', 'seedance-nz', model, model, 'qwen3-tts'));
  }
  for (const model of [models.NB_LOWPRICE_DOUBAO_CONTRACT.audio.cloneModel, models.NB_LOWPRICE_DOUBAO_CONTRACT.audio.iclModel]) {
    const contract = models.NB_LOWPRICE_DOUBAO_CONTRACT.audio;
    const clone = model === contract.cloneModel;
    audio.push(modelEntry('audio', 'seedance-nz', model, model, 'seed-audio', {
      tabLabel: 'Seed Audio', orderedMultiOutput: true,
      ...(clone ? { speakerResultField: 'result_text', exactAudioReferences: 1, encodedSampleMaxBytes: contract.sampleMaxBytes }
        : { requiresSameAccountSpeaker: true, speakerInputHandle: 'speaker' }),
      promptCharacters: { min: (clone ? contract.clonePrompt : contract.iclPrompt)[0], max: (clone ? contract.clonePrompt : contract.iclPrompt)[1] },
      metadataFields: clone ? contract.cloneFields : contract.iclFields,
    }));
  }
  for (const model of seedanceNz.MINIMAX_AUDIO_MODELS || []) {
    audio.push(modelEntry('audio', 'seedance-nz', model, model, 'minimax'));
  }
  audio.push(modelEntry('audio', 'seedance-nz', seedTts3.model, 'Seed-TTS 3.0', 'seed-audio', {
    tabLabel: 'Seed Audio',
    sharedParameterContract: 'backend/src/shared/seedTts3Contract.json',
    promptCharacters: { min: 1, max: seedTts3.promptMaxChars },
    instructionsMaxChars: seedTts3.instructionsMaxChars,
    defaultVoice: seedTts3.defaultVoice,
    speed: seedTts3.speed,
    format: seedTts3.format, sampleRate: seedTts3.sampleRate, channels: seedTts3.channels,
    maxOutputs: 1, supportsReference: false,
  }));
  for (const model of dec02.audioModels) {
    const a = dec02.contract.audio, dub = model === a.dub, split = model === a.split, vo = a.voiceOver.includes(model);
    audio.push(modelEntry('audio','seedance-nz',model,model,'seed-audio',{
      tabLabel:'Seed Audio',endpoint:dub?'/v1/video/generations':'/v1/audio/generations',
      sharedParameterContract:'backend/src/shared/dec02MediaContract.json',
      outputs:dub?['video','audio']:['audio'],orderedMultiOutput:dub||split,
      requiredVideoInputs:dub||vo?1:0,
      ...(dub?{languages:a.languages,dialogueEnhancement:a.enhancement}:{
        promptCharacters:{min:1,max:5000}, formats:split?['wav','mp3']:a.formats,
        ...(split?{exactAudioReferences:1,maxOutputs:6}:{sampleRates:a.sampleRates,maxAudioReferences:6,maxImageReferences:vo?0:1}),
      }),
    }));
  }
  for (const model of seedanceNz.MUREKA_BGM_MODELS || []) {
    audio.push(modelEntry('audio', 'seedance-nz', model, model, 'mureka', {
      orderedMultiOutput: true,
      maxOutputs: 3,
    }));
  }
  audio.push(modelEntry('audio', 'seedance-nz', dec19.contract.lyria4.model, 'Lyria 4', 'lyria', {
    endpoint: '/v1/audio/generations', modelField: 'lyriaModel', inputKinds: ['text','audio'],
    promptMaxLength: dec19.contract.lyria4.promptMaxLength, maxRefAudios: 1,
    maxReferenceBytes: dec19.contract.lyria4.maxBytes, referenceFormats: ['mp3','wav'], outputFormat:'mp3',
  }));
  audio.push(modelEntry('audio', 'seedance-nz', seedanceNz.FLOWMUSIC_MODEL, 'Lyria / Flow Music', 'lyria', {
    description: 'Flow Music 官方九项音乐创作与处理能力；请求 model 固定为 flowmusic',
  }));

  for(const model of nov21.gemini.models)audio.push(modelEntry('audio','seedance-nz',model,model,'gemini-tts',{tabLabel:'Gemini 2.5 TTS',sharedParameterContract:'backend/src/shared/nov21ModelsContract.mjs',format:'wav',sampleRate:24000,channels:1}));
  const actions = [];
  for (const [model, spec] of Object.entries(require('../../../backend/src/shared/nzComfyApps.json'))) {
    const fields = {
      nodeType:'nzComfyApp', endpoint:'/v1/'+spec.kind+'/generations', group:spec.group,
      inputKinds:[...(spec.prompt ? ['text'] : []),...Object.keys(spec.inputs).map(k=>k.slice(0,-1))],
      outputCount:spec.outputs, sharedParameterContract:'backend/src/shared/nzComfyApps.json',
    };
    ({image,video,audio})[spec.kind].push(modelEntry(spec.kind,'seedance-nz',model,spec.en,'nzComfyApp',fields));
  }
  actions.push(actionEntry('model3d','seedance-nz',nov21.miora.model,nov21.miora.model,'miora-3d','model3d',{tab:'Miora 3D',endpoint:'/v1/3d/generations',viewOrder:nov21.miora.views,maximumReferenceImages:8,sharedParameterContract:'backend/src/shared/nov21ModelsContract.mjs',preserveAllFiles:true}));
  for (const item of tripo3d.contract.models) actions.push(actionEntry('model3d', 'seedance-nz', item.id, item.id, 'tripo-3d', 'model3d', {
    tab: 'Tripo 3D', endpoint: '/v1/3d/generations', family: item.group, mode: item.mode,
    viewOrder: item.mode === 'multiview' ? tripo3d.contract.views : [],
    metadataFields: tripo3d.contract.familyFields[item.group].filter(field => field !== 'prompt'),
    conditionalFieldContract: 'backend/src/shared/tripo3dContract.mjs',
  }));
  for(const model of newModels.models3d)actions.push(actionEntry('model3d','seedance-nz',model,model,model.startsWith('hitem')?'hitem3d':'meshy','model3d',{
    tab:model.startsWith('hitem')?'hitem3d':'meshy',endpoint:'/v1/3d/generations',orderedImageViews:model===newModels.contract.meshy.textModel?0:model.includes('multi')?4:1,
    minimumReferenceImages:model===newModels.contract.meshy.textModel?0:model.includes('multi')?2:1,viewOrder:model===newModels.contract.meshy.textModel?[]:model.includes('multi')?newModels.contract.hitem.views:['front'],
    ...(model.startsWith('hitem')?{requestTypes:newModels.contract.hitem.requestTypes,resolutions:model.includes('portrait')?['1536pro']:newModels.contract.hitem.resolutions,face:{minimum:100000,maximum:2000000}}:{optionalControls:['topology','target_polycount','symmetry_mode',...newModels.contract.meshy.booleans.filter(field=>model!==newModels.contract.meshy.textModel||field!=='should_texture'),...(model===newModels.contract.meshy.textModel?['art_style','enable_prompt_expansion']:[])],...(model===newModels.contract.meshy.textModel?{prompt:{minLength:1,maxLength:newModels.contract.meshy.maxPromptCharacters},artStyles:newModels.contract.meshy.artStyles.filter(v=>v!=='api_default')}:{})})
  }));
  for (const model of seedanceNz.HUNYUAN3D_MODELS || []) {
    const h = dec02.contract.hunyuan, v36=dec02.model3d.includes(model);
    actions.push(actionEntry('model3d', 'seedance-nz', model, model, 'hunyuan-3d', 'model3d', {
      tab: 'Hunyuan 3D',
      endpoint: '/v1/3d/generations',
      orderedImageViews: model === seedanceNz.HUNYUAN3D_IMAGE_MODEL || model === h.image ? 8 : 0,
      faceCount: v36 ? { minimum: 1000, maximum: 2000000, default: h.defaultFaces } : { minimum: 10000, maximum: 1500000, default: 500000 },
      generateTypes: v36 ? h.generateTypes : [...(seedanceNz.HUNYUAN3D_GENERATE_TYPES || [])],
      ...(v36 ? { sharedParameterContract:'backend/src/shared/dec02MediaContract.json',
        ...(model === h.image ? { viewOrder:['front',...h.views] } : {promptCharacters:{min:1,max:1024},styles:h.styles}),
        textureFormats:h.textureFormats,textureResolutions:h.textureResolutions,preserveAllFiles:true,
      } : {}),
      enablePbrDefault: false,
    }));
  }
  for (const model of [...dec24.embeddings,dec24.snap]) {
    const snap = model === dec24.snap;
    actions.push(actionEntry('llm','seedance-nz',model,snap?'SubQ Snap':'Text embedding','llm','text',{
      endpoint:snap?'/v1/decisions':'/v1/embeddings',synchronous:true,streaming:false,inputKinds:snap?['text','image']:['text'],
      requestFields:snap?['state','questions']:['input'],modelField:'decisionModel',
    }));
  }
  actions.push(actionEntry('llm','seedance-nz',dec19.contract.decision.model,'Structured decision','llm','text',{
    endpoint:'/v1/decisions',synchronous:true,streaming:false,inputKinds:['text'],requestFields:['state','questions'],
  }));
  for (const item of models.SUNO_NZ_ACTIONS || []) {
    actions.push(actionEntry(
      'audio',
      'seedance-nz',
      item.value,
      item.label,
      'suno',
      item.resultFamily,
      {
        action: item.action,
        requiredFields: item.requiredFields,
        referenceType: item.referenceType,
        allowedVersions: item.allowedVersions,
        ...(item.value === dec18.suno.download ? { formats: dec18.suno.formats, formatField: 'sunoDownloadFormats' } : {}),
        defaultVersion: item.defaultVersion,
      },
    ));
  }
  for (const [operation, spec] of Object.entries(seedanceNz.FLOWMUSIC_ACTION_SPECS || {})) {
    actions.push(actionEntry(
      spec.resultFamily === 'video' ? 'video' : spec.resultFamily === 'text' ? 'text' : 'audio',
      'seedance-nz',
      operation,
      operation,
      'lyria',
      spec.resultFamily,
      {
        action: spec.action,
        requiredFields: spec.requiredFields,
        allowedFields: spec.allowedFields,
        fixedModel: seedanceNz.FLOWMUSIC_MODEL,
        supportsLyria35: spec.supportsLyria35,
      },
    ));
  }
  for (const item of midjourney.MIDJOURNEY_NZ_ACTIONS || []) {
    actions.push(actionEntry(
      item.result === 'video' ? 'video' : item.result === 'text' ? 'text' : 'image',
      'seedance-nz',
      item.value,
      item.label,
      'midjourney',
      item.result,
      {
        summary: item.summary,
        ...(['midjourney-imagine', 'midjourney-edits'].includes(item.value) ? {
          versions: [...midjourney.MIDJOURNEY_NZ_VERSION_CONTRACT.mainVersions.filter(v=>v!=='9' || item.value==='midjourney-imagine'), ...midjourney.MIDJOURNEY_NZ_VERSION_CONTRACT.nijiVersions],
          nijiDefault: midjourney.MIDJOURNEY_NZ_VERSION_CONTRACT.nijiDefault,
          niji8Unsupported: midjourney.MIDJOURNEY_NZ_VERSION_CONTRACT.niji8Unsupported,
        } : {}),
      },
    ));
  }

  const catalog = {
    schema: 't8-creative-runtime-catalog-v1',
    sourceDigest: sourceDigest(),
    generatedFrom: SOURCE_PATHS.map((filename) => path.relative(ROOT, filename).replace(/\\/g, '/')),
    platforms: Object.entries(PLATFORM_META).map(([id, value]) => ({ id, ...value })),
    llm: deduplicate(llm),
    image: deduplicate(image),
    video: deduplicate(video),
    audio: deduplicate(audio),
    actions: deduplicate(actions),
  };
  catalog.counts = {
    llm: catalog.llm.length,
    image: catalog.image.length,
    video: catalog.video.length,
    audio: catalog.audio.length,
    actions: catalog.actions.length,
  };
  return catalog;
}

function runtimeCatalogArtifact(catalog = buildRuntimeCatalog()) {
  return `${JSON.stringify(catalog, null, 2)}\n`;
}

module.exports = {
  BACKEND_TARGET,
  CLI_TARGET,
  SOURCE_PATHS,
  buildRuntimeCatalog,
  runtimeCatalogArtifact,
};
