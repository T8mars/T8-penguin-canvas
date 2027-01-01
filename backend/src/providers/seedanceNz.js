const crypto = require('crypto');
const comfyApps = require('./nzComfyApps');
function buildComfyApp(request,key,options) {
  return comfyApps.build(request,key,options,{read:mediaBuffer,upload:uploadMedia,probe:probeFashVsrInput,duration:probeSeedance25ReferenceDuration});
}
const { spawn } = require('child_process');
const fs = require('fs');
const net = require('node:net');
const os = require('os');
const path = require('path');
const sharp = require('sharp');
const tls = require('tls');
const { Agent, fetch: undiciFetch } = require('undici');
const config = require('../config');
const {
  isT8LocalMediaPath,
  mimeFromPath,
  normalizeT8LocalMediaRef,
  resolveMediaRef,
  assertResolvedMediaBuffer,
} = require('./mediaResolver');
const { providerTrace } = require('./providerTrace');
const {
  resolveTunPublicDns,
  isPrivateAddress,
  safeRemoteMediaFetch,
} = require('../utils/safeRemoteMediaFetch');
const { providerIdempotencyHeaders } = require('../services/providerSubmissionContext');
const { resolveBundledFfprobe, resolveBundledFfmpeg } = require('./llmMedia');
const NB_FLUX_VIDU = require('../shared/nb21FluxViduQ4Contract.json');
const TOPAZ_VIDEO_CONTRACT = require('../shared/topazVideoContract.json');
const NOV19_CONTRACT = require('../shared/nov19ModelsContract.json');
const NOV21_CONTRACT = require('../shared/nov21ModelsContract.json');
const dec19 = require('./dec19Media');
const dec24 = require('./dec24Media');
const MAGI2_CONTRACT = require('../shared/magi2Contract.json');
const HAPPYWAN_CONTRACT = require('../shared/happyWanContract.json');
let nov21Promise;
const nov21Api = () => nov21Promise ||= import('../shared/nov21ModelsContract.mjs').then(m => m.createNov21ModelsContract(NOV21_CONTRACT));
const NOV19_VOICES = require('../shared/qwenAudio31Voices.json');
const NOV19_AUDIO_MODELS = new Set(NOV19_CONTRACT.audio.models);
let nov19Promise;
const nov19Api = () => nov19Promise ||= import('../shared/nov19ModelsContract.mjs').then(m => m.createNov19ModelsContract(NOV19_CONTRACT,NOV19_VOICES));
const MAI_IMAGE_CONTRACT = require('../shared/maiImageContract.json');
const H3_TURBO_CONTRACT = require('../shared/h3TurboContract.json');
const discountContract = require('../shared/seedanceDiscountContract.json');
let discountPromise;
const discountApi = () => discountPromise ||= import('../shared/seedanceDiscountContract.mjs').then(m => m.createSeedanceDiscountContract(discountContract));
const SD25_FLASH = require('../shared/seedance25FlashContract.json');
let sd25FlashPromise;
const sd25FlashApi = () => sd25FlashPromise ||= import('../shared/seedance25FlashContract.mjs').then(m => m.createSeedance25FlashContract(SD25_FLASH));
let h3TurboPromise;
const h3TurboApi = () => h3TurboPromise ||= import('../shared/h3TurboContract.mjs').then(m => m.createH3TurboContract(H3_TURBO_CONTRACT));
const MOSS_IMAGE_CONTRACT = require('../shared/mossImageContract.json');
const previewMuseFlux = require('./previewMuseFlux');
const g26Krea3d = require('./g26Krea3d');
const dec02 = require('./dec02Media');
const dec06 = require('./dec06Media');
const { buildMotionVideoPayload, normalizeMotionVideoResponse, motionError } = require('./motionVideoContract');
const NB_DOUBAO = require('../shared/nbLowpriceDoubaoContract.json');
const SEED_TTS_3 = require('../shared/seedTts3Contract.json');
const { isDoubaoVoiceModel, buildDoubaoVoicePayload } = require('./doubaoVoiceContract');
const NB_LOWPRICE_MODELS = new Set(NB_DOUBAO.banana.models);
const BANANA3_BUDGET = require('../shared/banana3BudgetContract.json');
const MAI_IMAGE_MODELS = new Set([...MAI_IMAGE_CONTRACT.models,...NOV19_CONTRACT.mai.models]);
const ZHENZHEN_IMAGE_NB_21_MODEL = NB_FLUX_VIDU.banana21.model;
const FLUX3_IMAGE_MODEL = NB_FLUX_VIDU.flux.model;
const VIDU_Q4_MODELS = new Set(NB_FLUX_VIDU.viduQ4.models);
const { withFfmpegProcessSlot } = require('../utils/ffmpegProcessQueue');
const {
  MIN_PROVIDER_MEDIA_TIMEOUT_MS,
  normalizeProviderMediaTimeoutMs, normalizeProviderLlmTimeoutMs,
} = require('./providerTimeoutPolicy');

const PROVIDER_ID = 'seedance-nz';
const BASE_URL = config.ZHENZHEN_SD2_BASE_URL;
const TASK_TYPES = new Set(['t2v', 'i2v', 'multi']);
const TIERS = new Set(['standard', 'fast', 'mini']);
const RATIOS = new Set(['adaptive', '16:9', '4:3', '1:1', '3:4', '9:16', '21:9']);
const RESOLUTIONS = new Set(['480p', '720p', '1080p', '2k', '4k', 'native1080p', 'native4k']);
const SEEDANCE25_T2V_MODELS = new Set([
  'seedance-2.5-global-standard-t2v',
  'seedance-2.5-standard-t2v',
  ...SD25_FLASH.models.filter(model => model.endsWith('-t2v')),
]);
const SEEDANCE25_I2V_MODELS = new Set([
  'seedance-2.5-global-standard-i2v',
  'seedance-2.5-standard-i2v',
  ...SD25_FLASH.models.filter(model => model.endsWith('-i2v')),
]);
const SEEDANCE25_MULTI_MODELS = new Set([
  'seedance-2.5-global-standard-multi',
  'seedance-2.5-standard-multi',
  ...SD25_FLASH.models.filter(model => model.endsWith('-multi')),
]);
const SEEDANCE25_MODELS = new Set([
  ...require('../shared/seedream55DraftContract.json').draftModels,
  ...SEEDANCE25_T2V_MODELS,
  ...SEEDANCE25_I2V_MODELS,
  ...SEEDANCE25_MULTI_MODELS,
]);
const SEEDANCE25_RESOLUTIONS = new Set(['480p', '720p', '1080p', '2k', '4k', 'native1080p']);
const SEEDANCE25_PROMPT_MAX_LENGTH = 20480;
const SEEDANCE25_DEFAULT_SECONDS = 5;
const SEEDANCE25_DEFAULT_RESOLUTION = '720p';
const SEEDANCE25_REFERENCE_MIN_SECONDS = 2;
const SEEDANCE25_REFERENCE_MAX_SECONDS = 30;
const SEEDANCE25_REFERENCE_TOTAL_SECONDS = 30;
const SEEDANCE25_IMAGE_MAX_BYTES = 30 * 1024 * 1024;
const SEEDANCE25_MEDIA_MAX_BYTES = 50 * 1024 * 1024;
const SEEDANCE25_IMAGE_MIMES = Object.freeze(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const SEEDANCE25_VIDEO_MIMES = Object.freeze(['video/mp4']);
const SEEDANCE25_AUDIO_MIMES = Object.freeze(['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/wave']);
const SEEDANCE25_MULTI_LIMITS = Object.freeze({
  images: 30,
  videos: 10,
  audios: 10,
  total: 50,
});
const seedreamNzContract = require('../shared/seedreamNzContract.json');
const IMAGE_MODEL_PAIRS = Object.fromEntries(Object.entries(seedreamNzContract.families)
  .map(([family, contract]) => [family, contract.models]));
const ZHENZHEN_IMAGE_G2_T2I_MODEL = 'zhenzhen-image-g2-t2i';
const ZHENZHEN_IMAGE_G2_I2I_MODEL = 'zhenzhen-image-g2-i2i';
const ZHENZHEN_IMAGE_G2_MODELS = new Set([
  ZHENZHEN_IMAGE_G2_T2I_MODEL,
  ZHENZHEN_IMAGE_G2_I2I_MODEL,
]);
const ZHENZHEN_IMAGE_G_V2_LOWPRICE_MODEL = 'zhenzhen-image-g-v2-lowprice';
const ZHENZHEN_IMAGE_G25_LOWPRICE_MODEL = 'zhenzhen-image-g-v2.5-lowprice';
const ZHENZHEN_IMAGE_G25_FLARE_MODEL = 'zhenzhen-image-g-v2.5-flare';
const ZHENZHEN_IMAGE_G25_SUNBURST_MODEL = 'zhenzhen-image-g-v2.5-sunburst';
const ZHENZHEN_IMAGE_G25_OFFICIAL_MODELS = new Set([
  ZHENZHEN_IMAGE_G25_FLARE_MODEL,
  ZHENZHEN_IMAGE_G25_SUNBURST_MODEL,
]);
const ZHENZHEN_IMAGE_G25_MODELS = new Set([
  ZHENZHEN_IMAGE_G25_LOWPRICE_MODEL,
  ...ZHENZHEN_IMAGE_G25_OFFICIAL_MODELS,
]);
const ZHENZHEN_IMAGE_G25_RESOLUTIONS = new Set(['1k', '2k', '4k']);
const ZHENZHEN_IMAGE_G25_LOWPRICE_SIZES = new Set([
  'auto', '1:1', '1:3', '3:1', '16:9', '9:16', '4:3', '3:4',
  '3:2', '2:3', '5:4', '4:5', '2:1', '1:2', '21:9', '9:21',
]);
const ZHENZHEN_IMAGE_G25_OFFICIAL_SIZES = new Set([
  'preserve_reference', 'auto', '1:1', '3:2', '2:3', '4:3', '3:4',
  '5:4', '4:5', '16:9', '9:16', '2:1', '1:2', '21:9', '9:21',
  '3:1', '1:3', 'custom',
]);
const ZHENZHEN_IMAGE_G25_QUALITIES = new Set(['auto', 'low', 'medium', 'high', 'xhigh', 'max']);
const ZHENZHEN_IMAGE_G25_OUTPUT_FORMATS = new Set(['png', 'jpeg', 'webp']);
const ZHENZHEN_IMAGE_G25_BACKGROUNDS = new Set(['auto', 'transparent', 'opaque']);
const ZHENZHEN_IMAGE_G25_MODERATION = new Set(['low', 'auto']);
const ZHENZHEN_IMAGE_G25_PROMPT_MAX_LENGTH = 5000;
const ZHENZHEN_IMAGE_GK_V2_MODEL = 'zhenzhen-image-gk-v2';
const ZHENZHEN_IMAGE_GK_V2_EDIT_MODEL = 'zhenzhen-image-gk-v2-edit';
const ZHENZHEN_IMAGE_GK_V2_SEGMENT_MODEL = 'zhenzhen-image-gk-v2-segment';
const ZHENZHEN_IMAGE_GK_V2_REGION_EDIT_MODEL = 'zhenzhen-image-gk-v2-region-edit';
const ZHENZHEN_IMAGE_GK_V15_MODEL = 'zhenzhen-image-gk-v15';
const GK_V15_EDIT = require('../shared/grok15ImageEditContract.json');
const ZHENZHEN_IMAGE_GK_V15_EDIT_MODEL = 'zhenzhen-image-gk-v15-edit';
const ZHENZHEN_IMAGE_NB_2_LITE_MODEL = 'zhenzhen-image-nb-2-lite';
const ZHENZHEN_IMAGE_NB_2_MODEL = 'zhenzhen-image-nb-2';
const ZHENZHEN_IMAGE_NB_PRO_MODEL = 'zhenzhen-image-nb-pro';
const ZHENZHEN_IMAGE_NB_MODELS = new Set([
  ...NB_LOWPRICE_MODELS,
  BANANA3_BUDGET.lowprice, BANANA3_BUDGET.standard, BANANA3_BUDGET.layers, BANANA3_BUDGET.layersLowprice,
  ZHENZHEN_IMAGE_NB_21_MODEL,
  ZHENZHEN_IMAGE_NB_2_LITE_MODEL,
  ZHENZHEN_IMAGE_NB_2_MODEL,
  ZHENZHEN_IMAGE_NB_PRO_MODEL,
]);
const ZHENZHEN_APIMART_IMAGE_MODELS = new Set([
  ...g26Krea3d.imageModels,
  ...previewMuseFlux.imageModels,
  MOSS_IMAGE_CONTRACT.model,
  MOSS_IMAGE_CONTRACT.jc.model,
  MOSS_IMAGE_CONTRACT.portrait.model,
  MOSS_IMAGE_CONTRACT.krea.model,
  NOV19_CONTRACT.kling.model,
  NOV21_CONTRACT.longImage.model,
  ...MAI_IMAGE_MODELS,
  FLUX3_IMAGE_MODEL,
  ZHENZHEN_IMAGE_G_V2_LOWPRICE_MODEL,
  ...ZHENZHEN_IMAGE_G25_MODELS,
  ZHENZHEN_IMAGE_GK_V2_MODEL,
  ZHENZHEN_IMAGE_GK_V2_EDIT_MODEL,
  ZHENZHEN_IMAGE_GK_V2_SEGMENT_MODEL,
  ZHENZHEN_IMAGE_GK_V2_REGION_EDIT_MODEL,
  ZHENZHEN_IMAGE_GK_V15_MODEL,
  ZHENZHEN_IMAGE_GK_V15_EDIT_MODEL,
  ...ZHENZHEN_IMAGE_NB_MODELS,
]);
const QWEN_IMAGE_30_T2I_MODELS = new Set([
  'qwen-image-3.0-t2i',
  'qwen-image-3.0-pro-t2i',
  'qwen-image-3.0-global-t2i',
  'qwen-image-3.0-global-pro-t2i',
]);
const QWEN_IMAGE_30_I2I_MODELS = new Set([
  'qwen-image-3.0-i2i',
  'qwen-image-3.0-pro-i2i',
  'qwen-image-3.0-global-i2i',
  'qwen-image-3.0-global-pro-i2i',
]);
const QWEN_IMAGE_30_MODELS = new Set([
  'qwen-image-3.0-t2i',
  'qwen-image-3.0-i2i',
  'qwen-image-3.0-pro-t2i',
  'qwen-image-3.0-pro-i2i',
  'qwen-image-3.0-global-t2i',
  'qwen-image-3.0-global-i2i',
  'qwen-image-3.0-global-pro-t2i',
  'qwen-image-3.0-global-pro-i2i',
]);
const QWEN_IMAGE_30_SIZING_MODES = new Set(['auto', 'ratio', 'custom_size']);
const QWEN_IMAGE_30_RESOLUTIONS = new Set(['1k', '2k']);
const QWEN_IMAGE_30_RATIOS = new Set([
  '1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9',
]);
const QWEN_IMAGE_30_PROMPT_MIN_LENGTH = 5;
const QWEN_IMAGE_30_PROMPT_MAX_LENGTH = 2000;
const QWEN_IMAGE_30_MAX_REFERENCE_IMAGES = 3;
const QWEN_IMAGE_GLOBAL_21_MODEL = 'qwen-image-global-2.1';
const QWEN_IMAGE_GLOBAL_21_RESOLUTIONS = new Set(['1k', '2k', '4k']);
const QWEN_IMAGE_GLOBAL_21_RATIOS = new Set(['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9']);
const QWEN_IMAGE_GLOBAL_21_MAX_REFERENCE_IMAGES = 10;
const ZHENZHEN_IMAGE_GK_V2_EDIT_RATIOS = new Set([
  'auto', '16:9', '19.5:9', '1:1', '1:2', '20:9', '2:1',
  '2:3', '3:2', '3:4', '4:3', '9:16', '9:19.5', '9:20',
]);
const ZHENZHEN_IMAGE_GK_V2_EDIT_RESOLUTIONS = new Set(['1k', '2k']);
const ZHENZHEN_IMAGE_GK_V2_EDIT_MAX_IMAGES = 3;
const WAN27_GLOBAL_T2I_MODEL = 'wan-2.7-global-t2i';
const WAN27_GLOBAL_I2I_MODEL = 'wan-2.7-global-i2i';
const WAN27_GLOBAL_I2I_PRO_MODEL = 'wan-2.7-global-i2i-pro';
const WAN27_GLOBAL_I2I_MODELS = new Set([WAN27_GLOBAL_I2I_MODEL, WAN27_GLOBAL_I2I_PRO_MODEL]);
const WAN27_GLOBAL_IMAGE_MODELS = new Set([
  WAN27_GLOBAL_T2I_MODEL,
  ...WAN27_GLOBAL_I2I_MODELS,
]);
const WAN27_GLOBAL_T2I_PROMPT_MAX_LENGTH = 5000;
const WAN27_GLOBAL_I2I_PROMPT_MAX_LENGTH = 2048;
const WAN27_GLOBAL_MAX_REFERENCE_IMAGES = 9;
const SEEDREAM_LAYER_DECOMPOSITION_MODEL = 'seedream-v5-pro-layer-decomposition';
const DOLA_SEEDREAM_LAYER_DECOMPOSITION_MODEL = 'dola-seedream-5.0-pro-layer-decomposition';
const SEEDREAM_LAYER_DECOMPOSITION_MODELS = new Set(seedreamNzContract.layerModels);
const SEEDREAM_LAYER_RESOLUTIONS = new Set(['auto', '1k', '1.5k', '2k']);
const SEEDREAM_LAYER_OUTPUT_FORMATS = new Set(['jpeg', 'png']);
const SEEDREAM_LAYER_PROMPT_MAX_LENGTH = 2000;
const SEEDREAM_LAYER_SOURCE_MAX_BYTES = 30 * 1024 * 1024;
const VOSR2_IMAGE_UPSCALE_MODEL = 'vosr2-image-upscale';
const ZHENZHEN_VIDEO_G_OMNI_FLASH_MODEL = 'zhenzhen-video-g-omni-flash';
const ZHENZHEN_VIDEO_G_OMNI_FLASH_LOWPRICE_MODEL = 'zhenzhen-video-g-omni-flash-lowprice';
const ZHENZHEN_VIDEO_G_OMNI_11_FLASH_LOWPRICE_MODEL = 'zhenzhen-video-g-omni-1.1-flash-lowprice';
const ZHENZHEN_VIDEO_GK_V15_MODEL = 'zhenzhen-video-gk-v15';
const ZHENZHEN_VIDEO_V31_FAST_MODEL = 'zhenzhen-video-v31-fast';
const ZHENZHEN_VIDEO_V31_QUALITY_MODEL = 'zhenzhen-video-v31-quality';
const ZHENZHEN_VIDEO_V31_LITE_MODEL = 'zhenzhen-video-v31-lite';
const ZHENZHEN_APIMART_VIDEO_MODELS = new Set([
  ...Object.keys(require('../shared/flashVideoContract.json').models),
  ZHENZHEN_VIDEO_G_OMNI_FLASH_MODEL,
  ZHENZHEN_VIDEO_G_OMNI_FLASH_LOWPRICE_MODEL,
  ZHENZHEN_VIDEO_G_OMNI_11_FLASH_LOWPRICE_MODEL,
  ZHENZHEN_VIDEO_GK_V15_MODEL,
  ZHENZHEN_VIDEO_V31_FAST_MODEL,
  ZHENZHEN_VIDEO_V31_QUALITY_MODEL,
  ZHENZHEN_VIDEO_V31_LITE_MODEL,
]);
const ZHENZHEN_APIMART_GK_RATIOS = new Set(['1:1', '16:9', '9:16', '3:2', '2:3']);
const ZHENZHEN_IMAGE_NB_STANDARD_RATIOS = new Set([
  '1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9',
]);
const ZHENZHEN_IMAGE_NB_EXTREME_RATIOS = new Set([
  '1:1', '1:4', '1:8', '2:3', '3:2', '3:4', '4:1',
  '4:3', '4:5', '5:4', '8:1', '9:16', '16:9', '21:9',
]);
const ZHENZHEN_APIMART_VEO_RATIOS = new Set(['16:9', '9:16']);
const ZHENZHEN_APIMART_VEO_RESOLUTIONS = new Set(['720p', '1080p', '4k']);
const HUNYUAN3D_TEXT_MODEL = 'hunyuan3d-v3.1-text-to-3d';
const HUNYUAN3D_IMAGE_MODEL = 'hunyuan3d-v3.1-image-to-3d';
const HUNYUAN3D_MODELS = new Set([HUNYUAN3D_TEXT_MODEL, HUNYUAN3D_IMAGE_MODEL, ...dec02.model3d]);
const HUNYUAN3D_GENERATE_TYPES = new Set(['Normal', 'Geometry', 'Sketch']);
const WHISPER_MODEL = 'whisper-1';
const WHISPER_RESPONSE_FORMATS = new Set(['json', 'verbose_json', 'srt', 'text', 'vtt']);
const WHISPER_FILE_EXTENSIONS = new Set(['.mp3', '.wav', '.flac', '.m4a', '.mp4', '.ogg', '.opus', '.aac', '.aiff', '.aif']);
const WHISPER_MAX_SEGMENTS = 2000;
const WHISPER_MAX_SEGMENT_TEXT_LENGTH = 4000;
const WHISPER_MAX_SEGMENT_TEXT_TOTAL = 1_000_000;
const ZHENZHEN_IMAGE_G2_RATIOS = new Set(RATIOS);
const IMAGE_MODELS = new Set([
  ...comfyApps.image,
  ...dec06.imageModels,
  H3_TURBO_CONTRACT.minimax.model, H3_TURBO_CONTRACT.qwen.model,
  ...Object.values(IMAGE_MODEL_PAIRS).flat(),
  ...ZHENZHEN_IMAGE_G2_MODELS,
  ...ZHENZHEN_APIMART_IMAGE_MODELS,
  ...QWEN_IMAGE_30_MODELS, 'qwen-image-3.5-t2i', 'qwen-image-3.5-i2i',
  QWEN_IMAGE_GLOBAL_21_MODEL,
  ...WAN27_GLOBAL_IMAGE_MODELS,
  ...SEEDREAM_LAYER_DECOMPOSITION_MODELS,
  VOSR2_IMAGE_UPSCALE_MODEL,
]);
const IMAGE_RESOLUTIONS = new Set(['1k', '2k']);
const IMAGE_OUTPUT_FORMATS = new Set(['jpeg', 'png']);
const HAPPYHORSE_MODELS = new Set([
  'happyhorse-1.1-t2v',
  'happyhorse-1.1-i2v',
  'happyhorse-1.1-r2v',
]);
const HAPPYHORSE_RESOLUTIONS = new Set(['720p', '1080p']);
const WAN27_SPICY_MODEL = 'wan-2.7-spicy-i2v';
const WAN27_SPICY_RESOLUTIONS = new Set(['720p', '1080p']);
const WAN30_I2V_MODELS = new Set([
  'wan-3.0-i2v',
  'wan-3.0-global-i2v',
  'wan-3.0-prime-i2v',
  'wan-3.0-global-prime-i2v',
]);
const WAN30_R2V_MODELS = new Set([
  'wan-3.0-r2v',
  'wan-3.0-global-r2v',
  'wan-3.0-prime-r2v',
  'wan-3.0-global-prime-r2v',
]);
const WAN30_MODELS = new Set([...WAN30_I2V_MODELS, ...WAN30_R2V_MODELS]);
const WAN30_THINKING_MODELS = new Set(['wan-3.0-global-i2v', 'wan-3.0-global-r2v']);
const WAN30_SECONDS = new Set(['auto', ...Array.from({ length: 29 }, (_, index) => String(index + 2))]);
const WAN30_RESOLUTIONS = new Set(['480P', '720P', '1080P']);
const WAN30_RATIOS = new Set(['adaptive', '16:9', '4:3', '1:1', '3:4', '9:16']);
const WAN30_PROMPT_MAX_LENGTH = 20000;
const WAN30_MAX_IMAGES = 10;
const WAN30_MAX_VIDEOS = 5;
const WAN30_MAX_AUDIOS = 5;
const KLING_T2V_MODELS = new Set([
  'kling-v3.0-std-t2v',
  'kling-v3.0-pro-t2v',
  'kling-v3-turbo-std-t2v',
  'kling-v3-turbo-pro-t2v',
  'kling-v3-4k-t2v',
  'kling-o3-std-t2v',
  'kling-o3-pro-t2v',
  'kling-o3-4k-t2v',
]);
const KLING_I2V_MODELS = new Set([
  'kling-v3.0-std-i2v',
  'kling-v3.0-pro-i2v',
  'kling-v3-turbo-std-i2v',
  'kling-v3-turbo-pro-i2v',
  'kling-v3-4k-i2v',
  'kling-o3-std-i2v',
  'kling-o3-pro-i2v',
  'kling-o3-4k-i2v',
]);
const KLING_R2V_MODELS = new Set([
  'kling-o3-std-r2v',
  'kling-o3-pro-r2v',
  'kling-o3-4k-r2v',
]);
const KLING_EDIT_MODELS = new Set([
  'kling-o3-std-edit',
  'kling-o3-pro-edit',
]);
const KLING_VIDEO_MODELS = new Set([...KLING_T2V_MODELS, ...KLING_I2V_MODELS, ...KLING_R2V_MODELS]);
const klingV4 = require('./klingV4');
const KLING_V4_MODELS = new Set(klingV4.contract.models);
const KLING_MODELS = new Set([...KLING_VIDEO_MODELS, ...KLING_EDIT_MODELS, ...KLING_V4_MODELS]);
const KLING_SECONDS = new Set(['5', '10']);
const KLING_PROMPT_MAX_LENGTH = 20480;
const KLING_MAX_REFERENCE_IMAGES = 4;
const ZHENZHEN_UPSCALER_MODEL = 'zhenzhen-upscaler';
const ZHENZHEN_UPSCALER_RESOLUTIONS = new Set(['720p', '1080p', '2k', '4k']);
const FASHVSR_VIDEO_UPSCALE_MODEL = 'FlashVSR_video_upscale';
const LEGACY_FASHVSR_VIDEO_UPSCALE_MODEL = 'FashVSR_video_upscale';
const VOSR2_VIDEO_UPSCALE_MODEL = 'vosr2-video-upscale';
const ANIMATE_MOTION_TRANSFER_MODEL = 'animate-motion-transfer';
const ANIMATE_MOTION_TRANSFER_RESOLUTIONS = new Set(['480p', '720p', '1080p']);
const ANIMATE_MOTION_TRANSFER_POSE_METHODS = new Set(['vitpose', 'sdpose', 'wuwupose']);
const FASHVSR_MIN_SECONDS = 3;
const FASHVSR_MAX_SECONDS = 15;
const HAILUO23_T2V_MODELS = new Set([
  'hailuo-2.3-t2v-standard',
  'hailuo-2.3-t2v-pro',
]);
const HAILUO23_I2V_MODELS = new Set([
  'hailuo-2.3-i2v-standard',
  'hailuo-2.3-i2v-pro',
  'hailuo-2.3-fast-i2v',
  'hailuo-2.3-fast-pro-i2v',
]);
const HAILUO23_MODELS = new Set([...HAILUO23_T2V_MODELS, ...HAILUO23_I2V_MODELS]);
const HAILUO23_RESOLUTIONS = new Set(['768p', '1080p']);
const HAILUO23_SECONDS = new Set(['6', '10']);
const HAILUO23_PROMPT_MAX_LENGTH = 2000;
const HAILUO23_MIN_IMAGE_SHORT_EDGE = 301;
const HAILUO23_MIN_ASPECT_RATIO = 2 / 5;
const HAILUO23_MAX_ASPECT_RATIO = 5 / 2;
const HAILUO_H3_T2V_MODEL = 'hailuo-h3-t2v';
const HAILUO_H3_I2V_MODEL = 'hailuo-h3-i2v';
const HAILUO_H3_MULTI_MODEL = 'hailuo-h3-multi';
const HAILUO_H3_GLOBAL_T2V_MODEL = 'hailuo-h3-global-t2v';
const HAILUO_H3_GLOBAL_I2V_MODEL = 'hailuo-h3-global-i2v';
const HAILUO_H3_GLOBAL_MULTI_MODEL = 'hailuo-h3-global-multi';
const HAILUO_H3_MAX_T2V_MODEL = 'hailuo-h3-max-t2v';
const HAILUO_H3_MAX_I2V_MODEL = 'hailuo-h3-max-i2v';
const HAILUO_H3_MAX_TURBO_T2V_MODEL = 'hailuo-h3-max-turbo-t2v';
const HAILUO_H3_MAX_TURBO_I2V_MODEL = 'hailuo-h3-max-turbo-i2v';
const HAILUO_H3_MAX_T2V_MODELS = new Set([
  HAILUO_H3_MAX_T2V_MODEL,
  HAILUO_H3_MAX_TURBO_T2V_MODEL,
]);
const HAILUO_H3_MAX_I2V_MODELS = new Set([
  HAILUO_H3_MAX_I2V_MODEL,
  HAILUO_H3_MAX_TURBO_I2V_MODEL,
]);
const HAILUO_H3_MAX_TURBO_MODELS = new Set([
  HAILUO_H3_MAX_TURBO_T2V_MODEL,
  HAILUO_H3_MAX_TURBO_I2V_MODEL,
]);
const HAILUO_H3_MAX_MODELS = new Set([
  ...HAILUO_H3_MAX_T2V_MODELS,
  ...HAILUO_H3_MAX_I2V_MODELS,
]);
const MINIMAX_H3_V2_MODEL = 'MiniMax-H3';
const MINIMAX_H3_V2_RESOLUTIONS = new Set(['480P', '768P']);
const MINIMAX_H3_V2_FIXED_RATIOS = new Set([
  '1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9',
]);
const MINIMAX_H3_V2_RATIOS = new Set([
  ...MINIMAX_H3_V2_FIXED_RATIOS,
  'adaptive',
  'auto',
  'api_default',
]);
const MINIMAX_H3_V2_AUDIO_MODES = new Set([
  'api_default',
  'lock_source',
  'remix_source',
  'reference_only',
  'native',
]);
const MINIMAX_H3_V2_MAX_REFERENCE_IMAGES = 9;
const MINIMAX_H3_V2_MAX_REFERENCE_VIDEOS = 3;
const MINIMAX_H3_V2_MAX_REFERENCE_AUDIOS = 3;
const MINIMAX_H3_V2_PROMPT_MAX_LENGTH = 10000;
const HAILUO_H3_T2V_MODELS = new Set([HAILUO_H3_T2V_MODEL, HAILUO_H3_GLOBAL_T2V_MODEL]);
const HAILUO_H3_I2V_MODELS = new Set([HAILUO_H3_I2V_MODEL, HAILUO_H3_GLOBAL_I2V_MODEL]);
const HAILUO_H3_MULTI_MODELS = new Set([HAILUO_H3_MULTI_MODEL, HAILUO_H3_GLOBAL_MULTI_MODEL]);
const HAILUO_H3_MODELS = new Set([
  ...HAILUO_H3_T2V_MODELS,
  ...HAILUO_H3_I2V_MODELS,
  ...HAILUO_H3_MULTI_MODELS,
]);
const MINMAX_H3_CONTEXT_IR_TEXT_MODEL = 'minmax-h3-context-ir-text';
const MINMAX_H3_CONTEXT_IR_IMAGE_MODEL = 'minmax-h3-context-ir-image';
const MINMAX_H3_CONTEXT_IR_MULTIMODAL_MODEL = 'minmax-h3-context-ir-multimodal';
const MINMAX_H3_CONTEXT_IR_MODELS = new Set([
  MINMAX_H3_CONTEXT_IR_TEXT_MODEL,
  MINMAX_H3_CONTEXT_IR_IMAGE_MODEL,
  MINMAX_H3_CONTEXT_IR_MULTIMODAL_MODEL,
]);
const MINMAX_H3_CONTEXT_IR_SECONDS = new Set(
  Array.from({ length: 12 }, (_, index) => String(index + 4)),
);
const MINMAX_H3_CONTEXT_IR_TEXT_RATIOS = new Set([
  '21:9', '16:9', '4:3', '1:1', '3:4', '9:16',
]);
const MINMAX_H3_CONTEXT_IR_MULTIMODAL_RATIOS = new Set([
  'adaptive', ...MINMAX_H3_CONTEXT_IR_TEXT_RATIOS,
]);
const MINMAX_H3_CONTEXT_IR_PROMPT_MAX_LENGTH = 7000;
const MINMAX_H3_CONTEXT_IR_MAX_IMAGES = 9;
const MINMAX_H3_CONTEXT_IR_MAX_VIDEOS = 3;
const MINMAX_H3_CONTEXT_IR_MAX_AUDIOS = 3;
const MINIMAX_H3_OW_T2V_MODEL = 'minimax-h3-ow-t2v';
const MINIMAX_H3_OW_R2V_MODEL = 'minimax-h3-ow-r2v';
const MINIMAX_H3_OW_I2V_MODEL = 'minimax-h3-ow-i2v';
const MINIMAX_H3_OW_FAST_I2V_MODEL = 'minimax-h3-ow-i2v-fast';
const MINIMAX_H3_OW_FAST_R2V_MODEL = 'minimax-h3-ow-r2v-fast';
const MINIMAX_H3_OW_FAST_REF2VA_AUDIO_MODEL = 'minimax-h3-ow-ref2va-audio-drive-fast';
const MINIMAX_H3_OW_FAST_FL2VA_AUDIO_MODEL = 'minimax-h3-ow-fl2va-audio-drive-fast';
const MINIMAX_H3_OW_FAST_T2V_MODEL = 'minimax-h3-ow-t2v-fast';
const MINIMAX_H3_OW_T2V_MODELS = new Set([
  MINIMAX_H3_OW_T2V_MODEL,
  MINIMAX_H3_OW_FAST_T2V_MODEL,
]);
const MINIMAX_H3_OW_AUDIO_DRIVE_MODELS = new Set([
  MINIMAX_H3_OW_FAST_REF2VA_AUDIO_MODEL,
  MINIMAX_H3_OW_FAST_FL2VA_AUDIO_MODEL,
]);
const MINIMAX_H3_OW_R2V_MODELS = new Set([
  MINIMAX_H3_OW_R2V_MODEL,
  MINIMAX_H3_OW_FAST_R2V_MODEL,
]);
const MINIMAX_H3_OW_I2V_MODELS = new Set([
  MINIMAX_H3_OW_I2V_MODEL,
  MINIMAX_H3_OW_FAST_I2V_MODEL,
]);
const MINIMAX_H3_OW_FAST_MODELS = new Set([
  MINIMAX_H3_OW_FAST_I2V_MODEL,
  MINIMAX_H3_OW_FAST_R2V_MODEL,
  MINIMAX_H3_OW_FAST_REF2VA_AUDIO_MODEL,
  MINIMAX_H3_OW_FAST_FL2VA_AUDIO_MODEL,
  MINIMAX_H3_OW_FAST_T2V_MODEL,
]);
const MINIMAX_H3_OW_MODELS = new Set([
  MINIMAX_H3_OW_T2V_MODEL,
  MINIMAX_H3_OW_R2V_MODEL,
  MINIMAX_H3_OW_I2V_MODEL,
  MINIMAX_H3_OW_FAST_I2V_MODEL,
  MINIMAX_H3_OW_FAST_R2V_MODEL,
  MINIMAX_H3_OW_FAST_REF2VA_AUDIO_MODEL,
  MINIMAX_H3_OW_FAST_FL2VA_AUDIO_MODEL,
  MINIMAX_H3_OW_FAST_T2V_MODEL,
]);
const MINIMAX_H3_OW_SECONDS = new Set(['5', '10', '15']);
const MINIMAX_H3_OW_RESOLUTIONS = new Set(['480p', '720p']);
const MINIMAX_H3_OW_RATIOS = new Set([
  '1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9',
]);
const HAILUO_MODELS = new Set([
  ...HAILUO23_MODELS,
  ...HAILUO_H3_MODELS,
  ...HAILUO_H3_MAX_MODELS,
  ...MINIMAX_H3_OW_MODELS,
  MINIMAX_H3_V2_MODEL,
]);
const HAILUO_H3_SECONDS = new Set(Array.from({ length: 11 }, (_, index) => String(index + 5)));
const HAILUO_H3_RESOLUTIONS = new Set(['768P', '2K']);
const HAILUO_H3_MAX_STANDARD_RESOLUTIONS = new Set(['480P', '768P']);
const HAILUO_H3_MAX_TURBO_RESOLUTIONS = new Set(['480p', '768p']);
const HAILUO_H3_MAX_RESOLUTIONS = new Set([
  ...HAILUO_H3_MAX_STANDARD_RESOLUTIONS,
  ...HAILUO_H3_MAX_TURBO_RESOLUTIONS,
]);
const HAILUO_H3_MAX_RATIOS = new Set(['21:9', '16:9', '4:3', '1:1', '3:4', '9:16']);
const HAILUO_H3_PROMPT_MAX_LENGTH = 20480;
const HAILUO_H3_MAX_REFERENCE_IMAGES = 9;
const HAILUO_H3_MAX_REFERENCE_VIDEOS = 3;
const HAILUO_H3_MAX_REFERENCE_AUDIOS = 3;
const FLUX3_T2V_MODELS = new Set(['flux-3-video-t2v', 'flux-3-video-global-t2v']);
const FLUX3_I2V_MODELS = new Set(['flux-3-video-i2v', 'flux-3-video-global-i2v']);
const FLUX3_V2V_MODELS = new Set(['flux-3-video-v2v', 'flux-3-video-global-v2v']);
const FLUX3_DRAFT_ENHANCE_MODELS = new Set([
  'flux-3-video-draft-enhance',
  'flux-3-video-global-draft-enhance',
]);
const FLUX3_VIDEO_MODELS = new Set([
  ...FLUX3_T2V_MODELS,
  ...FLUX3_I2V_MODELS,
  ...FLUX3_V2V_MODELS,
  ...FLUX3_DRAFT_ENHANCE_MODELS,
]);
const FLUX3_SECONDS = new Set(Array.from({ length: 16 }, (_, index) => String(index + 5)));
const FLUX3_RESOLUTIONS = new Set(['hd', 'fhd']);
const FLUX3_RATIOS = new Set(['auto', '21:9', '2:1', '16:9', '4:3', '1:1', '3:4', '9:16']);
const FLUX3_MAX_REFERENCE_IMAGES = 10;
const FLUX3_PROMPT_MAX_LENGTH = 20480;
const FLUX3_DRAFT_CACHE_MAX_LENGTH = 262144;
const VIDU_Q3_T2V_MODELS = new Set([
  'vidu-q3-pro-t2v',
  'vidu-q3-turbo-t2v',
  'vidu-q3-pro-fast-t2v',
]);
const VIDU_Q3_I2V_MODELS = new Set([
  'vidu-q3-pro-i2v',
  'vidu-q3-turbo-i2v',
  'vidu-q3-pro-fast-i2v',
]);
const VIDU_Q3_START_END_MODELS = new Set([
  'vidu-q3-pro-start-end',
  'vidu-q3-turbo-start-end',
  'vidu-q3-pro-fast-start-end',
]);
const VIDU_Q3_R2V_MODELS = new Set([
  'vidu-q3-r2v',
  'vidu-q3-mix-r2v',
  'vidu-q3-ad-r2v',
  'vidu-q3-drama-r2v',
]);
const VIDU_Q3_SHORT_PLAY_MODELS = new Set([
  'vidu-q3-drama-short-play',
  'vidu-q3-ad-short-play',
]);
const VIDU_Q3_VIDEO_MODELS = new Set([
  ...VIDU_Q3_T2V_MODELS,
  ...VIDU_Q3_I2V_MODELS,
  ...VIDU_Q3_START_END_MODELS,
  ...VIDU_Q3_R2V_MODELS,
]);
const VIDU_Q3_MODELS = new Set([...VIDU_Q3_VIDEO_MODELS, ...VIDU_Q3_SHORT_PLAY_MODELS]);
const VIDU_Q3_SECONDS = new Set(Array.from({ length: 12 }, (_, index) => String(index + 4)));
const VIDU_Q3_RESOLUTIONS = new Set(['default', '720p', '1080p']);
const VIDU_Q3_SHORT_PLAY_DURATIONS = new Set(['8', '9', '10', '11', '12']);
const VIDU_Q3_SHORT_PLAY_ASPECT_RATIOS = new Set(['9:16', '16:9']);
const VIDU_Q3_SHORT_PLAY_ASSET_TYPES = new Set(['character', 'scene', 'prop']);
const VIDU_Q3_PROMPT_MAX_LENGTH = 20480;
const VIDU_Q3_MAX_REFERENCE_IMAGES = 9;
const VIDU_Q3_MAX_SHORT_PLAY_ASSETS = 14;
const SEED_AUDIO_MODEL = 'doubao-seed-audio-1.0';
const SEED_AUDIO_FORMATS = new Set(['wav', 'mp3', 'pcm', 'ogg_opus']);
const SEED_AUDIO_SAMPLE_RATES = new Set(['8000', '16000', '24000', '32000', '44100']);
const QWEN3_TTS_FLASH_MODEL = 'qwen3-tts-flash';
const QWEN3_TTS_INSTRUCT_FLASH_MODEL = 'qwen3-tts-instruct-flash';
const QWEN3_TTS_MODELS = new Set([QWEN3_TTS_FLASH_MODEL, QWEN3_TTS_INSTRUCT_FLASH_MODEL]);
const QWEN3_TTS_LANGUAGE_TYPES = new Set([
  'Chinese', 'English', 'Japanese', 'Korean', 'German',
  'French', 'Russian', 'Portuguese', 'Spanish', 'Italian',
]);
const MINIMAX_MUSIC_MODEL = 'minimax-music-2.6';
const MINIMAX_SPEECH_HD_MODEL = 'minimax-speech-2.8-hd';
const MINIMAX_SPEECH_TURBO_MODEL = 'minimax-speech-2.8-turbo';
const MINIMAX_VOICE_CLONE_MODEL = 'minimax-voice-clone';
const MINIMAX_SPEECH_MODELS = new Set([MINIMAX_SPEECH_HD_MODEL, MINIMAX_SPEECH_TURBO_MODEL]);
const MINIMAX_AUDIO_MODELS = new Set([
  MINIMAX_MUSIC_MODEL,
  ...MINIMAX_SPEECH_MODELS,
  MINIMAX_VOICE_CLONE_MODEL,
]);
const MINIMAX_AUDIO_FORMATS = new Set(['mp3', 'wav', 'flac']);
const MINIMAX_SAMPLE_RATES = new Set(['16000', '24000', '32000', '44100']);
const MINIMAX_BITRATES = new Set(['32000', '64000', '128000', '256000']);
const MINIMAX_LANGUAGE_BOOSTS = new Set([
  'auto', 'Chinese', 'Chinese,Yue', 'English', 'Japanese', 'Korean',
  'French', 'German', 'Spanish', 'Portuguese', 'Russian',
]);
const MUREKA_BGM_MODELS = new Set(['mureka-v8-bgm', 'mureka-v9-bgm']);
const FLOWMUSIC_MODEL = 'flowmusic';
const FLOWMUSIC_VERSIONS = new Set(['default', 'lyria-3.5']);
const FLOWMUSIC_FORMATS = new Set(['mp3', 'wav']);
const FLOWMUSIC_VIDEO_PRESETS = new Set(['simple', 'modern', 'player']);
const flowMusicActionSpec = (action, allowedFields, requiredFields, resultFamily, supportsLyria35 = false) => Object.freeze({
  action,
  allowedFields: Object.freeze(allowedFields),
  requiredFields: Object.freeze(requiredFields),
  resultFamily,
  supportsLyria35,
});
const FLOWMUSIC_ACTION_SPECS = Object.freeze({
  'flowmusic-generation': flowMusicActionSpec('', ['version', 'sound_prompt', 'lyrics', 'title', 'bpm', 'length', 'seed'], [], 'audio', true),
  'flowmusic-lyrics': flowMusicActionSpec('lyrics', ['prompt'], ['prompt'], 'text'),
  'flowmusic-upload-audio': flowMusicActionSpec('upload-audio', ['audio_url'], ['audio_url'], 'audio'),
  'flowmusic-extend': flowMusicActionSpec('extend', ['version', 'clip_id', 'extend_from_s', 'extend_s', 'instruction', 'title', 'seed'], ['clip_id', 'extend_from_s', 'extend_s', 'instruction'], 'audio', true),
  'flowmusic-replace': flowMusicActionSpec('replace', ['version', 'clip_id', 'start_s', 'end_s', 'instruction', 'title', 'seed'], ['clip_id', 'start_s', 'end_s', 'instruction'], 'audio', true),
  'flowmusic-cover': flowMusicActionSpec('cover', ['version', 'clip_id', 'instruction', 'strength', 'title', 'seed'], ['clip_id', 'instruction', 'strength'], 'audio', true),
  'flowmusic-stems': flowMusicActionSpec('stems', ['clip_id'], ['clip_id'], 'file'),
  'flowmusic-download-audio': flowMusicActionSpec('download-audio', ['clip_id', 'format'], ['clip_id', 'format'], 'audio'),
  'flowmusic-video-clip': flowMusicActionSpec('video-clip', ['clip_id', 'preset'], ['clip_id', 'preset'], 'video'),
});
const SEEDANCE_NZ_AUDIO_MODELS = new Set([
  ...comfyApps.audio,
  ...dec24.contract.tts,
  dec19.contract.lyria4.model,
  SEED_AUDIO_MODEL,
  NB_DOUBAO.audio.cloneModel,
  NB_DOUBAO.audio.iclModel,
  SEED_TTS_3.model,
  ...dec02.audioModels,
  ...QWEN3_TTS_MODELS,
  ...NOV19_AUDIO_MODELS,
  ...NOV21_CONTRACT.gemini.models,
  ...MINIMAX_AUDIO_MODELS,
  ...MUREKA_BGM_MODELS,
]);
const SUNO_VERSIONS = Object.freeze(['v3.5', 'v4', 'v4.5', 'v4.5+', 'v4.5-all', 'v5', 'v5.5']);
const SUNO_GENERATION_VERSIONS = Object.freeze(dec06.dec18.suno.generationVersions);
const SUNO_V6_VERSIONS = Object.freeze(['v6', 'v6-wild', 'v6-mini']);
const SUNO_INSPO_VERSIONS = Object.freeze(['v4', 'v4.5', 'v4.5+', 'v4.5-all', 'v5', 'v5.5']);
const SUNO_REPLACE_VERSIONS = Object.freeze(['v4', 'v4.5+', 'v5', 'v5.5']);
const SUNO_REMASTER_VERSIONS = Object.freeze(['v4.5+', 'v5', 'v5.5']);
const SUNO_V5_VERSIONS = Object.freeze(['v5', 'v5.5']);
const SUNO_MAX_REFERENCE_AUDIOS = 4;
const SUNO_MAX_MODEL_REFERENCE_AUDIOS = 24;
const MIDJOURNEY_SPEEDS = new Set(['relax', 'fast', 'turbo']);
const MIDJOURNEY_VERSION_CONTRACT = require('../shared/midjourneyNzVersionContract.json');
const MIDJOURNEY_VERSIONS = new Set([...MIDJOURNEY_VERSION_CONTRACT.mainVersions, ...MIDJOURNEY_VERSION_CONTRACT.nijiVersions]);
const MIDJOURNEY_DIMENSIONS = new Set(['SQUARE', 'PORTRAIT', 'LANDSCAPE']);
const MIDJOURNEY_QUALITIES = new Set(['0.25', '0.5', '1', '2']);
const MIDJOURNEY_DIRECTIONS = new Set(['left', 'right', 'up', 'down']);
const MIDJOURNEY_VIDEO_TYPES = new Set([
  'vid_1.1_i2v_480',
  'vid_1.1_i2v_720',
  'vid_1.1_i2v_start_end_480',
  'vid_1.1_i2v_start_end_720',
]);
const MIDJOURNEY_ANIMATE_MODES = new Set(['manual', 'auto']);
const MIDJOURNEY_MOTIONS = new Set(['low', 'high']);
const MIDJOURNEY_BATCH_SIZES = new Set([1, 2, 4]);
const MIDJOURNEY_STRUCTURED_FIELDS = Object.freeze([
  'size',
  'quality',
  'style',
  'version',
  'seed',
  'negative_prompt',
  'stylize',
  'chaos',
  'weird',
  'tile',
  'niji',
  'iw',
  'cw',
  'sw',
  'cref',
  'sref',
  'dref',
  'dw',
  'repeat',
  'raw',
  'draft',
  'hd',
  'stop',
  'extra',
]);
const midjourneyActionSpec = (
  action,
  executionMode,
  requiredFields,
  requiredOneOf,
  allowedFields,
  resultFamily,
) => Object.freeze({
  action,
  executionMode,
  requiredFields: Object.freeze(requiredFields),
  requiredOneOf: Object.freeze(requiredOneOf.map((group) => Object.freeze(group))),
  allowedFields: Object.freeze(allowedFields),
  resultFamily,
});
const MIDJOURNEY_ACTION_SPECS = Object.freeze({
  'midjourney-imagine': midjourneyActionSpec(
    'imagine',
    'async',
    ['prompt'],
    [],
    ['prompt', 'image_urls', 'speed', 'metadata', 'thinking', ...MIDJOURNEY_STRUCTURED_FIELDS],
    'image',
  ),
  'midjourney-blend': midjourneyActionSpec(
    'blend',
    'async',
    ['image_urls'],
    [],
    ['image_urls', 'dimensions', 'size', 'speed', 'metadata'],
    'image',
  ),
  'midjourney-describe': midjourneyActionSpec(
    'describe',
    'sync_or_async',
    ['image_urls'],
    [],
    ['image_urls', 'speed', 'metadata'],
    'text',
  ),
  'midjourney-edits': midjourneyActionSpec(
    'edits',
    'async',
    ['prompt', 'image_urls'],
    [],
    ['prompt', 'image_urls', 'speed', 'metadata', ...MIDJOURNEY_STRUCTURED_FIELDS],
    'image',
  ),
  'midjourney-upscale': midjourneyActionSpec(
    'upscale',
    'async',
    ['task_id'],
    [['index', 'custom_id']],
    ['task_id', 'index', 'custom_id', 'speed', 'metadata'],
    'image',
  ),
  'midjourney-variation': midjourneyActionSpec(
    'variation',
    'async',
    ['task_id'],
    [['index', 'custom_id']],
    ['task_id', 'index', 'custom_id', 'speed', 'metadata'],
    'image',
  ),
  'midjourney-high-variation': midjourneyActionSpec(
    'high-variation',
    'async',
    ['task_id'],
    [['index', 'custom_id']],
    ['task_id', 'index', 'custom_id', 'speed', 'metadata'],
    'image',
  ),
  'midjourney-low-variation': midjourneyActionSpec(
    'low-variation',
    'async',
    ['task_id'],
    [['index', 'custom_id']],
    ['task_id', 'index', 'custom_id', 'speed', 'metadata'],
    'image',
  ),
  'midjourney-reroll': midjourneyActionSpec(
    'reroll',
    'async',
    ['task_id'],
    [],
    ['task_id', 'custom_id', 'speed', 'metadata'],
    'image',
  ),
  'midjourney-zoom': midjourneyActionSpec(
    'zoom',
    'async',
    ['task_id'],
    [],
    ['task_id', 'index', 'custom_id', 'zoom_ratio', 'speed', 'metadata'],
    'image',
  ),
  'midjourney-pan': midjourneyActionSpec(
    'pan',
    'async',
    ['task_id'],
    [['direction', 'custom_id']],
    ['task_id', 'index', 'direction', 'custom_id', 'speed', 'metadata'],
    'image',
  ),
  'midjourney-inpaint': midjourneyActionSpec(
    'inpaint',
    'modal_stage',
    ['task_id'],
    [],
    ['task_id', 'index', 'custom_id', 'speed', 'metadata'],
    'modal',
  ),
  'midjourney-modal': midjourneyActionSpec(
    'modal',
    'async',
    ['task_id'],
    [],
    ['task_id', 'prompt', 'mask_url', 'speed', 'metadata'],
    'image',
  ),
  'midjourney-video': midjourneyActionSpec(
    'video',
    'async',
    [],
    [['image_urls', 'task_id']],
    ['prompt', 'image_urls', 'task_id', 'index', 'video_type', 'animate_mode', 'motion', 'batch_size', 'end_url'],
    'video',
  ),
  'midjourney-remix-strong': midjourneyActionSpec(
    'remix-strong',
    'async',
    ['task_id', 'index'],
    [],
    ['task_id', 'index', 'prompt', 'speed'],
    'image',
  ),
  'midjourney-remix-subtle': midjourneyActionSpec(
    'remix-subtle',
    'async',
    ['task_id', 'index'],
    [],
    ['task_id', 'index', 'prompt', 'speed'],
    'image',
  ),
});
const sunoActionSpec = (
  action,
  requiredFields,
  allowedFields,
  resultFamily,
  referenceType = 'none',
  allowedVersions = [],
  defaultVersion = '',
  sync = false,
) => Object.freeze({
  action,
  requiredFields: Object.freeze(requiredFields),
  allowedFields: Object.freeze(allowedFields),
  resultFamily,
  referenceType,
  allowedVersions: Object.freeze(allowedVersions),
  defaultVersion,
  sync,
});
const SUNO_ACTION_SPECS = Object.freeze({
  'suno-generation': sunoActionSpec('', ['version', 'prompt'], ['version', 'prompt', 'custom', 'instrumental', 'title', 'style', 'vocal_gender'], 'audio', 'none', SUNO_GENERATION_VERSIONS),
  'suno-create-model': sunoActionSpec('create-model', ['name', 'audio_urls'], ['name', 'audio_urls'], 'model', 'model_audios'),
  'suno-upload-cover': sunoActionSpec('upload-cover', ['audio_url'], ['audio_url', 'version', 'custom_model_id', 'custom', 'instrumental', 'gpt_description', 'prompt', 'tags', 'title', 'negative_tags', 'style_weight', 'weirdness', 'audio_weight', 'auto_lyrics', 'vocal_gender', 'persona_id', 'duration_s', 'variety', 'max_mode', 'audio_format'], 'audio', 'url', SUNO_V6_VERSIONS, 'v6'),
  'suno-upload-extend': sunoActionSpec('upload-extend', ['audio_url', 'continue_at'], ['audio_url', 'continue_at', 'version', 'custom_model_id', 'prompt', 'tags', 'title', 'negative_tags', 'style_weight', 'weirdness', 'audio_weight', 'auto_lyrics', 'vocal_gender', 'persona_id', 'duration_s', 'variety', 'max_mode', 'audio_format'], 'audio', 'url', SUNO_V6_VERSIONS, 'v6'),
  'suno-lyrics': sunoActionSpec('lyrics', ['prompt'], ['prompt'], 'text'),
  'suno-upload': sunoActionSpec('upload', ['audioFilePath'], ['audioFilePath'], 'audio', 'url'),
  'suno-extend': sunoActionSpec('extend', ['task_id', 'continue_at'], ['task_id', 'audio_index', 'continue_at', 'version'], 'audio', 'task_audio', SUNO_VERSIONS, 'v5.5'),
  'suno-cover-song': sunoActionSpec('cover-song', ['task_id', 'prompt'], ['task_id', 'audio_index', 'prompt', 'version'], 'audio', 'task_audio', SUNO_VERSIONS, 'v5.5'),
  'suno-inspo': sunoActionSpec('inspo', ['audio_urls'], ['audio_urls', 'version'], 'audio', 'url', SUNO_INSPO_VERSIONS, 'v5.5'),
  'suno-mashup': sunoActionSpec('mashup', ['task_ids', 'prompt'], ['task_ids', 'prompt', 'version'], 'audio', 'mashup', SUNO_VERSIONS, 'v5.5'),
  'suno-upsample-tags': sunoActionSpec('upsample-tags', ['tags'], ['tags'], 'text', 'none', [], '', true),
  'suno-sounds': sunoActionSpec('sounds', ['prompt'], ['prompt', 'version'], 'audio', 'none', SUNO_V5_VERSIONS, 'v5.5'),
  'suno-create-voice': sunoActionSpec('create-voice', ['audio_url'], ['audio_url'], 'text', 'url'),
  'suno-stems': sunoActionSpec('stems', ['task_id'], ['task_id', 'audio_index'], 'audio', 'task_audio'),
  'suno-stems-all': sunoActionSpec('stems-all', ['task_id'], ['task_id', 'audio_index'], 'audio', 'task_audio'),
  'suno-wav': sunoActionSpec('wav', ['task_id'], ['task_id', 'audio_index'], 'audio', 'task_audio'),
  'suno-download': sunoActionSpec('download', ['task_id', 'formats'], ['task_id', 'audio_index', 'formats'], 'audio', 'task_audio'),
  'suno-generate-mp4': sunoActionSpec('generate-mp4', ['task_id'], ['task_id', 'audio_index'], 'video', 'task_audio'),
  'suno-concat': sunoActionSpec('concat', ['task_id'], ['task_id', 'audio_index'], 'audio', 'task_audio'),
  'suno-crop': sunoActionSpec('crop', ['task_id', 'start_s', 'end_s'], ['task_id', 'audio_index', 'start_s', 'end_s'], 'audio', 'task_audio'),
  'suno-fade-in': sunoActionSpec('fade-in', ['task_id', 'duration_s'], ['task_id', 'audio_index', 'duration_s'], 'audio', 'task_audio'),
  'suno-fade-out': sunoActionSpec('fade-out', ['task_id', 'duration_s'], ['task_id', 'audio_index', 'duration_s'], 'audio', 'task_audio'),
  'suno-remove-section': sunoActionSpec('remove-section', ['task_id', 'start_s', 'end_s'], ['task_id', 'audio_index', 'start_s', 'end_s'], 'audio', 'task_audio'),
  'suno-replace-music': sunoActionSpec('replace-music', ['task_id', 'start_s', 'end_s'], ['task_id', 'audio_index', 'start_s', 'end_s', 'version'], 'audio', 'task_audio', SUNO_REPLACE_VERSIONS, 'v5.5'),
  'suno-adjust-speed': sunoActionSpec('adjust-speed', ['task_id', 'speed'], ['task_id', 'audio_index', 'speed'], 'audio', 'task_audio'),
  'suno-remaster': sunoActionSpec('remaster', ['task_id'], ['task_id', 'audio_index', 'version'], 'audio', 'task_audio', SUNO_REMASTER_VERSIONS, 'v5.5'),
  'suno-midi': sunoActionSpec('midi', ['task_id'], ['task_id', 'audio_index'], 'file', 'task_audio'),
  'suno-bpm': sunoActionSpec('bpm', ['task_id'], ['task_id', 'audio_index'], 'text', 'task_audio'),
  'suno-aligned-lyrics': sunoActionSpec('aligned-lyrics', ['task_id'], ['task_id', 'audio_index'], 'text', 'task_audio'),
  'suno-persona': sunoActionSpec('persona', ['task_id', 'name'], ['task_id', 'audio_index', 'name'], 'text', 'task_audio'),
  'suno-vox': sunoActionSpec('vox', ['task_id'], ['task_id', 'audio_index'], 'audio', 'task_audio'),
  'suno-sample': sunoActionSpec('sample', ['task_id', 'start_s', 'end_s', 'prompt'], ['task_id', 'audio_index', 'prompt', 'start_s', 'end_s', 'version'], 'audio', 'task_audio', SUNO_VERSIONS, 'v5.5'),
  'suno-add-vocals': sunoActionSpec('add-vocals', ['task_id', 'prompt'], ['task_id', 'audio_index', 'prompt', 'version'], 'audio', 'task_audio', SUNO_V5_VERSIONS, 'v5.5'),
  'suno-add-instrumental': sunoActionSpec('add-instrumental', ['task_id', 'prompt'], ['task_id', 'audio_index', 'prompt', 'version'], 'audio', 'task_audio', SUNO_V5_VERSIONS, 'v5.5'),
  'suno-add-stem': sunoActionSpec('add-stem', ['task_id', 'prompt'], ['task_id', 'audio_index', 'prompt', 'version'], 'audio', 'task_audio', ['v5.5'], 'v5.5'),
});
const IMAGE_REFERENCE_MAX_BYTES = 10 * 1024 * 1024;
const DEFAULT_UPLOAD_INTERVAL_MS = 6100;
const DEFAULT_UPLOAD_CACHE_TTL_MS = 20 * 60 * 60 * 1000;
const DEFAULT_PROVIDER_RESPONSE_MAX_BYTES = 2 * 1024 * 1024;
const DEFAULT_PROVIDER_DEADLINE_MS = MIN_PROVIDER_MEDIA_TIMEOUT_MS;
const DEFAULT_PROVIDER_IDLE_TIMEOUT_MS = MIN_PROVIDER_MEDIA_TIMEOUT_MS;
const DEFAULT_PROVIDER_UPLOAD_DEADLINE_MS = MIN_PROVIDER_MEDIA_TIMEOUT_MS;
const DEFAULT_PROVIDER_UPLOAD_IDLE_TIMEOUT_MS = MIN_PROVIDER_MEDIA_TIMEOUT_MS;
const SAFE_DIAGNOSTIC_TOKEN = /^[A-Za-z0-9][A-Za-z0-9._:@/+\-]{0,159}$/;
const SENSITIVE_DIAGNOSTIC_TOKEN = /(?:api[-_]?key|authorization|cookie|token|secret|password|credential)/i;

// api.seedance.nz currently serves the new Let's Encrypt Generation Y chain.
// Electron's Node 20 CA bundle predates Root YR, so trust the official pinned
// root for this provider only while retaining normal hostname/signature checks.
// Source: https://letsencrypt.org/certs/gen-y/root-yr.pem
const LETS_ENCRYPT_ROOT_YR = `-----BEGIN CERTIFICATE-----
MIIFKTCCAxGgAwIBAgIRAOxGNJNgz0sP+KmC2Tqpyj0wDQYJKoZIhvcNAQELBQAw
LjELMAkGA1UEBhMCVVMxDTALBgNVBAoTBElTUkcxEDAOBgNVBAMTB1Jvb3QgWVIw
HhcNMjUwOTAzMDAwMDAwWhcNNDUwOTAyMjM1OTU5WjAuMQswCQYDVQQGEwJVUzEN
MAsGA1UEChMESVNSRzEQMA4GA1UEAxMHUm9vdCBZUjCCAiIwDQYJKoZIhvcNAQEB
BQADggIPADCCAgoCggIBANvGJnN78CTJdWL3+eGfsLN5TrNBJs+VH9hRXqRbwxu9
sGNiB0BD1fcOxbSUQCJIM1xE13Db+5Cw1w0s0EBYsvuIP/6joF0w8cuImbgR1OGg
YbSQ4OpzI+DG8SGuTlcE873OCS+kh3srlo6vl43M5OJg4Aeo1sfHp6kTJDoIiFBN
JAY+OKfX/FUvYKuhjT+no49lmqmupSBI5PkBQiqrEGtWU5uxU/cQWHGu8jSjFBzn
ZqvbNPLMXMLFxCb3WTfrJBXXjqvWG+v4bjzxjjeAtOlU7qarRDvNOyAuQYLln904
M+faKx8hnLCpJ15ZqaEgcNlY+9MMWcC5yvL2A2j3l9+2buggZX+dOE91zYmIdawT
vSZuVvlbRrAlLxIB6pwMBjneXCjYQ8+3BCCjssbSNpZU3hTcBDdhfAlEDlYr6pEa
tnMdmDT5BqnKC92bd0EhM1fbLHioLccLCuievT8ZkPhZrq7Mii7gNXAcUEAR8+lz
Yal+9zTg7C5DALyVOeG/CqfRAMn1KSHCR0NSA6P8tn/mGRlnCct5rtVCLnVySVpU
6H1qGg3DgTOuskf8eahTMiYbI5ezPJmO5ertalskQ1utp74+eDy92PI4ftHKTbq9
IWhH4YZKh3WnJEIt+oQvlYZbY8tpEroKrFB6PFGzrJIDRyts4HqvuH52RFj2zv/B
AgMBAAGjQjBAMA4GA1UdDwEB/wQEAwIBBjAPBgNVHRMBAf8EBTADAQH/MB0GA1Ud
DgQWBBTe51tg0CJtQCh9Pw0B/qS1UrRRlDANBgkqhkiG9w0BAQsFAAOCAgEAWHnf
713Bdkq7t5yN2dNIgQakUb94X9WuyhMEHHkgx4oDpSUlnG0w4g94MoqaEUE31ZjR
LU7L5LD1g9ujFHTQu8AD215AHMVQFbm6j8hQxdXHAzDajFNQnOlDJrLjzIx176oy
AjvUtejZx2NNmdb5fd0WGVGsCdoAJ3N8ozo7ajE8t6vfxStZb4BQ9WYJGHUDrv2N
i5tJF6CNiPnlzs3BUfECRbE4JSk+jvy8+VoGiFE8qsH/j78x2fjgQhAQFV7P7Zxy
dBTZ1wEkNpZNW2qnaK1SKBLa+xf6E06YRIq5uaI+HWH8SY1y5VbRgzq40EKg3yxP
06fz+uYAUIFJoLNfhwRCc3Q6pQVuMX3yAjHAes4gk4moGcLQ5p7HAh39yeylZc1J
41sx/jKwLIkPE6Rr1Nf4pxdsxf9SA4yOEiAkDgq04DVxn8hgYFdUtBCuiuVC2heA
EiqVEa+8QZjuw8Gj0EbHXcRd1nInvGqRS1o9Is7YBdQN57X1AYveGBNNqjICSb7c
awuw1EawTDrs13VUlJVEsbQ0/O/1aaV73mCdOQ8azqL2KTv1Ewu1xbquE2S+kdQU
To9TUwat3wUA6cwXh1EfpS/3fJ0aGah5hdpRyoCLDlsSn8tkrjMfFFX0viC+GxHc
sI1ANRYvqSFC2X1VRZfDg+wD6E21BccmifG4yWc=
-----END CERTIFICATE-----`;
const seedanceDispatcher = new Agent({
  // Never carry an API socket across TUN/VPN route changes.
  pipelining: 0,
  connectTimeout: 15_000,
  autoSelectFamily: true,
  autoSelectFamilyAttemptTimeout: 250,
  connect: {
    ca: [...tls.rootCertificates, LETS_ENCRYPT_ROOT_YR],
    rejectUnauthorized: true,
  },
});
function seedancePublicDnsLookup(
  hostname,
  options,
  callback,
  resolvePublicDns = resolveTunPublicDns,
) {
  const literalFamily = net.isIP(String(hostname || ''));
  if (literalFamily) {
    if (options?.all === true) {
      callback(null, [{ address: String(hostname), family: literalFamily }]);
    } else {
      callback(null, String(hostname), literalFamily);
    }
    return;
  }
  resolvePublicDns(hostname)
    .then((records) => {
      const candidates = [...records].sort((left, right) => {
        if (Number(left?.family) === Number(right?.family)) return 0;
        return Number(left?.family) === 4 ? -1 : 1;
      });
      if (!candidates.length) {
        callback(Object.assign(new Error('公共 DNS 未返回可用地址'), {
          code: 'TUN_DNS_FALLBACK_FAILED',
        }));
        return;
      }
      if (options?.all === true) {
        callback(null, candidates);
        return;
      }
      callback(null, candidates[0].address, candidates[0].family);
    })
    .catch((error) => callback(error));
}
const seedancePublicDnsDispatcher = new Agent({
  pipelining: 0,
  connectTimeout: 15_000,
  autoSelectFamily: true,
  autoSelectFamilyAttemptTimeout: 250,
  connect: {
    ca: [...tls.rootCertificates, LETS_ENCRYPT_ROOT_YR],
    rejectUnauthorized: true,
    lookup: seedancePublicDnsLookup,
  },
});

const uploadCache = new Map();
const uploadQueues = new Map();
const responseBoundaries = new WeakMap();

function seedanceNetworkCause(error) {
  let current = error;
  let depth = 0;
  while (current?.cause && current.cause !== current && depth < 8) {
    current = current.cause;
    depth += 1;
  }
  return current || error;
}

function seedanceRetryIsKnownPreRequestFailure(error) {
  const cause = seedanceNetworkCause(error);
  const code = String(cause?.code || error?.code || '').trim().toUpperCase();
  return [
    'CERT_HAS_EXPIRED',
    'DEPTH_ZERO_SELF_SIGNED_CERT',
    'SELF_SIGNED_CERT_IN_CHAIN',
    'UNABLE_TO_GET_ISSUER_CERT',
    'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
    'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  ].includes(code);
}

async function secureFetch(url, init = {}) {
  const method = String(init?.method || 'GET').toUpperCase();
  const request = {
    ...init,
    headers: providerIdempotencyHeaders(init?.headers, method),
  };
  try {
    // Preserve the runtime/system network path first. This is the behavior
    // users had before Provider-specific dispatchers were introduced and it
    // keeps transparent TUN/VPN routing, system DNS and working IPv6 intact.
    return await fetch(url, request);
  } catch (error) {
    if (init?.signal?.aborted) throw error;
    const safeRead = ['GET', 'HEAD'].includes(method);
    // TLS trust can fail before an HTTP request exists on older Electron CA
    // bundles. That case is safe to retry with the provider-pinned CA even
    // when a legacy caller has no submission key.
    // A carried identity is correlation, not proof that this gateway deduplicates
    // a replay. After an ambiguous paid write, retain/query the original task;
    // only exact TLS verification failures known to precede HTTP may recover.
    if (!safeRead && !seedanceRetryIsKnownPreRequestFailure(error)) {
      throw error;
    }
    try {
      return await undiciFetch(url, {
        ...request,
        dispatcher: seedanceDispatcher,
      });
    } catch (recoveryError) {
      if (!safeRead || init?.signal?.aborted) throw recoveryError;
      // Public DNS is the final read-only fallback only. Generation writes
      // never bypass the active system/TUN resolver and are never duplicated.
      return undiciFetch(url, {
        ...request,
        dispatcher: seedancePublicDnsDispatcher,
      });
    }
  }
}

function getFetchImpl(options = {}) {
  return options.fetchImpl || secureFetch;
}

function cleanBaseUrl(value) {
  return String(value || BASE_URL).trim().replace(/\/+$/, '');
}

function hashKey(value) {
  return crypto.createHash('sha256').update(String(value || '')).digest('hex').slice(0, 20);
}

function boundedPositiveInteger(value, fallback, max = Number.MAX_SAFE_INTEGER) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(max, Math.max(1, Math.trunc(parsed)));
}

function providerBoundaryOptions(options = {}) {
  const allowShortForTests = options.allowShortProviderTimeoutsForTests === true;
  return {
    maxResponseBytes: boundedPositiveInteger(
      options.providerMaxResponseBytes ?? options.maxResponseBytes,
      DEFAULT_PROVIDER_RESPONSE_MAX_BYTES,
      64 * 1024 * 1024,
    ),
    deadlineMs: options.requestFamily === 'llm' ? normalizeProviderLlmTimeoutMs(options.deadlineMs) : normalizeProviderMediaTimeoutMs(
      options.providerDeadlineMs ?? options.deadlineMs,
      { fallback: DEFAULT_PROVIDER_DEADLINE_MS, maximum: 60 * 60 * 1000, allowShortForTests },
    ),
    idleTimeoutMs: options.requestFamily === 'llm' ? normalizeProviderLlmTimeoutMs(options.idleTimeoutMs) : normalizeProviderMediaTimeoutMs(
      options.providerIdleTimeoutMs ?? options.idleTimeoutMs,
      { fallback: DEFAULT_PROVIDER_IDLE_TIMEOUT_MS, maximum: 60 * 60 * 1000, allowShortForTests },
    ),
  };
}

function providerUploadBoundaryOptions(options = {}) {
  const allowShortForTests = options.allowShortProviderTimeoutsForTests === true;
  return {
    ...options,
    providerDeadlineMs: normalizeProviderMediaTimeoutMs(
      options.providerUploadDeadlineMs ?? options.providerDeadlineMs ?? options.deadlineMs,
      { fallback: DEFAULT_PROVIDER_UPLOAD_DEADLINE_MS, maximum: 60 * 60 * 1000, allowShortForTests },
    ),
    providerIdleTimeoutMs: normalizeProviderMediaTimeoutMs(
      options.providerUploadIdleTimeoutMs ?? options.providerIdleTimeoutMs ?? options.idleTimeoutMs,
      { fallback: DEFAULT_PROVIDER_UPLOAD_IDLE_TIMEOUT_MS, maximum: 60 * 60 * 1000, allowShortForTests },
    ),
  };
}

function retryableProviderUploadError(error) {
  // A timeout, abort, unavailable connection, or 5xx response can occur after
  // the Provider has accepted the multipart body. Replaying such an ambiguous
  // upload risks creating duplicate remote files. Only an explicit 429 is a
  // safe, response-confirmed instruction to retry the upload.
  return error?.code === 'SEEDANCE_UPSTREAM_ERROR' && Number(error?.status) === 429;
}

function headerValue(headers, name) {
  if (!headers) return '';
  if (typeof headers.get === 'function') return String(headers.get(name) || '').trim();
  const normalized = String(name).toLowerCase();
  if (Array.isArray(headers)) {
    const entry = headers.find(([key]) => String(key).toLowerCase() === normalized);
    return String(entry?.[1] || '').trim();
  }
  const entry = Object.entries(headers).find(([key]) => key.toLowerCase() === normalized);
  return String(entry?.[1] || '').trim();
}

function sensitiveValuesFromInit(init = {}) {
  const values = [];
  for (const name of ['authorization', 'x-api-key', 'api-key']) {
    const value = headerValue(init.headers, name);
    if (!value) continue;
    values.push(value);
    const withoutScheme = value.replace(/^(?:bearer|basic)\s+/i, '').trim();
    if (withoutScheme) values.push(withoutScheme);
  }
  return [...new Set(values.filter((value) => value.length >= 4))];
}

function containsSensitiveValue(value, sensitiveValues = []) {
  const text = String(value || '');
  return sensitiveValues.some((sensitive) => sensitive && text.includes(sensitive));
}

function safeDiagnosticToken(value, sensitiveValues = []) {
  const text = String(value || '').trim();
  if (!SAFE_DIAGNOSTIC_TOKEN.test(text)) return '';
  if (SENSITIVE_DIAGNOSTIC_TOKEN.test(text)) return '';
  if (containsSensitiveValue(text, sensitiveValues)) return '';
  return text;
}

function safeUsageValue(value, depth = 0) {
  if (depth > 4) return undefined;
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const output = {};
  for (const [key, item] of Object.entries(value).slice(0, 40)) {
    if (!/^[A-Za-z0-9_.-]{1,64}$/.test(key) || SENSITIVE_DIAGNOSTIC_TOKEN.test(key)) continue;
    const safeValue = safeUsageValue(item, depth + 1);
    if (safeValue !== undefined) output[key] = safeValue;
  }
  return Object.keys(output).length ? output : undefined;
}

function safeProviderTrace(response, data, extra = {}) {
  const unsafe = providerTrace(response, data, extra);
  const boundary = responseBoundaries.get(response);
  const sensitiveValues = boundary?.sensitiveValues || [];
  const requestId = safeDiagnosticToken(unsafe.requestId, sensitiveValues);
  const usage = safeUsageValue(unsafe.usage);
  return {
    ...(unsafe.upstreamHttpStatus ? { upstreamHttpStatus: unsafe.upstreamHttpStatus } : {}),
    ...(requestId ? { requestId } : {}),
    ...(usage ? { usage } : {}),
    ...(unsafe.pollCount !== undefined ? { pollCount: unsafe.pollCount } : {}),
  };
}

function safeUpstreamCode(data, sensitiveValues = []) {
  const candidates = [data?.error?.code, data?.code, data?.error_code, data?.errorCode];
  for (const candidate of candidates) {
    const code = safeDiagnosticToken(candidate, sensitiveValues);
    if (code) return code;
  }
  return '';
}

function boundaryError(message, code, status, trace = {}) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  Object.assign(error, trace);
  return error;
}

function upstreamTimeoutError(label, response) {
  return boundaryError(
    `${label}上游响应超时`,
    'SEEDANCE_UPSTREAM_TIMEOUT',
    504,
    response ? safeProviderTrace(response, {}) : {},
  );
}

function upstreamUnavailableError(label, response) {
  return boundaryError(
    `${label}上游暂时不可用`,
    'SEEDANCE_UPSTREAM_UNAVAILABLE',
    502,
    response ? safeProviderTrace(response, {}) : {},
  );
}

function responseTooLargeError(label, response, maxBytes) {
  const error = boundaryError(
    `${label}响应超过大小上限`,
    'SEEDANCE_RESPONSE_TOO_LARGE',
    502,
    response ? safeProviderTrace(response, {}) : {},
  );
  error.maxBytes = maxBytes;
  return error;
}

function invalidResponseError(label, response, body) {
  const error = boundaryError(
    `${label}返回无效响应`,
    'SEEDANCE_INVALID_RESPONSE',
    502,
    response ? safeProviderTrace(response, {}) : {},
  );
  if (body) error.bodyDigest = `sha256:${crypto.createHash('sha256').update(body).digest('hex').slice(0, 16)}`;
  return error;
}

function cancelBodyReader(reader, reason) {
  try {
    const cancellation = reader?.cancel?.(reason);
    Promise.resolve(cancellation).catch(() => {});
  } catch {}
}

function finishResponseBoundary(boundary) {
  if (!boundary || boundary.finished) return;
  boundary.finished = true;
  boundary.cleanup?.();
}

async function fetchProviderResponse(fetchImpl, url, init = {}, options = {}, label = 'seedance.nz 请求') {
  const limits = providerBoundaryOptions(options);
  const controller = new AbortController();
  const externalSignal = init?.signal || options?.signal;
  let externalAborted = externalSignal?.aborted === true;
  const forwardAbort = () => {
    externalAborted = true;
    controller.abort();
  };
  if (externalSignal?.addEventListener) {
    if (externalAborted) controller.abort();
    else externalSignal.addEventListener('abort', forwardAbort, { once: true });
  }

  const boundary = {
    controller,
    deadlineAt: Date.now() + limits.deadlineMs,
    idleTimeoutMs: limits.idleTimeoutMs,
    maxResponseBytes: limits.maxResponseBytes,
    sensitiveValues: sensitiveValuesFromInit(init),
    cleanup: () => externalSignal?.removeEventListener?.('abort', forwardAbort),
    finished: false,
  };
  let timer;
  let timedOut = false;
  try {
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
        reject(upstreamTimeoutError(label));
      }, limits.deadlineMs);
    });
    const response = await Promise.race([
      Promise.resolve().then(() => fetchImpl(url, { ...init, signal: controller.signal })),
      timeout,
    ]);
    if (!response || typeof response !== 'object') {
      finishResponseBoundary(boundary);
      throw invalidResponseError(label);
    }
    responseBoundaries.set(response, boundary);
    return response;
  } catch (error) {
    finishResponseBoundary(boundary);
    if (timedOut || error?.code === 'SEEDANCE_UPSTREAM_TIMEOUT') throw upstreamTimeoutError(label);
    if (error?.code?.startsWith?.('SEEDANCE_')) throw error;
    if (externalAborted) {
      throw boundaryError(`${label}已取消`, 'SEEDANCE_REQUEST_ABORTED', 499);
    }
    throw upstreamUnavailableError(label);
  } finally {
    clearTimeout(timer);
  }
}

async function readBoundedResponse(response, label, maxBytesOverride) {
  const boundary = responseBoundaries.get(response) || {
    deadlineAt: Date.now() + DEFAULT_PROVIDER_DEADLINE_MS,
    idleTimeoutMs: DEFAULT_PROVIDER_IDLE_TIMEOUT_MS,
    maxResponseBytes: DEFAULT_PROVIDER_RESPONSE_MAX_BYTES,
    sensitiveValues: [],
    finished: false,
  };
  const maxBytes = boundedPositiveInteger(maxBytesOverride, boundary.maxResponseBytes, 64 * 1024 * 1024);
  const rawAdvertisedLength = response?.headers?.get?.('content-length');
  const advertisedLength = rawAdvertisedLength === null || rawAdvertisedLength === undefined || rawAdvertisedLength === ''
    ? null
    : Number(rawAdvertisedLength);
  const contentEncoding = String(response?.headers?.get?.('content-encoding') || '').trim().toLowerCase();
  const identityEncoded = !contentEncoding || contentEncoding === 'identity';
  const reader = response?.body?.getReader?.();

  if (advertisedLength !== null && (!Number.isSafeInteger(advertisedLength) || advertisedLength < 0)) {
    cancelBodyReader(reader, 'invalid content length');
    boundary.controller?.abort();
    finishResponseBoundary(boundary);
    throw invalidResponseError(label, response);
  }
  if (identityEncoded && Number.isFinite(advertisedLength) && advertisedLength >= 0 && advertisedLength > maxBytes) {
    cancelBodyReader(reader, 'response too large');
    boundary.controller?.abort();
    finishResponseBoundary(boundary);
    throw responseTooLargeError(label, response, maxBytes);
  }
  if (!reader) {
    finishResponseBoundary(boundary);
    if (advertisedLength > 0) throw invalidResponseError(label, response);
    return Buffer.alloc(0);
  }

  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const remainingMs = boundary.deadlineAt - Date.now();
      if (remainingMs <= 0) throw upstreamTimeoutError(label, response);
      const waitMs = Math.max(1, Math.min(boundary.idleTimeoutMs, remainingMs));
      let timer;
      let timedOut = false;
      let result;
      try {
        result = await Promise.race([
          reader.read(),
          new Promise((_, reject) => {
            timer = setTimeout(() => {
              timedOut = true;
              boundary.controller?.abort();
              reject(upstreamTimeoutError(label, response));
            }, waitMs);
          }),
        ]);
      } catch (error) {
        if (timedOut || error?.code === 'SEEDANCE_UPSTREAM_TIMEOUT') throw upstreamTimeoutError(label, response);
        if (error?.code?.startsWith?.('SEEDANCE_')) throw error;
        throw upstreamUnavailableError(label, response);
      } finally {
        clearTimeout(timer);
      }
      if (result.done) break;
      const chunk = result.value;
      if (!ArrayBuffer.isView(chunk)) throw invalidResponseError(label, response);
      const byteLength = Number(chunk?.byteLength ?? chunk?.length ?? 0);
      if (!Number.isFinite(byteLength) || byteLength < 0) throw invalidResponseError(label, response);
      if (totalBytes + byteLength > maxBytes) throw responseTooLargeError(label, response, maxBytes);
      if (byteLength > 0) {
        chunks.push(Buffer.from(chunk.buffer, chunk.byteOffset || 0, byteLength));
        totalBytes += byteLength;
      }
    }
    // Chromium/system proxies may legally normalize transfer encodings while
    // preserving an upstream Content-Length that no longer matches the
    // decoded body. The byte ceiling above remains authoritative; JSON callers
    // still reject truncated bodies during parsing, so an exact equality check
    // here only creates false negatives for otherwise complete responses.
    return Buffer.concat(chunks, totalBytes);
  } catch (error) {
    cancelBodyReader(reader, error?.code || 'response rejected');
    boundary.controller?.abort();
    throw error;
  } finally {
    finishResponseBoundary(boundary);
  }
}

function normalizeList(value) {
  return Array.isArray(value) ? value.map((item) => String(item || '').trim()).filter(Boolean) : [];
}

function normalizeResolution(value) {
  const raw = String(value || '720p').trim();
  const normalized = raw.toLowerCase() === 'native4k' ? 'native4k' : raw;
  if (!RESOLUTIONS.has(normalized)) {
    throw new Error(`seedance.nz 不支持分辨率 ${raw}`);
  }
  return normalized;
}

function normalizeRatio(value) {
  const ratio = String(value || '16:9').trim();
  if (!RATIOS.has(ratio)) throw new Error(`seedance.nz 不支持比例 ${ratio}`);
  return ratio;
}

function normalizeSeconds(value) {
  const raw = String(value ?? '5').trim();
  const seconds = Number(raw);
  if (raw === '-1') return '-1';
  if (!Number.isInteger(seconds) || seconds < 4 || seconds > 15) {
    throw new Error('seedance.nz 时长只支持 4-15 秒或 -1 自动时长');
  }
  return String(seconds);
}

function normalizeSeedance25Seconds(value) {
  const raw = String(value ?? SEEDANCE25_DEFAULT_SECONDS).trim();
  if (raw === '-1') return -1;
  const seconds = Number(raw);
  if (!Number.isInteger(seconds) || seconds < 4 || seconds > 30) {
    throw new Error('Seedance 2.5 时长只支持 4-30 秒或 -1 自动时长');
  }
  return seconds;
}

function normalizeHappyHorseSeconds(value) {
  const seconds = Number(String(value ?? '4').trim());
  if (!Number.isInteger(seconds) || seconds < 3 || seconds > 15) {
    throw new Error('Happy Horse 时长只支持 3-15 秒');
  }
  return String(seconds);
}

function normalizeWanSeconds(value) {
  const seconds = Number(String(value ?? '2').trim());
  if (!Number.isInteger(seconds) || seconds < 2 || seconds > 15) {
    throw new Error('Wan 2.7 Spicy 时长只支持 2-15 秒');
  }
  return String(seconds);
}

function normalizeBoundedInteger(value, name, min, max, fallback = 0) {
  const parsed = value === undefined || value === null || value === '' ? fallback : Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`${name} 必须是 ${min}-${max} 的整数`);
  }
  return parsed;
}

function normalizePromptMentions(prompt) {
  return String(prompt || '').replace(
    /@(image|video|audio)[_\s-]*(\d+)/gi,
    (_match, type, index) => `@${String(type).charAt(0).toUpperCase()}${String(type).slice(1).toLowerCase()} ${index}`,
  );
}

function parseModelFamily(selection) {
  const raw = String(selection || '').trim().toLowerCase();
  const exact = raw.match(/^seedance-2\.0-(global-)?(standard|fast|mini)(?:-(t2v|i2v|multi))?$/);
  if (exact) return { global: !!exact[1], tier: exact[2] };
  const global = raw.includes('global');
  const tier = raw.includes('mini') ? 'mini' : (raw.includes('fast') ? 'fast' : 'standard');
  return { global, tier };
}

function resolveModel(selection, taskType) {
  if (!TASK_TYPES.has(taskType)) throw new Error(`未知 Seedance 任务类型：${taskType}`);
  const family = parseModelFamily(selection);
  if (!TIERS.has(family.tier)) throw new Error(`未知 Seedance 模型档位：${family.tier}`);
  return `seedance-2.0-${family.global ? 'global-' : ''}${family.tier}-${taskType}`;
}

function deriveTaskType(request) {
  const hasFirst = !!String(request.firstFrame || '').trim();
  const hasLast = !!String(request.lastFrame || '').trim();
  const images = normalizeList(request.refImages);
  const videos = normalizeList(request.videos);
  const audios = normalizeList(request.audios);
  const hasExtraRefs = images.length > 0 || videos.length > 0 || audios.length > 0;

  if (hasLast && !hasFirst) throw new Error('末帧模式必须同时提供首帧');
  if ((hasFirst || hasLast) && hasExtraRefs) {
    throw new Error('首帧/首尾帧任务不能同时混入参考图、视频或音频；请切换“自动/多参”模式');
  }
  if (hasFirst) return 'i2v';
  if (hasExtraRefs) return 'multi';
  return 't2v';
}

function ensureMediaLimits(taskType, request) {
  if (taskType === 'i2v') {
    const count = [request.firstFrame, request.lastFrame].filter((item) => !!String(item || '').trim()).length;
    if (count < 1 || count > 2) throw new Error('i2v 任务只支持 1-2 张首尾帧图片');
    return;
  }
  if (taskType !== 'multi') return;
  const imageCount = normalizeList(request.refImages).length;
  const videoCount = normalizeList(request.videos).length;
  const audioCount = normalizeList(request.audios).length;
  if (imageCount > 9) throw new Error('multi 任务最多支持 9 张图片');
  if (videoCount > 3) throw new Error('multi 任务最多支持 3 个视频');
  if (audioCount > 3) throw new Error('multi 任务最多支持 3 个音频');
}

function defaultMime(kind) {
  if (kind === 'image') return 'image/png';
  if (kind === 'video') return 'video/mp4';
  if (kind === 'audio') return 'audio/mpeg';
  return 'application/octet-stream';
}

function extensionFromMime(mime, kind) {
  const map = {
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/webp': '.webp',
    'video/mp4': '.mp4',
    'video/quicktime': '.mov',
    'video/webm': '.webm',
    'audio/mpeg': '.mp3',
    'audio/wav': '.wav',
    'audio/mp4': '.m4a',
    'audio/m4a': '.m4a', 'audio/x-m4a': '.m4a', 'audio/aac': '.aac',
    'audio/flac': '.flac', 'audio/ogg': '.ogg', 'audio/x-wav': '.wav', 'audio/mp3': '.mp3',
  };
  return map[mime] || (kind === 'image' ? '.png' : kind === 'video' ? '.mp4' : '.bin');
}

function maxBytesForKind(kind) {
  return (kind === 'image' ? 30 : 50) * 1024 * 1024;
}

function ensureSize(buffer, kind, maxBytes) {
  const max = Number(maxBytes) || maxBytesForKind(kind);
  if (buffer.length > max) {
    throw mediaTooLargeError(kind, max);
  }
}

function mediaTooLargeError(kind, maxBytes) {
  const error = new Error(`${kind === 'image' ? '图片' : kind === 'video' ? '视频' : '音频'}超过 seedance.nz ${maxBytes / 1024 / 1024}MB 上限`);
  error.code = 'SEEDANCE_MEDIA_TOO_LARGE';
  error.status = 413;
  error.maxBytes = maxBytes;
  return error;
}

function readBoundedLocalFile(filePath, kind, maxBytes) {
  const descriptor = fs.openSync(filePath, 'r');
  try {
    const size = fs.fstatSync(descriptor).size;
    if (!Number.isSafeInteger(size) || size < 0 || size > maxBytes) throw mediaTooLargeError(kind, maxBytes);
    const buffer = Buffer.allocUnsafe(size);
    let offset = 0;
    while (offset < size) {
      const bytesRead = fs.readSync(descriptor, buffer, offset, size - offset, offset);
      if (bytesRead <= 0) break;
      offset += bytesRead;
    }
    const probe = Buffer.allocUnsafe(1);
    if (fs.readSync(descriptor, probe, 0, 1, offset) > 0) throw mediaTooLargeError(kind, maxBytes);
    return offset === size ? buffer : buffer.subarray(0, offset);
  } finally {
    fs.closeSync(descriptor);
  }
}

function mediaKindLabel(kind) {
  if (kind === 'image') return '图片';
  if (kind === 'video') return '视频';
  if (kind === 'audio') return '音频';
  return '素材';
}

function localMediaUnavailableError(kind) {
  const label = mediaKindLabel(kind);
  return boundaryError(
    `参考${label}的本地文件不存在或无法读取。请删除失效素材后重新上传原${label}（错误码：SEEDANCE_MEDIA_REFERENCE_UNAVAILABLE）`,
    'SEEDANCE_MEDIA_REFERENCE_UNAVAILABLE',
    400,
  );
}

function normalizeRemoteMediaError(error, kind, maxBytes) {
  const label = mediaKindLabel(kind);
  if (error?.code === 'item_too_large') return mediaTooLargeError(kind, maxBytes);
  if (error?.code === 'fetch_timeout') {
    return boundaryError(
      `下载参考${label}超时。请检查网络和素材链接是否仍有效，或重新上传原${label}后重试（错误码：SEEDANCE_UPSTREAM_TIMEOUT）`,
      'SEEDANCE_UPSTREAM_TIMEOUT',
      504,
    );
  }
  if (error?.code === 'private_address') {
    return boundaryError(
      `参考${label}地址指向本机、局域网或受保护网络，已被安全校验拦截。请重新上传原${label}，或改用无需登录、可公开访问的 HTTPS ${label}直链（错误码：SEEDANCE_REMOTE_MEDIA_BLOCKED）`,
      'SEEDANCE_REMOTE_MEDIA_BLOCKED',
      400,
    );
  }
  if (error?.code === 'url_credentials_forbidden') {
    return boundaryError(
      `参考${label}网址包含账号或密码，已被安全校验拦截。请重新上传原${label}，或改用不含登录信息的公开 HTTPS ${label}直链（错误码：SEEDANCE_REMOTE_MEDIA_BLOCKED）`,
      'SEEDANCE_REMOTE_MEDIA_BLOCKED',
      400,
    );
  }
  if (error?.code === 'invalid_url' || error?.code === 'invalid_protocol') {
    return boundaryError(
      `参考${label}地址无效或不是 HTTP/HTTPS 链接。请重新上传原${label}，或改用可公开访问的 HTTPS ${label}直链（错误码：SEEDANCE_REMOTE_MEDIA_INVALID）`,
      'SEEDANCE_REMOTE_MEDIA_INVALID',
      400,
    );
  }
  const remoteStatus = Number(error?.status);
  if (error?.code === 'remote_http_error' && Number.isInteger(remoteStatus)) {
    return boundaryError(
      `下载参考${label}失败：素材服务器返回 HTTP ${remoteStatus}。链接可能已过期、需要登录或禁止外部访问；请重新上传原${label}后重试（错误码：SEEDANCE_REMOTE_MEDIA_HTTP_ERROR）`,
      'SEEDANCE_REMOTE_MEDIA_HTTP_ERROR',
      remoteStatus,
    );
  }
  return boundaryError(
    `下载参考${label}失败，远程地址当前无法访问。请检查网络和链接有效期，或重新上传原${label}后重试（错误码：SEEDANCE_REMOTE_MEDIA_UNAVAILABLE）`,
    'SEEDANCE_REMOTE_MEDIA_UNAVAILABLE',
    502,
  );
}

async function responseJson(response, label) {
  const body = await readBoundedResponse(response, label);
  const text = body.toString('utf8');
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch {
    // Gateways and CDN edges sometimes return branded HTML for a real 4xx/5xx.
    // Preserve the HTTP status without reflecting the untrusted body; callers
    // will normalize it through createUpstreamError immediately afterwards.
    if (response && response.ok === false) {
      return {
        __t8BodyDigest: `sha256:${crypto.createHash('sha256').update(body).digest('hex').slice(0, 16)}`,
      };
    }
    throw invalidResponseError(label, response, body);
  }
}

function createUpstreamError(data, responseOrStatus) {
  const response = responseOrStatus && typeof responseOrStatus === 'object' ? responseOrStatus : null;
  const rawStatus = Number(response?.status ?? responseOrStatus);
  const status = Number.isInteger(rawStatus) && rawStatus >= 400 && rawStatus <= 599 ? rawStatus : 502;
  const trace = response ? safeProviderTrace(response, data) : {};
  const sensitiveValues = responseBoundaries.get(response)?.sensitiveValues || [];
  const upstreamCode = safeUpstreamCode(data, sensitiveValues);
  const error = boundaryError(
    `seedance.nz 上游请求失败（HTTP ${status}）`,
    'SEEDANCE_UPSTREAM_ERROR',
    status,
    trace,
  );
  if (upstreamCode) error.upstreamCode = upstreamCode;
  if (/^sha256:[a-f0-9]{16}$/.test(String(data?.__t8BodyDigest || ''))) {
    error.bodyDigest = data.__t8BodyDigest;
  }
  return error;
}

function safeProgress(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.max(0, Math.min(100, value));
  const text = String(value ?? '').trim();
  return /^\d{1,3}%?$/.test(text) ? text.slice(0, 4) : '';
}

function requiredTaskId(value, label, response) {
  const taskId = String(value || '').trim();
  const sensitiveValues = responseBoundaries.get(response)?.sensitiveValues || [];
  if (!/^[A-Za-z0-9][A-Za-z0-9._:\-]{0,255}$/.test(taskId) || containsSensitiveValue(taskId, sensitiveValues)) {
    throw invalidResponseError(label, response);
  }
  return taskId;
}

function uploadUrlFromResponse(data) {
  return String(
    data?.url
    || data?.file_url
    || data?.fileUrl
    || data?.data?.url
    || data?.data?.file_url
    || data?.data?.fileUrl
    || data?.file?.url
    || '',
  ).trim();
}

async function sleep(ms, signal) {
  if (signal?.aborted) throw boundaryError('seedance.nz 请求已取消', 'SEEDANCE_REQUEST_ABORTED', 499);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener?.('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      signal?.removeEventListener?.('abort', onAbort);
      reject(boundaryError('seedance.nz 请求已取消', 'SEEDANCE_REQUEST_ABORTED', 499));
    };
    signal?.addEventListener?.('abort', onAbort, { once: true });
  });
}

async function withUploadQueue(apiKey, intervalMs, task, signal) {
  const queueKey = hashKey(apiKey);
  const state = uploadQueues.get(queueKey) || { tail: Promise.resolve(), lastAt: 0 };
  let release;
  const slot = new Promise((resolve) => { release = resolve; });
  const previous = state.tail.catch(() => {});
  state.tail = previous.then(() => slot);
  uploadQueues.set(queueKey, state);
  await previous;
  try {
    const waitMs = Math.max(0, Number(intervalMs || 0) - (Date.now() - state.lastAt));
    if (waitMs > 0) await sleep(waitMs, signal);
    return await task();
  } finally {
    state.lastAt = Date.now();
    release();
  }
}

async function mediaBuffer(source, kind, maxBytes, options = {}) {
  const text = normalizeT8LocalMediaRef(source);
  const dataMatch = text.match(/^data:([^;,]+);base64,(.+)$/i);
  if (dataMatch) {
    const max = Number(maxBytes) || maxBytesForKind(kind);
    const encoded = dataMatch[2].replace(/\s+/g, '');
    const padding = encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0;
    const decodedBytes = Math.max(0, Math.floor(encoded.length * 3 / 4) - padding);
    if (decodedBytes > max) throw mediaTooLargeError(kind, max);
    const buffer = Buffer.from(encoded, 'base64');
    ensureSize(buffer, kind, maxBytes);
    return {
      buffer,
      mime: dataMatch[1] || defaultMime(kind),
      fileName: `seedance-${kind}${extensionFromMime(dataMatch[1], kind)}`,
    };
  }

  let resolved = null;
  try {
    resolved = await resolveMediaRef(text, { target: 'local-path' });
  } catch {
    // Remote references are resolved below. Controlled T8 mounts must be tried
    // locally first so /files/* never becomes an SSRF-prone loopback fetch.
    if (isT8LocalMediaPath(text)) throw localMediaUnavailableError(kind);
  }
  if (!resolved) {
    try {
      resolved = await resolveMediaRef(text, { target: 'url' });
    } catch {
      const label = mediaKindLabel(kind);
      throw boundaryError(
        `参考${label}引用无效。请删除该素材后重新上传原${label}（错误码：SEEDANCE_MEDIA_REFERENCE_INVALID）`,
        'SEEDANCE_MEDIA_REFERENCE_INVALID',
        400,
      );
    }
  }
  if (resolved.kind === 'local-path') {
    const max = Number(maxBytes) || maxBytesForKind(kind);
    let buffer;
    try {
      buffer = readBoundedLocalFile(resolved.path, kind, max);
      assertResolvedMediaBuffer(buffer, resolved);
    } catch (error) {
      if (error?.code === 'SEEDANCE_MEDIA_TOO_LARGE') throw error;
      throw localMediaUnavailableError(kind);
    }
    return {
      buffer,
      mime: resolved.mime || mimeFromPath(resolved.path, defaultMime(kind)),
      fileName: path.basename(resolved.name || resolved.path),
    };
  }

  const max = Number(maxBytes) || maxBytesForKind(kind);
  const limits = providerBoundaryOptions(options);
  let remote;
  try {
    remote = await safeRemoteMediaFetch(resolved.url, {
      protocols: ['http:', 'https:'],
      maxBytes: max,
      deadlineMs: limits.deadlineMs,
      idleTimeoutMs: limits.idleTimeoutMs,
      maxRedirects: options.remoteMaxRedirects,
      lookupImpl: options.lookupImpl,
      allowPrivateForTests: options.allowPrivateForTests,
      signal: options.signal,
    });
  } catch (error) {
    throw normalizeRemoteMediaError(error, kind, max);
  }
  const buffer = remote.buffer;
  const rawMime = String(remote.contentType || defaultMime(kind)).split(';')[0].trim().toLowerCase();
  const mime = /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(rawMime) ? rawMime : 'application/octet-stream';
  let fileName = `seedance-${kind}${extensionFromMime(mime, kind)}`;
  try {
    const remoteName = path.basename(new URL(remote.finalUrl).pathname).slice(0, 180);
    if (remoteName) fileName = remoteName;
  } catch {}
  return { buffer, mime, fileName };
}

async function transcodeReferenceAudio(buffer, options = {}) {
  return withFfmpegProcessSlot(() => new Promise((resolve, reject) => {
    if (options.signal?.aborted) return reject(options.signal.reason || new Error('音频转换已取消'));
    const chunks = [];
    let size = 0;
    let settled = false;
    const maxBytes = Number(options.maxBytes) || 50 * 1024 * 1024;
    const wav = options.normalizeAudioWav === true;
    const label = wav ? 'Doubao 克隆 WAV' : 'Vidu Q4 MP3';
    const encoder = wav
      ? ['-c:a', 'pcm_s16le', '-ar', '24000', '-ac', '1', '-f', 'wav']
      : ['-c:a', 'libmp3lame', '-b:a', '128k', '-f', 'mp3'];
    const child = spawn(resolveBundledFfmpeg(), [
      '-hide_banner', '-loglevel', 'error', '-threads', '1', '-i', 'pipe:0',
      '-vn', ...encoder, 'pipe:1',
    ], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', abort);
      if (error) { child.kill(); reject(error); } else resolve(result);
    };
    const abort = () => finish(new Error(`${label} 音频转换已取消`));
    const timer = setTimeout(() => finish(new Error(`${label} 本地音频转换超时`)), 60_000);
    options.signal?.addEventListener('abort', abort, { once: true });
    child.on('error', () => finish(new Error(`${label} 音频转换需要可用的 FFmpeg`)));
    child.stdin.on('error', () => {});
    child.stdout.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) return finish(new Error(`${label} 参考音频超出文件限制`));
      chunks.push(chunk);
    });
    child.once('close', (code) => code === 0 && size > 0
      ? finish(null, Buffer.concat(chunks)) : finish(new Error(`${label} 参考音频无法转换`)));
    child.stdin.end(buffer);
  }), { isCancelled: () => options.signal?.aborted === true });
}

async function uploadMedia(source, kind, apiKey, options = {}) {
  const text = normalizeT8LocalMediaRef(source);
  if (!text) throw new Error(`未收到参考${mediaKindLabel(kind)}，请重新选择或上传素材`);

  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const intervalMs = options.uploadIntervalMs ?? DEFAULT_UPLOAD_INTERVAL_MS;
  const ttlMs = options.uploadCacheTtlMs ?? DEFAULT_UPLOAD_CACHE_TTL_MS;
  const cacheEnabled = Number(ttlMs) > 0;
  const cacheKey = `${hashKey(apiKey)}:${kind}:${Number(options.maxBytes) || 0}:${String(options.cacheVariant || '')}:${hashKey(text)}`;
  const cached = cacheEnabled ? uploadCache.get(cacheKey) : null;
  if (cached && Date.now() - cached.createdAt < ttlMs) {
    // A cached Provider URL cannot bypass a saved local version guard or
    // silently resurrect a locally removed reference.
    if (text.startsWith('/api/project-assets/') && /[?&](?:projectId|entityUid|contentHash)=/.test(text)) {
      try { await resolveMediaRef(text, { target: 'local-path' }); }
      catch { uploadCache.delete(cacheKey); throw localMediaUnavailableError(kind); }
    }
    return cached.promise;
  }

  const promise = withUploadQueue(apiKey, intervalMs, async () => {
    let file = await mediaBuffer(text, kind, options.sourceMaxBytes ?? options.maxBytes, options);
    if (kind === 'image' && options.normalizeImagePng === true) {
      const buffer = await sharp(file.buffer).png().toBuffer();
      ensureSize(buffer, kind, options.maxBytes);
      file = {
        ...file,
        buffer,
        mime: 'image/png',
        fileName: String(options.fileName || 'picture.png'),
      };
    }
    if (kind === 'audio' && (options.normalizeAudioMp3 === true || options.normalizeAudioWav === true)) {
      // Q4 accepts MP3, not WAV bytes renamed to .mp3. Keep other upload paths unchanged.
      // Headerless PCM has no autodetectable container. Only the documented
      // Doubao input (.pcm / PCM MIME, 24k mono s16le) receives an explicit header.
      const rawPcm = options.normalizeAudioWav === true &&
        (/^audio\/(?:x-)?pcm$/i.test(file.mime) || /\.pcm$/i.test(file.fileName)) &&
        !require('../utils/pcmAudio').hasAudioContainerHeader(file.buffer);
      const input = rawPcm ? require('../utils/pcmAudio').wrapPcm16MonoWav(file.buffer, 24000, options.sourceMaxBytes) : file.buffer;
      const buffer = await transcodeReferenceAudio(input, options);
      ensureSize(buffer, kind, options.maxBytes);
      file = options.normalizeAudioWav === true
        ? { ...file, buffer, mime: 'audio/wav', fileName: 'doubao-voice-reference.wav' }
        : { ...file, buffer, mime: 'audio/mpeg', fileName: 'vidu-q4-reference.mp3' };
    }
    if (Array.isArray(options.allowedMimes) && !options.allowedMimes.includes(String(file.mime || '').toLowerCase())) {
      throw new Error(`seedance.nz 不支持该${kind}格式`);
    }
    if (typeof options.validateBuffer === 'function') {
      await options.validateBuffer(file.buffer, file);
    }
    const uploadBoundaryOptions = providerUploadBoundaryOptions(options);
    let lastError;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const form = new FormData();
        form.append('file', new Blob([file.buffer], { type: file.mime }), file.fileName);
        const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/files/upload`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}` },
          body: form,
        }, { ...uploadBoundaryOptions, signal: options.signal }, 'seedance.nz 文件上传');
        const data = await responseJson(response, 'seedance.nz 文件上传');
        if (!response.ok) {
          throw createUpstreamError(data, response);
        }
        const url = uploadUrlFromResponse(data);
        if (!url) throw new Error('seedance.nz 文件上传成功但未返回 URL');
        return url;
      } catch (error) {
        lastError = error;
        const retryable = retryableProviderUploadError(error);
        if (!retryable || attempt === 2) break;
        await sleep(1000 * (2 ** attempt), options.signal);
      }
    }
    throw lastError || new Error('seedance.nz 文件上传失败');
  }, options.signal);

  if (cacheEnabled) uploadCache.set(cacheKey, { createdAt: Date.now(), promise });
  try {
    return await promise;
  } catch (error) {
    if (cacheEnabled) uploadCache.delete(cacheKey);
    throw error;
  }
}

function midjourneyText(value) {
  return String(value ?? '').trim();
}

function midjourneyInteger(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : fallback;
}

function midjourneyNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function midjourneyRequiredValuePresent(value) {
  return value !== undefined && value !== null && value !== '' && (!Array.isArray(value) || value.length > 0);
}

function midjourneyMetadata(value) {
  if (value === undefined || value === null || value === '') return undefined;
  let parsed = value;
  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value);
    } catch {
      throw new Error('Midjourney metadata 必须是有效的 JSON 对象');
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Midjourney metadata 必须是 JSON 对象');
  }
  return parsed;
}

function resolveMidjourneyVersion(payload) {
  const flags = `${payload.prompt || ''} ${payload.extra || ''}`;
  const flagsWithValue = [...flags.matchAll(/(?:^|\s)--(niji|v|version)\s+(\d+(?:\.\d+)?)(?=\s|$)/gi)];
  const selector = flagsWithValue.at(-1);
  const version = payload.version || '';
  const niji = payload.niji === true;
  const numericNiji = ['5', '6', '7', '8'];
  if (version) {
    if (version.startsWith('niji ')) return version;
    if (niji && !numericNiji.includes(version)) throw new Error('启用 niji 时，Midjourney version 只能为 5、6、7 或 8');
    return niji ? `niji ${version}` : version;
  }
  if (selector) {
    if (selector[1].toLowerCase() !== 'niji') return selector[2];
    const explicit = `niji ${selector[2]}`;
    if (niji && MIDJOURNEY_VERSION_CONTRACT.nijiVersions.includes(explicit)) payload.version = explicit;
    return explicit;
  }
  if (niji || /(?:^|\s)--niji(?=\s|$)/i.test(flags)) {
    return payload.version = MIDJOURNEY_VERSION_CONTRACT.nijiDefault;
  }
  return '';
}

function validateMidjourneyStructuredCompatibility(payload, request, operation) {
  const effective = resolveMidjourneyVersion(payload);
  const niji = effective.startsWith('niji ');
  const version = niji ? effective.slice(5) : effective;
  const niji8 = effective === MIDJOURNEY_VERSION_CONTRACT.nijiDefault;
  const flags = `${payload.prompt || ''} ${payload.extra || ''}`;
  const hasFlag = (key) => new RegExp(`(?:^|\\s)--${key}(?=\\s|$)`, 'i').test(flags);
  if (effective === '9') {
    if (operation !== 'midjourney-imagine' || payload.speed === 'relax' || hasFlag('relax'))
      throw new Error('Midjourney V9: Imagine / Fast only');
    for (const field of ['draft','quality','cref','cw','dref','dw','niji','stop']) {
      if (payload[field] !== undefined || hasFlag(field) || (field==='quality' && hasFlag('q')))
        throw new Error('Midjourney V9: unsupported ' + field);
    }
    payload.speed = 'fast';
    if (payload.hd || hasFlag('hd')) {
      const size = payload.size || flags.match(/--(?:ar|aspect)\s+([\d.:]+)/i)?.[1];
      if (size) {
        const [w,h] = size.split(':').map(Number);
        if (!(w>0 && h>0 && w<=4*h && h<=4*w)) throw new Error('V9 HD: 1:4 – 4:1');
      }
    }
  } else if (request.thinking === true || hasFlag('thinking')) throw new Error('Thinking requires Midjourney V9');
  if (niji8) {
    for (const field of MIDJOURNEY_VERSION_CONTRACT.niji8Unsupported) {
      if (payload[field] !== undefined || hasFlag(field === 'quality' ? '(?:q|quality)' : field)) {
        throw new Error(`Midjourney ${field} is not supported on Niji 8`);
      }
    }
    const inlineWeights = [...flags.matchAll(/(?:^|\s)--iw\s+([^\s]+)/gi)].map(match => Number(match[1]));
    const bodyWeight = request.iw;
    const weights = bodyWeight == null || bodyWeight === '' || Number(bodyWeight) === -1 ? inlineWeights : [Number(bodyWeight)];
    if (weights.some(weight => !Number.isFinite(weight) || weight < 0 || weight > MIDJOURNEY_VERSION_CONTRACT.niji8ImageWeightMax)) {
      throw new Error('Midjourney Niji 8 iw must be between 0 and 2');
    }
    const hd = payload.hd || hasFlag('hd');
    const draft = payload.draft || hasFlag('draft');
    if (hd && draft) throw new Error('Midjourney hd and draft cannot be used together');
    if (operation === 'midjourney-edits' && draft) throw new Error('Midjourney draft is not supported for Niji 8 Edits');
  }
  if (payload.raw && version === '5') {
    throw new Error('Midjourney raw 需要 version 5.1 或更高');
  }
  if (payload.draft && version && !niji8 && (niji || !new Set(['7', '8.1', '8.2']).has(version))) {
    throw new Error('Midjourney draft 只支持 version 7、8.1 或 8.2');
  }
  if (payload.hd && version && !niji8 && (niji || !new Set(['8.1', '8.2', '9']).has(version))) {
    throw new Error('Midjourney hd 只支持 version 8.1、8.2 或 9');
  }
  if (payload.stop !== undefined && version) {
    const supported = niji
      ? new Set(['5', '6'])
      : new Set(['5', '5.1', '5.2', '6', '6.1']);
    if (!supported.has(version)) {
      throw new Error(`Midjourney ${niji ? 'Niji' : '主模型'} version ${version} 不支持 stop`);
    }
  }
  return niji8;
}

async function buildMidjourneyPayload(request, apiKey, options = {}) {
  const operation = midjourneyText(request.operation || request.model).toLowerCase();
  const spec = MIDJOURNEY_ACTION_SPECS[operation];
  if (!spec) throw new Error(`不支持的 Midjourney 功能：${operation || '(空)'}`);
  const allowed = new Set(spec.allowedFields);
  const payload = {};

  const prompt = midjourneyText(request.prompt);
  if (allowed.has('prompt') && prompt) payload.prompt = prompt;

  const imageSources = normalizeList(request.image_urls || request.imageUrls || request.images);
  if (operation === 'midjourney-blend' && (imageSources.length < 2 || imageSources.length > 4)) {
    throw new Error('midjourney-blend 必须提供 2–4 张图片');
  }
  if (operation === 'midjourney-describe' && imageSources.length !== 1) {
    throw new Error('midjourney-describe 必须且只能提供 1 张图片');
  }
  if (operation === 'midjourney-imagine' && imageSources.length > 4) {
    throw new Error('midjourney-imagine 最多支持 4 张图片');
  }
  if (operation === 'midjourney-edits' && (imageSources.length < 1 || imageSources.length > 4)) {
    throw new Error('midjourney-edits 必须提供 1–4 张图片');
  }
  if (operation === 'midjourney-video' && imageSources.length > 1) {
    throw new Error('midjourney-video 直接图片模式必须且只能提供 1 张首帧');
  }
  const taskId = midjourneyText(request.task_id || request.taskId);
  if (allowed.has('task_id') && taskId) payload.task_id = taskId;
  const customId = midjourneyText(request.custom_id || request.customId);
  if (allowed.has('custom_id') && customId) payload.custom_id = customId;

  const rawIndex = request.index;
  const index = midjourneyInteger(rawIndex, -1);
  if (allowed.has('index') && index >= 0 && !customId) payload.index = index;

  const speed = midjourneyText(request.speed).toLowerCase();
  if (allowed.has('speed') && speed && speed !== 'unset') {
    if (!MIDJOURNEY_SPEEDS.has(speed)) throw new Error('Midjourney speed 只支持 relax、fast 或 turbo');
    payload.speed = speed;
  }

  const size = midjourneyText(request.size);
  if (allowed.has('size') && size) payload.size = size;
  const dimensions = midjourneyText(request.dimensions).toUpperCase();
  if (allowed.has('dimensions') && dimensions && dimensions !== 'UNSET' && !size) {
    if (!MIDJOURNEY_DIMENSIONS.has(dimensions)) {
      throw new Error('Midjourney blend dimensions 只支持 SQUARE、PORTRAIT 或 LANDSCAPE');
    }
    payload.dimensions = dimensions;
  }

  if (allowed.has('direction') && !customId) {
    const direction = midjourneyText(request.direction).toLowerCase();
    if (direction && direction !== 'unset') {
      if (!MIDJOURNEY_DIRECTIONS.has(direction)) {
        throw new Error('Midjourney pan direction 只支持 left、right、up 或 down');
      }
      payload.direction = direction;
    }
  }
  if (allowed.has('zoom_ratio') && !customId) {
    const zoomRatio = midjourneyNumber(request.zoom_ratio ?? request.zoomRatio, 2);
    if (zoomRatio < 1 || zoomRatio > 2) throw new Error('Midjourney zoom_ratio 必须在 1.0–2.0 之间');
    payload.zoom_ratio = zoomRatio;
  }

  if (allowed.has('mask_url')) {
    const maskSource = midjourneyText(request.mask_url || request.maskUrl);
    if (maskSource) {
      payload.mask_url = await uploadMedia(maskSource, 'image', apiKey, {
        ...options,
        cacheVariant: 'midjourney-mask',
        allowedMimes: ['image/png'],
      });
    }
  }
  if (allowed.has('end_url')) {
    const endSource = midjourneyText(request.end_url || request.endUrl);
    if (endSource) payload.end_url = await uploadMedia(endSource, 'image', apiKey, options);
  }

  if (operation === 'midjourney-video') {
    const videoType = midjourneyText(request.video_type || request.videoType || 'vid_1.1_i2v_480').toLowerCase();
    const animateMode = midjourneyText(request.animate_mode || request.animateMode || 'manual').toLowerCase();
    const motion = midjourneyText(request.motion || 'low').toLowerCase();
    const batchSize = midjourneyInteger(request.batch_size ?? request.batchSize, 1);
    if (!MIDJOURNEY_VIDEO_TYPES.has(videoType)) throw new Error('Midjourney video_type 不受支持');
    if (!MIDJOURNEY_ANIMATE_MODES.has(animateMode)) throw new Error('Midjourney animate_mode 只支持 manual 或 auto');
    if (!MIDJOURNEY_MOTIONS.has(motion)) throw new Error('Midjourney motion 只支持 low 或 high');
    if (!MIDJOURNEY_BATCH_SIZES.has(batchSize)) throw new Error('Midjourney batch_size 只支持 1、2 或 4');
    payload.video_type = videoType;
    payload.animate_mode = animateMode;
    payload.motion = motion;
    payload.batch_size = batchSize;
  }

  const quality = midjourneyText(request.quality);
  if (allowed.has('quality') && quality && quality !== 'unset') {
    if (!MIDJOURNEY_QUALITIES.has(quality)) throw new Error('Midjourney quality 只支持 0.25、0.5、1 或 2');
    payload.quality = quality;
  }
  const version = midjourneyText(request.version).toLowerCase();
  if (allowed.has('version') && version && version !== 'unset') {
    if (!MIDJOURNEY_VERSIONS.has(version) && !(version === '8' && request.niji === true)) throw new Error('Midjourney version 不受支持');
    payload.version = version;
  }

  for (const field of ['style', 'negative_prompt', 'extra']) {
    const value = midjourneyText(request[field]);
    if (allowed.has(field) && value) payload[field] = value;
  }
  for (const field of ['cref', 'dref']) {
    const value = midjourneyText(request[field]);
    if (allowed.has(field) && value) payload[field] = value;
  }

  const sentinelIntegers = {
    seed: -1,
    stylize: -1,
    chaos: -1,
    weird: -1,
    cw: -1,
    sw: -1,
    repeat: 0,
    stop: 0,
  };
  for (const [field, sentinel] of Object.entries(sentinelIntegers)) {
    if (!allowed.has(field)) continue;
    const value = midjourneyInteger(request[field], sentinel);
    if (value > sentinel) payload[field] = value;
  }
  if (payload.repeat === 1 || (payload.repeat !== undefined && (payload.repeat < 2 || payload.repeat > 40))) {
    throw new Error('Midjourney repeat 必须为 0（不传）或 2–40');
  }
  if (payload.stop !== undefined && (payload.stop < 10 || payload.stop > 100)) {
    throw new Error('Midjourney stop 必须为 0（不传）或 10–100');
  }

  for (const field of ['iw', 'dw']) {
    if (!allowed.has(field)) continue;
    const value = midjourneyNumber(request[field], -1);
    if (value >= 0) payload[field] = value;
  }
  for (const field of ['tile', 'niji', 'raw', 'draft', 'hd', 'thinking']) {
    if (allowed.has(field) && request[field] === true) payload[field] = true;
  }
  const niji8 = allowed.has('version') && validateMidjourneyStructuredCompatibility(payload, request, operation);
  if (allowed.has('image_urls') && imageSources.length) {
    payload.image_urls = [];
    for (const source of imageSources) payload.image_urls.push(await uploadMedia(source, 'image', apiKey, options));
  }
  for (const field of ['cref', 'dref']) {
    if (payload[field]) payload[field] = await uploadMedia(payload[field], 'image', apiKey, options);
  }
  if (allowed.has('sref')) {
    const value = midjourneyText(request.sref);
    const refs = niji8 ? (Array.isArray(request.sref) ? request.sref : value.split(/\s+/)) : [value];
    const styles = [];
    for (const ref of refs.map(midjourneyText).filter(Boolean)) {
      styles.push(niji8 && /^(?:\d+|random)$/i.test(ref) ? ref : await uploadMedia(ref, 'image', apiKey, options));
    }
    if (styles.length) payload.sref = niji8 && (styles.length > 1 || Array.isArray(request.sref)) ? styles : styles[0];
  }

  if (allowed.has('metadata')) {
    const metadata = midjourneyMetadata(request.metadata ?? request.metadata_json);
    if (metadata !== undefined) payload.metadata = metadata;
  }

  const imageCount = Array.isArray(payload.image_urls) ? payload.image_urls.length : 0;

  const oneBasedActions = new Set([
    'midjourney-upscale',
    'midjourney-variation',
    'midjourney-high-variation',
    'midjourney-low-variation',
    'midjourney-remix-strong',
    'midjourney-remix-subtle',
  ]);
  if (oneBasedActions.has(operation) && !customId && (payload.index < 1 || payload.index > 4)) {
    throw new Error(`${operation} 的 index 必须为 1–4`);
  }
  if (
    new Set(['midjourney-zoom', 'midjourney-pan', 'midjourney-inpaint']).has(operation)
    && payload.index !== undefined
    && (payload.index < 1 || payload.index > 4)
  ) {
    throw new Error(`${operation} 的 index 必须为 1–4`);
  }

  if (operation === 'midjourney-modal') {
    const mode = midjourneyText(request.modal_mode || request.modalMode || 'region').toLowerCase();
    if (!new Set(['region', 'outpaint']).has(mode)) throw new Error('Midjourney modal_mode 只支持 region 或 outpaint');
    if (mode === 'region' && !payload.mask_url) throw new Error('midjourney-modal 局部重绘必须提供 PNG 遮罩图');
    if (mode === 'outpaint') delete payload.mask_url;
  }

  if (operation === 'midjourney-video') {
    const hasImages = imageCount > 0;
    const hasTask = !!payload.task_id;
    if (hasImages === hasTask) throw new Error('midjourney-video 必须且只能选择首帧图片或任务 ID');
    if (hasImages && imageCount !== 1) throw new Error('midjourney-video 直接图片模式必须且只能提供 1 张首帧');
    if (hasImages && !prompt) throw new Error('midjourney-video 直接图片模式必须填写 Prompt');
    if (payload.animate_mode === 'auto' && (!hasTask || payload.index === undefined)) {
      throw new Error('midjourney-video 自动动画模式必须提供任务 ID 和 0–3 索引');
    }
    if (hasImages && payload.index !== undefined) throw new Error('midjourney-video 的 index 仅适用于任务 ID 模式');
    if (hasTask && payload.index !== undefined && (payload.index < 0 || payload.index > 3)) {
      throw new Error('midjourney-video 任务索引必须为 0–3');
    }
    const hasEnd = !!payload.end_url;
    const isStartEnd = payload.video_type.includes('_start_end_');
    if (hasEnd && !isStartEnd) {
      const resolution = payload.video_type.includes('720') ? '720' : '480';
      payload.video_type = `vid_1.1_i2v_start_end_${resolution}`;
    } else if (isStartEnd && !hasEnd) {
      throw new Error('Midjourney 首尾帧视频模式必须提供尾帧图片');
    }
  }

  for (const field of spec.requiredFields) {
    if (!midjourneyRequiredValuePresent(payload[field])) throw new Error(`${operation} 缺少必填参数：${field}`);
  }
  for (const group of spec.requiredOneOf) {
    if (!group.some((field) => midjourneyRequiredValuePresent(payload[field]))) {
      throw new Error(`${operation} 必须提供 ${group.join(' 或 ')}`);
    }
  }

  return {
    operation,
    action: spec.action,
    executionMode: spec.executionMode,
    resultFamily: spec.resultFamily,
    payload: Object.fromEntries(Object.entries(payload).filter(([key]) => allowed.has(key))),
  };
}

const MIDJOURNEY_ENVELOPE_KEYS = Object.freeze(['data', 'result', 'task', 'output']);
const MIDJOURNEY_TASK_KEYS = new Set([
  'status',
  'task_id',
  'image_urls',
  'images',
  'video_urls',
  'videos',
  'grid_image_url',
  'description',
  'prompt',
  'text',
  'buttons',
]);

function midjourneyTaskId(value, depth = 0) {
  if (depth > 8 || value == null) return '';
  if (Array.isArray(value)) {
    for (const item of value) {
      const taskId = midjourneyTaskId(item, depth + 1);
      if (taskId) return taskId;
    }
    return '';
  }
  if (typeof value !== 'object') return '';
  for (const key of ['task_id', 'id']) {
    const candidate = midjourneyText(value[key]);
    if (/^[A-Za-z0-9][A-Za-z0-9._:\-]{0,255}$/.test(candidate)) return candidate;
  }
  for (const key of MIDJOURNEY_ENVELOPE_KEYS) {
    const taskId = midjourneyTaskId(value[key], depth + 1);
    if (taskId) return taskId;
  }
  return '';
}

function midjourneyTaskData(value, depth = 0) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || depth > 8) return null;
  const data = value.data;
  const candidates = Array.isArray(data) ? data : [data];
  for (const candidate of candidates) {
    const unwrapped = midjourneyTaskData(candidate, depth + 1);
    if (unwrapped) return unwrapped;
  }
  if (Object.keys(value).some((key) => MIDJOURNEY_TASK_KEYS.has(key))) return value;
  for (const key of ['result', 'task', 'output']) {
    const nested = midjourneyTaskData(value[key], depth + 1);
    if (nested) return nested;
  }
  return null;
}

function midjourneyContainers(value) {
  const containers = [];
  const queue = [value];
  const seen = new Set();
  while (queue.length) {
    const item = queue.shift();
    if (Array.isArray(item)) {
      queue.push(...item.filter((child) => child && typeof child === 'object'));
      continue;
    }
    if (!item || typeof item !== 'object' || seen.has(item)) continue;
    seen.add(item);
    containers.push(item);
    for (const key of MIDJOURNEY_ENVELOPE_KEYS) {
      const nested = item[key];
      if (nested && typeof nested === 'object') queue.push(nested);
    }
  }
  return containers;
}

function appendMidjourneyUrl(target, value) {
  const url = midjourneyText(value);
  if (/^https?:\/\//i.test(url) && !target.includes(url)) target.push(url);
}

function collectMidjourneyUrls(target, value, keys) {
  if (typeof value === 'string') {
    appendMidjourneyUrl(target, value);
    return;
  }
  if (!Array.isArray(value)) return;
  for (const item of value) {
    if (typeof item === 'string') appendMidjourneyUrl(target, item);
    else if (item && typeof item === 'object') {
      for (const key of keys) appendMidjourneyUrl(target, item[key]);
    }
  }
}

function sanitizeMidjourneyButtons(value) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 80).map((item) => {
    if (typeof item === 'string') return { label: item.slice(0, 160), customId: item.slice(0, 512) };
    if (!item || typeof item !== 'object') return null;
    const customId = midjourneyText(item.custom_id || item.customId || item.id).slice(0, 512);
    const label = midjourneyText(item.label || item.name || item.emoji || item.text).slice(0, 160);
    return customId || label ? { customId, label: label || customId } : null;
  }).filter(Boolean);
}

function normalizeMidjourneyResponse(data) {
  const task = midjourneyTaskData(data);
  const containers = midjourneyContainers(data);
  if (task) containers.unshift(task);
  const imageUrls = [];
  const videoUrls = [];
  let gridImageUrl = '';
  let text = '';
  let status = '';
  let progress = '';
  let buttons = [];

  for (const container of containers) {
    if (!status && container.status !== undefined) status = midjourneyText(container.status).toUpperCase();
    if (!progress && container.progress !== undefined) progress = safeProgress(container.progress);
    if (!gridImageUrl) {
      const candidate = midjourneyText(container.grid_image_url || container.gridImageUrl);
      if (/^https?:\/\//i.test(candidate)) gridImageUrl = candidate;
    }
    collectMidjourneyUrls(imageUrls, container.image_urls || container.imageUrls, ['url', 'image_url', 'imageUrl']);
    collectMidjourneyUrls(imageUrls, container.images, ['url', 'image_url', 'imageUrl']);
    appendMidjourneyUrl(imageUrls, container.image_url || container.imageUrl);
    collectMidjourneyUrls(videoUrls, container.video_urls || container.videoUrls, ['url', 'video_url', 'videoUrl']);
    collectMidjourneyUrls(videoUrls, container.videos, ['url', 'video_url', 'videoUrl']);
    appendMidjourneyUrl(videoUrls, container.video_url || container.videoUrl);
    if (!buttons.length) buttons = sanitizeMidjourneyButtons(container.buttons);
  }
  for (const key of ['description', 'text', 'prompt']) {
    for (const container of containers) {
      const candidate = midjourneyText(container[key]);
      if (candidate && !/^https?:\/\//i.test(candidate)) {
        text = candidate;
        break;
      }
    }
    if (text) break;
  }
  if (gridImageUrl) {
    const index = imageUrls.indexOf(gridImageUrl);
    if (index >= 0) imageUrls.splice(index, 1);
  }
  return {
    taskId: midjourneyTaskId(data),
    status,
    progress,
    imageUrls,
    gridImageUrl,
    videoUrls,
    text,
    buttons,
  };
}

function normalizeMidjourneyStatus(value) {
  const status = midjourneyText(value).toUpperCase();
  if (new Set(['SUCCESS', 'SUCCEEDED', 'COMPLETED', 'COMPLETE']).has(status)) return 'succeeded';
  if (status === 'MODAL') return 'modal';
  if (new Set(['CANCEL', 'FAILURE', 'FAILED', 'ERROR', 'CANCELLED', 'CANCELED']).has(status)) return 'failed';
  if (new Set(['IN_PROGRESS', 'PROCESSING', 'RUNNING']).has(status)) return 'running';
  return 'pending';
}

async function submitMidjourneyAction(request, apiKey, options = {}) {
  if (!midjourneyText(apiKey)) throw new Error('请先在 API 设置中填写“贞贞的平价AI小屋 API Key”');
  const built = await buildMidjourneyPayload(request, apiKey, options);
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/midjourney/generations/${built.action}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(built.payload),
  }, options, `seedance.nz Midjourney ${built.action} 提交`);
  const data = await responseJson(response, `seedance.nz Midjourney ${built.action} 提交`);
  if (!response.ok) throw createUpstreamError(data, response);
  const normalized = normalizeMidjourneyResponse(data);
  if (!normalized.taskId && !normalized.text && !normalized.imageUrls.length && !normalized.videoUrls.length && !normalized.gridImageUrl) {
    throw invalidResponseError(`seedance.nz Midjourney ${built.action} 提交`, response);
  }
  return {
    operation: built.operation,
    action: built.action,
    executionMode: built.executionMode,
    resultFamily: built.resultFamily,
    sync: !normalized.taskId,
    ...normalized,
    ...safeProviderTrace(response, data, { pollCount: 0 }),
  };
}

async function queryMidjourneyTask(taskId, apiKey, options = {}) {
  if (!midjourneyText(apiKey)) throw new Error('缺少贞贞的平价AI小屋 API Key');
  const safeTaskId = requiredTaskId(taskId, 'seedance.nz Midjourney 任务查询');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const response = await fetchProviderResponse(
    fetchImpl,
    `${baseUrl}/v1/midjourney/tasks/${encodeURIComponent(safeTaskId)}`,
    { headers: { Authorization: `Bearer ${apiKey}` } },
    options,
    'seedance.nz Midjourney 任务查询',
  );
  const data = await responseJson(response, 'seedance.nz Midjourney 任务查询');
  if (!response.ok) throw createUpstreamError(data, response);
  const normalized = normalizeMidjourneyResponse(data);
  const status = normalizeMidjourneyStatus(normalized.status);
  return {
    ...normalized,
    taskId: normalized.taskId || safeTaskId,
    status,
    failReason: status === 'failed' ? 'Midjourney 任务失败' : '',
    ...safeProviderTrace(response, data),
  };
}

function seedance25TaskTypeFromModel(model) {
  if (SEEDANCE25_T2V_MODELS.has(model)) return 't2v';
  if (SEEDANCE25_I2V_MODELS.has(model)) return 'i2v';
  if (SEEDANCE25_MULTI_MODELS.has(model)) return 'multi';
  throw new Error(`未知 Seedance 2.5 模型：${model || '(空)'}`);
}

function seedance25ProbeExtension(file, kind) {
  const fromName = path.extname(String(file?.fileName || '')).replace(/^\./, '').toLowerCase();
  if (/^[a-z0-9]{1,8}$/.test(fromName)) return fromName;
  return String(extensionFromMime(file?.mime, kind) || `.${kind === 'audio' ? 'mp3' : 'mp4'}`).replace(/^\./, '');
}

async function probeSeedance25ReferenceDuration(buffer, file, kind, options = {}) {
  if (typeof options.seedance25DurationProbe === 'function') {
    const injected = Number(await options.seedance25DurationProbe(buffer, file, kind));
    if (!Number.isFinite(injected) || injected <= 0) {
      throw new Error(`无法读取 Seedance 2.5 参考${mediaKindLabel(kind)}时长`);
    }
    return injected;
  }

  const tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 't8-seedance25-probe-'));
  const inputPath = path.join(tempDir, `reference.${seedance25ProbeExtension(file, kind)}`);
  const ffprobe = options.ffprobePath || resolveBundledFfprobe();
  const timeoutMs = Math.max(5_000, Math.min(60_000, Number(options.ffprobeTimeoutMs) || 30_000));
  try {
    await fs.promises.writeFile(inputPath, buffer);
    return await withFfmpegProcessSlot(() => new Promise((resolve, reject) => {
      let settled = false;
      let stdout = '';
      let stderr = '';
      const child = spawn(ffprobe, [
        '-v', 'error',
        '-show_entries', options.aliyunUpscale ? 'format=duration,format_name:stream=codec_type,width,height' : options.lyriaReference ? 'format=duration,format_name:stream=codec_type,channels,codec_name' : 'format=duration:stream=codec_type',
        '-of', 'json',
        inputPath,
      ], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
      const finish = (error, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        options.signal?.removeEventListener?.('abort', onAbort);
        if (error) reject(error);
        else resolve(value);
      };
      const onAbort = () => {
        try { child.kill('SIGKILL'); } catch {}
        finish(new Error('任务已取消'));
      };
      const timer = setTimeout(() => {
        try { child.kill('SIGKILL'); } catch {}
        finish(new Error(`读取 Seedance 2.5 参考${mediaKindLabel(kind)}时长超时`));
      }, timeoutMs);
      child.stdout.on('data', (chunk) => {
        if (stdout.length < 64 * 1024) stdout += chunk.toString('utf8');
      });
      child.stderr.on('data', (chunk) => {
        if (stderr.length < 8 * 1024) stderr += chunk.toString('utf8');
      });
      child.once('error', () => finish(new Error(`无法读取 Seedance 2.5 参考${mediaKindLabel(kind)}时长`)));
      child.once('close', (code) => {
        if (code !== 0) {
          finish(new Error(`无法读取 Seedance 2.5 参考${mediaKindLabel(kind)}时长${stderr ? '，请检查文件是否完整' : ''}`));
          return;
        }
        try {
          const probe = JSON.parse(stdout);
          if (options.audioOnly && probe.streams?.some(s=>s.codec_type === 'video')) return finish(boundaryError('Expected audio only','AUDIO_ONLY',400));
          if (options.aliyunUpscale) {
            const track = probe.streams?.find(s=>s.codec_type === 'video');
            if (!track || !(Math.min(track.width,track.height) >= 360) || track.width * track.height > 3584000
                || !probe.format?.format_name?.split(',').includes('mp4')) {
              return finish(boundaryError('Aliyun: MP4/MOV, short side ≥360, area ≤3584000','ALIYUN_VIDEO',400));
            }
          }
          if (options.lyriaReference) {
            const tracks = probe.streams?.filter(stream => stream.codec_type === 'audio') || [];
            if (tracks.length !== 1 || ![1,2].includes(tracks[0].channels)
              || (file.mime === 'audio/wav' ? probe.format?.format_name !== 'wav' : tracks[0].codec_name !== 'mp3')) {
              finish(boundaryError('Lyria 4 requires one mono/stereo MP3 or WAV', 'LYRIA_TRACK', 400));
              return;
            }
          }
          if (options.requiredReferenceStream && !probe.streams?.some(stream => stream.codec_type === kind)) {
            finish(Object.assign(new Error(`Reference file has no ${kind} track`), { status: 400 }));
            return;
          }
          if (options.requireAudioTrack && !probe.streams?.some(stream => stream.codec_type === 'audio')) {
            finish(Object.assign(new Error('CharSwap 源视频必须包含音轨；当前视频没有音轨，请提供带音轨的 MP4。'),{status:400,code:'h3_source_audio_required'}));
            return;
          }
          const duration = Number(probe?.format?.duration);
          if (!Number.isFinite(duration) || duration <= 0) throw new Error('invalid duration');
          finish(null, duration);
        } catch {
          finish(new Error(`无法读取 Seedance 2.5 参考${mediaKindLabel(kind)}时长`));
        }
      });
      if (options.signal?.aborted) onAbort();
      else options.signal?.addEventListener?.('abort', onAbort, { once: true });
    }), { isCancelled: () => options.signal?.aborted === true });
  } finally {
    await fs.promises.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

async function validateSeedance25ReferenceDuration(buffer, file, kind, durationState, options = {}) {
  const duration = await probeSeedance25ReferenceDuration(buffer, file, kind, options);
  if (duration < SEEDANCE25_REFERENCE_MIN_SECONDS || duration > SEEDANCE25_REFERENCE_MAX_SECONDS) {
    throw new Error(
      `Seedance 2.5 单个参考${mediaKindLabel(kind)}时长必须为 ${SEEDANCE25_REFERENCE_MIN_SECONDS}-${SEEDANCE25_REFERENCE_MAX_SECONDS} 秒`,
    );
  }
  durationState.total += duration;
  if (durationState.total > SEEDANCE25_REFERENCE_TOTAL_SECONDS + 0.001) {
    throw new Error(`Seedance 2.5 参考视频与音频总时长不得超过 ${SEEDANCE25_REFERENCE_TOTAL_SECONDS} 秒`);
  }
}

async function buildSeedance25Payload(request, apiKey, options = {}) {
  if (require('../shared/seedream55DraftContract.json').draftModels.includes(request.model)) {
    const api = await seedream55DraftApi();
    return { payload: api.buildDraft(request), model: request.model, taskType: 'draft-to-video' };
  }
  const model = String(request.model || '').trim().toLowerCase();
  const taskType = seedance25TaskTypeFromModel(model);
  const flashApi = await sd25FlashApi(), flash = flashApi.isFlash(model);
  const omni = flashApi.validate({...request, model});
  const limits = flash ? SD25_FLASH.limits : SEEDANCE25_MULTI_LIMITS;
  const prompt = normalizePromptMentions(request.prompt).trim();
  if (prompt.length > SEEDANCE25_PROMPT_MAX_LENGTH) {
    throw new Error(`Seedance 2.5 prompt 最多 ${SEEDANCE25_PROMPT_MAX_LENGTH} 字符`);
  }
  if ((taskType === 't2v' || taskType === 'multi') && !prompt) {
    throw new Error(`${taskType} 任务的 prompt 不得为空`);
  }

  const firstFrame = String(request.firstFrame || '').trim();
  const lastFrame = String(request.lastFrame || '').trim();
  const refImages = normalizeList(request.refImages);
  const videos = normalizeList(request.videos);
  const audios = normalizeList(request.audios);
  const allImages = [firstFrame, lastFrame, ...refImages].filter(Boolean);
  const mediaCount = allImages.length + videos.length + audios.length;

  if (taskType === 't2v' && mediaCount > 0) {
    throw new Error('Seedance 2.5 t2v 不接受图片、视频或音频素材');
  }
  if (taskType === 'i2v') {
    if (allImages.length < 1 || allImages.length > 2) {
      throw new Error('Seedance 2.5 i2v 只支持 1-2 张首尾帧图片');
    }
    if (videos.length > 0 || audios.length > 0) {
      throw new Error('Seedance 2.5 i2v 不接受视频或音频素材');
    }
  }
  if (taskType === 'multi') {
    if (mediaCount < 1) throw new Error('Seedance 2.5 multi 至少需要 1 个参考素材');
    if (allImages.length > limits.images) {
      throw new Error(`Seedance 2.5 multi 最多支持 ${limits.images} 张图片`);
    }
    if (videos.length > limits.videos) {
      throw new Error(`Seedance 2.5 multi 最多支持 ${limits.videos} 个视频`);
    }
    if (audios.length > limits.audios) {
      throw new Error(`Seedance 2.5 multi 最多支持 ${limits.audios} 个音频`);
    }
    if (mediaCount > limits.total) {
      throw new Error(`Seedance 2.5 multi 参考素材合计最多 ${limits.total} 个`);
    }
  }

  const resolution = String(request.resolution || SEEDANCE25_DEFAULT_RESOLUTION).trim().toLowerCase();
  if (!SEEDANCE25_RESOLUTIONS.has(resolution)) {
    throw new Error(`Seedance 2.5 不支持分辨率 ${request.resolution || '(空)'}`);
  }
  const seconds = normalizeSeedance25Seconds(request.duration);
  const payload = {
    model,
    metadata: {
      resolution: request.draft === true ? '480p' : resolution,
      ...(request.draft === true ? { draft: true } : {}),
      ratio: normalizeRatio(request.ratio),
      generate_audio: request.generate_audio !== false,
      return_last_frame: request.return_last_frame === true,
      ...omni,
    },
  };
  if (seconds === -1) payload.metadata.duration = -1;
  else payload.seconds = String(seconds);
  if (prompt) payload.prompt = prompt;
  if (Number.isFinite(Number(request.seed)) && Number(request.seed) >= 0) {
    payload.metadata.seed = Number(request.seed);
  }

  // Flash validates every slot before any upload, including the last AV duration.
  const prepared = new Map();
  if (flash) {
    const state = {total: 0};
    for (const [kind, sources, maxBytes, allowed] of [
      ['image', allImages, SEEDANCE25_IMAGE_MAX_BYTES, SEEDANCE25_IMAGE_MIMES],
      ['video', videos, SEEDANCE25_MEDIA_MAX_BYTES, SEEDANCE25_VIDEO_MIMES],
      ['audio', audios, SEEDANCE25_MEDIA_MAX_BYTES, SEEDANCE25_AUDIO_MIMES],
    ]) for (const source of sources) {
      const file = await mediaBuffer(source, kind, maxBytes, options);
      if (!allowed.includes(file.mime)) throw new Error(`Seedance Flash invalid ${kind} format`);
      if (kind === 'image') { const info = await sharp(file.buffer).metadata(); if (!['png','jpeg','webp'].includes(info.format)) throw new Error('Invalid Flash image'); await sharp(file.buffer).stats(); file.mime='image/'+info.format; }
      else {
        if (kind === 'video' && file.buffer.subarray(4,8).toString() !== 'ftyp') throw new Error('Flash video requires MP4');
        if (kind === 'audio') {
          const wav=file.buffer.subarray(0,4).toString()==='RIFF'&&file.buffer.subarray(8,12).toString()==='WAVE',mp3=file.buffer.subarray(0,3).toString()==='ID3'||file.buffer[0]===255&&(file.buffer[1]&224)===224;
          if(!wav&&!mp3)throw new Error('Flash audio requires MP3/WAV');
          file.mime=wav?'audio/wav':'audio/mpeg';
          await transcodeReferenceAudio(file.buffer,{...options,normalizeAudioWav:true,maxBytes:100*1024*1024});
        }
        await validateSeedance25ReferenceDuration(file.buffer, file, kind, state, options);
      }
      prepared.set(kind + ':' + source, `data:${file.mime};base64,${file.buffer.toString('base64')}`);
    }
  }
  const preparedSource = (source, kind) => prepared.get(kind + ':' + source) || source;

  if (taskType === 'i2v') {
    payload.images = [];
    for (const source of allImages) {
      payload.images.push(await uploadMedia(preparedSource(source, 'image'), 'image', apiKey, {
        ...options,
        maxBytes: SEEDANCE25_IMAGE_MAX_BYTES,
        allowedMimes: SEEDANCE25_IMAGE_MIMES,
        cacheVariant: 'seedance25-image-v2',
      }));
    }
  } else if (taskType === 'multi') {
    payload.metadata.content = [];
    const durationState = { total: 0 };
    for (const source of allImages) {
      const url = await uploadMedia(preparedSource(source, 'image'), 'image', apiKey, {
        ...options,
        maxBytes: SEEDANCE25_IMAGE_MAX_BYTES,
        allowedMimes: SEEDANCE25_IMAGE_MIMES,
        cacheVariant: 'seedance25-image-v2',
      });
      payload.metadata.content.push({ type: 'image_url', image_url: { url } });
    }
    for (const source of videos) {
      const url = await uploadMedia(preparedSource(source, 'video'), 'video', apiKey, {
        ...options,
        maxBytes: SEEDANCE25_MEDIA_MAX_BYTES,
        allowedMimes: SEEDANCE25_VIDEO_MIMES,
        uploadCacheTtlMs: 0,
        validateBuffer: flash ? undefined : (buffer, file) => validateSeedance25ReferenceDuration(
          buffer,
          file,
          'video',
          durationState,
          options,
        ),
      });
      payload.metadata.content.push({ type: 'video_url', video_url: { url } });
    }
    for (const source of audios) {
      const url = await uploadMedia(preparedSource(source, 'audio'), 'audio', apiKey, {
        ...options,
        maxBytes: SEEDANCE25_MEDIA_MAX_BYTES,
        allowedMimes: SEEDANCE25_AUDIO_MIMES,
        uploadCacheTtlMs: 0,
        validateBuffer: flash ? undefined : (buffer, file) => validateSeedance25ReferenceDuration(
          buffer,
          file,
          'audio',
          durationState,
          options,
        ),
      });
      payload.metadata.content.push({ type: 'audio_url', audio_url: { url } });
    }
  }

  return { payload, taskType, model };
}

async function buildSeedanceDiscountPayload(request, apiKey, options) {
  const { payload, info, images, videos, audios } = (await discountApi()).build({ ...request, prompt: normalizePromptMentions(request.prompt) });
  const prepared = [];
  const totals = { video: 0, audio: 0 };
  for (const [kind, inputs, maxBytes] of [['image', images, SEEDANCE25_IMAGE_MAX_BYTES], ['video', videos, SEEDANCE25_MEDIA_MAX_BYTES], ['audio', audios, SEEDANCE25_MEDIA_MAX_BYTES]]) {
    for (const source of inputs) {
      const file = await mediaBuffer(source, kind, maxBytes, options);
      let mime = file.mime;
      if (kind === 'image') {
        const image = sharp(file.buffer, { failOn: 'error' });
        const { format } = await image.metadata();
        mime = 'image/' + format;
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(mime)) throw boundaryError('Unsupported Seedance Discount image', 'SEEDANCE_DISCOUNT_MEDIA', 400);
        await image.stats();
      } else {
        const b = file.buffer;
        const wav = b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WAVE';
        const mp3 = b.toString('ascii', 0, 3) === 'ID3' || b[0] === 255 && (b[1] & 224) === 224 && (b[1] & 24) !== 8 && (b[1] & 6) === 2;
        const inferred = kind === 'video' ? (b.toString('ascii', 4, 8) === 'ftyp' ? 'video/mp4' : '') : wav ? 'audio/wav' : mp3 ? 'audio/mpeg' : '';
        if (kind === 'video' && inferred !== 'video/mp4' || kind === 'audio' && !['audio/mpeg', 'audio/wav'].includes(inferred)) throw boundaryError('Seedance Discount accepts MP4 video and MP3/WAV audio', 'SEEDANCE_DISCOUNT_MEDIA', 400);
        mime = inferred;
        const length = await probeSeedance25ReferenceDuration(file.buffer, file, kind, { ...options, requiredReferenceStream: true });
        totals[kind] += length;
        if (totals[kind] > info.max + 0.001) throw boundaryError('Seedance Discount reference duration exceeds the model limit', 'SEEDANCE_DISCOUNT_MEDIA', 400);
      }
      prepared.push({ kind, mime, buffer: file.buffer, maxBytes });
    }
  }
  if (info.mode === 'i2v') payload.images = [];
  if (info.mode === 'multi') payload.metadata.content = [];
  for (const { kind, mime, buffer, maxBytes } of prepared) {
    const url = await uploadMedia('data:' + mime + ';base64,' + buffer.toString('base64'), kind, apiKey, { ...options, maxBytes, allowedMimes: [mime], cacheVariant: 'seedance-discount-v1' });
    if (info.mode === 'i2v') payload.images.push(url);
    else payload.metadata.content.push({ type: kind + '_url', [kind + '_url']: { url } });
  }
  return { payload, taskType: info.mode, model: info.model };
}

async function buildPayload(request, apiKey, options = {}) {
  const requestedModel = String(request.model || '').trim().toLowerCase();
  if (ZHENZHEN_APIMART_VIDEO_MODELS.has(requestedModel)) {
    return buildApimartVideoPayload(request, apiKey, options);
  }
  if (discountContract.models.includes(requestedModel)) return buildSeedanceDiscountPayload({ ...request, model: requestedModel }, apiKey, options);
  if (SEEDANCE25_MODELS.has(requestedModel)) {
    return buildSeedance25Payload(request, apiKey, options);
  }
  const taskType = deriveTaskType(request);
  ensureMediaLimits(taskType, request);
  const model = resolveModel(request.model, taskType);
  const family = parseModelFamily(model);
  const resolution = normalizeResolution(request.resolution);
  if (resolution.startsWith('native') && family.tier !== 'standard') {
    throw new Error('native1080p/native4k 只支持 Standard 模型');
  }

  const prompt = normalizePromptMentions(request.prompt).trim();
  if ((taskType === 't2v' || taskType === 'multi') && !prompt) {
    throw new Error(`${taskType} 任务的 prompt 不得为空`);
  }

  const payload = {
    model,
    seconds: normalizeSeconds(request.duration),
    metadata: {
      resolution,
      ratio: normalizeRatio(request.ratio),
      generate_audio: request.generate_audio !== false,
      return_last_frame: request.return_last_frame === true,
    },
  };
  if (prompt) payload.prompt = prompt;
  if (Number.isFinite(Number(request.seed)) && Number(request.seed) !== -1) {
    payload.metadata.seed = Number(request.seed);
  }

  if (taskType === 'i2v') {
    const frameSources = [request.firstFrame, request.lastFrame].filter((item) => !!String(item || '').trim());
    payload.images = [];
    for (const source of frameSources) {
      payload.images.push(await uploadMedia(source, 'image', apiKey, options));
    }
  }

  if (taskType === 'multi') {
    payload.metadata.content = [];
    for (const source of normalizeList(request.refImages)) {
      const url = await uploadMedia(source, 'image', apiKey, options);
      payload.metadata.content.push({ type: 'image_url', image_url: { url } });
    }
    for (const source of normalizeList(request.videos)) {
      const url = await uploadMedia(source, 'video', apiKey, options);
      payload.metadata.content.push({ type: 'video_url', video_url: { url } });
    }
    for (const source of normalizeList(request.audios)) {
      const url = await uploadMedia(source, 'audio', apiKey, options);
      payload.metadata.content.push({ type: 'audio_url', audio_url: { url } });
    }
  }

  return { payload, taskType, model };
}

function normalizeImagePrompt(value, maxLength = 2000) {
  const prompt = String(value || '').trim();
  const length = Array.from(prompt).length;
  if (length < 5 || length > maxLength) {
    throw new Error(`seedance.nz Seedream 提示词长度必须为 5-${maxLength} 字符`);
  }
  return prompt;
}

function normalizeImageMetadata(request = {}, resolutions = [...IMAGE_RESOLUTIONS]) {
  const outputFormat = String(request.output_format || request.outputFormat || 'png').trim().toLowerCase();
  if (!IMAGE_OUTPUT_FORMATS.has(outputFormat)) {
    throw new Error('seedance.nz Seedream 输出格式只支持 png 或 jpeg');
  }
  const metadata = { output_format: outputFormat };
  const resolution = String(request.resolution || '').trim().toLowerCase();
  if (resolution) {
    if (!resolutions.includes(resolution)) {
      throw new Error(`seedance.nz Seedream 分辨率只支持 ${resolutions.join(' / ')}`);
    }
    metadata.resolution = resolution;
    return metadata;
  }

  const size = String(request.size || '').trim().replace(/\s+/g, '').replace(/[X×]/g, 'x');
  const sizeMatch = size.match(/^(\d+)x(\d+)$/);
  const width = Number(request.width ?? sizeMatch?.[1]);
  const height = Number(request.height ?? sizeMatch?.[2]);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 240 || width > 8192 || height < 240 || height > 8192) {
    throw new Error('seedance.nz Seedream 自定义宽高必须为 240-8192 的整数');
  }
  metadata.width = width;
  metadata.height = height;
  return metadata;
}

async function uploadApimartImages(sources, apiKey, options = {}) {
  const images = [];
  for (const source of sources) {
    images.push(await uploadMedia(source, 'image', apiKey, {
      ...options,
      maxBytes: IMAGE_REFERENCE_MAX_BYTES,
      allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
    }));
  }
  return images;
}

function normalizePositiveInteger(value, fallback, min, max, label) {
  const number = value === undefined || value === null || value === '' ? fallback : Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new Error(`${label}必须是 ${min}-${max} 的整数`);
  }
  return number;
}

function normalizeApimartPrompt(value, label) {
  const prompt = String(value || '').trim();
  if (!prompt) throw new Error(`${label}必须填写提示词`);
  return prompt;
}

function normalizeZhenzhenImageG25CustomSize(value, model) {
  const size = String(value || '').trim().toLowerCase().replace(/\s+/g, '').replace(/[×*]/g, 'x');
  const match = size.match(/^(\d+)x(\d+)$/);
  if (!match) throw new Error(`${model} 自定义尺寸必须使用 WIDTHxHEIGHT，例如 1536x864`);
  const width = Number(match[1]);
  const height = Number(match[2]);
  if (width <= 0 || height <= 0 || width % 16 !== 0 || height % 16 !== 0) {
    throw new Error(`${model} 自定义宽高必须是正整数且为 16 的倍数`);
  }
  if (width > 3840 || height > 3840) throw new Error(`${model} 自定义宽高不能超过 3840`);
  if (Math.max(width, height) / Math.min(width, height) > 3) {
    throw new Error(`${model} 自定义宽高比必须在 1:3 到 3:1 之间`);
  }
  const pixels = width * height;
  if (pixels < 655360 || pixels > 8294400) {
    throw new Error(`${model} 自定义总像素必须在 655360 到 8294400 之间`);
  }
  return size;
}

async function buildApimartImagePayload(request, apiKey, options = {}) {
  const model = String(request.model || '').trim().toLowerCase();
  if (!ZHENZHEN_APIMART_IMAGE_MODELS.has(model)) {
    throw new Error(`未知 APIMart 图像模型：${model || '(空)'}`);
  }
  if (model === ZHENZHEN_IMAGE_GK_V2_SEGMENT_MODEL) {
    const sourceTaskId = String(request.source_task_id || request.sourceTaskId || '').trim();
    if (!sourceTaskId) throw new Error(`${model} 必须提供已完成单图任务的 source_task_id`);
    return {
      payload: {
        model,
        operation: 'segment',
        source_task_id: sourceTaskId,
        include_mask_rle: request.include_mask_rle === true || request.includeMaskRle === true,
      },
      model,
      taskType: 'segment',
    };
  }
  if (model === ZHENZHEN_IMAGE_GK_V2_REGION_EDIT_MODEL) {
    const imageId = String(request.image_id || request.imageId || '').trim();
    if (!imageId) throw new Error(`${model} 必须提供分割结果 image_id`);
    const prompt = normalizeApimartPrompt(request.prompt, model);
    const selectionKeys = ['object_indices', 'boxes', 'selection_regions'];
    const supplied = selectionKeys.filter((key) => Array.isArray(request[key]) && request[key].length > 0);
    if (supplied.length !== 1) throw new Error(`${model} 必须且只能提供 object_indices、boxes、selection_regions 之一`);
    const selection = request[supplied[0]];
    if (supplied[0] === 'object_indices' && selection.some((item) => !Number.isInteger(item) || item < 0)) {
      throw new Error('object_indices 必须是非负整数数组');
    }
    if (supplied[0] === 'boxes' && selection.some((item) => !Array.isArray(item) || !item.length || item.some((value) => !Number.isFinite(Number(value))))) {
      throw new Error('boxes 必须是非空数值数组组成的数组');
    }
    if (supplied[0] === 'selection_regions' && selection.some((item) => !item || typeof item !== 'object' || Array.isArray(item))) {
      throw new Error('selection_regions 必须是对象数组');
    }
    return {
      payload: { model, operation: 'region_edit', image_id: imageId, prompt, [supplied[0]]: selection },
      model,
      taskType: 'region_edit',
    };
  }
  const prompt = normalizeApimartPrompt(request.prompt, model);
  if (model === MOSS_IMAGE_CONTRACT.portrait.model) {
    const { portrait, ratios } = MOSS_IMAGE_CONTRACT;
    const ratio = request.ratio ?? request.metadata?.ratio ?? portrait.defaultRatio;
    if (typeof request.prompt !== 'string' || [...prompt].length > portrait.maxPrompt || !ratios.includes(ratio)) {
      throw boundaryError('MOSS Portrait requires a valid ratio and 1–4000 characters', 'MOSS_PORTRAIT_INPUT', 400);
    }
    if ([request.images, request.refImages].some(refs => refs != null && (!Array.isArray(refs) || refs.length))
        || request.n != null && request.n !== 1) {
      throw boundaryError('MOSS Portrait is text-only and returns a single image', 'MOSS_PORTRAIT_MODE', 400);
    }
    return {payload: {model, prompt, metadata: {ratio}}, model, taskType: 't2i'};
  }
  if ([MOSS_IMAGE_CONTRACT.jc.model,MOSS_IMAGE_CONTRACT.krea.model].includes(model)) {
    const jc = model === MOSS_IMAGE_CONTRACT.jc.model ? MOSS_IMAGE_CONTRACT.jc : MOSS_IMAGE_CONTRACT.krea;
    if (jc.maxPrompt && (!prompt.trim() || [...prompt.trim()].length > jc.maxPrompt)) throw boundaryError('Moss Krea2: expected 1–4000 characters', 'MOSS_PROMPT', 400);
    if ([request.images, request.refImages].some(value => value != null && (!Array.isArray(value) || value.length > jc.maxImages))) {
      throw Object.assign(new Error('Moss Image does not accept reference images'), { status: 400 });
    }
    const ratio = request.ratio ?? request.metadata?.ratio ?? jc.defaultRatio;
    const resolution = request.resolution ?? request.metadata?.resolution ?? jc.defaultResolution;
    if (!(jc.ratios || MOSS_IMAGE_CONTRACT.ratios).includes(ratio)) {
      throw Object.assign(new Error('Moss Image does not support this ratio'), { status: 400 });
    }
    if (!jc.resolutions.includes(resolution)) {
      throw Object.assign(new Error('Moss Image resolution must be 1k, 2k or 4k'), { status: 400 });
    }
    return { payload: { model, prompt, metadata: { ratio, resolution } }, model, taskType: 't2i' };
  }
  if (model === MOSS_IMAGE_CONTRACT.model) {
    const sources = request.images ?? request.refImages ?? [];
    if (!Array.isArray(sources) || sources.some(source => typeof source !== 'string' || !source.trim())) {
      throw new Error('Moss images 必须是有效参考图数组');
    }
    if (sources.length > MOSS_IMAGE_CONTRACT.maxImages) throw new Error('Moss 最多支持 1 张参考图');
    const ratio = request.ratio ?? request.metadata?.ratio ?? MOSS_IMAGE_CONTRACT.defaultRatio;
    if (!MOSS_IMAGE_CONTRACT.ratios.includes(ratio)) throw new Error('Moss 不支持该画面比例');
    // Closed whitelist: no resolution, n, size, seed or previous-model fields.
    const payload = { model, prompt, metadata: { ratio } };
    if (sources.length) payload.images = [await uploadMedia(sources[0], 'image', apiKey, {
      ...options, maxBytes: IMAGE_REFERENCE_MAX_BYTES, normalizeImagePng: true,
      cacheVariant: 'moss-png', fileName: 'moss-reference.png', allowedMimes: ['image/png'],
    })];
    return { payload, model, taskType: sources.length ? 'i2i' : 't2i' };
  }
  if (model === NOV21_CONTRACT.longImage.model) {
    const payload=(await nov21Api()).image({...request,model}),roles=payload.image_with_roles;
    const sources=payload.images || roles?.map(v=>v.url) || [],prepared=[];
    for(const source of sources){
      const file=await mediaBuffer(source,'image',NOV21_CONTRACT.longImage.maxBytes,options),info=await sharp(file.buffer).metadata();
      if(!['jpeg','png'].includes(info.format)||Math.min(info.width,info.height)<300||Math.max(info.width,info.height)>Math.min(info.width,info.height)*2.5)throw Object.assign(new Error('Kling long-image references require JPEG/PNG, >=300 px and ratio 2:5..5:2'),{status:400});
      await sharp(file.buffer).stats();prepared.push({buffer:file.buffer,mime:info.format==='jpeg'?'image/jpeg':'image/png'});
    }
    const urls=[];for(const file of prepared)urls.push(await uploadMedia('data:'+file.mime+';base64,'+file.buffer.toString('base64'),'image',apiKey,{...options,maxBytes:NOV21_CONTRACT.longImage.maxBytes,allowedMimes:[file.mime],cacheVariant:'kling-long-original'}));
    if(payload.images)payload.images=urls;else if(roles)payload.image_with_roles=roles.map((v,i)=>({...v,url:urls[i]}));
    return {payload,model,taskType:sources.length?'i2i':'t2i'};
  }
  if (model === NOV19_CONTRACT.kling.model || NOV19_CONTRACT.mai.models.includes(model)) {
    const api=await nov19Api(),payload=api.image({...request,model}),prepared=[];
    for(const source of payload.images || []){
      const file=await mediaBuffer(source,'image',model===NOV19_CONTRACT.kling.model?NOV19_CONTRACT.kling.maxBytes:IMAGE_REFERENCE_MAX_BYTES,options);
      const buffer=await sharp(file.buffer).png().toBuffer(),info=await sharp(buffer).metadata();
      if(model===NOV19_CONTRACT.kling.model&&(Math.min(info.width,info.height)<300||Math.max(info.width,info.height)>Math.min(info.width,info.height)*2.5||buffer.length>NOV19_CONTRACT.kling.maxBytes))throw Object.assign(new Error('Kling reference requires >=300 px, ratio 2:5..5:2 and <=30 MB'),{status:400});
      prepared.push(buffer);
    }
    if(prepared.length){payload.images=[];for(const buffer of prepared)payload.images.push(await uploadMedia('data:image/png;base64,'+buffer.toString('base64'),'image',apiKey,{...options,maxBytes:model===NOV19_CONTRACT.kling.model?NOV19_CONTRACT.kling.maxBytes:IMAGE_REFERENCE_MAX_BYTES,allowedMimes:['image/png'],cacheVariant:'nov19-original-png'}));}
    return {payload,model,taskType:prepared.length?'i2i':'t2i'};
  }
  if (MAI_IMAGE_MODELS.has(model)) {
    const contract = MAI_IMAGE_CONTRACT;
    const refs = normalizeList(request.images || request.refImages);
    if (refs.length > contract.maxImages) throw new Error('Mai 最多支持 5 张参考图');
    if (request.n !== undefined && request.n !== 1) throw new Error('Mai 图片数量 n 固定为 1');
    const webGrounding = request.web_grounding ?? false;
    if (typeof webGrounding !== 'boolean') throw new Error('Mai web_grounding 必须是布尔值');
    const payload = { model, prompt, n: 1, web_grounding: webGrounding };
    if (refs.length) {
      // All parameter validation precedes uploads. Normalize even GIF/WebP to actual PNG bytes.
      payload.images = [];
      for (const source of refs) payload.images.push(await uploadMedia(source, 'image', apiKey, {
        ...options, maxBytes: IMAGE_REFERENCE_MAX_BYTES, normalizeImagePng: true,
        cacheVariant: 'mai-png', fileName: 'mai-reference.png', allowedMimes: ['image/png'],
      }));
      return { payload, model, taskType: 'i2i' };
    }
    const auto = request.auto_aspect_ratio ?? false;
    if (typeof auto !== 'boolean') throw new Error('Mai auto_aspect_ratio 必须是布尔值');
    const size = auto ? 'auto' : String(request.size ?? '1:1').trim();
    const exact = /^(\d+)[xX*×](\d+)$/.exec(size);
    const hasPixels = !auto && (request.width !== undefined || request.height !== undefined || exact);
    if (hasPixels) {
      const explicit = request.width !== undefined || request.height !== undefined;
      const width = explicit ? request.width : (exact ? Number(exact[1]) : undefined);
      const height = explicit ? request.height : (exact ? Number(exact[2]) : undefined);
      if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || Math.min(width, height) < contract.minEdge
        || width * height > contract.maxPixels) throw new Error('Mai 每边至少 768，整数宽高总像素不得超过 2359296');
      payload.width = Math.floor(width / contract.pixelStep) * contract.pixelStep;
      payload.height = Math.floor(height / contract.pixelStep) * contract.pixelStep;
    } else {
      const resolution = String(request.resolution ?? '1k').toLowerCase();
      if (!contract.resolutions.includes(resolution)) throw new Error('Mai 分辨率只支持 1k 或 2k');
      if (size !== 'auto') {
        const match = /^(\d+):(\d+)$/.exec(size);
        const width = match ? Number(match[1]) : 0, height = match ? Number(match[2]) : 0;
        if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || Math.min(width, height) < 1
          || width > height * contract.maxAspectRatio || height > width * contract.maxAspectRatio)
          throw new Error('Mai 画幅必须为 auto 或 1:4 至 4:1 的正整数宽高比');
      }
      Object.assign(payload, { size, resolution, auto_aspect_ratio: auto });
    }
    return { payload, model, taskType: 't2i' };
  }
  if (ZHENZHEN_IMAGE_G25_MODELS.has(model)) {
    if (model === ZHENZHEN_IMAGE_G25_LOWPRICE_MODEL && prompt.length > ZHENZHEN_IMAGE_G25_PROMPT_MAX_LENGTH) {
      throw new Error(`${model} 提示词最多 ${ZHENZHEN_IMAGE_G25_PROMPT_MAX_LENGTH} 字符`);
    }
    const refs = normalizeList(request.images || request.refImages);
    const resolution = String(request.resolution || '1k').trim().toLowerCase();
    if (!ZHENZHEN_IMAGE_G25_RESOLUTIONS.has(resolution)) {
      throw new Error(`${model} 分辨率只支持 1k、2k 或 4k`);
    }

    if (model === ZHENZHEN_IMAGE_G25_LOWPRICE_MODEL) {
      if (refs.length > 15) throw new Error(`${model} 最多支持 15 张参考图`);
      const n = normalizePositiveInteger(request.n, 1, 1, 1, `${model} 图片数量 n `);
      const size = String(request.size || '16:9').trim().toLowerCase();
      if (!ZHENZHEN_IMAGE_G25_LOWPRICE_SIZES.has(size)) {
        throw new Error(`${model} 不支持尺寸 ${size || '(空)'}`);
      }
      const payload = {
        model,
        prompt,
        n,
        size,
        resolution,
        nsfw_check: normalizeAudioBoolean(request.nsfw_check ?? request.nsfwCheck, false),
      };
      if (refs.length) payload.images = await uploadApimartImages(refs, apiKey, options);
      return { payload, model, taskType: refs.length ? 'i2i' : 't2i' };
    }

    if (refs.length > 16) throw new Error(`${model} 最多支持 16 张参考图`);
    const n = normalizePositiveInteger(request.n, 1, 1, 4, `${model} 图片数量 n `);
    const sizeMode = String(request.size || 'auto').trim().toLowerCase();
    if (!ZHENZHEN_IMAGE_G25_OFFICIAL_SIZES.has(sizeMode)) {
      throw new Error(`${model} 不支持尺寸 ${sizeMode || '(空)'}`);
    }
    const quality = String(request.quality || 'auto').trim().toLowerCase();
    if (!ZHENZHEN_IMAGE_G25_QUALITIES.has(quality)) throw new Error(`${model} 不支持质量 ${quality || '(空)'}`);
    const outputFormat = String(request.output_format || request.outputFormat || 'png').trim().toLowerCase();
    if (!ZHENZHEN_IMAGE_G25_OUTPUT_FORMATS.has(outputFormat)) {
      throw new Error(`${model} 输出格式只支持 png、jpeg 或 webp`);
    }
    const background = String(request.background || 'auto').trim().toLowerCase();
    if (!ZHENZHEN_IMAGE_G25_BACKGROUNDS.has(background)) throw new Error(`${model} 不支持背景 ${background || '(空)'}`);
    if (background === 'transparent' && outputFormat === 'jpeg') {
      throw new Error(`${model} 透明背景必须使用 png 或 webp`);
    }
    const moderation = String(request.moderation || 'low').trim().toLowerCase();
    if (!ZHENZHEN_IMAGE_G25_MODERATION.has(moderation)) throw new Error(`${model} 不支持审核等级 ${moderation || '(空)'}`);
    const payload = { model, prompt, n, quality, output_format: outputFormat, background, moderation };
    if (sizeMode === 'custom') {
      payload.size = normalizeZhenzhenImageG25CustomSize(
        request.custom_size || request.customSize || request.exact_size || request.exactSize,
        model,
      );
    } else {
      payload.resolution = resolution;
      if (sizeMode !== 'preserve_reference') payload.size = sizeMode;
    }
    if (outputFormat === 'jpeg' || outputFormat === 'webp') {
      payload.output_compression = normalizePositiveInteger(
        request.output_compression ?? request.outputCompression,
        90,
        0,
        100,
        `${model} output_compression `,
      );
    }
    if (refs.length) payload.images = await uploadApimartImages(refs, apiKey, options);
    return { payload, model, taskType: refs.length ? 'i2i' : 't2i' };
  }
  if (model === ZHENZHEN_IMAGE_GK_V2_MODEL && prompt.length > 20000) {
    throw new Error(`${model} 提示词最多 20000 字符`);
  }
  const refs = normalizeList(request.images || request.refImages);
  const maxOutputs = model === ZHENZHEN_IMAGE_GK_V2_MODEL ? 12 : 10;
  const n = normalizePositiveInteger(request.n, 1, 1, maxOutputs, 'APIMart 图片生成数量 n ');
  const payload = { model, prompt, n };

  if (model === FLUX3_IMAGE_MODEL) {
    const contract = NB_FLUX_VIDU.flux;
    if (refs.length > contract.maxImages) throw new Error(`${model} 最多支持 ${contract.maxImages} 张参考图`);
    if (n !== 1) throw new Error(`${model} 图片数量 n 固定为 1`);
    const resolution = String(request.resolution || '1k').trim().toLowerCase();
    const aspectRatio = String(request.aspect_ratio || request.ratio || request.size || 'auto').trim().toLowerCase();
    if (!contract.resolutions.includes(resolution)) throw new Error(`${model} 不支持分辨率 ${resolution}`);
    if (!contract.ratios.includes(aspectRatio)) throw new Error(`${model} 不支持比例 ${aspectRatio}`);
    const safetyTolerance = normalizePositiveInteger(request.safety_tolerance ?? request.safetyTolerance, 2, 0, 4, 'Flux safety_tolerance ');
    Object.assign(payload, { resolution, aspect_ratio: aspectRatio,
      grounding: normalizeAudioBoolean(request.grounding, true), safety_tolerance: safetyTolerance });
    if (refs.length) payload.images = await uploadApimartImages(refs, apiKey, options);
    return { payload, model, taskType: refs.length ? 'i2i' : 't2i' };
  }

  if (model === ZHENZHEN_IMAGE_GK_V2_EDIT_MODEL) {
    if (refs.length < 1 || refs.length > ZHENZHEN_IMAGE_GK_V2_EDIT_MAX_IMAGES) {
      throw new Error(`${model} 必须按顺序提供 1-${ZHENZHEN_IMAGE_GK_V2_EDIT_MAX_IMAGES} 张参考图`);
    }
    const aspectRatio = String(request.aspect_ratio || request.aspectRatio || request.ratio || 'auto').trim().toLowerCase();
    if (!ZHENZHEN_IMAGE_GK_V2_EDIT_RATIOS.has(aspectRatio)) {
      throw new Error(`${model} 不支持比例 ${aspectRatio || '(空)'}`);
    }
    const resolution = String(request.resolution || '1k').trim().toLowerCase();
    if (!ZHENZHEN_IMAGE_GK_V2_EDIT_RESOLUTIONS.has(resolution)) {
      throw new Error(`${model} 分辨率只支持 1k 或 2k`);
    }
    payload.images = await uploadApimartImages(refs, apiKey, options);
    payload.aspect_ratio = aspectRatio;
    payload.resolution = resolution;
    payload.nsfw_check = normalizeAudioBoolean(request.nsfw_check ?? request.nsfwCheck, false);
    return { payload, model, taskType: 'i2i' };
  }

  if (model === ZHENZHEN_IMAGE_G_V2_LOWPRICE_MODEL) {
    if (refs.length > 16) throw new Error(`${model} 最多支持 16 张参考图`);
    const resolution = String(request.resolution || '1k').trim().toLowerCase();
    if (!['1k', '2k', '4k'].includes(resolution)) {
      throw new Error(`${model} 分辨率只支持 1k、2k 或 4k`);
    }
    const size = String(request.size || request.ratio || '1:1').trim().toLowerCase();
    if (!size || (!/^\d+:\d+$/.test(size) && !/^\d+x\d+$/.test(size))) {
      throw new Error(`${model} size 必须是宽高比（如 16:9）或 WxH`);
    }
    payload.size = size;
    payload.metadata = { resolution };
    if (refs.length) payload.images = await uploadApimartImages(refs, apiKey, options);
    return { payload, model, taskType: refs.length ? 'i2i' : 't2i' };
  }

  const size = String(request.size || request.ratio || '1:1').trim().toLowerCase();
  if (ZHENZHEN_IMAGE_NB_MODELS.has(model)) {
    if (NB_LOWPRICE_MODELS.has(model) && ([...prompt].length < 1 || [...prompt].length > 5000)) {
      throw new Error(`${model} 提示词必须为 1-5000 字符`);
    }
    if (model === ZHENZHEN_IMAGE_NB_21_MODEL && (prompt.length < 5 || prompt.length > 5000)) {
      throw new Error(`${model} 提示词必须为 5-5000 字符`);
    }
    if (refs.length > 14) throw new Error(`${model} 最多支持 14 张参考图`);
    const resolution = String(request.resolution || '1k').trim().toLowerCase();
    const allowedResolutions = model === ZHENZHEN_IMAGE_NB_2_MODEL
      ? new Set(['0.5k', '1k', '2k', '4k'])
      : model === ZHENZHEN_IMAGE_NB_2_LITE_MODEL
        ? new Set(['1k'])
        : new Set(['1k', '2k', '4k']);
    if (!allowedResolutions.has(resolution)) {
      throw new Error(`${model} 不支持分辨率 ${resolution || '(空)'}`);
    }
    const allowedRatios = NB_LOWPRICE_MODELS.has(model)
      ? new Set(model === NB_DOUBAO.banana.models[0] ? NB_DOUBAO.banana.proRatios : NB_DOUBAO.banana.nb21Ratios)
      : model === ZHENZHEN_IMAGE_NB_21_MODEL
      ? new Set(NB_FLUX_VIDU.banana21.ratios)
      : model === ZHENZHEN_IMAGE_NB_PRO_MODEL
      ? ZHENZHEN_IMAGE_NB_STANDARD_RATIOS
      : ZHENZHEN_IMAGE_NB_EXTREME_RATIOS;
    if (!allowedRatios.has(size)) {
      throw new Error(`${model} 不支持比例 ${size || '(空)'}`);
    }
    if (model === ZHENZHEN_IMAGE_NB_2_LITE_MODEL) {
      if (n < 1 || n > 4) throw new Error(`${model} 图片数量 n 只支持 1-4`);
    } else if (n !== 1) {
      throw new Error(`${model} 图片数量 n 固定为 1`);
    }
    payload.size = size;
    payload.metadata = { resolution };
    if (refs.length) payload.images = await uploadApimartImages(refs, apiKey, options);
    return { payload, model, taskType: refs.length ? 'i2i' : 't2i' };
  }

  if (!ZHENZHEN_APIMART_GK_RATIOS.has(size)) {
    throw new Error(`${model} size 只支持 1:1、16:9、9:16、3:2 或 2:3`);
  }
  payload.size = size;
  if (model === ZHENZHEN_IMAGE_GK_V15_EDIT_MODEL) {
    if (refs.length < 1 || refs.length > GK_V15_EDIT.maxReferenceImages) {
      throw Object.assign(new Error(`${model} 必须按顺序提供 1–${GK_V15_EDIT.maxReferenceImages} 张参考图`), { status: 400 });
    }
    payload.images = await uploadApimartImages(refs, apiKey, options);
    return { payload, model, taskType: 'i2i' };
  }
  if (refs.length) {
    const editModel = model === ZHENZHEN_IMAGE_GK_V2_MODEL
      ? ZHENZHEN_IMAGE_GK_V2_EDIT_MODEL
      : ZHENZHEN_IMAGE_GK_V15_EDIT_MODEL;
    throw new Error(`${model} 是文生图模型，不接受参考图；需要编辑图片请使用 ${editModel}`);
  }
  return { payload, model, taskType: 't2i' };
}

async function buildWan27GlobalImagePayload(request, apiKey, options = {}) {
  const model = String(request.model || '').trim().toLowerCase();
  if (!WAN27_GLOBAL_IMAGE_MODELS.has(model)) {
    throw new Error(`未知 Wan 2.7 Global 图像模型：${model || '(空)'}`);
  }
  const prompt = String(request.prompt || '').trim();
  if (!prompt) throw new Error(`${model} 必须填写提示词`);
  const refs = normalizeList(request.images || request.refImages);

  if (model === WAN27_GLOBAL_T2I_MODEL) {
    if (prompt.length > WAN27_GLOBAL_T2I_PROMPT_MAX_LENGTH) {
      throw new Error(`${model} 提示词最多 ${WAN27_GLOBAL_T2I_PROMPT_MAX_LENGTH} 字符`);
    }
    if (refs.length) throw new Error(`${model} 是文生图模型，不接受参考图`);
    const width = normalizePositiveInteger(request.width, 1024, 512, 4096, `${model} 宽度 `);
    const height = normalizePositiveInteger(request.height, 1024, 512, 4096, `${model} 高度 `);
    const thinkingMode = request.thinking_mode === undefined && request.thinkingMode === undefined
      ? true
      : Boolean(request.thinking_mode ?? request.thinkingMode);
    return {
      payload: {
        model,
        prompt,
        metadata: { width, height, thinking_mode: thinkingMode },
      },
      model,
      taskType: 't2i',
    };
  }

  if (prompt.length > WAN27_GLOBAL_I2I_PROMPT_MAX_LENGTH) {
    throw new Error(`${model} 提示词最多 ${WAN27_GLOBAL_I2I_PROMPT_MAX_LENGTH} 字符`);
  }
  if (refs.length < 1 || refs.length > WAN27_GLOBAL_MAX_REFERENCE_IMAGES) {
    throw new Error(`${model} 必须提供 1-${WAN27_GLOBAL_MAX_REFERENCE_IMAGES} 张参考图`);
  }
  const images = [];
  for (const source of refs) {
    images.push(await uploadMedia(source, 'image', apiKey, {
      ...options,
      maxBytes: IMAGE_REFERENCE_MAX_BYTES,
      allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
    }));
  }
  return { payload: { model, prompt, images }, model, taskType: 'i2i' };
}

async function buildApimartVideoPayload(request, apiKey, options = {}) {
  const model = String(request.model || '').trim().toLowerCase();
  if (!ZHENZHEN_APIMART_VIDEO_MODELS.has(model)) {
    throw new Error(`未知 APIMart 视频模型：${model || '(空)'}`);
  }
  const refs = normalizeList(request.images || request.refImages);
  const videoSources = normalizeList(request.videos);
  const prompt = String(request.prompt || '').trim();
  const payload = { model, metadata: {} };
  if (prompt) payload.prompt = prompt;

  const flashProfile = require('../shared/flashVideoContract.json').models[model];
  if (flashProfile) {
    if (!prompt) throw new Error('Flash video requires a prompt');
    if (refs.length > flashProfile.maxImages || videoSources.length > flashProfile.maxVideos || refs.length && videoSources.length || normalizeList(request.audios).length) throw new Error('Flash video requires images OR videos within the model limit; raw audio is not supported');
    if (['imageElementIds','videoElementIds','voiceIds'].some(key => normalizeList(request[key]).length)) throw new Error('Flash video does not support element or voice IDs');
    const seconds = request.duration ?? request.seconds ?? 3;
    if (!Number.isInteger(Number(seconds)) || Number(seconds) < 3 || Number(seconds) > flashProfile.maxSeconds || typeof seconds === 'boolean') throw new Error('Invalid Flash video duration');
    const resolution = request.resolution || '720p', aspect = request.aspect_ratio || request.ratio || '16:9';
    if (!flashProfile.resolutions.includes(resolution) || !flashProfile.ratios.includes(aspect)) throw new Error('Invalid Flash video resolution or aspect ratio');
    const flashPayload = {model,prompt,seconds:String(seconds),resolution,aspect_ratio:aspect};
    if (refs.length) flashPayload.images = await uploadApimartImages(refs, apiKey, options);
    if (videoSources.length) {
      const urls = [];
      for (const source of videoSources) urls.push(await uploadMedia(source, 'video', apiKey, options));
      flashPayload.metadata = {video_url: urls};
    }
    return {payload:flashPayload,model,taskType:videoSources.length?'v2v':refs.length?'i2v':'t2v'};
  }

  if (model === ZHENZHEN_VIDEO_G_OMNI_FLASH_MODEL) {
    if (refs.length > 16) throw new Error(`${model} 最多支持 16 张参考图`);
    if (videoSources.length > 1) throw new Error(`${model} 最多支持 1 个参考视频`);
    const extendFromTaskId = String(request.extend_from_task_id || request.extendFromTaskId || '').trim();
    if (videoSources.length && extendFromTaskId) {
      throw new Error(`${model} 的 video_url 与 extend_from_task_id 不能同时使用`);
    }
    if (!prompt && refs.length === 0 && videoSources.length === 0 && !extendFromTaskId) {
      throw new Error(`${model} 至少需要 prompt、参考图、参考视频或续作任务 ID 之一`);
    }
    payload.metadata.resolution = '720p';
    payload.metadata.ratio = String(request.ratio || '16:9').trim();
    if (refs.length) payload.images = await uploadApimartImages(refs, apiKey, options);
    if (videoSources.length) {
      payload.metadata.video_url = await uploadMedia(videoSources[0], 'video', apiKey, options);
    }
    if (extendFromTaskId) payload.metadata.extend_from_task_id = extendFromTaskId;
    return { payload, model, taskType: refs.length || videoSources.length ? 'multi' : 't2v' };
  }

  if (model === ZHENZHEN_VIDEO_G_OMNI_FLASH_LOWPRICE_MODEL || model === ZHENZHEN_VIDEO_G_OMNI_11_FLASH_LOWPRICE_MODEL) {
    if (!prompt) throw new Error(`${model} 必须填写提示词`);
    const mode = String(request.mode || 'text').trim().toLowerCase();
    if (!['text', 'frame', 'reference_images', 'reference_video'].includes(mode)) {
      throw new Error(`${model} 不支持模式 ${mode || '(空)'}`);
    }
    const seconds = normalizePositiveInteger(request.duration ?? request.seconds, 6, 4, 10, `${model} 时长 `);
    if (![4, 6, 8, 10].includes(seconds)) throw new Error(`${model} 时长只支持 4、6、8、10 秒`);
    const resolution = String(request.resolution || '720p').trim().toLowerCase();
    if (!['720p', '1080p', '4k'].includes(resolution)) throw new Error(`${model} 分辨率只支持 720p、1080p、4k`);
    const aspectRatio = String(request.aspect_ratio || request.aspectRatio || request.ratio || '16:9').trim();
    if (!['16:9', '9:16'].includes(aspectRatio)) throw new Error(`${model} 比例只支持 16:9 或 9:16`);
    const lowpricePayload = {
      model,
      prompt,
      resolution,
      aspect_ratio: aspectRatio,
      nsfw_check: request.nsfw_check === true || request.nsfwCheck === true,
    };
    if (mode === 'text') {
      if (refs.length || videoSources.length) throw new Error('text 模式不能连接参考素材');
      lowpricePayload.seconds = String(seconds);
      return { payload: lowpricePayload, model, taskType: 't2v' };
    }
    if (mode === 'frame') {
      if (refs.length !== 1 || videoSources.length) throw new Error('frame 模式必须且只能连接 1 张首帧图');
      lowpricePayload.seconds = String(seconds);
      lowpricePayload.generation_type = 'frame';
      lowpricePayload.images = await uploadApimartImages(refs, apiKey, options);
      return { payload: lowpricePayload, model, taskType: 'i2v' };
    }
    if (mode === 'reference_images') {
      if (![1, 3].includes(refs.length) || videoSources.length) throw new Error('reference_images 模式必须连接 1 或 3 张参考图');
      lowpricePayload.seconds = String(seconds);
      lowpricePayload.generation_type = 'reference';
      lowpricePayload.images = await uploadApimartImages(refs, apiKey, options);
      return { payload: lowpricePayload, model, taskType: 'i2v' };
    }
    if (refs.length || videoSources.length !== 1) throw new Error('reference_video 模式必须且只能连接 1 个参考视频');
    lowpricePayload.metadata = { video_url: await uploadMedia(videoSources[0], 'video', apiKey, options) };
    return { payload: lowpricePayload, model, taskType: 'v2v' };
  }

  const ratio = String(request.ratio || '16:9').trim().toLowerCase();
  if (model === ZHENZHEN_VIDEO_GK_V15_MODEL) {
    if (!prompt) throw new Error(`${model} 必须填写提示词`);
    if (!ZHENZHEN_APIMART_GK_RATIOS.has(ratio)) {
      throw new Error(`${model} 比例只支持 16:9、9:16、1:1、3:2 或 2:3`);
    }
    if (refs.length > 7) throw new Error(`${model} 最多支持 7 张参考图`);
    const seconds = normalizePositiveInteger(request.duration ?? request.seconds, 6, 6, 30, `${model} 时长 `);
    const resolution = String(request.resolution || '720p').trim().toLowerCase();
    if (!['480p', '720p'].includes(resolution)) throw new Error(`${model} 分辨率只支持 480p 或 720p`);
    payload.seconds = String(seconds);
    payload.metadata = { resolution, ratio };
    if (refs.length) payload.images = await uploadApimartImages(refs, apiKey, options);
    return { payload, model, taskType: refs.length ? 'i2v' : 't2v' };
  }

  if (!prompt) throw new Error(`${model} 必须填写提示词`);
  if (!ZHENZHEN_APIMART_VEO_RATIOS.has(ratio)) {
    throw new Error(`${model} 比例只支持 16:9 或 9:16`);
  }
  const resolution = String(request.resolution || '720p').trim().toLowerCase();
  if (!ZHENZHEN_APIMART_VEO_RESOLUTIONS.has(resolution)) {
    throw new Error(`${model} 分辨率只支持 720p、1080p 或 4k`);
  }
  if (model === ZHENZHEN_VIDEO_V31_LITE_MODEL) {
    if (refs.length || videoSources.length) {
      throw new Error(`${model} 仅支持文生视频，不接受参考图或参考视频`);
    }
    payload.seconds = '8';
    payload.metadata = { resolution, ratio };
    return { payload, model, taskType: 't2v' };
  }
  const maxRefs = model === ZHENZHEN_VIDEO_V31_FAST_MODEL ? 3 : 2;
  if (refs.length > maxRefs) {
    throw new Error(`${model} 最多支持 ${maxRefs} 张参考图${model === ZHENZHEN_VIDEO_V31_QUALITY_MODEL ? '（quality 禁止 3 图 reference 模式）' : ''}`);
  }
  payload.seconds = '8';
  payload.metadata = { resolution, ratio };
  if (refs.length) payload.images = await uploadApimartImages(refs, apiKey, options);
  return { payload, model, taskType: refs.length ? 'i2v' : 't2v' };
}

function normalizeZhenzhenImageG2Prompt(value) {
  const prompt = String(value || '').trim();
  if (!prompt) throw new Error('Zhenzhen Image G-2 必须填写提示词');
  if (prompt.length > 20000) throw new Error('Zhenzhen Image G-2 提示词不能超过 20000 字符');
  return prompt;
}

function normalizeZhenzhenImageG2Metadata(request = {}) {
  const resolution = String(request.resolution || '1k').trim().toLowerCase();
  if (resolution !== '1k') throw new Error('Zhenzhen Image G-2 分辨率只能是 1k');
  if (request.output_format !== undefined || request.outputFormat !== undefined) {
    throw new Error('Zhenzhen Image G-2 不支持 output_format');
  }
  if (request.size !== undefined || request.width !== undefined || request.height !== undefined) {
    throw new Error('Zhenzhen Image G-2 不支持自定义宽高');
  }
  const ratio = String(request.ratio || 'adaptive').trim().toLowerCase();
  if (!ZHENZHEN_IMAGE_G2_RATIOS.has(ratio)) {
    throw new Error(`Zhenzhen Image G-2 不支持比例 ${ratio || '(空)'}`);
  }
  return ratio === 'adaptive' ? { resolution: '1k' } : { resolution: '1k', ratio };
}

async function buildZhenzhenImageG2Payload(request, apiKey, options = {}) {
  const model = String(request.model || '').trim().toLowerCase();
  if (!ZHENZHEN_IMAGE_G2_MODELS.has(model)) {
    throw new Error(`未知 Zhenzhen Image G-2 模型：${model || '(空)'}`);
  }
  const refs = normalizeList(request.images || request.refImages);
  if (model === ZHENZHEN_IMAGE_G2_I2I_MODEL && refs.length === 0) {
    throw new Error('zhenzhen-image-g2-i2i 至少需要 1 张参考图');
  }
  if (model === ZHENZHEN_IMAGE_G2_I2I_MODEL && refs.length > 10) {
    throw new Error('Zhenzhen Image G-2 图生图最多支持 10 张参考图');
  }

  const payload = {
    model,
    prompt: normalizeZhenzhenImageG2Prompt(request.prompt),
    metadata: normalizeZhenzhenImageG2Metadata(request),
  };
  if (model === ZHENZHEN_IMAGE_G2_I2I_MODEL) {
    payload.images = [];
    for (const source of refs) {
      payload.images.push(await uploadMedia(source, 'image', apiKey, {
        ...options,
        maxBytes: IMAGE_REFERENCE_MAX_BYTES,
        allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
      }));
    }
  }
  return {
    payload,
    model,
    taskType: model === ZHENZHEN_IMAGE_G2_I2I_MODEL ? 'i2i' : 't2i',
  };
}

let seedream55ApiPromise;
const seedream55DraftApi = () => seedream55ApiPromise || (seedream55ApiPromise = import('../shared/seedream55DraftContract.mjs').then(m => m.createSeedream55DraftContract(require('../shared/seedream55DraftContract.json'))));
async function buildSeedream55Payload(request, apiKey, options = {}) {
  const payload = (await seedream55DraftApi()).buildImage(request), prepared = [];
  for (const source of payload.images || []) {
    const file = await mediaBuffer(source, 'image', 30 * 1024 * 1024, options);
    const metadata = await sharp(file.buffer).metadata();
    if (!['png','jpeg','webp'].includes(metadata.format)) throw Object.assign(new Error('Seedream 5.5 requires PNG/JPEG/WebP'), { status: 400 });
    prepared.push(source);
  }
  if (prepared.length) { payload.images = []; for (const source of prepared) payload.images.push(await uploadMedia(source, 'image', apiKey, { ...options, maxBytes: 30 * 1024 * 1024, allowedMimes: ['image/png','image/jpeg','image/webp'], cacheVariant: 'seedream55' })); }
  return { payload, model: request.model, taskType: request.model.endsWith('layer-decomposition') ? 'layer-decomposition' : prepared.length ? 'i2i' : 't2i' };
}
// libvips may decode only the first APNG frame. Inspect actual PNG chunk boundaries.
function hasApngControl(buffer) {
  for (let offset = 8; offset + 12 <= buffer.length; offset += 12 + buffer.readUInt32BE(offset)) {
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    if (type === 'acTL') return true;
    if (type === 'IEND') break;
  }
  return false;
}

async function buildImagePayload(request, apiKey, options = {}) {
  if (comfyApps.image.includes(request.model)) return buildComfyApp(request,apiKey,options);
  const nb3 = await import('../shared/banana3BudgetContract.mjs');
  if (nb3.isBanana3Budget(request.model)) {
    const { payload, images } = nb3.buildBanana3Budget(request);
    const maxBytes = request.model === nb3.banana3Budget.standard ? maxBytesForKind('image') : nb3.banana3Budget.maxReferenceBytes;
    const prepared = [];
    const allowedMimes = ['image/png', 'image/jpeg', 'image/webp'];
    for (const source of images) {
      const file = await mediaBuffer(source, 'image', maxBytes, options);
      const info = await sharp(file.buffer, { failOn: 'error' }).metadata();
      const mime = info.format === 'jpeg' ? 'image/jpeg' : 'image/' + info.format;
      if (!allowedMimes.includes(mime)) throw boundaryError('参考图仅支持 PNG、JPEG、WebP', 'NB3_IMAGE_FORMAT', 400);
      prepared.push({ buffer: file.buffer, mime });
    }
    if (prepared.length) {
      payload.images = [];
      for (const { buffer, mime } of prepared) {
        const url = await uploadMedia(`data:${mime};base64,${buffer.toString('base64')}`, 'image', apiKey,
          { ...options, maxBytes, allowedMimes, cacheVariant: 'banana3-budget' });
        if (!/^https:\/\//i.test(url)) throw boundaryError('参考图上传未返回 HTTPS 地址', 'NB3_IMAGE_URL', 502);
        payload.images.push(url);
      }
    }
    return { payload, model: request.model, taskType: images.length ? 'i2i' : 't2i' };
  }
  if (dec06.imageModels.includes(request.model)) {
    const { images, ...built } = dec06.buildImage(request);
    const { wonder, wonderLimits } = dec06.contract.image;
    const isWonder = built.model === wonder;
    const prepared = [];
    for (const source of images) {
      const file = await mediaBuffer(source, 'image', isWonder ? wonderLimits.maxBytes : 50 * 1024 * 1024, options);
      const isBen = built.model === dec06.ben.model;
      const decodeOptions = { limitInputPixels: isBen ? dec06.ben.pixelLimit : 50_000_000, failOn: 'error' };
      const info = await sharp(file.buffer, { failOn: 'error' }).metadata();
      const { rmbg, kandinsky } = dec06.contract.image;
      if (isWonder) {
        const short = Math.min(info.width, info.height), long = Math.max(info.width, info.height);
        if (info.hasAlpha || (info.pages || 1) !== 1 || (info.format === 'png' && hasApngControl(file.buffer))) {
          throw boundaryError('Wonder 3.5 只接受不带透明通道的静态图片', 'WONDER_STATIC', 400);
        }
        if (short < wonderLimits.minEdge || long > wonderLimits.maxEdge || long * short > wonderLimits.maxPixels || long > short * wonderLimits.maxRatio) {
          throw boundaryError('Wonder 3.5 每边 64–8192 像素，最多 3200 万像素，长短边比不超过 10:1', 'WONDER_SIZE', 400);
        }
      }
      if (isWonder || isBen || built.model === rmbg || built.model === kandinsky) {
        if (!['png', 'jpeg', 'webp'].includes(info.format)) throw boundaryError('Expected a PNG, JPEG or WebP source image', 'DEC06_IMAGE_FORMAT', 400);
        if (isBen && (Math.min(info.width, info.height) < dec06.ben.minEdge || info.width * info.height > dec06.ben.pixelLimit)) throw boundaryError('BEN3 requires both sides ≥256 pixels with at most 64 megapixels', 'BEN3_IMAGE_SIZE', 400);
        if (built.model === rmbg && (Math.min(info.width, info.height) < 256 || info.width * info.height > 50_000_000)) throw boundaryError('RMBG 3.0 requires both sides ≥256 pixels with at most 50 megapixels', 'RMBG_IMAGE_SIZE', 400);
        if (built.model === kandinsky && Math.max(info.width, info.height) >= (built.payload.metadata.resolution === '4k' ? 4096 : 2048)) throw boundaryError('Select an output size larger than the input', 'KANDINSKY_IMAGE_SIZE', 400);
        await sharp(file.buffer, decodeOptions).stats();
        prepared.push({ buffer: file.buffer, mime: `image/${info.format}` });
      } else {
        prepared.push({ buffer: await sharp(file.buffer, { limitInputPixels: 50_000_000, failOn: 'error' }).png().toBuffer(), mime: 'image/png' });
      }
    }
    if (prepared.length) {
      built.payload.images = [];
      for (const item of prepared) built.payload.images.push(await uploadMedia(`data:${item.mime};base64,${item.buffer.toString('base64')}`, 'image', apiKey,
        isWonder ? {...options, maxBytes: wonderLimits.maxBytes, cacheVariant:'wonder-original'} : options));
    }
    return built;
  }
  if ((await h3TurboApi()).imageModels.includes(request.model)) return buildH3TurboPayload(request, apiKey, options);
  if ((await seedream55DraftApi()).isImage(request.model)) {
    if (request.modelFamily && seedreamNzContract.families[request.modelFamily] && !seedreamNzContract.families[request.modelFamily].models.includes(request.model)) throw Object.assign(new Error('Seedream model and family do not match'), { status: 400 });
    return buildSeedream55Payload(request, apiKey, options);
  }
  if (g26Krea3d.imageModels.includes(request.model)) return buildG26Krea3dPayload(g26Krea3d.buildImage(request), apiKey, options);
  if (previewMuseFlux.imageModels.includes(request.model)) return buildPreviewMuseFluxPayload(request, apiKey, options);
  const requestedModel = String(request.model || '').trim().toLowerCase();
  if (requestedModel === VOSR2_IMAGE_UPSCALE_MODEL) {
    return buildVosr2ImagePayload(request, apiKey, options);
  }
  if (SEEDREAM_LAYER_DECOMPOSITION_MODELS.has(requestedModel)) {
    return buildSeedreamLayerDecompositionPayload(request, apiKey, options);
  }
  if (['qwen-image-3.5-t2i','qwen-image-3.5-i2i'].includes(requestedModel)) {
    return buildQwenImage30Payload(request,apiKey,options);
  }
  if (QWEN_IMAGE_30_MODELS.has(requestedModel)) {
    return buildQwenImage30Payload(request, apiKey, options);
  }
  if (requestedModel === QWEN_IMAGE_GLOBAL_21_MODEL) {
    return buildQwenImageGlobal21Payload(request, apiKey, options);
  }
  if (WAN27_GLOBAL_IMAGE_MODELS.has(requestedModel)) {
    return buildWan27GlobalImagePayload(request, apiKey, options);
  }
  if (ZHENZHEN_APIMART_IMAGE_MODELS.has(requestedModel)) {
    return buildApimartImagePayload(request, apiKey, options);
  }
  if (ZHENZHEN_IMAGE_G2_MODELS.has(requestedModel)) {
    return buildZhenzhenImageG2Payload(request, apiKey, options);
  }
  const refs = normalizeList(request.images || request.refImages);
  if (refs.length > 10) throw new Error('seedance.nz Seedream 最多支持 10 张参考图');
  const requestedFamily = String(
    request.modelFamily || request.model_family || request.model || 'domestic',
  ).trim().toLowerCase();
  const family = Object.hasOwn(IMAGE_MODEL_PAIRS, requestedFamily) ? requestedFamily
    : requestedFamily === 'dola' ? 'overseas'
    : requestedFamily === 'seedream' ? 'domestic'
    : Object.entries(IMAGE_MODEL_PAIRS).find(([, models]) => models.includes(requestedFamily))?.[0]
      || (requestedFamily === 'seedream-v5-pro' ? 'domestic' : requestedFamily === 'dola-seedream-5.0-pro' ? 'overseas' : '');
  if (!family) throw new Error(`未知 Seedream 模型系列：${requestedFamily || '(空)'}`);
  if (requestedModel && IMAGE_MODELS.has(requestedModel)
    && !IMAGE_MODEL_PAIRS[family].includes(requestedModel)) {
    throw new Error('Seedream 模型与模型系列不匹配');
  }
  const modelPair = IMAGE_MODEL_PAIRS[family];
  if (refs.length && !modelPair[1]) throw new Error('当前 Seedream 模型系列仅支持文生图，请移除参考图或选择图生图系列');
  const model = refs.length ? modelPair[1] : modelPair[0];
  if (!IMAGE_MODELS.has(model)) throw new Error(`未知 Seedream 模型：${model}`);
  const contract = seedreamNzContract.families[family];
  if ((await seedream55DraftApi()).isImage(model)) return buildSeedream55Payload({ ...request, model, images: refs }, apiKey, options);
  const payload = {
    model,
    prompt: normalizeImagePrompt(request.prompt, contract.promptMaxLength),
    metadata: normalizeImageMetadata(request, contract.resolutions),
  };
  if (refs.length) {
    payload.images = [];
    for (const source of refs) {
      payload.images.push(await uploadMedia(source, 'image', apiKey, {
        ...options,
        maxBytes: contract.referenceMaxBytes,
        allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
      }));
    }
  }
  return { payload, model, taskType: refs.length ? 'i2i' : 't2i' };
}

async function buildSeedreamLayerDecompositionPayload(request, apiKey, options = {}) {
  if (require('../shared/seedream55DraftContract.json').layerModels.includes(request.model)) return buildSeedream55Payload(request, apiKey, options);
  const model = String(request.model || '').trim().toLowerCase();
  if (!SEEDREAM_LAYER_DECOMPOSITION_MODELS.has(model)) {
    throw new Error(`未知 Seedream 分层模型：${model || '(空)'}`);
  }
  const refs = normalizeList(request.images || request.refImages);
  if (refs.length !== 1) throw new Error('Seedream 分层必须且只能提供 1 张源图');
  const prompt = String(request.prompt || '').trim();
  if (prompt.length > SEEDREAM_LAYER_PROMPT_MAX_LENGTH) {
    throw new Error(`Seedream 分层提示词最多 ${SEEDREAM_LAYER_PROMPT_MAX_LENGTH} 字符`);
  }
  const resolution = String(request.resolution || 'auto').trim().toLowerCase();
  if (!SEEDREAM_LAYER_RESOLUTIONS.has(resolution)) {
    throw new Error('Seedream 分层分辨率只支持 auto、1k、1.5k 或 2k');
  }
  const outputFormat = String(request.output_format || request.outputFormat || 'png').trim().toLowerCase();
  if (!SEEDREAM_LAYER_OUTPUT_FORMATS.has(outputFormat)) {
    throw new Error('Seedream 分层输出格式只支持 png 或 jpeg');
  }
  const sourceUrl = await uploadMedia(refs[0], 'image', apiKey, {
    ...options,
    maxBytes: SEEDREAM_LAYER_SOURCE_MAX_BYTES,
    allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
    cacheVariant: `${model}-source-v1`,
  });
  const payload = {
    model,
    images: [sourceUrl],
    metadata: { resolution, output_format: outputFormat },
  };
  if (prompt) payload.prompt = prompt;
  return { payload, model, taskType: 'layer-decomposition' };
}

function normalizeQwenImage30CustomSize(value) {
  return String(value || '').trim().replace(/[xX×]/g, '*');
}

async function buildQwenImage30Payload(request, apiKey, options = {}) {
  const model = String(request.model || '').trim().toLowerCase();
  const v35 = model==='qwen-image-3.5-i2i' || model==='qwen-image-3.5-t2i';
  if (!v35 && !QWEN_IMAGE_30_MODELS.has(model)) {
    throw new Error(`未知 Qwen Image 3.0 模型：${model || '(空)'}`);
  }
  const prompt = String(request.prompt || '').trim();
  if (v35 && (!prompt || [...prompt].length>3000)) throw boundaryError('Qwen 3.5: 1–3000 characters','QWEN_PROMPT',400);
  if (!v35 && (prompt.length < QWEN_IMAGE_30_PROMPT_MIN_LENGTH || prompt.length > QWEN_IMAGE_30_PROMPT_MAX_LENGTH)) {
    throw new Error(`Qwen Image 3.0 提示词必须为 ${QWEN_IMAGE_30_PROMPT_MIN_LENGTH}-${QWEN_IMAGE_30_PROMPT_MAX_LENGTH} 字符`);
  }
  const sizingMode = String(request.sizingMode || request.sizing_mode || 'auto').trim().toLowerCase();
  if (!QWEN_IMAGE_30_SIZING_MODES.has(sizingMode)) {
    throw new Error(`Qwen Image 3.0 未知尺寸模式：${sizingMode || '(空)'}`);
  }
  const n = Number(request.n ?? 1);
  if (!Number.isInteger(n) || n < 1 || n > 6) throw new Error('Qwen Image 3.0 n 必须是 1-6 的整数');
  const seed = Number(request.seed ?? -1);
  if (!Number.isInteger(seed) || seed < -1 || seed > 2147483647) {
    throw new Error('Qwen Image 3.0 seed 必须是 -1 到 2147483647 的整数');
  }

  const payload = {
    model,
    prompt,
    n,
    prompt_extend: request.prompt_extend !== false && request.promptExtend !== false,
  };
  const negativePrompt = String(request.negative_prompt || request.negativePrompt || '').trim();
  if (negativePrompt) payload.negative_prompt = negativePrompt;

  const metadata = {};
  if (seed >= 0) metadata.seed = seed;
  if (sizingMode === 'ratio') {
    const ratio = String(request.ratio || '1:1').trim();
    const resolution = String(request.resolution || '1k').trim().toLowerCase();
    if (v35 ? !['adaptive','1:1','2:3','3:2','3:4','4:3','9:16','16:9'].includes(ratio) : !QWEN_IMAGE_30_RATIOS.has(ratio)) throw new Error(`Qwen Image 不支持比例 ${ratio}`);
    if (!QWEN_IMAGE_30_RESOLUTIONS.has(resolution)) throw new Error('Qwen Image 3.0 分辨率只支持 1k 或 2k');
    metadata.ratio = ratio;
    metadata.resolution = resolution;
  } else if (sizingMode === 'custom_size') {
    const size = normalizeQwenImage30CustomSize(request.size || request.custom_size || request.customSize);
    if (!/^\d+\*\d+$/.test(size) || size.split('*').some((part) => Number(part) <= 0)) {
      throw new Error('Qwen Image 3.0 自定义尺寸必须为正整数 W*H，例如 1024*1024');
    }
    payload.size = size;
  }
  if (Object.keys(metadata).length > 0) payload.metadata = metadata;

  const refs = normalizeList(request.images || request.refImages);
  const taskType = QWEN_IMAGE_30_I2I_MODELS.has(model) || model==='qwen-image-3.5-i2i' ? 'i2i' : 't2i';
  if (v35) {
    const invalid = msg => { throw boundaryError('Qwen 3.5: '+msg,'QWEN_35',400); };
    if (taskType==='t2i' && refs.length || taskType==='i2i' && (refs.length<1 || refs.length>10)) invalid('check image count');
    if (payload.size && payload.size.split('*').some(x=>Number(x)<512 || Number(x)>2048)) invalid('512–2048px');
    for (const field of ['prompt_extend','force_rgba','enable_thinking','consistent_edit'])
      if (request[field]!=null && typeof request[field]!=='boolean') invalid(field);
    metadata.prompt_extend=payload.prompt_extend;
    delete payload.prompt_extend;
    delete payload.negative_prompt;
    if (metadata.prompt_extend) {
      metadata.prompt_extend_mode=request.prompt_extend_mode ?? 'agent';
      if (!['agent','direct'].includes(metadata.prompt_extend_mode)) invalid('prompt_extend_mode');
    }
    metadata.enable_thinking=request.enable_thinking!==false;
    metadata.force_rgba=request.force_rgba===true;
    if (taskType==='i2i') metadata.consistent_edit=request.consistent_edit===true;
    if (metadata.consistent_edit && metadata.force_rgba) invalid('consistent_edit / force_rgba');
    payload.metadata=metadata;
  }
  if (taskType === 'i2i') {
    if (!v35 && (refs.length < 1 || refs.length > QWEN_IMAGE_30_MAX_REFERENCE_IMAGES)) {
      throw new Error(`Qwen Image 3.0 图像编辑需要 1-${QWEN_IMAGE_30_MAX_REFERENCE_IMAGES} 张参考图`);
    }
    payload.images = [];
    for (const source of refs) {
      payload.images.push(await uploadMedia(source, 'image', apiKey, {
        ...options,
        maxBytes: v35 ? 10_000_000 : IMAGE_REFERENCE_MAX_BYTES,
        allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
        cacheVariant: v35 ? 'qwen35' : 'qwen-image-3.0-i2i-v1',
      }));
    }
  }
  return { payload, model, taskType };
}

function normalizeWan30PublicUrl(value, fieldName) {
  const text = String(value || '').trim();
  if (!text) return '';
  if (text.length > 2048) throw new Error(`Wan 3.0 ${fieldName} 不能超过 2048 字符`);
  let parsed;
  try {
    parsed = new URL(text);
  } catch {
    throw new Error(`Wan 3.0 ${fieldName} 必须是 http(s) URL`);
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error(`Wan 3.0 ${fieldName} 必须是 http(s) URL`);
  }
  return text;
}

async function buildVosr2ImagePayload(request, apiKey, options = {}) {
  const model = String(request.model || '').trim().toLowerCase();
  if (model !== VOSR2_IMAGE_UPSCALE_MODEL) {
    throw new Error(`未知 Vosr2 图片超分模型：${model || '(空)'}`);
  }
  const sources = normalizeList(request.images || request.refImages);
  if (sources.length !== 1) throw new Error('Vosr2 图片超分必须提供且只能提供 1 张图片');
  const imageUrl = await uploadMedia(sources[0], 'image', apiKey, {
    ...options,
    maxBytes: IMAGE_REFERENCE_MAX_BYTES,
    allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
    cacheVariant: 'vosr2-image-upscale-v1',
  });
  return {
    payload: {
      model: VOSR2_IMAGE_UPSCALE_MODEL,
      images: [imageUrl],
    },
    model: VOSR2_IMAGE_UPSCALE_MODEL,
    taskType: 'upscale',
  };
}

async function buildWan30Payload(request, apiKey, options = {}) {
  const model = String(request.model || '').trim().toLowerCase();
  if (!WAN30_MODELS.has(model)) throw new Error(`未知 Wan 3.0 模型：${model || '(空)'}`);
  const taskType = WAN30_I2V_MODELS.has(model) ? 'i2v' : 'r2v';
  const prompt = String(request.prompt || '').trim();
  if (prompt.length > WAN30_PROMPT_MAX_LENGTH) {
    throw new Error(`Wan 3.0 提示词不能超过 ${WAN30_PROMPT_MAX_LENGTH} 字符`);
  }
  if (taskType === 'r2v' && !prompt) throw new Error('Wan 3.0 R2V 必须填写提示词');

  const seconds = String(request.duration ?? request.seconds ?? '2').trim();
  if (!WAN30_SECONDS.has(seconds)) throw new Error('Wan 3.0 时长只支持 auto 或 2-30 秒');
  const resolution = String(request.resolution || '480P').trim().toUpperCase();
  if (!WAN30_RESOLUTIONS.has(resolution)) throw new Error('Wan 3.0 分辨率只支持 480P、720P 或 1080P');
  const ratio = String(request.ratio || 'adaptive').trim();
  if (!WAN30_RATIOS.has(ratio)) throw new Error(`Wan 3.0 不支持比例 ${ratio}`);
  const seed = Number(request.seed ?? 0);
  if (!Number.isInteger(seed) || seed < 0 || seed > 2147483647) {
    throw new Error('Wan 3.0 seed 必须是 0 到 2147483647 的整数');
  }

  const imageSources = normalizeList(request.images || request.refImages);
  const videoSources = normalizeList(request.videos || request.videoUrls || request.video_url);
  const audioSources = normalizeList(request.audios || request.audioUrls || request.audio_url);
  const fileUrl = normalizeWan30PublicUrl(request.fileUrl ?? request.file_url, 'file_url');
  const linkUrl = normalizeWan30PublicUrl(request.linkUrl ?? request.link_url, 'link_url');
  if (fileUrl && linkUrl) throw new Error('Wan 3.0 file_url 与 link_url 不能同时填写');

  if (taskType === 'i2v') {
    if (imageSources.length < 1 || imageSources.length > 2) {
      throw new Error('Wan 3.0 I2V 必须提供 1-2 张图片（首帧/可选尾帧）');
    }
    if (videoSources.length || audioSources.length || fileUrl || linkUrl) {
      throw new Error('Wan 3.0 I2V 只接受首帧与可选尾帧图片');
    }
  } else {
    if (imageSources.length > WAN30_MAX_IMAGES) throw new Error(`Wan 3.0 R2V 最多支持 ${WAN30_MAX_IMAGES} 张图片`);
    if (videoSources.length > WAN30_MAX_VIDEOS) throw new Error(`Wan 3.0 R2V 最多支持 ${WAN30_MAX_VIDEOS} 个视频`);
    if (audioSources.length > WAN30_MAX_AUDIOS) throw new Error(`Wan 3.0 R2V 最多支持 ${WAN30_MAX_AUDIOS} 个音频`);
  }

  const metadata = {
    resolution,
    ratio,
    generate_audio: request.generateAudio !== false && request.generate_audio !== false,
    seed,
  };
  const payload = { model, seconds, metadata };
  if (prompt) payload.prompt = prompt;

  if (imageSources.length) {
    payload.images = [];
    for (const source of imageSources) {
      payload.images.push(await uploadMedia(source, 'image', apiKey, {
        ...options,
        allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
        cacheVariant: `wan30-${taskType}-image-v1`,
      }));
    }
  }

  if (taskType === 'i2v') {
    if (WAN30_THINKING_MODELS.has(model)) {
      metadata.enable_thinking = request.enableThinking === true || request.enable_thinking === true;
    }
    return { payload, model, taskType };
  }

  if (videoSources.length) {
    metadata.video_url = [];
    for (const source of videoSources) {
      metadata.video_url.push(await uploadMedia(source, 'video', apiKey, {
        ...options,
        cacheVariant: 'wan30-r2v-video-v1',
      }));
    }
  }
  if (audioSources.length) {
    metadata.audio_url = [];
    for (const source of audioSources) {
      metadata.audio_url.push(await uploadMedia(source, 'audio', apiKey, {
        ...options,
        cacheVariant: 'wan30-r2v-audio-v1',
      }));
    }
  }
  if (fileUrl) metadata.file_url = fileUrl;
  if (linkUrl) metadata.link_url = linkUrl;
  if (WAN30_THINKING_MODELS.has(model)) {
    metadata.enable_thinking = request.enableThinking === true
      || request.enable_thinking === true
      || Boolean(fileUrl || linkUrl);
  }
  return { payload, model, taskType };
}

async function buildQwenImageGlobal21Payload(request, apiKey, options = {}) {
  const model = String(request.model || '').trim().toLowerCase();
  if (model !== QWEN_IMAGE_GLOBAL_21_MODEL) {
    throw new Error(`未知 Qwen Image Global 2.1 模型：${model || '(空)'}`);
  }
  const prompt = String(request.prompt || '').trim();
  if (!prompt) throw new Error('Qwen Image Global 2.1 必须填写提示词');

  const resolution = String(request.resolution || '2k').trim().toLowerCase();
  if (!QWEN_IMAGE_GLOBAL_21_RESOLUTIONS.has(resolution)) {
    throw new Error('Qwen Image Global 2.1 分辨率只支持 1k、2k 或 4k');
  }
  const ratio = String(request.ratio || '3:4').trim();
  if (!QWEN_IMAGE_GLOBAL_21_RATIOS.has(ratio)) {
    throw new Error(`Qwen Image Global 2.1 不支持比例 ${ratio}`);
  }
  const seed = Number(request.seed ?? -1);
  if (!Number.isSafeInteger(seed) || seed < -1) {
    throw new Error('Qwen Image Global 2.1 seed 必须是 -1 到 9007199254740991 的安全整数');
  }

  const refs = normalizeList(request.images || request.refImages);
  if (refs.length > QWEN_IMAGE_GLOBAL_21_MAX_REFERENCE_IMAGES) {
    throw new Error(`Qwen Image Global 2.1 最多支持 ${QWEN_IMAGE_GLOBAL_21_MAX_REFERENCE_IMAGES} 张参考图`);
  }
  const payload = { model, prompt, metadata: { resolution, ratio } };
  if (seed >= 0) payload.metadata.seed = seed;
  if (refs.length) {
    payload.images = [];
    for (const source of refs) {
      payload.images.push(await uploadMedia(source, 'image', apiKey, {
        ...options,
        maxBytes: IMAGE_REFERENCE_MAX_BYTES,
        allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
        cacheVariant: 'qwen-image-global-2.1-v1',
      }));
    }
  }
  return { payload, model, taskType: refs.length ? 'i2i' : 't2i' };
}

async function buildWanPayload(request, apiKey, options = {}) {
  const model = String(request.model || WAN27_SPICY_MODEL).trim();
  if (WAN30_MODELS.has(model.toLowerCase())) return buildWan30Payload(request, apiKey, options);
  if (model !== WAN27_SPICY_MODEL) throw new Error(`未知 Wan 模型：${model || '(空)'}`);

  const sources = normalizeList(request.images || request.refImages);
  if (sources.length === 0) throw new Error('Wan 2.7 Spicy 必须提供 1 张首帧图');
  const prompt = String(request.prompt || '').trim();
  if (prompt.length > 20480) throw new Error('Wan 2.7 Spicy 提示词不能超过 20480 字符');
  const negativePrompt = String(request.negative_prompt || request.negativePrompt || '').trim();
  if (negativePrompt.length > 20480) throw new Error('Wan 2.7 Spicy 反向提示词不能超过 20480 字符');
  const resolution = String(request.resolution || '720p').trim().toLowerCase();
  if (!WAN27_SPICY_RESOLUTIONS.has(resolution)) {
    throw new Error('Wan 2.7 Spicy 分辨率只支持 720p 或 1080p');
  }
  const audioUrl = String(request.audio_url || request.audioUrl || '').trim();

  const metadata = { resolution };
  if (negativePrompt) metadata.negative_prompt = negativePrompt;
  if (audioUrl) metadata.audio_url = await uploadMedia(audioUrl, 'audio', apiKey, options);
  if (request.prompt_extend === true || request.promptExtend === true) metadata.prompt_extend = true;
  const seed = request.seed === undefined || request.seed === null || request.seed === ''
    ? -1
    : Number(request.seed);
  if (!Number.isInteger(seed) || seed < -1 || seed > 2147483647) {
    throw new Error('Wan 2.7 Spicy seed 必须是 -1 到 2147483647 的整数');
  }
  if (seed >= 0) metadata.seed = seed;

  const imageUrl = await uploadMedia(sources[0], 'image', apiKey, {
    ...options,
    allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
  });
  const payload = {
    model,
    seconds: normalizeWanSeconds(request.duration ?? request.seconds),
    metadata,
    images: [imageUrl],
  };
  if (prompt) payload.prompt = prompt;
  return { payload, model, taskType: 'i2v' };
}

async function validateHailuoFirstImage(buffer) {
  let metadata;
  try {
    metadata = await sharp(buffer, {
      animated: false,
      failOn: 'error',
      limitInputPixels: 100_000_000,
    }).metadata();
  } catch {
    throw boundaryError('Hailuo 首帧图无法解码', 'HAILUO_INVALID_FIRST_IMAGE', 400);
  }
  const width = Number(metadata?.width || 0);
  const height = Number(metadata?.pageHeight || metadata?.height || 0);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw boundaryError('Hailuo 首帧图缺少有效尺寸', 'HAILUO_INVALID_FIRST_IMAGE_SIZE', 400);
  }
  if (Math.min(width, height) < HAILUO23_MIN_IMAGE_SHORT_EDGE) {
    throw boundaryError('Hailuo 首帧图短边必须大于 300px', 'HAILUO_FIRST_IMAGE_TOO_SMALL', 400);
  }
  const aspectRatio = width / height;
  if (aspectRatio < HAILUO23_MIN_ASPECT_RATIO || aspectRatio > HAILUO23_MAX_ASPECT_RATIO) {
    throw boundaryError('Hailuo 首帧图宽高比必须在 2:5 到 5:2 之间', 'HAILUO_FIRST_IMAGE_ASPECT_RATIO', 400);
  }
}

async function buildMinimaxH3ContextIrPayload(request, apiKey, options = {}) {
  const model = String(request.model || '').trim();
  if (!MINMAX_H3_CONTEXT_IR_MODELS.has(model)) {
    throw new Error(`未知 MiniMax H3 Context IR 模型：${model || '(空)'}`);
  }

  const prompt = String(request.prompt || '').trim();
  if (!prompt) throw new Error('MiniMax H3 Context IR 必须填写提示词');
  if (prompt.length > MINMAX_H3_CONTEXT_IR_PROMPT_MAX_LENGTH) {
    throw new Error(`MiniMax H3 Context IR 提示词不能超过 ${MINMAX_H3_CONTEXT_IR_PROMPT_MAX_LENGTH} 字符`);
  }

  const seconds = String(request.duration ?? request.seconds ?? '4').trim();
  if (!MINMAX_H3_CONTEXT_IR_SECONDS.has(seconds)) {
    throw new Error('MiniMax H3 Context IR 时长只支持 4-15 秒');
  }

  const imageSources = normalizeList(request.images || request.refImages);
  const videoSources = normalizeList(request.videos || request.videoUrls || request.video_url);
  const audioSources = normalizeList(request.audios || request.audioUrls || request.audio_url);
  const payload = { model, prompt, seconds };

  if (model === MINMAX_H3_CONTEXT_IR_TEXT_MODEL) {
    if (imageSources.length || videoSources.length || audioSources.length) {
      throw new Error('MiniMax H3 Context IR Text 只接受文本，不接受参考素材');
    }
    const ratio = String(request.ratio || '16:9').trim();
    if (!MINMAX_H3_CONTEXT_IR_TEXT_RATIOS.has(ratio)) {
      throw new Error('MiniMax H3 Context IR Text 比例只支持 21:9、16:9、4:3、1:1、3:4 或 9:16');
    }
    payload.metadata = { ratio };
    return { payload, model, taskType: 'text' };
  }

  if (model === MINMAX_H3_CONTEXT_IR_IMAGE_MODEL) {
    if (imageSources.length < 1 || imageSources.length > 2) {
      throw new Error('MiniMax H3 Context IR Image 必须提供 1-2 张首帧/尾帧图片');
    }
    if (videoSources.length || audioSources.length) {
      throw new Error('MiniMax H3 Context IR Image 不接受视频或音频素材');
    }
    payload.images = [];
    for (const source of imageSources) {
      payload.images.push(await uploadMedia(source, 'image', apiKey, {
        ...options,
        maxBytes: 30 * 1024 * 1024,
        allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
        cacheVariant: 'minmax-h3-context-ir-image-v1',
      }));
    }
    return { payload, model, taskType: 'image' };
  }

  if (!imageSources.length && !videoSources.length && !audioSources.length) {
    throw new Error('MiniMax H3 Context IR Multimodal 至少需要 1 个图片、视频或音频素材');
  }
  if (imageSources.length > MINMAX_H3_CONTEXT_IR_MAX_IMAGES) {
    throw new Error(`MiniMax H3 Context IR Multimodal 最多支持 ${MINMAX_H3_CONTEXT_IR_MAX_IMAGES} 张图片`);
  }
  if (videoSources.length > MINMAX_H3_CONTEXT_IR_MAX_VIDEOS) {
    throw new Error(`MiniMax H3 Context IR Multimodal 最多支持 ${MINMAX_H3_CONTEXT_IR_MAX_VIDEOS} 个视频`);
  }
  if (audioSources.length > MINMAX_H3_CONTEXT_IR_MAX_AUDIOS) {
    throw new Error(`MiniMax H3 Context IR Multimodal 最多支持 ${MINMAX_H3_CONTEXT_IR_MAX_AUDIOS} 个音频`);
  }

  const ratio = String(request.ratio || 'api_default').trim();
  if (ratio !== 'api_default' && !MINMAX_H3_CONTEXT_IR_MULTIMODAL_RATIOS.has(ratio)) {
    throw new Error('MiniMax H3 Context IR Multimodal 比例不受支持');
  }
  const metadata = {};
  if (ratio !== 'api_default') metadata.ratio = ratio;

  if (imageSources.length) {
    payload.images = [];
    for (const source of imageSources) {
      payload.images.push(await uploadMedia(source, 'image', apiKey, {
        ...options,
        maxBytes: 30 * 1024 * 1024,
        allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
        cacheVariant: 'minmax-h3-context-ir-multimodal-image-v1',
      }));
    }
  }
  if (videoSources.length) {
    metadata.video_urls = [];
    for (const source of videoSources) {
      metadata.video_urls.push(await uploadMedia(source, 'video', apiKey, {
        ...options,
        maxBytes: 50 * 1024 * 1024,
        allowedMimes: ['video/mp4', 'video/x-msvideo', 'video/quicktime', 'video/x-matroska'],
        cacheVariant: 'minmax-h3-context-ir-multimodal-video-v1',
      }));
    }
  }
  if (audioSources.length) {
    metadata.audio_url = [];
    for (const source of audioSources) {
      metadata.audio_url.push(await uploadMedia(source, 'audio', apiKey, {
        ...options,
        maxBytes: 50 * 1024 * 1024,
        allowedMimes: ['audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/flac'],
        cacheVariant: 'minmax-h3-context-ir-multimodal-audio-v1',
      }));
    }
  }
  if (Object.keys(metadata).length) payload.metadata = metadata;
  return { payload, model, taskType: 'multimodal' };
}

async function buildHailuoPayload(request, apiKey, options = {}) {
  const model = String(request.model || '').trim();
  if (!HAILUO_MODELS.has(model)) throw new Error(`未知 Hailuo 模型：${model || '(空)'}`);

  if (model === MINIMAX_H3_V2_MODEL) {
    const prompt = String(request.prompt || '').trim();
    if (!prompt) throw new Error('MiniMax-H3 必须填写提示词');
    if (prompt.length > MINIMAX_H3_V2_PROMPT_MAX_LENGTH) {
      throw new Error(`MiniMax-H3 提示词不能超过 ${MINIMAX_H3_V2_PROMPT_MAX_LENGTH} 字符`);
    }

    const duration = Number(request.duration ?? request.seconds ?? 4);
    if (!Number.isInteger(duration) || duration < 4 || duration > 60) {
      throw new Error('MiniMax-H3 时长必须为 4-60 秒的整数');
    }
    const resolution = String(request.resolution || '480P').trim().toUpperCase();
    if (!MINIMAX_H3_V2_RESOLUTIONS.has(resolution)) {
      throw new Error('MiniMax-H3 分辨率只支持 480P 或 768P');
    }

    const firstFrameSource = String(request.firstFrame || request.first_frame || '').trim();
    const lastFrameSource = String(request.lastFrame || request.last_frame || '').trim();
    const referenceImageSources = normalizeList(request.referenceImages || request.reference_images || request.images);
    const rawReferenceVideos = Array.isArray(request.referenceVideos || request.reference_videos)
      ? request.referenceVideos || request.reference_videos
      : normalizeList(request.videos).map((url) => ({ url }));
    const referenceVideos = rawReferenceVideos.map((item) => {
      const url = String(typeof item === 'string' ? item : item?.url || '').trim();
      const rawStart = typeof item === 'object' && item !== null
        ? item.startTimeSeconds ?? item.start_time_seconds ?? 0
        : 0;
      const startTimeSeconds = Number(rawStart);
      if (!url) throw new Error('MiniMax-H3 参考视频 URL 不能为空');
      if (!Number.isFinite(startTimeSeconds) || startTimeSeconds < 0 || startTimeSeconds > 3600) {
        throw new Error('MiniMax-H3 参考视频起始秒数必须为 0-3600');
      }
      return { url, startTimeSeconds };
    });
    const referenceAudioSources = normalizeList(request.referenceAudios || request.reference_audios || request.audios);
    const driveAudioSource = String(request.driveAudio || request.drive_audio || '').trim();

    if (referenceImageSources.length > MINIMAX_H3_V2_MAX_REFERENCE_IMAGES) {
      throw new Error(`MiniMax-H3 最多支持 ${MINIMAX_H3_V2_MAX_REFERENCE_IMAGES} 张参考图片`);
    }
    if (referenceVideos.length > MINIMAX_H3_V2_MAX_REFERENCE_VIDEOS) {
      throw new Error(`MiniMax-H3 最多支持 ${MINIMAX_H3_V2_MAX_REFERENCE_VIDEOS} 个参考视频`);
    }
    if (referenceAudioSources.length > MINIMAX_H3_V2_MAX_REFERENCE_AUDIOS) {
      throw new Error(`MiniMax-H3 最多支持 ${MINIMAX_H3_V2_MAX_REFERENCE_AUDIOS} 个参考音频`);
    }
    if (duration > 15 && !driveAudioSource) {
      throw new Error('MiniMax-H3 超过 15 秒必须提供驱动音频');
    }

    const hasKeyframe = Boolean(firstFrameSource || lastFrameSource);
    const hasReference = Boolean(referenceImageSources.length || referenceVideos.length || referenceAudioSources.length);
    const isPureText = !hasKeyframe && !hasReference && !driveAudioSource;
    const ratio = String(request.ratio || '16:9').trim();
    if (!MINIMAX_H3_V2_RATIOS.has(ratio)) throw new Error(`MiniMax-H3 不支持比例 ${ratio}`);
    if (ratio === 'api_default' && isPureText) {
      throw new Error('MiniMax-H3 纯文生视频必须选择固定比例');
    }
    if ((ratio === 'adaptive' || ratio === 'auto') && !hasKeyframe) {
      throw new Error('MiniMax-H3 adaptive/auto 比例必须提供首帧或尾帧关键帧');
    }

    const audioMode = String(request.audioMode || request.audio_mode || 'api_default').trim();
    if (!MINIMAX_H3_V2_AUDIO_MODES.has(audioMode)) {
      throw new Error(`MiniMax-H3 不支持音频模式 ${audioMode}`);
    }
    const rawAddDriveAsReference = request.addDriveAsReference ?? request.add_drive_as_reference ?? 'api_default';
    const addDriveAsReference = typeof rawAddDriveAsReference === 'boolean'
      ? String(rawAddDriveAsReference)
      : String(rawAddDriveAsReference).trim().toLowerCase();
    if (!['api_default', 'true', 'false'].includes(addDriveAsReference)) {
      throw new Error('MiniMax-H3 add_drive_as_reference 只支持 api_default、true 或 false');
    }
    const denoiseStrength = Number(request.denoiseStrength ?? request.denoise_strength ?? 0.35);
    if (!Number.isFinite(denoiseStrength) || denoiseStrength < 0 || denoiseStrength > 1) {
      throw new Error('MiniMax-H3 音频降噪强度必须为 0-1');
    }
    if (!driveAudioSource && ['lock_source', 'remix_source', 'reference_only'].includes(audioMode)) {
      throw new Error(`MiniMax-H3 音频模式 ${audioMode} 必须提供驱动音频`);
    }
    if (!driveAudioSource && addDriveAsReference !== 'api_default') {
      throw new Error('MiniMax-H3 设置 add_drive_as_reference 时必须提供驱动音频');
    }
    if (audioMode === 'reference_only' && addDriveAsReference === 'false') {
      throw new Error('MiniMax-H3 reference_only 不允许 add_drive_as_reference=false');
    }

    const content = [{ type: 'text', text: prompt }];
    const appendUploaded = async (source, kind, role, uploadOptions, extra = {}) => {
      const url = await uploadMedia(source, kind, apiKey, { ...options, ...uploadOptions });
      content.push({ type: `${kind}_url`, [`${kind}_url`]: { url }, role, ...extra });
    };
    const imageUploadOptions = {
      maxBytes: 30 * 1024 * 1024,
      allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
      cacheVariant: 'minimax-h3-v2-image-v1',
    };
    if (firstFrameSource) await appendUploaded(firstFrameSource, 'image', 'first_frame', imageUploadOptions);
    if (lastFrameSource) await appendUploaded(lastFrameSource, 'image', 'last_frame', imageUploadOptions);
    for (const source of referenceImageSources) {
      await appendUploaded(source, 'image', 'reference_image', imageUploadOptions);
    }
    for (const item of referenceVideos) {
      await appendUploaded(item.url, 'video', 'reference_video', {
        maxBytes: 512 * 1024 * 1024,
        allowedMimes: ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-msvideo', 'video/x-matroska'],
        cacheVariant: 'minimax-h3-v2-video-v1',
      }, item.startTimeSeconds > 0 ? { start_time_seconds: item.startTimeSeconds } : {});
    }
    const audioUploadOptions = {
      maxBytes: 50 * 1024 * 1024,
      allowedMimes: ['audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/flac', 'audio/mp4', 'audio/x-m4a'],
      cacheVariant: 'minimax-h3-v2-audio-v1',
    };
    for (const source of referenceAudioSources) {
      await appendUploaded(source, 'audio', 'reference_audio', audioUploadOptions);
    }
    if (driveAudioSource) {
      await appendUploaded(driveAudioSource, 'audio', 'drive_audio', {
        ...audioUploadOptions,
        cacheVariant: 'minimax-h3-v2-drive-audio-v1',
      });
    }

    const payload = { model, content, resolution, duration };
    if (ratio !== 'api_default') payload.ratio = ratio;
    if (audioMode !== 'api_default' || addDriveAsReference !== 'api_default') {
      const effectiveMode = audioMode === 'api_default'
        ? driveAudioSource ? 'lock_source' : 'native'
        : audioMode;
      payload.audio_control = {
        mode: effectiveMode,
        denoise_strength: effectiveMode === 'lock_source' ? 0 : denoiseStrength,
      };
      if (addDriveAsReference !== 'api_default') {
        payload.audio_control.add_drive_as_reference = addDriveAsReference === 'true';
      }
    }
    return { payload, model, taskType: 'minimax-h3-v2' };
  }

  if (MINIMAX_H3_OW_MODELS.has(model)) {
    const prompt = String(request.prompt || '').trim();
    const isAudioDrive = MINIMAX_H3_OW_AUDIO_DRIVE_MODELS.has(model);
    const taskType = MINIMAX_H3_OW_T2V_MODELS.has(model)
      ? 't2v'
      : isAudioDrive ? 'multi' : MINIMAX_H3_OW_R2V_MODELS.has(model) ? 'r2v' : 'i2v';
    const isFast = MINIMAX_H3_OW_FAST_MODELS.has(model);
    if ((taskType === 't2v' || taskType === 'r2v') && !prompt) {
      throw new Error('MiniMax H3 OW 文生视频与参考生视频必须填写提示词');
    }
    if (prompt.length > HAILUO_H3_PROMPT_MAX_LENGTH) {
      throw new Error(`MiniMax H3 OW 提示词不能超过 ${HAILUO_H3_PROMPT_MAX_LENGTH} 字符`);
    }
    const seconds = String(request.duration ?? request.seconds ?? '5').trim();
    if (!MINIMAX_H3_OW_SECONDS.has(seconds)) throw new Error('MiniMax H3 OW 时长只支持 5、10 或 15 秒');
    const resolution = String(request.resolution || '480p').trim().toLowerCase();
    if (!MINIMAX_H3_OW_RESOLUTIONS.has(resolution)) throw new Error('MiniMax H3 OW 分辨率只支持 480p 或 720p');
    const ratio = String(request.ratio || '16:9').trim();
    if (!MINIMAX_H3_OW_RATIOS.has(ratio)) throw new Error(`MiniMax H3 OW 不支持比例 ${ratio}`);

    const payload = { model, seconds, metadata: { resolution, ratio } };
    if (prompt) payload.prompt = prompt;
    const videoSources = normalizeList(request.videos || request.videoUrls || request.video_url);
    const audioSources = normalizeList(request.audios || request.audioUrls || request.audio_url);
    if (taskType === 't2v' && (normalizeList(request.images || request.refImages).length || videoSources.length || audioSources.length)) {
      throw new Error('MiniMax H3 OW 文生视频不接受图片、视频或音频素材');
    }
    if (taskType !== 't2v') {
      const imageSources = normalizeList(request.images || request.refImages);
      if ((taskType === 'i2v' || isAudioDrive) && imageSources.length !== 1) {
        throw new Error('MiniMax H3 OW 图生视频必须且只能提供 1 张首帧图');
      }
      const maxImages = isFast && taskType === 'r2v' ? 9 : 1;
      if (taskType === 'r2v' && (imageSources.length < 1 || imageSources.length > maxImages)) {
        throw new Error(`MiniMax H3 OW 参考生视频必须提供 1-${maxImages} 张参考图`);
      }
      if (videoSources.length > 0 || (!isAudioDrive && isFast && audioSources.length > 0)) {
        throw new Error('MiniMax H3 OW Fast 只接受图片参考，不接受视频或音频素材');
      }
      if (isAudioDrive && audioSources.length !== 1) {
        throw new Error('MiniMax H3 OW 音频驱动必须且只能提供 1 段音频');
      }
      payload.images = [];
      for (const source of imageSources) {
        payload.images.push(await uploadMedia(source, 'image', apiKey, {
          ...options,
          maxBytes: IMAGE_REFERENCE_MAX_BYTES,
          allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
          cacheVariant: isFast ? 'minimax-h3-ow-fast-image-v1' : 'minimax-h3-ow-image-v1',
        }));
      }
      if (isAudioDrive) {
        payload.metadata.audio_urls = [await uploadMedia(audioSources[0], 'audio', apiKey, {
          ...options,
          maxBytes: 50 * 1024 * 1024,
          allowedMimes: ['audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/flac'],
          cacheVariant: 'minimax-h3-ow-fast-audio-drive-v1',
        })];
      }
    }
    return { payload, model, taskType };
  }

  if (HAILUO_H3_MAX_MODELS.has(model)) {
    const isTurbo = HAILUO_H3_MAX_TURBO_MODELS.has(model);
    const modelLabel = isTurbo ? 'MiniMax H3 Max Turbo' : 'MiniMax H3 Max';
    const prompt = String(request.prompt || '').trim();
    if (!prompt) throw new Error(`${modelLabel} 必须填写提示词`);
    if (prompt.length > HAILUO_H3_PROMPT_MAX_LENGTH) {
      throw new Error(`${modelLabel} 提示词不能超过 ${HAILUO_H3_PROMPT_MAX_LENGTH} 字符`);
    }
    const seconds = String(request.duration ?? request.seconds ?? '5').trim();
    if (!HAILUO_H3_SECONDS.has(seconds)) throw new Error(`${modelLabel} 时长只支持 5-15 秒`);
    const resolution = String(request.resolution || (isTurbo ? '480p' : '480P')).trim();
    const allowedResolutions = isTurbo
      ? HAILUO_H3_MAX_TURBO_RESOLUTIONS
      : HAILUO_H3_MAX_STANDARD_RESOLUTIONS;
    if (!allowedResolutions.has(resolution)) {
      throw new Error(`${modelLabel} 分辨率只支持 ${isTurbo ? '480p 或 768p' : '480P 或 768P'}`);
    }

    const taskType = HAILUO_H3_MAX_T2V_MODELS.has(model) ? 't2v' : 'i2v';
    const imageSources = normalizeList(request.images || request.refImages);
    const videoSources = normalizeList(request.videos || request.videoUrls || request.video_url);
    const audioSources = normalizeList(request.audios || request.audioUrls || request.audio_url);
    const payload = { model, prompt, seconds, metadata: { resolution } };

    if (taskType === 't2v') {
      if (imageSources.length || videoSources.length || audioSources.length) {
        throw new Error(`${modelLabel} 文生视频不接受图片、视频或音频素材`);
      }
      const ratio = String(request.ratio || '16:9').trim();
      if (!HAILUO_H3_MAX_RATIOS.has(ratio)) throw new Error(`${modelLabel} 不支持比例 ${ratio}`);
      payload.metadata.ratio = ratio;
      return { payload, model, taskType };
    }

    if (videoSources.length || audioSources.length) {
      throw new Error(`${modelLabel} 图生视频只接受首帧与可选尾帧图片`);
    }
    if (imageSources.length < 1 || imageSources.length > 2) {
      throw new Error(`${modelLabel} 图生视频必须提供 1-2 张首尾帧图片`);
    }
    payload.images = [];
    for (const source of imageSources) {
      payload.images.push(await uploadMedia(source, 'image', apiKey, {
        ...options,
        maxBytes: 30 * 1024 * 1024,
        allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
        cacheVariant: isTurbo ? 'hailuo-h3-max-turbo-i2v-image-v1' : 'hailuo-h3-max-i2v-image-v1',
      }));
    }
    return { payload, model, taskType };
  }

  if (HAILUO_H3_MODELS.has(model)) {
    const prompt = String(request.prompt || '').trim();
    if (prompt.length > HAILUO_H3_PROMPT_MAX_LENGTH) {
      throw new Error(`Hailuo H3 提示词不能超过 ${HAILUO_H3_PROMPT_MAX_LENGTH} 字符`);
    }
    const taskType = HAILUO_H3_T2V_MODELS.has(model)
      ? 't2v'
      : HAILUO_H3_I2V_MODELS.has(model) ? 'i2v' : 'multi';
    if (taskType !== 'i2v' && !prompt) {
      throw new Error(`Hailuo H3 ${taskType === 'multi' ? '多模态参考' : '文生视频'}必须填写提示词`);
    }

    const seconds = String(request.duration ?? request.seconds ?? '5').trim();
    if (!HAILUO_H3_SECONDS.has(seconds)) throw new Error('Hailuo H3 时长只支持 5-15 秒');
    const requestedResolution = String(request.resolution || '768P').trim().toUpperCase();
    if (!HAILUO_H3_RESOLUTIONS.has(requestedResolution)) throw new Error('Hailuo H3 分辨率只支持 768P 或 2K');

    const payload = {
      model,
      seconds,
      metadata: { resolution: requestedResolution },
    };
    if (taskType === 't2v') {
      payload.metadata.ratio = normalizeRatio(request.ratio || '16:9');
      payload.prompt = prompt;
      return { payload, model, taskType };
    }

    const imageSources = normalizeList(request.images || request.refImages);
    if (taskType === 'i2v') {
      if (imageSources.length === 0) throw new Error('Hailuo H3 图生视频必须提供第 1 张首帧图');
      if (imageSources.length > 2) throw new Error('Hailuo H3 图生视频最多支持 2 张首尾帧图片');
      const images = [];
      for (const source of imageSources) {
        images.push(await uploadMedia(source, 'image', apiKey, {
          ...options,
          maxBytes: 30 * 1024 * 1024,
          allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
          cacheVariant: 'hailuo-h3-i2v-image-v1',
        }));
      }
      payload.images = images;
      if (prompt) payload.prompt = prompt;
      return { payload, model, taskType };
    }

    const videoSources = normalizeList(request.videos || request.videoUrls || request.video_url);
    const audioSources = normalizeList(request.audios || request.audioUrls || request.audio_url);
    if (imageSources.length === 0 && videoSources.length === 0 && audioSources.length === 0) {
      throw new Error('Hailuo H3 多模态参考至少需要 1 个图片、视频或音频素材');
    }
    if (imageSources.length > HAILUO_H3_MAX_REFERENCE_IMAGES) {
      throw new Error(`Hailuo H3 多模态参考最多支持 ${HAILUO_H3_MAX_REFERENCE_IMAGES} 张图片`);
    }
    if (videoSources.length > HAILUO_H3_MAX_REFERENCE_VIDEOS) {
      throw new Error(`Hailuo H3 多模态参考最多支持 ${HAILUO_H3_MAX_REFERENCE_VIDEOS} 个视频`);
    }
    if (audioSources.length > HAILUO_H3_MAX_REFERENCE_AUDIOS) {
      throw new Error(`Hailuo H3 多模态参考最多支持 ${HAILUO_H3_MAX_REFERENCE_AUDIOS} 个音频`);
    }

    const images = [];
    for (const source of imageSources) {
      images.push(await uploadMedia(source, 'image', apiKey, {
        ...options,
        maxBytes: 30 * 1024 * 1024,
        allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
        cacheVariant: 'hailuo-h3-multi-image-v1',
      }));
    }
    const videos = [];
    for (const source of videoSources) {
      videos.push(await uploadMedia(source, 'video', apiKey, {
        ...options,
        maxBytes: 50 * 1024 * 1024,
        allowedMimes: ['video/mp4'],
        cacheVariant: 'hailuo-h3-multi-video-v1',
      }));
    }
    const audios = [];
    for (const source of audioSources) {
      audios.push(await uploadMedia(source, 'audio', apiKey, {
        ...options,
        maxBytes: 50 * 1024 * 1024,
        allowedMimes: ['audio/mpeg', 'audio/wav', 'audio/x-wav'],
        cacheVariant: 'hailuo-h3-multi-audio-v1',
      }));
    }
    payload.prompt = prompt;
    payload.metadata.ratio = normalizeRatio(request.ratio || '16:9');
    if (images.length) payload.images = images;
    if (videos.length) payload.metadata.video_url = videos;
    if (audios.length) payload.metadata.audio_url = audios;
    return { payload, model, taskType };
  }

  const prompt = String(request.prompt || '').trim();
  if (prompt.length > HAILUO23_PROMPT_MAX_LENGTH) {
    throw new Error(`Hailuo 2.3 提示词不能超过 ${HAILUO23_PROMPT_MAX_LENGTH} 字符`);
  }
  const taskType = HAILUO23_T2V_MODELS.has(model) ? 't2v' : 'i2v';
  if (taskType === 't2v' && !prompt) throw new Error('Hailuo 2.3 文生视频必须填写提示词');

  const seconds = String(request.duration ?? request.seconds ?? '6').trim();
  if (!HAILUO23_SECONDS.has(seconds)) throw new Error('Hailuo 2.3 时长只支持 6 或 10 秒');
  const resolution = String(request.resolution || '768p').trim().toLowerCase();
  if (!HAILUO23_RESOLUTIONS.has(resolution)) throw new Error('Hailuo 2.3 分辨率只支持 768p 或 1080p');
  if (resolution === '1080p' && seconds !== '6') throw new Error('Hailuo 2.3 的 1080p 只支持 6 秒');

  const payload = {
    model,
    seconds,
    metadata: { resolution },
  };
  if (taskType === 't2v') {
    const ratio = normalizeRatio(request.ratio || '16:9');
    if (ratio !== 'adaptive') payload.metadata.ratio = ratio;
    payload.prompt = prompt;
    return { payload, model, taskType };
  }

  const sources = normalizeList(request.images || request.refImages);
  if (sources.length === 0) throw new Error('Hailuo 2.3 图生视频必须提供 1 张首帧图');
  const imageUrl = await uploadMedia(sources[0], 'image', apiKey, {
    ...options,
    maxBytes: 30 * 1024 * 1024,
    allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
    cacheVariant: 'hailuo23-first-image-v1',
    validateBuffer: validateHailuoFirstImage,
  });
  payload.images = [imageUrl];
  if (prompt) payload.prompt = prompt;
  return { payload, model, taskType };
}

function flux3TaskType(model) {
  if (FLUX3_T2V_MODELS.has(model)) return 't2v';
  if (FLUX3_I2V_MODELS.has(model)) return 'i2v';
  if (FLUX3_V2V_MODELS.has(model)) return 'v2v';
  if (FLUX3_DRAFT_ENHANCE_MODELS.has(model)) return 'draft-enhance';
  return null;
}

async function buildFlux3Payload(request, apiKey, options = {}) {
  const model = String(request.model || '').trim();
  const taskType = flux3TaskType(model);
  if (!taskType || !FLUX3_VIDEO_MODELS.has(model)) throw new Error(`未知 FLUX 3 Video 模型：${model || '(空)'}`);

  const prompt = String(request.prompt || '').trim();
  if (prompt.length > FLUX3_PROMPT_MAX_LENGTH) throw new Error(`FLUX 3 提示词不能超过 ${FLUX3_PROMPT_MAX_LENGTH} 字符`);
  if (taskType !== 'draft-enhance' && !prompt) throw new Error('FLUX 3 文生、图生和视频编辑必须填写提示词');

  const seconds = String(request.duration ?? request.seconds ?? '5').trim();
  if (!FLUX3_SECONDS.has(seconds)) throw new Error('FLUX 3 时长只支持 5-20 秒');
  const resolution = String(request.resolution || 'hd').trim().toLowerCase();
  if (!FLUX3_RESOLUTIONS.has(resolution)) throw new Error('FLUX 3 分辨率只支持 hd 或 fhd');
  const ratio = String(request.ratio || 'auto').trim();
  if (!FLUX3_RATIOS.has(ratio)) throw new Error(`FLUX 3 不支持比例 ${ratio}`);

  const imageSources = normalizeList(request.images || request.refImages);
  const videoSources = normalizeList(request.videos || request.videoUrls || request.video_url || request.videoUrl);
  if (taskType === 't2v' || taskType === 'draft-enhance') {
    if (imageSources.length || videoSources.length) throw new Error(`FLUX 3 ${taskType === 't2v' ? '文生视频' : '草稿增强'}不接受参考素材`);
  }
  if (taskType === 'i2v' && videoSources.length) throw new Error('FLUX 3 图生视频不接受视频素材');
  if (taskType === 'v2v' && imageSources.length) throw new Error('FLUX 3 视频编辑不接受图片素材');

  const metadata = { resolution, ratio };
  const payload = { model, seconds, metadata };

  if (taskType === 'draft-enhance') {
    const draftCache = String(request.draft_cache || request.draftCache || '').trim();
    if (!draftCache) throw new Error('FLUX 3 草稿增强必须提供 draft_cache');
    if (draftCache.length > FLUX3_DRAFT_CACHE_MAX_LENGTH) throw new Error('FLUX 3 draft_cache 超过允许长度');
    metadata.draft_cache = draftCache;
  } else {
    payload.prompt = prompt;
    if (request.draft === true) metadata.draft = true;
  }

  const audioMode = String(request.audioMode || request.audio_mode || '').trim().toLowerCase();
  if (request.generate_audio === true || request.generateAudio === true || audioMode === 'enabled') {
    metadata.generate_audio = true;
  } else if (request.generate_audio === false || request.generateAudio === false || audioMode === 'disabled') {
    metadata.generate_audio = false;
  } else if (audioMode && audioMode !== 'api_default') {
    throw new Error(`FLUX 3 不支持音频模式 ${audioMode}`);
  }

  const rawSafety = request.safety_tolerance ?? request.safetyTolerance;
  if (rawSafety !== undefined && rawSafety !== null && String(rawSafety).trim() !== '' && String(rawSafety) !== 'api_default') {
    const safetyTolerance = Number(rawSafety);
    if (!Number.isInteger(safetyTolerance) || safetyTolerance < 0 || safetyTolerance > 4) {
      throw new Error('FLUX 3 safety_tolerance 只支持 0-4');
    }
    metadata.safety_tolerance = safetyTolerance;
  }

  if (taskType === 'i2v') {
    if (imageSources.length < 1 || imageSources.length > FLUX3_MAX_REFERENCE_IMAGES) {
      throw new Error(`FLUX 3 图生视频必须提供 1-${FLUX3_MAX_REFERENCE_IMAGES} 张关键帧图片`);
    }
    payload.images = [];
    for (const source of imageSources) {
      payload.images.push(await uploadMedia(source, 'image', apiKey, {
        ...options,
        maxBytes: 30 * 1024 * 1024,
        allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
        cacheVariant: 'flux3-i2v-image-v1',
      }));
    }
  } else if (taskType === 'v2v') {
    if (videoSources.length !== 1) throw new Error('FLUX 3 视频编辑必须且只能提供 1 个 MP4 视频');
    metadata.video_url = await uploadMedia(videoSources[0], 'video', apiKey, {
      ...options,
      maxBytes: 50 * 1024 * 1024,
      allowedMimes: ['video/mp4'],
      cacheVariant: 'flux3-v2v-video-v1',
    });
  }

  return { payload, model, taskType };
}

function deriveKlingTaskType(model) {
  if (KLING_T2V_MODELS.has(model)) return 't2v';
  if (KLING_I2V_MODELS.has(model)) return 'i2v';
  if (KLING_R2V_MODELS.has(model)) return 'r2v';
  if (KLING_EDIT_MODELS.has(model)) return 'edit';
  return '';
}

async function uploadKlingImages(sources, apiKey, options = {}) {
  const images = [];
  for (const source of sources) {
    images.push(await uploadMedia(source, 'image', apiKey, {
      ...options,
      maxBytes: 30 * 1024 * 1024,
      allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
    }));
  }
  return images;
}

async function buildKlingPayload(request, apiKey, options = {}) {
  const model = String(request.model || '').trim();
  if (KLING_V4_MODELS.has(model)) return klingV4.build(request, apiKey, options, { read: mediaBuffer, upload: uploadMedia, probe: probeFashVsrInput });
  if (!KLING_MODELS.has(model)) throw new Error(`未知 Kling 模型：${model || '(空)'}`);

  const taskType = deriveKlingTaskType(model);
  const prompt = String(request.prompt || '').trim();
  if (prompt.length > KLING_PROMPT_MAX_LENGTH) {
    throw new Error(`Kling 提示词不能超过 ${KLING_PROMPT_MAX_LENGTH} 字符`);
  }
  if (taskType !== 'i2v' && !prompt) {
    throw new Error(`Kling ${taskType === 'edit' ? '视频编辑' : taskType === 'r2v' ? '参考生视频' : '文生视频'}必须填写提示词`);
  }
  const seconds = String(request.duration ?? request.seconds ?? '5').trim();
  if (!KLING_SECONDS.has(seconds)) throw new Error('Kling 时长只支持 5 或 10 秒');

  if (taskType === 'edit') {
    const videos = normalizeList(request.videos || request.videoUrls);
    if (videos.length === 0) throw new Error('Kling 视频编辑必须提供 1 个输入视频');
    const videoUrl = await uploadMedia(videos[0], 'video', apiKey, {
      ...options,
      maxBytes: 50 * 1024 * 1024,
      allowedMimes: ['video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/x-matroska'],
    });
    return {
      payload: {
        model,
        prompt,
        seconds,
        metadata: {
          content: [{ type: 'video_url', video_url: { url: videoUrl } }],
        },
      },
      model,
      taskType,
    };
  }

  const ratio = String(request.ratio || '16:9').trim();
  if (!RATIOS.has(ratio)) throw new Error(`Kling 不支持比例：${ratio || '(空)'}`);
  const negativePrompt = String(request.negativePrompt ?? request.negative_prompt ?? '').trim();
  if (negativePrompt.length > KLING_PROMPT_MAX_LENGTH) {
    throw new Error(`Kling 反向提示词不能超过 ${KLING_PROMPT_MAX_LENGTH} 字符`);
  }
  const sources = normalizeList(request.images || request.refImages);
  let selectedSources = [];
  if (taskType === 'i2v') {
    if (sources.length === 0) throw new Error('Kling 图生视频必须提供第 1 张首帧图');
    selectedSources = sources.slice(0, 2);
  } else if (taskType === 'r2v') {
    if (sources.length === 0) throw new Error('Kling 参考生视频至少需要 1 张参考图');
    selectedSources = sources.slice(0, KLING_MAX_REFERENCE_IMAGES);
  }

  const metadata = {};
  if (ratio !== 'adaptive') metadata.ratio = ratio;
  if (negativePrompt) metadata.negative_prompt = negativePrompt;
  const payload = { model, seconds, metadata };
  if (prompt) payload.prompt = prompt;
  if (selectedSources.length) payload.images = await uploadKlingImages(selectedSources, apiKey, options);
  return { payload, model, taskType };
}

function validateUpscalerMp4(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12 || buffer.subarray(4, 8).toString('ascii') !== 'ftyp') {
    throw boundaryError('Zhenzhen Upscaler 输入必须是有效 MP4', 'UPSCALER_INVALID_MP4', 400);
  }
}

async function buildUpscalerPayload(request, apiKey, options = {}) {
  const model = String(request.model || ZHENZHEN_UPSCALER_MODEL).trim();
  if (model === dec24.contract.upscale) {
    const videos = normalizeList(request.videos);
    const bitrate = request.bitrate ?? 10;
    if (videos.length !== 1 || !Number.isInteger(bitrate) || bitrate < 1 || bitrate > 20) throw boundaryError('Aliyun requires one video and 1–20 Mbps','ALIYUN_INPUT',400);
    const url = await uploadMedia(videos[0], 'video', apiKey, {
      ...options,maxBytes:1024*1024*1024,allowedMimes:['video/mp4','video/quicktime'],cacheVariant:'aliyun-superres',
      validateBuffer:(buffer,file)=>probeSeedance25ReferenceDuration(buffer,file,'video',{...options,aliyunUpscale:true}),
    });
    return {model,taskType:'upscale',payload:{model,metadata:{video_url:[url],bitrate}}};
  }
  if (model !== ZHENZHEN_UPSCALER_MODEL) {
    throw new Error(`未知 Zhenzhen Upscaler 模型：${model || '(空)'}`);
  }
  const resolution = String(request.resolution || '1080p').trim().toLowerCase();
  if (!ZHENZHEN_UPSCALER_RESOLUTIONS.has(resolution)) {
    throw new Error('Zhenzhen Upscaler 分辨率只支持 720p、1080p、2k 或 4k');
  }
  const sources = normalizeList(request.videos || request.videoUrls || (request.video ? [request.video] : []));
  if (sources.length !== 1) throw new Error('Zhenzhen Upscaler 必须提供且只能提供 1 个 MP4 视频');
  const videoUrl = await uploadMedia(sources[0], 'video', apiKey, {
    ...options,
    maxBytes: 50 * 1024 * 1024,
    allowedMimes: ['video/mp4'],
    cacheVariant: 'zhenzhen-upscaler-mp4-v1',
    validateBuffer: validateUpscalerMp4,
  });
  return {
    payload: {
      model,
      prompt: 'upscale',
      metadata: {
        resolution,
        content: [{ type: 'video_url', video_url: { url: videoUrl } }],
      },
    },
    model,
    taskType: 'upscale',
  };
}

async function probeFashVsrInput(buffer, file, options = {}) {
  if (typeof options.fashVsrProbe === 'function') {
    const injected = await options.fashVsrProbe(buffer, file);
    return {
      width: Number(injected?.width),
      height: Number(injected?.height),
      duration: Number(injected?.duration),
      ...(options.readFrameRate ? { fps: Number(injected?.fps) } : {}),
      ...(options.appProbe ? {frames:Number(injected?.frames),hasAudio:!!injected?.hasAudio} : {}),
    };
  }
  const tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 't8-fashvsr-probe-'));
  const inputPath = path.join(tempDir, `source.${seedance25ProbeExtension(file, 'video')}`);
  const ffprobe = options.ffprobePath || resolveBundledFfprobe();
  const timeoutMs = Math.max(5_000, Math.min(60_000, Number(options.ffprobeTimeoutMs) || 30_000));
  try {
    await fs.promises.writeFile(inputPath, buffer);
    return await withFfmpegProcessSlot(() => new Promise((resolve, reject) => {
      let settled = false;
      let stdout = '';
      const child = spawn(ffprobe, [
        '-v', 'error',
        ...(options.appProbe ? [] : ['-select_streams', 'v:0']),
        '-show_entries', options.appProbe ? 'stream=codec_type,width,height,duration,nb_frames,avg_frame_rate,r_frame_rate:format=duration' : options.readFrameRate ? 'stream=width,height,avg_frame_rate,r_frame_rate:format=duration' : 'stream=width,height:format=duration',
        '-of', 'json',
        inputPath,
      ], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
      const finish = (error, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        options.signal?.removeEventListener?.('abort', onAbort);
        if (error) reject(error);
        else resolve(value);
      };
      const onAbort = () => {
        try { child.kill('SIGKILL'); } catch {}
        finish(boundaryError('FlashVSR 素材校验已取消', 'FASHVSR_PROBE_ABORTED', 499));
      };
      const timer = setTimeout(() => {
        try { child.kill('SIGKILL'); } catch {}
        finish(boundaryError('读取 FlashVSR 输入视频信息超时', 'FASHVSR_PROBE_TIMEOUT', 504));
      }, timeoutMs);
      child.stdout.on('data', (chunk) => {
        if (stdout.length < 64 * 1024) stdout += chunk.toString('utf8');
      });
      child.once('error', () => finish(boundaryError('无法读取 FlashVSR 输入视频', 'FASHVSR_INVALID_VIDEO', 400)));
      child.once('close', (code) => {
        if (code !== 0) {
          finish(boundaryError('无法读取 FlashVSR 输入视频', 'FASHVSR_INVALID_VIDEO', 400));
          return;
        }
        try {
          const parsed = JSON.parse(stdout);
          const stream = options.appProbe ? parsed.streams.find(s=>s.codec_type==='video') : Array.isArray(parsed?.streams) ? parsed.streams[0] : null;
          const result = {
            width: Number(stream?.width),
            height: Number(stream?.height),
            duration: Number(options.appProbe && stream?.duration || parsed?.format?.duration),
            ...(options.appProbe ? {frames:Number(stream?.nb_frames),hasAudio:parsed.streams.some(s=>s.codec_type==='audio')} : {}),
          };
          if (options.readFrameRate) {
            const toFps = value => {
              const [numerator, denominator] = String(value || '').split('/').map(Number);
              return denominator > 0 && numerator > 0 ? numerator / denominator : 0;
            };
            const average = toFps(stream?.avg_frame_rate);
            result.fps = options.appProbe && average ? average : Math.max(average, toFps(stream?.r_frame_rate));
          }
          if (!Number.isFinite(result.width) || !Number.isFinite(result.height) || !Number.isFinite(result.duration)) {
            throw new Error('invalid probe');
          }
          finish(null, result);
        } catch {
          finish(boundaryError('无法读取 FlashVSR 输入视频', 'FASHVSR_INVALID_VIDEO', 400));
        }
      });
      if (options.signal?.aborted) onAbort();
      else options.signal?.addEventListener?.('abort', onAbort, { once: true });
    }), { isCancelled: () => options.signal?.aborted === true });
  } finally {
    await fs.promises.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

async function validateFashVsrInput(buffer, file, options = {}) {
  const media = await probeFashVsrInput(buffer, file, options);
  if (media.height !== 480) {
    throw boundaryError('FlashVSR 输入视频必须是 480P（视频高度 480 像素）', 'FASHVSR_REQUIRES_480P', 400);
  }
  if (media.duration < FASHVSR_MIN_SECONDS || media.duration > FASHVSR_MAX_SECONDS) {
    throw boundaryError(
      `FlashVSR 输入视频时长必须为 ${FASHVSR_MIN_SECONDS}-${FASHVSR_MAX_SECONDS} 秒`,
      'FASHVSR_INVALID_DURATION',
      400,
    );
  }
}

async function buildFashVsrPayload(request, apiKey, options = {}) {
  const requestedModel = String(request.model || FASHVSR_VIDEO_UPSCALE_MODEL).trim();
  if (requestedModel !== FASHVSR_VIDEO_UPSCALE_MODEL && requestedModel !== LEGACY_FASHVSR_VIDEO_UPSCALE_MODEL) {
    throw new Error(`未知 FlashVSR 模型：${requestedModel || '(空)'}`);
  }
  const sources = normalizeList(request.videos || request.videoUrls || (request.video ? [request.video] : []));
  if (sources.length !== 1) throw new Error('FlashVSR 必须提供且只能提供 1 个 480P 视频');
  const videoUrl = await uploadMedia(sources[0], 'video', apiKey, {
    ...options,
    maxBytes: 50 * 1024 * 1024,
    allowedMimes: ['video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/x-matroska'],
    cacheVariant: 'fashvsr-video-v1',
    validateBuffer: (buffer, file) => validateFashVsrInput(buffer, file, options),
  });
  return {
    payload: {
      model: FASHVSR_VIDEO_UPSCALE_MODEL,
      metadata: { video_url: videoUrl },
    },
    model: FASHVSR_VIDEO_UPSCALE_MODEL,
    taskType: 'upscale',
  };
}

function deriveViduTaskType(model) {
  if (VIDU_Q3_T2V_MODELS.has(model)) return 't2v';
  if (VIDU_Q3_I2V_MODELS.has(model)) return 'i2v';
  if (VIDU_Q3_START_END_MODELS.has(model)) return 'start-end';
  if (VIDU_Q3_R2V_MODELS.has(model)) return 'r2v';
  if (VIDU_Q3_SHORT_PLAY_MODELS.has(model)) return 'short-play';
  return '';
}

async function uploadViduImages(sources, apiKey, options = {}) {
  const images = [];
  for (const source of sources) {
    images.push(await uploadMedia(source, 'image', apiKey, {
      ...options,
      maxBytes: 30 * 1024 * 1024,
      allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
    }));
  }
  return images;
}

async function buildViduQ4Payload(request, apiKey, options = {}) {
  const contract = NB_FLUX_VIDU.viduQ4;
  const model = String(request.model || '').trim();
  if (!VIDU_Q4_MODELS.has(model)) throw new Error('未知 Vidu Q4 模型');
  const taskType = model.endsWith('-r2v') ? 'r2v' : 'i2v';
  const prompt = String(request.prompt || '').trim();
  const sources = normalizeList(request.images);
  const audios = taskType === 'r2v' ? normalizeList(request.audios || request.audio_urls) : [];
  const seconds = Number(request.duration ?? request.seconds ?? 5);
  const resolution = String(request.resolution || '720p').toLowerCase();
  const ratio = String(request.ratio || '16:9');
  // Complete scalar/count validation before uploading any reference.
  if (taskType === 'r2v' && !prompt) throw new Error('Vidu Q4 参考生视频必须填写提示词');
  if (sources.length < 1 || sources.length > (taskType === 'i2v' ? 1 : contract.maxImages)) {
    throw new Error(taskType === 'i2v' ? 'Vidu Q4 图生视频必须且只能提供 1 张图' : 'Vidu Q4 参考生视频需要 1-15 张图');
  }
  if (audios.length > contract.maxAudios) throw new Error('Vidu Q4 最多支持 3 个参考音频');
  if (normalizeList(request.videos).length) throw new Error('Vidu Q4 不接受参考视频');
  if (!contract.durations.includes(seconds)) throw new Error('Vidu Q4 时长必须是 3-16 秒的整数');
  if (!contract.resolutions.includes(resolution)) throw new Error('Vidu Q4 不支持该分辨率');
  if (taskType === 'r2v' && !contract.ratios.includes(ratio)) throw new Error('Vidu Q4 不支持该比例');
  const metadata = {
    resolution,
    generate_audio: normalizeAudioBoolean(request.generateAudio ?? request.generate_audio, true),
    is_rec: normalizeAudioBoolean(request.isRec ?? request.is_rec, true),
    watermark: normalizeAudioBoolean(request.watermark, false),
  };
  if (taskType === 'r2v') metadata.ratio = ratio;
  const payload = { model, seconds: String(seconds), metadata };
  if (prompt) payload.prompt = prompt;
  payload.images = await uploadViduImages(sources, apiKey, options);
  if (audios.length) {
    metadata.audio_urls = [];
    for (const source of audios) {
      metadata.audio_urls.push(await uploadMedia(source, 'audio', apiKey, {
        ...options, maxBytes: 50 * 1024 * 1024, normalizeAudioMp3: true,
        cacheVariant: 'vidu-q4-mp3-v1', allowedMimes: ['audio/mpeg'],
      }));
    }
  }
  return { payload, model, taskType };
}

async function buildViduPayload(request, apiKey, options = {}) {
  const model = String(request.model || '').trim();
  if (VIDU_Q4_MODELS.has(model)) return buildViduQ4Payload(request, apiKey, options);
  if (!VIDU_Q3_MODELS.has(model)) throw new Error(`未知 Vidu Q3 模型：${model || '(空)'}`);

  const taskType = deriveViduTaskType(model);
  const prompt = String(request.prompt || '').trim();
  if (prompt.length > VIDU_Q3_PROMPT_MAX_LENGTH) {
    throw new Error(`Vidu Q3 提示词不能超过 ${VIDU_Q3_PROMPT_MAX_LENGTH} 字符`);
  }

  const sources = normalizeList(request.images || request.refImages);
  if (taskType === 'short-play') {
    if (!prompt) throw new Error('Vidu Q3 短剧成片必须填写脚本内容');
    const scriptName = String(request.scriptName ?? request.script_name ?? '').trim();
    if (!scriptName) throw new Error('Vidu Q3 短剧成片必须填写脚本名称');
    if (scriptName.length > 20) throw new Error('Vidu Q3 短剧脚本名称不能超过 20 字符');
    const resolution = String(request.resolution || '1080p').trim().toLowerCase();
    if (resolution !== '1080p') throw new Error('Vidu Q3 短剧成片分辨率必须是 1080p');
    const duration = String(request.duration ?? request.seconds ?? '8').trim();
    if (!VIDU_Q3_SHORT_PLAY_DURATIONS.has(duration)) throw new Error('Vidu Q3 短剧成片时长只支持 8-12 秒');
    const aspectRatio = String(request.aspectRatio ?? request.aspect_ratio ?? request.ratio ?? '9:16').trim();
    if (!VIDU_Q3_SHORT_PLAY_ASPECT_RATIOS.has(aspectRatio)) throw new Error('Vidu Q3 短剧成片比例只支持 9:16 或 16:9');
    const style = String(request.style || 'realistic').trim();
    if (style.length > 30) throw new Error('Vidu Q3 短剧视频风格不能超过 30 字符');
    const assetType = String(request.assetType ?? request.asset_type ?? 'character').trim();
    if (!VIDU_Q3_SHORT_PLAY_ASSET_TYPES.has(assetType)) throw new Error('Vidu Q3 短剧资产类型只支持 character、scene 或 prop');
    const assetNamePrefix = String(request.assetNamePrefix ?? request.asset_name_prefix ?? 'Asset').trim();
    if (!assetNamePrefix) throw new Error('Vidu Q3 短剧资产名称前缀不能为空');
    const assetDescription = String(request.assetDescription ?? request.asset_description ?? 'Reference asset').trim();
    if (!assetDescription) throw new Error('Vidu Q3 短剧资产描述不能为空');
    if (sources.length === 0) throw new Error('Vidu Q3 短剧成片至少需要 1 张参考资产图');
    if (sources.length > VIDU_Q3_MAX_SHORT_PLAY_ASSETS) throw new Error('Vidu Q3 短剧成片最多支持 14 张参考资产图');

    const uploaded = await uploadViduImages(sources, apiKey, options);
    return {
      payload: {
        model,
        prompt,
        metadata: {
          script_name: scriptName,
          resolution: '1080p',
          duration: Number(duration),
          aspect_ratio: aspectRatio,
          style,
          assets: uploaded.map((url, index) => ({
            id: String(index + 1),
            type: assetType,
            name: `${assetNamePrefix} ${index + 1}`,
            image_uri: url,
            description: assetDescription,
          })),
        },
      },
      model,
      taskType,
    };
  }

  if (taskType === 't2v' && !prompt) throw new Error('Vidu Q3 文生视频必须填写提示词');
  const seconds = String(request.duration ?? request.seconds ?? '4').trim();
  if (!VIDU_Q3_SECONDS.has(seconds)) throw new Error('Vidu Q3 时长只支持 4-15 秒');
  const ratio = String(request.ratio || '16:9').trim();
  if (!RATIOS.has(ratio)) throw new Error(`Vidu Q3 不支持比例：${ratio || '(空)'}`);
  const resolution = String(request.resolution || 'default').trim().toLowerCase();
  if (!VIDU_Q3_RESOLUTIONS.has(resolution)) throw new Error('Vidu Q3 分辨率只支持 default、720p 或 1080p');
  const seed = request.seed === undefined || request.seed === null || request.seed === ''
    ? -1
    : Number(request.seed);
  if (!Number.isInteger(seed) || seed < -1 || seed > 2147483647) {
    throw new Error('Vidu Q3 seed 必须是 -1 到 2147483647 的整数');
  }

  let selectedSources = [];
  if (taskType === 'i2v') {
    if (sources.length === 0) throw new Error('Vidu Q3 图生视频必须提供第 1 张首帧图');
    selectedSources = sources.slice(0, 1);
  } else if (taskType === 'start-end') {
    if (sources.length < 2) throw new Error('Vidu Q3 首尾帧视频必须提供第 1 张和第 2 张图片');
    selectedSources = sources.slice(0, 2);
  } else if (taskType === 'r2v') {
    if (sources.length === 0) throw new Error('Vidu Q3 参考生视频至少需要 1 张参考图');
    selectedSources = sources.slice(0, VIDU_Q3_MAX_REFERENCE_IMAGES);
  }

  const metadata = {};
  if (ratio !== 'adaptive') metadata.ratio = ratio;
  if (resolution !== 'default') metadata.resolution = resolution;
  if (seed >= 0) metadata.seed = seed;
  const payload = { model, seconds, metadata };
  if (prompt) payload.prompt = prompt;
  if (selectedSources.length) payload.images = await uploadViduImages(selectedSources, apiKey, options);
  return { payload, model, taskType };
}

async function buildHappyHorsePayload(request, apiKey, options = {}) {
  const model = String(request.model || '').trim();
  if (!HAPPYHORSE_MODELS.has(model)) throw new Error(`未知 Happy Horse 模型：${model || '(空)'}`);
  const prompt = String(request.prompt || '').trim();
  if (prompt.length > 20480) throw new Error('Happy Horse 提示词不能超过 20480 字符');
  if (model.endsWith('-t2v') && !prompt) throw new Error('Happy Horse 文生视频必须填写提示词');

  const resolution = String(request.resolution || '720p').trim().toLowerCase();
  if (!HAPPYHORSE_RESOLUTIONS.has(resolution)) {
    throw new Error('Happy Horse 分辨率只支持 720p 或 1080p');
  }
  const ratio = normalizeRatio(request.ratio || 'adaptive');
  const sources = normalizeList(request.images || request.refImages);
  const taskType = model.endsWith('-t2v') ? 't2v' : model.endsWith('-i2v') ? 'i2v' : 'r2v';
  if (taskType !== 't2v' && sources.length === 0) {
    throw new Error(`Happy Horse ${taskType} 至少需要 1 张参考图`);
  }
  if (taskType === 'r2v' && sources.length > 9) throw new Error('Happy Horse r2v 最多支持 9 张参考图');

  const payload = {
    model,
    seconds: normalizeHappyHorseSeconds(request.duration ?? request.seconds),
    metadata: { resolution, ratio },
  };
  if (prompt) payload.prompt = prompt;
  if (taskType !== 't2v') {
    payload.images = [];
    const selected = taskType === 'i2v' ? sources.slice(0, 1) : sources.slice(0, 9);
    for (const source of selected) {
      payload.images.push(await uploadMedia(source, 'image', apiKey, {
        ...options,
        allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
      }));
    }
  }
  return { payload, model, taskType };
}

async function submitHappyHorseTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('请先在 API 设置中填写“贞贞的平价AI小屋 API Key”');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const built = await buildHappyHorsePayload(request, apiKey, options);
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/videos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(built.payload),
  }, options, 'seedance.nz Happy Horse 任务提交');
  const data = await responseJson(response, 'seedance.nz Happy Horse 任务提交');
  if (!response.ok) throw createUpstreamError(data, response);
  const taskId = requiredTaskId(data?.id || data?.task_id || data?.data?.id, 'seedance.nz Happy Horse 任务提交', response);
  return { taskId, model: built.model, taskType: built.taskType, ...safeProviderTrace(response, data, { pollCount: 0 }) };
}

async function submitHailuoTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('请先在 API 设置中填写“贞贞的平价AI小屋 API Key”');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const built = await buildHailuoPayload(request, apiKey, options);
  const isMinimaxH3V2 = built.model === MINIMAX_H3_V2_MODEL;
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}${isMinimaxH3V2 ? '/v2/video_generation' : '/v1/videos'}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(built.payload),
  }, options, isMinimaxH3V2 ? 'seedance.nz MiniMax-H3 V2 任务提交' : 'seedance.nz Hailuo 任务提交');
  const submitLabel = isMinimaxH3V2 ? 'seedance.nz MiniMax-H3 V2 任务提交' : 'seedance.nz Hailuo 任务提交';
  const data = await responseJson(response, submitLabel);
  const recoveredTaskId = isMinimaxH3V2 && (response.status === 408 || response.status >= 500)
    ? headerValue(response.headers, 'X-Task-Id')
    : '';
  if (!response.ok && !recoveredTaskId) throw createUpstreamError(data, response);
  const taskId = requiredTaskId(
    data?.id || data?.task_id || data?.data?.id || data?.task?.id || data?.task?.task_id || recoveredTaskId,
    submitLabel,
    response,
  );
  return { taskId, model: built.model, taskType: built.taskType, ...safeProviderTrace(response, data, { pollCount: 0 }) };
}

async function buildTopazVideoPayload(request, apiKey, options = {}) {
  if (request.model !== TOPAZ_VIDEO_CONTRACT.model) throw boundaryError('未知 Topaz 视频修复模型', 'TOPAZ_INVALID_MODEL', 400);
  const resolution = request.resolution ?? TOPAZ_VIDEO_CONTRACT.defaultResolution;
  const quality = request.quality ?? TOPAZ_VIDEO_CONTRACT.defaultQuality;
  if (!TOPAZ_VIDEO_CONTRACT.resolutions.includes(resolution)) throw boundaryError('Topaz 分辨率必须为 720p / 1080p / 2K / 4K', 'TOPAZ_INVALID_RESOLUTION', 400);
  if (!TOPAZ_VIDEO_CONTRACT.qualities.includes(quality)) throw boundaryError('Topaz 修复模型必须为 Ultra / Max / High / Medium / Low', 'TOPAZ_INVALID_QUALITY', 400);
  const sources = normalizeList(request.videos);
  if (sources.length !== 1) throw boundaryError('Topaz 必须提供且只能提供 1 个 MP4 视频', 'TOPAZ_INVALID_SOURCE_COUNT', 400);
  const source = normalizeT8LocalMediaRef(sources[0]);
  let videoUrl;
  if (/^https?:\/\//i.test(source)) {
    // A documented public URL is forwarded, not downloaded and re-uploaded.
    // The 50 MiB cap belongs to local uploads; never add it to direct URLs.
    let parsed;
    try { parsed = new URL(source); } catch { throw boundaryError('Topaz 视频直链必须是公开 http(s) URL', 'TOPAZ_INVALID_URL', 400); }
    const host = parsed.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase();
    if (!host || parsed.username || parsed.password || (net.isIP(host) ? isPrivateAddress(host)
      : !host.includes('.') || /(?:^|\.)(?:local|internal|localhost|home\.arpa)$/.test(host))) {
      throw boundaryError('Topaz 视频直链必须是公开 http(s) URL', 'TOPAZ_INVALID_URL', 400);
    }
    videoUrl = source;
  } else {
    videoUrl = await uploadMedia(source, 'video', apiKey, {
      ...options,
      maxBytes: TOPAZ_VIDEO_CONTRACT.maxUploadBytes,
      allowedMimes: ['video/mp4'],
      cacheVariant: 'topaz-video-mp4-v1',
      validateBuffer: (buffer) => {
        if (buffer.length < 12 || buffer.toString('ascii', 4, 8) !== 'ftyp') throw new Error('Topaz 仅支持有效 MP4 视频');
      },
    });
  }
  return { payload: { model: TOPAZ_VIDEO_CONTRACT.model, metadata: { video_url: [videoUrl], resolution, quality } },
    model: TOPAZ_VIDEO_CONTRACT.model, taskType: 'upscale' };
}

async function buildVosr2VideoPayload(request, apiKey, options = {}) {
  const model = String(request.model || '').trim().toLowerCase();
  if (model !== VOSR2_VIDEO_UPSCALE_MODEL) {
    throw new Error(`未知 Vosr2 视频超分模型：${model || '(空)'}`);
  }
  const sources = normalizeList(request.videos || request.videoUrls || (request.video ? [request.video] : []));
  if (sources.length !== 1) throw new Error('Vosr2 视频超分必须提供且只能提供 1 个视频');
  const videoUrl = await uploadMedia(sources[0], 'video', apiKey, {
    ...options,
    maxBytes: 50 * 1024 * 1024,
    allowedMimes: ['video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/x-matroska'],
    cacheVariant: 'vosr2-video-upscale-v1',
  });
  return {
    payload: {
      model: VOSR2_VIDEO_UPSCALE_MODEL,
      metadata: { video_url: videoUrl },
    },
    model: VOSR2_VIDEO_UPSCALE_MODEL,
    taskType: 'upscale',
  };
}

function normalizeAnimateRatio(value) {
  const ratio = String(value || 'adaptive').trim().toLowerCase();
  if (ratio === 'adaptive') return ratio;
  const match = ratio.match(/^(\d+):(\d+)$/);
  if (!match || Number(match[1]) < 1 || Number(match[1]) > 999999 || Number(match[2]) < 1 || Number(match[2]) > 999999) {
    throw new Error('Animate Motion Transfer 比例必须是 adaptive 或 1-999999:1-999999');
  }
  return ratio;
}

function normalizeAnimateFiniteNumber(value, fallback, label) {
  const number = value === undefined || value === null || value === '' ? fallback : Number(value);
  if (!Number.isFinite(number)) throw new Error(`Animate Motion Transfer ${label} 必须是有限数值`);
  return number;
}

async function buildAnimateMotionTransferPayload(request, apiKey, options = {}) {
  const model = String(request.model || '').trim().toLowerCase();
  if (model !== ANIMATE_MOTION_TRANSFER_MODEL) {
    throw new Error(`未知 Animate Motion Transfer 模型：${model || '(空)'}`);
  }
  const imageSources = normalizeList(request.images || request.refImages || (request.image ? [request.image] : []));
  const videoSources = normalizeList(request.videos || request.videoUrls || (request.video ? [request.video] : []));
  if (imageSources.length !== 1) throw new Error('Animate Motion Transfer 必须且只能提供 1 张图片');
  if (videoSources.length !== 1) throw new Error('Animate Motion Transfer 必须且只能提供 1 个动作视频');

  const resolution = String(request.resolution || '720p').trim().toLowerCase();
  if (!ANIMATE_MOTION_TRANSFER_RESOLUTIONS.has(resolution)) {
    throw new Error('Animate Motion Transfer 分辨率只支持 480p、720p 或 1080p');
  }
  const ratio = normalizeAnimateRatio(request.ratio);
  const frameRate = normalizePositiveInteger(request.frameRate ?? request.frame_rate, 30, 1, 999999, 'Animate Motion Transfer frame_rate ');
  const maxFramesRaw = request.maxFrames ?? request.max_frames ?? 0;
  const maxFrames = maxFramesRaw === '' || maxFramesRaw === undefined || maxFramesRaw === null ? 0 : Number(maxFramesRaw);
  if (!Number.isInteger(maxFrames) || maxFrames < 0 || maxFrames > 999999) {
    throw new Error('Animate Motion Transfer max_frames 必须是 0-999999 的整数，0 表示由上游使用默认值');
  }
  if (resolution === '1080p' && maxFrames > frameRate * 10) {
    throw new Error('Animate Motion Transfer 1080p 的 max_frames 不能超过 frame_rate × 10');
  }
  const skipFrames = normalizePositiveInteger(request.skipFrames ?? request.skip_frames, 0, 0, 999999, 'Animate Motion Transfer skip_frames ');
  const poseMethod = String(request.poseMethod || request.pose_method || 'vitpose').trim().toLowerCase();
  if (!ANIMATE_MOTION_TRANSFER_POSE_METHODS.has(poseMethod)) {
    throw new Error(`Animate Motion Transfer 不支持 pose_method ${poseMethod}`);
  }

  const imageUrl = await uploadMedia(imageSources[0], 'image', apiKey, {
    ...options,
    maxBytes: IMAGE_REFERENCE_MAX_BYTES,
    allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
    cacheVariant: 'animate-motion-transfer-image-v1',
  });
  const motionVideoUrl = await uploadMedia(videoSources[0], 'video', apiKey, {
    ...options,
    maxBytes: 50 * 1024 * 1024,
    allowedMimes: ['video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/x-matroska', 'video/webm'],
    cacheVariant: 'animate-motion-transfer-video-v1',
  });
  const metadata = {
    video_url: [motionVideoUrl],
    resolution,
    ratio,
    frame_rate: frameRate,
    skip_frames: skipFrames,
    pose_method: poseMethod,
    normal_mode: request.normalMode ?? request.normal_mode ?? true,
    neck_correction: request.neckCorrection ?? request.neck_correction ?? false,
    pose_strength: normalizeAnimateFiniteNumber(request.poseStrength ?? request.pose_strength, 1, 'pose_strength'),
    camera_motion: request.cameraMotion ?? request.camera_motion ?? false,
    camera_strength: normalizeAnimateFiniteNumber(request.cameraStrength ?? request.camera_strength, 1, 'camera_strength'),
    mask_mode: request.maskMode ?? request.mask_mode ?? false,
    expression_strength: normalizeAnimateFiniteNumber(request.expressionStrength ?? request.expression_strength, 0.8, 'expression_strength'),
    chest_motion_strength: normalizeAnimateFiniteNumber(request.chestMotionStrength ?? request.chest_motion_strength, 0.2, 'chest_motion_strength'),
  };
  for (const field of ['normal_mode', 'neck_correction', 'camera_motion', 'mask_mode']) {
    if (typeof metadata[field] !== 'boolean') throw new Error(`Animate Motion Transfer ${field} 必须是布尔值`);
  }
  if (maxFrames > 0) metadata.max_frames = maxFrames;
  return {
    payload: { model, images: [imageUrl], metadata },
    model,
    taskType: 'motion-transfer',
  };
}

async function submitKlingTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('请先在 API 设置中填写“贞贞的平价AI小屋 API Key”');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const built = await buildKlingPayload(request, apiKey, options);
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}${KLING_V4_MODELS.has(built.model) ? '/v1/video/generations' : '/v1/videos'}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(built.payload),
  }, options, 'seedance.nz Kling 任务提交');
  const data = await responseJson(response, 'seedance.nz Kling 任务提交');
  if (!response.ok || data?.success === false) throw createUpstreamError(data, response);
  const taskId = requiredTaskId(data?.id || data?.task_id || data?.data?.id || data?.data?.task_id, 'seedance.nz Kling 任务提交', response);
  return { taskId, model: built.model, taskType: built.kind || built.taskType, ...safeProviderTrace(response, data, { pollCount: 0 }) };
}

async function queryKlingV4Task(taskId, model, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('请先设置平价小屋API Key');
  if (!KLING_V4_MODELS.has(model)) throw Object.assign(new Error('查询Kling 4原任务需要准确模型'), { status: 400 });
  const id = requiredTaskId(taskId, 'Kling 4查询');
  const response = await fetchProviderResponse(getFetchImpl(options), `${cleanBaseUrl(options.baseUrl)}/v1/video/generations/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  }, options, 'seedance.nz Kling 4查询');
  const data = await responseJson(response, 'seedance.nz Kling 4查询');
  if (!response.ok || data?.success === false) throw createUpstreamError(data, response);
  return { ...klingV4.normalize(data, model), ...safeProviderTrace(response, data) };
}

async function queryUpscalerTask(id,key,options={}) {
  return options.model === dec24.contract.upscale
    ? queryNov21LegacyVideoTask(id,key,options,[options.model],options.model,'Aliyun query')
    : queryTask(id,key,options);
}
async function submitUpscalerTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('请先在 API 设置中填写“贞贞的平价AI小屋 API Key”');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const built = await buildUpscalerPayload(request, apiKey, options);
  const endpoint = built.model === dec24.contract.upscale ? '/v1/video/generations' : '/v1/videos';
  const response = await fetchProviderResponse(fetchImpl, baseUrl + endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(built.payload),
  }, options, 'seedance.nz Zhenzhen Upscaler 任务提交');
  const data = await responseJson(response, 'seedance.nz Zhenzhen Upscaler 任务提交');
  if (!response.ok) throw createUpstreamError(data, response);
  const taskId = requiredTaskId(data?.id || data?.task_id || data?.data?.id || data?.data?.task_id, 'seedance.nz Zhenzhen Upscaler 任务提交', response);
  return { taskId, model: built.model, taskType: built.taskType, ...safeProviderTrace(response, data, { pollCount: 0 }) };
}

async function submitFashVsrTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('请先在 API 设置中填写“贞贞的平价AI小屋 API Key”');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const built = await buildFashVsrPayload(request, apiKey, options);
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/video/generations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(built.payload),
  }, options, 'seedance.nz FlashVSR 任务提交');
  const data = await responseJson(response, 'seedance.nz FlashVSR 任务提交');
  if (!response.ok) throw createUpstreamError(data, response);
  const taskId = requiredTaskId(
    data?.id || data?.task_id || data?.data?.id || data?.data?.task_id,
    'seedance.nz FlashVSR 任务提交',
    response,
  );
  return { taskId, model: built.model, taskType: built.taskType, ...safeProviderTrace(response, data, { pollCount: 0 }) };
}

async function submitViduTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('请先在 API 设置中填写“贞贞的平价AI小屋 API Key”');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const built = await buildViduPayload(request, apiKey, options);
  const endpoint = VIDU_Q4_MODELS.has(built.model) ? '/v1/video/generations' : '/v1/videos';
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(built.payload),
  }, options, 'seedance.nz Vidu 任务提交');
  const data = await responseJson(response, 'seedance.nz Vidu 任务提交');
  if (!response.ok) throw createUpstreamError(data, response);
  const taskId = requiredTaskId(data?.id || data?.task_id || data?.data?.id || data?.data?.task_id, 'seedance.nz Vidu 任务提交', response);
  return { taskId, model: built.model, taskType: built.taskType, ...safeProviderTrace(response, data, { pollCount: 0 }) };
}

async function submitWanTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('请先在 API 设置中填写“贞贞的平价AI小屋 API Key”');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const built = await buildWanPayload(request, apiKey, options);
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/videos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(built.payload),
  }, options, 'seedance.nz Wan 视频任务提交');
  const data = await responseJson(response, 'seedance.nz Wan 视频任务提交');
  if (!response.ok) throw createUpstreamError(data, response);
  const taskId = requiredTaskId(data?.id || data?.task_id || data?.data?.id, 'seedance.nz Wan 视频任务提交', response);
  return { taskId, model: built.model, taskType: built.taskType, ...safeProviderTrace(response, data, { pollCount: 0 }) };
}

function normalizeSunoOperation(value) {
  const operation = String(value || 'suno-generation').trim();
  if (!Object.prototype.hasOwnProperty.call(SUNO_ACTION_SPECS, operation)) {
    throw new Error(`未知 Suno 操作：${operation}`);
  }
  return operation;
}

function sunoTaskIdFromResponse(value, depth = 0) {
  if (depth > 8 || value == null) return '';
  if (Array.isArray(value)) {
    for (const item of value) {
      const taskId = sunoTaskIdFromResponse(item, depth + 1);
      if (taskId) return taskId;
    }
    return '';
  }
  if (typeof value !== 'object') return '';
  for (const key of ['task_id', 'id']) {
    const candidate = String(value[key] || '').trim();
    if (/^[A-Za-z0-9][A-Za-z0-9._:\-]{0,255}$/.test(candidate)) return candidate;
  }
  for (const key of ['data', 'result', 'task']) {
    const taskId = sunoTaskIdFromResponse(value[key], depth + 1);
    if (taskId) return taskId;
  }
  return '';
}

function sunoRequiredValuePresent(value) {
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value === 'boolean') return true;
  return String(value ?? '').trim().length > 0;
}

function finiteSunoNumber(value, field, { min = 0, max = Number.POSITIVE_INFINITY, integer = false } = {}) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    const range = Number.isFinite(max) ? `${min}-${max}` : `大于等于 ${min}`;
    throw new Error(`Suno 参数 ${field} 必须是${range}的数字`);
  }
  return integer ? Math.trunc(number) : number;
}

function sunoTextLength(value) {
  return [...String(value || '')].length;
}

async function probeSunoAudioDuration(buffer, file, options = {}) {
  if (typeof options.sunoAudioDurationProbe === 'function') {
    const injected = Number(await options.sunoAudioDurationProbe(buffer, file));
    if (!Number.isFinite(injected) || injected <= 0) throw new Error('无法读取 Suno 参考音频时长');
    return injected;
  }
  try {
    return await probeSeedance25ReferenceDuration(buffer, file, 'audio', options);
  } catch {
    throw new Error('无法读取 Suno 参考音频时长，请检查音频文件是否完整');
  }
}

async function validateSunoUploadExtendSource(buffer, file, continueAt, options = {}) {
  const duration = await probeSunoAudioDuration(buffer, file, options);
  if (continueAt >= duration) {
    throw new Error('suno-upload-extend 的 continue_at 必须小于源音频实际时长');
  }
}

async function buildSunoMusicPayload(request, apiKey, options = {}) {
  const operation = normalizeSunoOperation(request.operation);
  const spec = SUNO_ACTION_SPECS[operation];
  const payload = { model: 'suno' };
  const input = request && typeof request === 'object' ? request : {};
  if (operation === 'suno-download') {
    if (input.formats != null && input.format != null) throw boundaryError('Provide formats or format, not both', 'SUNO_DOWNLOAD_FORMATS', 400);
    const formats = input.formats ?? (input.format != null ? [input.format] : null);
    if (!Array.isArray(formats) || !formats.length || !formats.every(v => typeof v === 'string' && dec06.dec18.suno.formats.includes(v.trim().toLowerCase()))) {
      throw boundaryError('Suno download needs at least one format: MP3, M4A or WAV', 'SUNO_DOWNLOAD_FORMATS', 400);
    }
    payload.formats = [...new Set(formats.map(v => v.trim().toLowerCase()))];
  }
  const customModelId = spec.allowedFields.includes('custom_model_id')
    ? String(input.custom_model_id || '').trim()
    : '';
  const personaId = spec.allowedFields.includes('persona_id')
    ? String(input.persona_id || '').trim()
    : '';
  if (customModelId && personaId) {
    throw new Error('Suno 参数 custom_model_id 与 persona_id 不能同时使用');
  }
  if (customModelId) payload.custom_model_id = customModelId;

  if (spec.allowedVersions.length > 0 && !customModelId) {
    const version = String(input.version || spec.defaultVersion || '').trim();
    if (!spec.allowedVersions.includes(version)) {
      throw new Error(`${operation} 的 version 仅支持：${spec.allowedVersions.join('、')}`);
    }
    payload.version = version;
  }

  for (const field of spec.allowedFields) {
    if (['version', 'custom_model_id', 'audioFilePath', 'audio_url', 'audio_urls', 'task_ids', 'formats'].includes(field)) continue;
    if (field === 'custom' || field === 'instrumental' || field === 'auto_lyrics') {
      if (input[field] !== undefined) payload[field] = input[field] === true;
      continue;
    }
    if (field === 'max_mode') {
      if (input.max_mode === true) payload.max_mode = true;
      continue;
    }
    if (field === 'audio_index') {
      payload.audio_index = finiteSunoNumber(input.audio_index ?? 1, field, { min: 1, integer: true });
      continue;
    }
    if (['continue_at', 'start_s', 'end_s', 'duration_s', 'speed'].includes(field)) {
      if (input[field] !== undefined && input[field] !== '') {
        const optionsForField = field === 'speed'
          ? { min: 0.01 }
          : field === 'continue_at' && operation === 'suno-upload-extend'
            ? { min: 1 }
            : { min: 0 };
        payload[field] = finiteSunoNumber(input[field], field, optionsForField);
      }
      continue;
    }
    if (['style_weight', 'weirdness', 'audio_weight'].includes(field)) {
      if (input[field] !== undefined && input[field] !== '') {
        payload[field] = finiteSunoNumber(input[field], field, { min: 0, max: 1 });
      }
      continue;
    }
    if (input[field] !== undefined && input[field] !== null) {
      const text = String(input[field]).trim();
      if (text) payload[field] = text;
    }
  }

  if (operation === 'suno-upload-cover') {
    payload.custom = input.custom === true;
    payload.instrumental = input.instrumental === true;
    if (payload.custom) {
      delete payload.gpt_description;
      if (!payload.instrumental && !String(payload.prompt || '').trim()) {
        throw new Error('suno-upload-cover 在 custom=true 且 instrumental=false 时必须填写 prompt');
      }
      payload.duration_s = finiteSunoNumber(input.duration_s ?? 10, 'duration_s', { min: 10, max: 360, integer: true });
    } else {
      if (!String(payload.gpt_description || '').trim()) {
        throw new Error('suno-upload-cover 在 custom=false 时必须填写 gpt_description');
      }
      for (const field of ['prompt', 'tags', 'title', 'negative_tags', 'style_weight', 'weirdness', 'audio_weight', 'auto_lyrics', 'persona_id', 'duration_s', 'max_mode']) {
        delete payload[field];
      }
    }
  }

  if (operation === 'suno-upload-extend') {
    if (payload.continue_at === undefined) {
      throw new Error('suno-upload-extend 缺少必填参数：continue_at');
    }
    payload.duration_s = finiteSunoNumber(input.duration_s ?? 10, 'duration_s', { min: 10, max: 360, integer: true });
  }

  if (['suno-upload-cover', 'suno-upload-extend'].includes(operation)) {
    for (const [field, limit] of Object.entries({ gpt_description: 3000, prompt: 5000, tags: 1000, title: 80 })) {
      if (payload[field] !== undefined && sunoTextLength(payload[field]) > limit) {
        throw new Error(`Suno 参数 ${field} 最多 ${limit} 个字符`);
      }
    }
    if (payload.vocal_gender && !['Male', 'Female'].includes(payload.vocal_gender)) {
      throw new Error('Suno 参数 vocal_gender 只支持 Male 或 Female');
    }
    if (payload.variety && !['off', 'normal', 'high', 'extra', 'max'].includes(payload.variety)) {
      throw new Error('Suno 参数 variety 只支持 off、normal、high、extra 或 max');
    }
    if (payload.audio_format && !['mp3', 'm4a', 'wav'].includes(payload.audio_format)) {
      throw new Error('Suno 参数 audio_format 只支持 mp3、m4a 或 wav');
    }
  }

  if (operation === 'suno-create-model' && !String(payload.name || '').trim()) {
    throw new Error('suno-create-model 缺少必填参数：name');
  }

  if (spec.referenceType === 'mashup') {
    const rawTaskIds = Array.isArray(input.task_ids)
      ? input.task_ids
      : [input.task_id, input.task_id_2];
    payload.task_ids = rawTaskIds.map((item) => String(item || '').trim()).filter(Boolean);
    if (payload.task_ids.length !== 2) throw new Error('Suno 双曲混合必须填写 2 个 task_id');
  } else if (operation === 'suno-upload') {
    const source = String(input.audioFilePath || input.audio_url || normalizeList(input.audioUrls)[0] || '').trim();
    if (source) payload.audioFilePath = await uploadMedia(source, 'audio', apiKey, options);
  } else if (operation === 'suno-create-voice') {
    const source = String(input.audio_url || input.audioFilePath || normalizeList(input.audioUrls)[0] || '').trim();
    if (source) payload.audio_url = await uploadMedia(source, 'audio', apiKey, options);
  } else if (operation === 'suno-inspo') {
    const sources = normalizeList(input.audio_urls || input.audioUrls).slice(0, SUNO_MAX_REFERENCE_AUDIOS);
    if (sources.length) {
      payload.audio_urls = [];
      for (const source of sources) payload.audio_urls.push(await uploadMedia(source, 'audio', apiKey, options));
    }
  } else if (operation === 'suno-create-model') {
    const sources = normalizeList(input.audio_urls || input.audioUrls);
    if (sources.length < 6 || sources.length > SUNO_MAX_MODEL_REFERENCE_AUDIOS) {
      throw new Error('suno-create-model 必须提供 6-24 段有序参考音频');
    }
    payload.audio_urls = [];
    for (const source of sources) payload.audio_urls.push(await uploadMedia(source, 'audio', apiKey, options));
  } else if (operation === 'suno-upload-cover' || operation === 'suno-upload-extend') {
    const sources = [
      input.audio_url,
      input.audioFilePath,
      ...normalizeList(input.audio_urls),
      ...normalizeList(input.audioUrls),
    ].map((value) => String(value || '').trim()).filter(Boolean);
    if (sources.length !== 1) throw new Error(`${operation} 必须且只能提供 1 段参考音频`);
    const uploadOptions = operation === 'suno-upload-extend'
      ? {
          ...options,
          cacheVariant: `suno-upload-extend-source-v1:${payload.continue_at}`,
          validateBuffer: (buffer, file) => validateSunoUploadExtendSource(buffer, file, payload.continue_at, options),
        }
      : options;
    payload.audio_url = await uploadMedia(sources[0], 'audio', apiKey, uploadOptions);
  }

  for (const field of spec.requiredFields) {
    if (!sunoRequiredValuePresent(payload[field])) throw new Error(`${operation} 缺少必填参数：${field}`);
  }
  if (payload.start_s !== undefined && payload.end_s !== undefined && payload.end_s <= payload.start_s) {
    throw new Error('Suno 参数 end_s 必须大于 start_s');
  }

  return {
    operation,
    action: spec.action,
    resultFamily: spec.resultFamily,
    sync: spec.sync,
    payload,
  };
}

function sunoMediaKind(key, url) {
  const keyText = String(key || '').toLowerCase();
  let extension = '';
  try {
    extension = path.extname(new URL(url).pathname).toLowerCase();
  } catch {}
  if (keyText.includes('image') || ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(extension)) return 'image';
  if (keyText.includes('video') || keyText.includes('mp4') || ['.mp4', '.mov', '.mkv', '.avi', '.webm'].includes(extension)) return 'video';
  if (keyText.includes('audio') || keyText.includes('wav') || ['.mp3', '.wav', '.flac', '.ogg', '.opus', '.m4a', '.aac'].includes(extension)) return 'audio';
  return 'file';
}

function collectSunoArtifacts(value, key = '', artifacts = [], seen = new Set(), depth = 0) {
  if (depth > 12 || value == null) return artifacts;
  if (Array.isArray(value)) {
    for (const item of value) collectSunoArtifacts(item, key, artifacts, seen, depth + 1);
    return artifacts;
  }
  if (typeof value === 'object') {
    for (const [childKey, child] of Object.entries(value)) {
      collectSunoArtifacts(child, childKey, artifacts, seen, depth + 1);
    }
    return artifacts;
  }
  if (typeof value !== 'string') return artifacts;
  const url = value.trim();
  if (!/^https?:\/\//i.test(url) || seen.has(url)) return artifacts;
  seen.add(url);
  artifacts.push({ url, kind: sunoMediaKind(key, url) });
  return artifacts;
}

function extractSunoText(value, depth = 0) {
  if (depth > 10 || value == null) return '';
  if (typeof value === 'string') return /^https?:\/\//i.test(value.trim()) ? '' : value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    const simple = value.filter((item) => ['string', 'number', 'boolean'].includes(typeof item));
    if (simple.length === value.length && simple.length > 0) return JSON.stringify(simple);
    for (const item of value) {
      const text = extractSunoText(item, depth + 1);
      if (text) return text;
    }
    return '';
  }

  if (typeof value !== 'object') return '';
  for (const key of ['model_id', 'text', 'lyrics', 'tags', 'aligned_lyrics', 'bpm', 'persona_id', 'voice_id', 'audio_id', 'content', 'message']) {
    if (value[key] === undefined) continue;
    const text = extractSunoText(value[key], depth + 1);
    if (text) return text;
  }
  if (Array.isArray(value.music)) {
    for (const item of value.music) {
      for (const key of ['lyrics', 'title', 'audio_id']) {
        const text = extractSunoText(item?.[key], depth + 1);
        if (text) return text;
      }
    }
  }
  for (const [key, child] of Object.entries(value)) {
    if (['id', 'task_id', 'status', 'progress'].includes(key)) continue;
    const text = extractSunoText(child, depth + 1);
    if (text) return text;
  }
  return '';
}

function normalizeSunoMusicResponse(data, options = {}) {
  const rawData = data?.data;
  const taskData = Array.isArray(rawData)
    ? (rawData.find((item) => item && typeof item === 'object') || {})
    : rawData && typeof rawData === 'object' ? rawData : data;
  const resultData = taskData?.result !== undefined ? taskData.result : taskData;
  const rawStatus = String(taskData?.status || data?.status || '').trim().toLowerCase();
  const taskId = sunoTaskIdFromResponse(data);
  let status = normalizeStatus(rawStatus);
  if (!rawStatus && (!taskId || options.sync)) status = 'succeeded';
  const isDownload = options.operation === 'suno-download' || !options.operation && Array.isArray(resultData?.files)
    && resultData.files.length > 0 && resultData.files.every(item => dec06.dec18.suno.formats.includes(String(item?.format || '').toLowerCase()));
  const artifacts = isDownload ? (Array.isArray(resultData?.files) ? resultData.files : []).flatMap(item => {
    const format = String(item?.format || '').toLowerCase(), url = String(item?.url || '').trim();
    return dec06.dec18.suno.formats.includes(format) && /^https?:\/\//i.test(url) ? [{ kind: 'audio', format, url }] : [];
  }) : collectSunoArtifacts(resultData);
  const music = Array.isArray(resultData?.music) ? resultData.music : [];
  // Provider failure bodies are intentionally not reflected to the client:
  // some upstreams echo request headers or signed URLs inside nested errors.
  const failReason = status === 'failed' ? 'Suno 任务失败' : '';
  return {
    taskId,
    status,
    progress: safeProgress(taskData?.progress ?? data?.progress),
    resultFamily: options.resultFamily || 'audio',
    ...(isDownload ? { operation: 'suno-download', downloadFormats: options.downloadFormats } : {}),
    artifacts,
    music,
    text: extractSunoText(resultData),
    failReason,
  };
}

async function submitSunoMusicTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('请先在 API 设置中填写“贞贞的平价AI小屋 API Key”');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const built = await buildSunoMusicPayload(request, apiKey, options);
  const suffix = built.action ? `/${built.action}` : '';
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/music/generations${suffix}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(built.payload),
  }, options, `seedance.nz ${built.operation} 提交`);
  const data = await responseJson(response, `seedance.nz ${built.operation} 提交`);
  if (!response.ok) throw createUpstreamError(data, response);
  return {
    operation: built.operation,
    action: built.action,
    ...normalizeSunoMusicResponse(data, { operation: built.operation, sync: built.sync, resultFamily: built.resultFamily, downloadFormats: built.payload.formats }),
    ...safeProviderTrace(response, data, { pollCount: 0 }),
  };
}

async function querySunoMusicTask(taskId, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('缺少贞贞的平价AI小屋 API Key');
  const safeTaskId = requiredTaskId(taskId, 'seedance.nz Suno 任务查询');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/music/tasks/${encodeURIComponent(safeTaskId)}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  }, options, 'seedance.nz Suno 任务查询');
  const data = await responseJson(response, 'seedance.nz Suno 任务查询');
  if (!response.ok) throw createUpstreamError(data, response);
  return {
    ...normalizeSunoMusicResponse(data, { operation: options.operation, resultFamily: options.resultFamily, downloadFormats: options.downloadFormats }),
    taskId: safeTaskId,
    ...safeProviderTrace(response, data),
  };
}

async function submitTopazVideoTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('缺少贞贞的平价AI小屋 API Key');
  const built = await buildTopazVideoPayload(request, apiKey, options);
  const response = await fetchProviderResponse(getFetchImpl(options), `${cleanBaseUrl(options.baseUrl)}${TOPAZ_VIDEO_CONTRACT.submitPath}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` }, body: JSON.stringify(built.payload),
  }, options, 'seedance.nz Topaz 任务提交');
  const data = await responseJson(response, 'seedance.nz Topaz 任务提交');
  if (!response.ok) throw createUpstreamError(data, response);
  const taskId = requiredTaskId(data?.id || data?.task_id || data?.data?.id || data?.data?.task_id, 'seedance.nz Topaz 任务提交', response);
  return { taskId, model: built.model, taskType: built.taskType, ...safeProviderTrace(response, data, { pollCount: 0 }) };
}

async function submitVosr2VideoTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('请先在 API 设置中填写“贞贞的平价AI小屋 API Key”');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const built = await buildVosr2VideoPayload(request, apiKey, options);
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/video/generations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(built.payload),
  }, options, 'seedance.nz Vosr2 视频超分任务提交');
  const data = await responseJson(response, 'seedance.nz Vosr2 视频超分任务提交');
  if (!response.ok) throw createUpstreamError(data, response);
  const taskId = requiredTaskId(
    data?.id || data?.task_id || data?.data?.id || data?.data?.task_id,
    'seedance.nz Vosr2 视频超分任务提交',
    response,
  );
  return { taskId, model: built.model, taskType: built.taskType, ...safeProviderTrace(response, data, { pollCount: 0 }) };
}

async function submitAnimateMotionTransferTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('请先在 API 设置中填写“贞贞的平价AI小屋 API Key”');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const built = await buildAnimateMotionTransferPayload(request, apiKey, options);
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/video/generations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(built.payload),
  }, options, 'seedance.nz Animate Motion Transfer 任务提交');
  const data = await responseJson(response, 'seedance.nz Animate Motion Transfer 任务提交');
  if (!response.ok) throw createUpstreamError(data, response);
  const taskId = requiredTaskId(
    data?.id || data?.task_id || data?.data?.id || data?.data?.task_id,
    'seedance.nz Animate Motion Transfer 任务提交',
    response,
  );
  return { taskId, model: built.model, taskType: built.taskType, ...safeProviderTrace(response, data, { pollCount: 0 }) };
}

function normalizeFlowMusicOperation(value) {
  const operation = String(value || 'flowmusic-generation').trim();
  if (!Object.prototype.hasOwnProperty.call(FLOWMUSIC_ACTION_SPECS, operation)) {
    throw new Error(`未知 Flow Music 操作：${operation}`);
  }
  return operation;
}

async function buildFlowMusicPayload(request, apiKey, options = {}) {
  const input = request && typeof request === 'object' ? request : {};
  const operation = normalizeFlowMusicOperation(input.operation);
  const spec = FLOWMUSIC_ACTION_SPECS[operation];
  const payload = { model: FLOWMUSIC_MODEL };

  if (spec.supportsLyria35) {
    const version = String(input.version || 'lyria-3.5').trim().toLowerCase();
    if (!FLOWMUSIC_VERSIONS.has(version)) {
      throw new Error(`${operation} 的 version 只支持 default 或 lyria-3.5`);
    }
    if (version !== 'default') payload.version = version;
  }

  for (const field of ['sound_prompt', 'lyrics', 'prompt', 'title', 'clip_id', 'instruction']) {
    if (!spec.allowedFields.includes(field)) continue;
    const value = String(input[field] ?? input[field.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase())] ?? '').trim();
    if (value) payload[field] = value;
  }

  if (operation === 'flowmusic-generation') {
    if (!payload.sound_prompt && !payload.lyrics) {
      throw new Error('Flow Music 的 sound_prompt 与 lyrics 不能同时为空');
    }
    payload.bpm = String(finiteSunoNumber(input.bpm ?? 120, 'bpm', { min: 1, integer: true }));
    const length = finiteSunoNumber(input.length ?? 60, 'length', { min: 1, integer: true });
    if (length > 240) throw new Error('Flow Music 参数 length 必须在 1-240 秒之间');
    payload.length = length;
    payload.seed = finiteSunoNumber(input.seed ?? 0, 'seed', { min: 0, integer: true });
  } else if (operation === 'flowmusic-lyrics') {
    if (String(payload.prompt || '').length > 3000) throw new Error('flowmusic-lyrics 的 prompt 最多 3000 字符');
  } else if (operation === 'flowmusic-upload-audio') {
    const source = String(input.audio_url || input.audioUrl || normalizeList(input.audioUrls)[0] || '').trim();
    if (source) {
      const normalizedSource = normalizeT8LocalMediaRef(source);
      payload.audio_url = /^https?:\/\//i.test(normalizedSource) && !isT8LocalMediaPath(normalizedSource)
        ? normalizedSource
        : await uploadMedia(normalizedSource, 'audio', apiKey, options);
    }
  } else if (operation === 'flowmusic-extend') {
    payload.extend_from_s = finiteSunoNumber(input.extend_from_s ?? input.extendFromSeconds ?? 0, 'extend_from_s', { min: 0 });
    payload.extend_s = finiteSunoNumber(input.extend_s ?? input.extendSeconds ?? 30, 'extend_s', { min: 1, integer: true });
    if (payload.extend_s > 164) throw new Error('Flow Music 参数 extend_s 必须在 1-164 秒之间');
    payload.seed = finiteSunoNumber(input.seed ?? 0, 'seed', { min: 0, integer: true });
  } else if (operation === 'flowmusic-replace') {
    payload.start_s = finiteSunoNumber(input.start_s ?? input.startSeconds ?? 0, 'start_s', { min: 0 });
    payload.end_s = finiteSunoNumber(input.end_s ?? input.endSeconds ?? 10, 'end_s', { min: 0 });
    if (payload.end_s <= payload.start_s) throw new Error('Flow Music 参数 end_s 必须大于 start_s');
    payload.seed = finiteSunoNumber(input.seed ?? 0, 'seed', { min: 0, integer: true });
  } else if (operation === 'flowmusic-cover') {
    const strength = Number(input.strength ?? 0.5);
    if (!Number.isFinite(strength) || strength < 0 || strength > 1) {
      throw new Error('Flow Music 参数 strength 必须在 0-1 之间');
    }
    payload.strength = strength;
    payload.seed = finiteSunoNumber(input.seed ?? 0, 'seed', { min: 0, integer: true });
  } else if (operation === 'flowmusic-download-audio') {
    const format = String(input.format || 'mp3').trim().toLowerCase();
    if (!FLOWMUSIC_FORMATS.has(format)) throw new Error(`Flow Music 不支持下载格式 ${format || '(空)'}`);
    payload.format = format;
  } else if (operation === 'flowmusic-video-clip') {
    const preset = String(input.preset || 'modern').trim().toLowerCase();
    if (!FLOWMUSIC_VIDEO_PRESETS.has(preset)) throw new Error(`Flow Music 不支持视频模板 ${preset || '(空)'}`);
    payload.preset = preset;
  }

  for (const field of spec.requiredFields) {
    if (!sunoRequiredValuePresent(payload[field])) throw new Error(`${operation} 缺少必填参数：${field}`);
  }
  return {
    operation,
    action: spec.action,
    resultFamily: spec.resultFamily,
    payload,
  };
}

function normalizeFlowMusicResponse(data, options = {}) {
  const rawData = data?.data;
  const taskData = Array.isArray(rawData)
    ? (rawData.find((item) => item && typeof item === 'object') || {})
    : rawData && typeof rawData === 'object' ? rawData : data;
  const resultData = taskData?.result !== undefined ? taskData.result : taskData;
  const rawStatus = String(taskData?.status || data?.status || '').trim().toLowerCase();
  const taskId = sunoTaskIdFromResponse(data);
  const status = normalizeStatus(rawStatus);
  const music = Array.isArray(resultData?.music) ? resultData.music : [];
  const clipIds = music.map((item) => String(item?.clip_id || '').trim()).filter(Boolean);
  return {
    taskId,
    status,
    progress: safeProgress(taskData?.progress ?? data?.progress),
    resultFamily: options.resultFamily || 'audio',
    artifacts: collectSunoArtifacts(resultData),
    music,
    clipIds,
    text: extractSunoText(resultData),
    failReason: status === 'failed' ? 'Flow Music 任务失败' : '',
  };
}

async function submitFlowMusicTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('请先在 API 设置中填写“贞贞的平价AI小屋 API Key”');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const built = await buildFlowMusicPayload(request, apiKey, options);
  const suffix = built.action ? `/${built.action}` : '';
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/music/generations${suffix}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(built.payload),
  }, options, `seedance.nz ${built.operation} 提交`);
  const data = await responseJson(response, `seedance.nz ${built.operation} 提交`);
  if (!response.ok) throw createUpstreamError(data, response);
  return {
    operation: built.operation,
    action: built.action,
    ...normalizeFlowMusicResponse(data, { resultFamily: built.resultFamily }),
    ...safeProviderTrace(response, data, { pollCount: 0 }),
  };
}

async function queryFlowMusicTask(taskId, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('缺少贞贞的平价AI小屋 API Key');
  const safeTaskId = requiredTaskId(taskId, 'Flow Music 任务查询');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/music/tasks/${encodeURIComponent(safeTaskId)}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  }, options, 'seedance.nz Flow Music 任务查询');
  const data = await responseJson(response, 'seedance.nz Flow Music 任务查询');
  if (!response.ok) throw createUpstreamError(data, response);
  return {
    ...normalizeFlowMusicResponse(data, { resultFamily: options.resultFamily }),
    taskId: safeTaskId,
    ...safeProviderTrace(response, data),
  };
}

function normalizeAudioBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value === 'boolean') return value;
  const normalized = String(value).trim().toLowerCase();
  if (normalized === 'true' || normalized === '1') return true;
  if (normalized === 'false' || normalized === '0') return false;
  return Boolean(value);
}

function normalizeBoundedNumber(value, fallback, min, max, label) {
  const parsed = value === undefined || value === null || value === '' ? fallback : Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    throw new Error(`${label}必须在 ${min}-${max} 之间`);
  }
  return parsed;
}

function validMinimaxCustomVoiceId(value) {
  const text = String(value || '').trim();
  return text.length >= 8
    && text.length <= 256
    && /^\p{L}[\p{L}\p{N}_-]*[\p{L}\p{N}]$/u.test(text);
}

function requireLyriaUrl(value) {
  let u;
  try { u = new URL(value); } catch {}
  const host = u?.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase();
  if (!host || u.protocol !== 'https:' || u.username || u.password ||
    (net.isIP(host) ? isPrivateAddress(host) : !host.includes('.') || /(?:^|\.)(?:local|internal|localhost|home\.arpa)$/.test(host))) {
    throw boundaryError('Lyria 4 requires a public HTTPS reference', 'LYRIA_URL', 400);
  }
  return value;
}

async function buildLyria4Payload(request, apiKey, options) {
  const spec = dec19.contract.lyria4;
  const prompt = typeof request.prompt === 'string' ? request.prompt.trim() : '';
  if (!prompt || [...prompt].length > spec.promptMaxLength) {
    throw boundaryError('Lyria 4 requires 1–5000 prompt characters', 'LYRIA_PROMPT', 400);
  }
  const refs = request.audioUrls ?? [];
  if (!Array.isArray(refs) || refs.length > 1 || refs.some(x => typeof x !== 'string' || !x.trim())
    || request.audioUrl || request.images?.length || request.videoUrls?.length) {
    throw boundaryError('Lyria 4 accepts at most one instrumental reference', 'LYRIA_REFERENCE', 400);
  }
  const payload = { model: spec.model, prompt };
  if (refs.length) {
    const source = normalizeT8LocalMediaRef(refs[0].trim());
    let url;
    if (/^https?:\/\//i.test(source)) {
      url = requireLyriaUrl(source);
    } else {
      const file = await mediaBuffer(source, 'audio', spec.maxBytes, options);
      const b = file.buffer;
      const wav = b.toString('ascii',0,4) === 'RIFF' && b.toString('ascii',8,12) === 'WAVE';
      const mp3 = b.toString('ascii',0,3) === 'ID3' || (b[0] === 255 && (b[1]&224) === 224 && (b[1]&24) !== 8 && (b[1]&6) === 2);
      if (!wav && !mp3) throw boundaryError('Lyria 4 requires MP3/WAV', 'LYRIA_FORMAT', 400);
      const mime = wav ? 'audio/wav' : 'audio/mpeg';
      const seconds = await probeSeedance25ReferenceDuration(b, {...file,mime}, 'audio', {
        ...options, requiredReferenceStream:true, lyriaReference:true,
      });
      if (seconds < spec.minSeconds || seconds > spec.maxSeconds) {
        throw boundaryError('Lyria 4 requires a 3–300 second reference', 'LYRIA_DURATION', 400);
      }
      const data = 'data:' + mime + ';base64,' + b.toString('base64');
      url = requireLyriaUrl(await uploadMedia(data, 'audio', apiKey, {
        ...options, maxBytes:spec.maxBytes, allowedMimes:[mime], cacheVariant:'lyria4-original',
      }));
    }
    payload.metadata = {audio_urls:[url]};
  }
  return {model:spec.model, payload};
}

async function buildAudioPayload(request, apiKey, options = {}) {
  if (comfyApps.audio.includes(request.model)) return buildComfyApp(request,apiKey,options);
  if (request.model === dec19.contract.tts.model) return { payload: dec19.buildTts(request), model: request.model };
  const model = String(request.model || SEED_AUDIO_MODEL).trim().toLowerCase();
  if (!SEEDANCE_NZ_AUDIO_MODELS.has(model)) throw new Error(`未知 seedance.nz 音频模型：${model}`);

  if (dec24.contract.tts.includes(model)) return {model,payload:dec24.buildSpeech({...request,model})};
  if (model === dec19.contract.lyria4.model) return buildLyria4Payload(request, apiKey, options);
  if (dec02.audioModels.includes(model)) {
    const built = dec02.buildAudio({ ...request, model }), { payload } = built;
    const spec = dec02.contract.audio;
    const video = built.videos[0];
    const videoOptions = { ...options, maxBytes: 200 * 1024 * 1024,
      allowedMimes: ['video/mp4', 'video/quicktime'], cacheVariant: 'seed-audio-15-video',
      validateBuffer: async (buffer, file) => {
        if (buffer.toString('ascii', 4, 8) !== 'ftyp') throw boundaryError('Seed Audio 1.5 requires MP4/MOV', 'SEED_AUDIO15_VIDEO', 400);
        if (spec.voiceOver.includes(model)) {
          const { width, height, duration } = await probeFashVsrInput(buffer, file, options);
          if (duration < 4 || duration > 360 || Math.min(width, height) < 480 || Math.min(width, height) > 1080) {
            throw boundaryError('Seed Audio 1.5 voice-over requires 4–360 s and 480p–1080p', 'SEED_AUDIO15_VIDEO_RANGE', 400);
          }
        }
      } };
    if (built.audios.length) {
      const split = model === spec.split;
      const audioOptions = split ? { ...options, maxBytes: 90 * 1024 * 1024,
        allowedMimes: SEEDANCE25_AUDIO_MIMES, cacheVariant: 'seed-audio-15-separation',
        validateBuffer: async (buffer, file) => {
          const duration = await probeSeedance25ReferenceDuration(buffer, file, 'audio', options);
          if (duration < 2 || duration > 360) throw boundaryError('Seed Audio 1.5 separation requires audio of 2–360 s', 'SEED_AUDIO15_AUDIO_RANGE', 400);
        } } : options;
      payload.metadata.audio_urls = [];
      for (const source of built.audios) payload.metadata.audio_urls.push(await uploadMedia(source, 'audio', apiKey, audioOptions));
    }
    if (video) payload.metadata.video_url = await uploadMedia(video, 'video', apiKey, videoOptions);
    if (built.images.length) payload.images = [await uploadMedia(built.images[0], 'image', apiKey, {
      ...options, allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
    })];
    return { payload, model, endpoint: built.endpoint };
  }

  if (model === SEED_TTS_3.model) {
    const invalid = (message) => Object.assign(new Error(message), { status: 400 });
    const readText = (value, name) => {
      if (value === undefined) return '';
      if (typeof value !== 'string') throw invalid(`Seed-TTS 3.0: ${name} must be text`);
      return value.trim();
    };
    const prompt = readText(request.prompt, 'prompt');
    const instructions = readText(request.instructions, 'instructions');
    const voice = readText(request.voice, 'voice');
    if (!prompt || [...prompt].length > SEED_TTS_3.promptMaxChars) {
      throw invalid(`Seed-TTS 3.0: prompt must contain 1–${SEED_TTS_3.promptMaxChars} characters`);
    }
    if ([...instructions].length > SEED_TTS_3.instructionsMaxChars) {
      throw invalid(`Seed-TTS 3.0: instructions must contain at most ${SEED_TTS_3.instructionsMaxChars} characters`);
    }
    if ([request.audioUrl, request.audioUrls, request.images, request.videoUrls].some(value => Array.isArray(value) ? value.length > 0 : Boolean(value))) {
      throw invalid('Seed-TTS 3.0 does not accept reference media');
    }
    if (request.outputFormat !== undefined && request.outputFormat !== SEED_TTS_3.format) {
      throw invalid('Seed-TTS 3.0 only supports WAV output');
    }
    const { speed } = request;
    if (speed !== undefined && (typeof speed !== 'number' || !Number.isFinite(speed) || speed < SEED_TTS_3.speed.min || speed > SEED_TTS_3.speed.max)) {
      throw invalid(`Seed-TTS 3.0: speed must be ${SEED_TTS_3.speed.min}–${SEED_TTS_3.speed.max}`);
    }
    return { model, payload: { model, prompt, metadata: {
      format: SEED_TTS_3.format,
      ...(voice ? { voice } : {}),
      ...(instructions ? { instructions } : {}),
      ...(speed !== undefined ? { speed } : {}),
    } } };
  }

  if (isDoubaoVoiceModel(model)) {
    const built = buildDoubaoVoicePayload({ ...request, model });
    if (built.clone) {
      built.payload.metadata.audio_url = await uploadMedia(built.source, 'audio', apiKey, {
        ...options,
        maxBytes: NB_DOUBAO.audio.sampleMaxBytes,
        sourceMaxBytes: 50 * 1024 * 1024,
        normalizeAudioWav: true,
        cacheVariant: 'doubao-voice-wav-24k-mono',
      });
    }
    return { payload: built.payload, model };
  }

  if (NOV21_CONTRACT.gemini.models.includes(model)) return {payload:(await nov21Api()).audio({...request,model}),model};
  if (NOV19_AUDIO_MODELS.has(model)) {
    const api=await nov19Api(),payload=api.audio({...request,model}),prepared=[];
    for(const source of payload.metadata.audio_urls || []){
      const file=await mediaBuffer(source,'audio',NOV19_CONTRACT.audio.maxReferenceBytes,options),b=file.buffer;
      const wav=b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WAVE',ogg=b.subarray(0,4).toString()==='OggS',mp3=b.subarray(0,3).toString()==='ID3'||b[0]===255&&(b[1]&224)===224&&(b[1]&24)!==8&&(b[1]&6)===2;
      if(!wav&&!ogg&&!mp3)throw Object.assign(new Error('Qwen Next references require WAV/MP3/OGG'),{status:400});
      const duration=await probeSeedance25ReferenceDuration(b,file,'audio',options);if(duration>30)throw Object.assign(new Error('Qwen Next reference exceeds 30 seconds'),{status:400});
      await transcodeReferenceAudio(b,{...options,normalizeAudioWav:true,maxBytes:100*1024*1024});
      prepared.push({buffer:b,mime:wav?'audio/wav':ogg?'audio/ogg':'audio/mpeg'});
    }
    if(prepared.length){payload.metadata.audio_urls=[];for(const file of prepared)payload.metadata.audio_urls.push(await uploadMedia('data:'+file.mime+';base64,'+file.buffer.toString('base64'),'audio',apiKey,{...options,maxBytes:NOV19_CONTRACT.audio.maxReferenceBytes,allowedMimes:[file.mime],cacheVariant:'qwen31-original'}));}
    return {payload,model};
  }
  if (QWEN3_TTS_MODELS.has(model)) {
    const prompt = String(request.prompt || '').trim();
    const voice = String(request.voice || '').trim();
    const languageType = String(request.languageType || request.language_type || 'Chinese').trim();
    if (!prompt) throw new Error(`${model} 必须填写合成文本`);
    if (!voice) throw new Error(`${model} 必须填写音色 ID`);
    if (!QWEN3_TTS_LANGUAGE_TYPES.has(languageType)) throw new Error(`${model} 不支持语言 ${languageType || '(空)'}`);
    const metadata = { voice, language_type: languageType };
    const instructions = String(request.instructions || '').trim();
    if (model === QWEN3_TTS_INSTRUCT_FLASH_MODEL && instructions) {
      metadata.instructions = instructions;
      metadata.optimize_instructions = normalizeAudioBoolean(
        request.optimizeInstructions ?? request.optimize_instructions,
        true,
      );
    }
    return { payload: { model, prompt, metadata }, model };
  }

  if (MINIMAX_AUDIO_MODELS.has(model)) {
    const prompt = String(request.prompt || '').trim();
    if (!prompt) throw new Error(`${model} 必须填写提示词或朗读文本`);
    let metadata;
    if (model === MINIMAX_MUSIC_MODEL) {
      const isInstrumental = normalizeAudioBoolean(request.isInstrumental ?? request.is_instrumental, true);
      const lyricsOptimizer = normalizeAudioBoolean(request.lyricsOptimizer ?? request.lyrics_optimizer, false);
      const outputFormat = String(request.outputFormat || request.output_format || 'mp3').trim().toLowerCase();
      const sampleRate = String(request.sampleRate || request.sample_rate || '32000').trim();
      const bitrate = String(request.bitrate || '128000').trim();
      if (!MINIMAX_AUDIO_FORMATS.has(outputFormat)) throw new Error(`${model} 不支持格式 ${outputFormat}`);
      if (!MINIMAX_SAMPLE_RATES.has(sampleRate)) throw new Error(`${model} 不支持采样率 ${sampleRate}`);
      if (!MINIMAX_BITRATES.has(bitrate)) throw new Error(`${model} 不支持码率 ${bitrate}`);
      const lyrics = String(request.lyrics || '').trim();
      if (!isInstrumental && !lyrics && !lyricsOptimizer) {
        throw new Error(`${model} 非纯音乐模式必须填写歌词或启用歌词生成`);
      }
      metadata = {
        is_instrumental: isInstrumental,
        lyrics_optimizer: lyricsOptimizer,
        format: outputFormat,
        sample_rate: sampleRate,
        bitrate,
      };
      if (!isInstrumental && lyrics) metadata.lyrics = lyrics;
    } else if (MINIMAX_SPEECH_MODELS.has(model)) {
      const voiceId = String(request.voiceId || request.voice_id || '').trim();
      if (!voiceId) throw new Error(`${model} 必须填写 voice_id`);
      const languageBoost = String(request.languageBoost || request.language_boost || 'auto').trim();
      const outputFormat = String(request.outputFormat || request.output_format || 'mp3').trim().toLowerCase();
      const sampleRate = String(request.sampleRate || request.sample_rate || '32000').trim();
      const bitrate = String(request.bitrate || '128000').trim();
      if (!MINIMAX_LANGUAGE_BOOSTS.has(languageBoost)) throw new Error(`${model} 不支持语言增强 ${languageBoost}`);
      if (!MINIMAX_AUDIO_FORMATS.has(outputFormat)) throw new Error(`${model} 不支持格式 ${outputFormat}`);
      if (!MINIMAX_SAMPLE_RATES.has(sampleRate)) throw new Error(`${model} 不支持采样率 ${sampleRate}`);
      if (!MINIMAX_BITRATES.has(bitrate)) throw new Error(`${model} 不支持码率 ${bitrate}`);
      metadata = {
        voice_id: voiceId,
        speed: normalizeBoundedNumber(request.speed, 1, 0.5, 2, `${model} 语速`),
        vol: normalizeBoundedNumber(request.volume ?? request.vol, 1, 0.000001, 10, `${model} 音量`),
        pitch: normalizeBoundedInteger(request.pitch, `${model} 音高`, -12, 12, 0),
        language_boost: languageBoost,
        format: outputFormat,
        sample_rate: sampleRate,
        bitrate,
        channel: normalizeBoundedInteger(request.channel, `${model} 声道`, 1, 2, 1),
      };
    } else {
      const audioSources = normalizeList(request.audioUrls || request.audios || request.referenceAudios);
      if (audioSources.length !== 1) throw new Error(`${model} 必须且只能提供 1 段 10 秒至 5 分钟的参考音频`);
      const customVoiceId = String(request.customVoiceId || request.custom_voice_id || '').trim();
      if (!validMinimaxCustomVoiceId(customVoiceId)) {
        throw new Error(`${model} custom_voice_id 必须为 8-256 位字母/数字/-/_，以字母开头且不能以 -/_ 结尾`);
      }
      const cloneTargetModel = String(
        request.cloneTargetModel || request.clone_target_model || MINIMAX_SPEECH_HD_MODEL,
      ).trim().toLowerCase();
      if (!MINIMAX_SPEECH_MODELS.has(cloneTargetModel)) throw new Error(`${model} 不支持目标语音模型 ${cloneTargetModel}`);
      metadata = {
        audio_url: await uploadMedia(audioSources[0], 'audio', apiKey, options),
        custom_voice_id: customVoiceId,
        model: cloneTargetModel,
        need_noise_reduction: normalizeAudioBoolean(request.needNoiseReduction ?? request.need_noise_reduction, false),
        need_volume_normalization: normalizeAudioBoolean(
          request.needVolumeNormalization ?? request.need_volume_normalization,
          false,
        ),
      };
    }
    return { payload: { model, prompt, metadata }, model };
  }

  if (MUREKA_BGM_MODELS.has(model)) {
    const prompt = String(request.prompt || '').trim();
    const instrumentalId = String(request.instrumentalId || request.instrumental_id || '').trim();
    if (Boolean(prompt) === Boolean(instrumentalId)) {
      throw new Error(`${model} 的 prompt 与 instrumental_id 必须且只能填写一个`);
    }
    const metadata = {
      n: normalizePositiveInteger(request.n, 1, 1, 3, `${model} 生成数量 n `),
      stream: false,
    };
    const payload = { model, metadata };
    if (prompt) payload.prompt = prompt;
    else metadata.instrumental_id = instrumentalId;
    return { payload, model };
  }

  const prompt = String(request.prompt || '').trim();
  if (prompt.length < 5 || prompt.length > 2048) {
    throw new Error('Seed Audio 提示词长度必须为 5-2048 字符');
  }

  const speaker = String(request.speaker || '').trim();
  const imageSources = normalizeList(request.images || request.refImages).slice(0, 1);
  const audioSources = normalizeList(request.audioUrls || request.audios || request.referenceAudios);
  if (audioSources.length > 3) throw new Error('Seed Audio 最多支持 3 段参考音频');
  const referenceModes = [!!speaker, imageSources.length > 0, audioSources.length > 0].filter(Boolean).length;
  if (referenceModes > 1) throw new Error('Seed Audio 的音色 ID、参考图和参考音频只能选择一种');

  const outputFormat = String(request.outputFormat || request.output_format || 'wav').trim().toLowerCase();
  if (!SEED_AUDIO_FORMATS.has(outputFormat)) throw new Error('Seed Audio 输出格式只支持 wav/mp3/pcm/ogg_opus');
  const sampleRate = String(request.sampleRate || request.sample_rate || '24000').trim();
  if (!SEED_AUDIO_SAMPLE_RATES.has(sampleRate)) throw new Error('Seed Audio 不支持该采样率');
  const metadata = {
    format: outputFormat,
    sample_rate: sampleRate,
    speech_rate: normalizeBoundedInteger(request.speechRate ?? request.speech_rate, 'Seed Audio 语速', -50, 100),
    loudness_rate: normalizeBoundedInteger(request.loudnessRate ?? request.loudness_rate, 'Seed Audio 音量', -50, 100),
    pitch_rate: normalizeBoundedInteger(request.pitchRate ?? request.pitch_rate, 'Seed Audio 音高', -12, 12),
  };
  if (speaker) metadata.speaker = speaker;

  const payload = { model, prompt, metadata };
  if (imageSources.length) {
    payload.images = [await uploadMedia(imageSources[0], 'image', apiKey, {
      ...options,
      allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
    })];
  }
  if (audioSources.length) {
    metadata.audio_urls = [];
    for (const source of audioSources) {
      metadata.audio_urls.push(await uploadMedia(source, 'audio', apiKey, options));
    }
  }
  return { payload, model };
}

async function qwen4Speech(request,apiKey,options={}) {
  const model='qwen-audio-4-tts', input=typeof request.input==='string' ? request.input.trim() : '';
  const speed=request.speed ?? 1, response_format=request.response_format ?? 'wav';
  if (!apiKey || request.model!==model || !input || [...input].length>2000 || !Number.isFinite(speed) || speed<=0 ||
      !['wav','mp3'].includes(response_format) || request.audioUrls?.length || request.videoUrls?.length)
    throw boundaryError('Qwen 4: 1–2000 characters, positive speed, WAV/MP3','QWEN4_SETTINGS',400);
  const label='Qwen 4 TTS';
  const response=await fetchProviderResponse(getFetchImpl(options),cleanBaseUrl(options.baseUrl)+'/v1/audio/speech',{
    method:'POST',redirect:'error',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},
    body:JSON.stringify({model,input,speed,response_format}),
  },options,label);
  if (!response.ok) throw createUpstreamError(await responseJson(response,label),response);
  const buffer=await readBoundedResponse(response,label,50*1024*1024);
  const wav=buffer.toString('ascii',0,4)==='RIFF' && buffer.toString('ascii',8,12)==='WAVE';
  const mp3=buffer.toString('ascii',0,3)==='ID3' || buffer[0]===255 && (buffer[1]&224)===224;
  if (buffer.length<44 || !(response_format==='wav'?wav:mp3)) throw invalidResponseError(label,response);
  // This endpoint streams PCM16 with sentinel RIFF lengths. Correct only that
  // exact header after the entire bounded response has arrived, never the samples.
  if (wav && buffer.readUInt32LE(4)===0x7fffffbf && buffer.readUInt32LE(40)===0x7fffff9b &&
      buffer.toString('ascii',12,16)==='fmt ' && buffer.readUInt32LE(16)===16 &&
      buffer.readUInt16LE(20)===1 && buffer.readUInt16LE(34)===16 && buffer.toString('ascii',36,40)==='data') {
    if (!buffer.readUInt16LE(32) || (buffer.length-44)%buffer.readUInt16LE(32)) throw invalidResponseError(label,response);
    buffer.writeUInt32LE(buffer.length-8,4);
    buffer.writeUInt32LE(buffer.length-44,40);
  }
  if (wav && (buffer.length===44 || buffer.readUInt32LE(4)+8!==buffer.length)) throw invalidResponseError(label,response);
  return {buffer,model,format:response_format,...safeProviderTrace(response,{})};
}

async function submitAudioTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('请先在 API 设置中填写“贞贞的平价AI小屋 API Key”');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const built = await buildAudioPayload(request, apiKey, options);
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/${built.endpoint || 'audio'}/generations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(built.payload),
  }, options, 'seedance.nz Seed Audio 任务提交');
  const data = await responseJson(response, 'seedance.nz Seed Audio 任务提交');
  if (!response.ok) throw createUpstreamError(data, response);
  const taskId = requiredTaskId(data?.task_id || data?.id || data?.data?.task_id || data?.data?.id, 'seedance.nz Seed Audio 任务提交', response);
  return { taskId, model: built.model,
    ...((built.model === NB_DOUBAO.audio.iclModel || NOV19_AUDIO_MODELS.has(built.model) || dec02.audioModels.includes(built.model)) ? {
      channels: built.payload.metadata.channels || '1',
      outputFormat: built.payload.metadata.format,
      sampleRate: dec02.audioModels.includes(built.model) ? String(built.payload.metadata.sample_rate ?? 44100) : built.payload.metadata.sample_rate,
    } : {}), ...safeProviderTrace(response, data, { pollCount: 0 }) };
}

async function queryAudioTask(taskId, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('缺少贞贞的平价AI小屋 API Key');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const isDub = options.model === dec02.contract.audio.dub;
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/${isDub ? 'video' : 'audio'}/generations/${encodeURIComponent(taskId)}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  }, options, 'seedance.nz Seed Audio 任务查询');
  const data = await responseJson(response, 'seedance.nz Seed Audio 任务查询');
  if (!response.ok) throw createUpstreamError(data, response);
  const record = data?.data && typeof data.data === 'object' ? data.data : data;
  const status = normalizeImageTaskStatus(record?.status || data?.status);
  const nested = record?.data && typeof record.data === 'object' ? record.data : {};
  const content = nested?.content && typeof nested.content === 'object' ? nested.content : record.content || {};
  const isSplit = options.model === dec02.contract.audio.split;
  const stems = status === 'succeeded' && isSplit && Array.isArray(content.stems)
    ? content.stems.filter(stem => typeof stem?.audio_url === 'string' && stem.audio_url.trim()) : [];
  const audioUrls = [];
  if (status === 'succeeded' && Array.isArray(content?.audio_urls)) {
    for (const value of content.audio_urls) {
      const url = String(value || '').trim();
      if (url) audioUrls.push(url);
    }
  }
  for (const stem of stems) if (!audioUrls.includes(stem.audio_url.trim())) audioUrls.push(stem.audio_url.trim());
  if (status === 'succeeded' && audioUrls.length === 0 && !isDub) {
    const primary = String(
      record?.result_url
      || record?.resultUrl
      || content?.audio_url
      || content?.audioUrl
      || content?.url
      || '',
    ).trim();
    if (primary) audioUrls.push(primary);
  }
  const audioModel = String(record?.model || data?.model || options.model || '');
  if ([...comfyApps.audio,...dec24.contract.tts].includes(options.model) && [record?.model,nested?.model].some(value=>value && value !== options.model)) {
    throw boundaryError('Speech model mismatch','SPEECH_MODEL_MISMATCH',502);
  }
  const resultText = status === 'succeeded'
    ? String(isDoubaoVoiceModel(audioModel) ? record?.result_text || '' : (
      content?.voice_id
      || content?.custom_voice_id
      || content?.result_text
      || content?.text
      || nested?.voice_id
      || nested?.custom_voice_id
      || nested?.result_text
      || nested?.text
      || record?.voice_id
      || record?.custom_voice_id
      || record?.result_text
      || record?.text
      || ''
    )).trim()
    : '';
  const musicUnavailable = options.model === 'comfyui-yue2-v2'
    && [record, nested, data].some(item => item?.error?.code === 'provider_unavailable');
  const failReason = status === 'failed'
    ? String(
      (musicUnavailable && 'provider_unavailable')
      || record?.fail_reason
      || record?.failReason
      || (options.model === 'comfyui-yue2-v2' && record?.error?.message)
      || nested?.error?.message
      || nested?.message
      || data?.message
      || '音频任务失败',
    ).trim() || '音频任务失败'
    : null;
  return {
    status: isDoubaoVoiceModel(audioModel) && status === 'succeeded' && (!audioUrls.length || (audioModel === NB_DOUBAO.audio.cloneModel && !resultText)) ? 'failed' : status,
    progress: safeProgress(record?.progress ?? data?.progress),
    audioUrl: audioUrls[0] || null,
    audioUrls,
    ...(isDub ? { videoUrl: status === 'succeeded' ? String(record.result_url || record.resultUrl || content.video_url || '').trim() : '' } : {}),
    ...(isSplit ? { audioTitles: audioUrls.map(url => {
      const stem = stems.find(entry => entry.audio_url.trim() === url);
      return String(stem?.label || stem?.role || '').slice(0, 100);
    }) } : {}),
    ...(dec02.audioModels.includes(options.model) && options.outputFormat === 'pcm' ? {
      pcmSampleRate: dec02.contract.audio.sampleRates.includes(Number(options.sampleRate)) ? Number(options.sampleRate) : 44100,
      pcmChannels: 1,
    } : {}),
    resultText,
    ...(NOV19_AUDIO_MODELS.has(audioModel) && options.outputFormat === 'pcm' ? {
      pcmSampleRate: (await nov19Api()).audioProfile(audioModel).rates.includes(String(options.sampleRate)) ? Number(options.sampleRate) : audioModel.endsWith('-next') ? 48000 : 22050,
      pcmChannels: audioModel.endsWith('-next') && String(options.channels)==='2' ? 2 : 1,
    } : {}),
    ...(audioModel === NB_DOUBAO.audio.iclModel && options.outputFormat === 'pcm' ? {
      pcmSampleRate: NB_DOUBAO.audio.iclFields.sample_rate.options.includes(String(options.sampleRate)) ? Number(options.sampleRate) : 24000,
    } : {}),
    failReason: isDoubaoVoiceModel(audioModel) && status === 'succeeded' && (!audioUrls.length || (audioModel === NB_DOUBAO.audio.cloneModel && !resultText)) ? 'Doubao 原任务缺少完整音频或权威音色 ID；原任务不会重新提交' : failReason,
    ...safeProviderTrace(response, data),
  };
}

function whisperExtension(file = {}) {
  const nameExtension = path.extname(String(file.fileName || '')).toLowerCase();
  if (WHISPER_FILE_EXTENSIONS.has(nameExtension)) return nameExtension;
  const mime = String(file.mime || '').split(';')[0].trim().toLowerCase();
  const mimeExtensions = {
    'audio/mpeg': '.mp3',
    'audio/wav': '.wav',
    'audio/x-wav': '.wav',
    'audio/flac': '.flac',
    'audio/mp4': '.m4a',
    'video/mp4': '.mp4',
    'audio/ogg': '.ogg',
    'audio/opus': '.opus',
    'audio/aac': '.aac',
    'audio/aiff': '.aiff',
    'audio/x-aiff': '.aiff',
  };
  return mimeExtensions[mime] || '';
}

function normalizeWhisperSegments(payload, includeSpeaker = false) {
  if (!payload || typeof payload !== 'object') return [];
  const candidates = [
    payload.segments,
    payload.data?.segments,
    payload.result?.segments,
    payload.data?.result?.segments,
  ];
  const source = candidates.find((candidate) => Array.isArray(candidate));
  if (!source) return [];

  const normalized = [];
  let totalTextLength = 0;
  for (const raw of source.slice(0, WHISPER_MAX_SEGMENTS)) {
    if (!raw || typeof raw !== 'object') continue;
    const start = Number(raw.start);
    const end = Number(raw.end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end < start) continue;
    const text = String(raw.text || '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const remaining = WHISPER_MAX_SEGMENT_TEXT_TOTAL - totalTextLength;
    if (remaining <= 0) break;
    const boundedText = text.slice(0, Math.min(WHISPER_MAX_SEGMENT_TEXT_LENGTH, remaining));
    normalized.push({
      start: Math.round(start * 1000) / 1000,
      end: Math.round(end * 1000) / 1000,
      text: boundedText,
      ...(includeSpeaker && raw.speaker != null ? { speaker: String(raw.speaker).slice(0, 80) } : {}),
    });
    totalTextLength += boundedText.length;
  }
  return normalized;
}

async function transcribeAudio(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('请先在 API 设置中填写“贞贞的平价AI小屋 API Key”');
  const source = String(request.audioUrl || request.audio || request.source || '').trim();
  if (!source) throw new Error('Whisper 必须连接或上传 1 个音频/视频素材');
  const model = String(request.model || WHISPER_MODEL).trim().toLowerCase();
  const mai = model === dec06.contract.transcribe;
  const step = model === dec19.contract.asr || model === 'qwen-audio-4-asr';
  const speech = dec24.contract.asr.includes(model);
  if (model !== WHISPER_MODEL && !mai && !step && !speech) throw new Error(`Unknown transcription model: ${model}`);
  const responseFormat = String(request.response_format || request.responseFormat || 'json').trim().toLowerCase();
  if (!WHISPER_RESPONSE_FORMATS.has(responseFormat)) {
    throw new Error('Whisper response_format 只支持 json、verbose_json、srt、text 或 vtt');
  }
  if (step && responseFormat !== 'json') throw boundaryError('ASR only supports JSON', 'STEP_ASR_FORMAT', 400);
  if (speech && (!['json','verbose_json'].includes(responseFormat) || request.diarize || request.timestamp_granularities
    || (request.language && !/^[a-zA-Z-]{2,16}$/.test(request.language)))) throw boundaryError('Invalid speech transcription settings','ASR_SETTINGS',400);
  const maiSettings = mai ? dec06.transcriptionOptions(request, responseFormat) : null;

  const file = await mediaBuffer(source, 'audio', 50 * 1024 * 1024, options);
  const webm = speech && ['audio/webm','video/webm'].includes(file.mime);
  const extension = webm ? '.webm' : whisperExtension(file);
  if (speech && (!webm && String(file.mime).startsWith('video/') || model === dec24.contract.asr[0] &&
      !['.wav','.mp3','.m4a','.flac','.ogg','.webm'].includes(extension))) throw boundaryError('Expected audio file','ASR_MEDIA',400);
  if (step && String(file.mime || '').startsWith('video/')) throw boundaryError('ASR requires audio', 'STEP_ASR_MEDIA', 400);
  if (!extension) {
    throw new Error('Whisper 不支持该文件格式；仅支持 mp3、wav、flac、m4a、mp4、ogg、opus、aac、aiff，不支持 webm');
  }
  const baseName = path.basename(String(file.fileName || 'whisper-input'), path.extname(String(file.fileName || '')));
  const fileName = `${baseName || 'whisper-input'}${extension}`;
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const form = new FormData();
  form.append('file', new Blob([file.buffer], { type: file.mime || defaultMime('audio') }), fileName);
  form.append('model', model);
  form.append('response_format', responseFormat);
  if (speech && request.language) form.append('language',request.language);
  if (maiSettings) {
    if (maiSettings.language) form.append('language', maiSettings.language);
    for (const value of maiSettings.timestamps) form.append('timestamp_granularities[]', value);
    if (maiSettings.diarize) form.append('diarize', 'true');
  }
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/audio/transcriptions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  }, options, 'seedance.nz Whisper 转写');
  const contentType = String(response.headers.get('content-type') || '').toLowerCase();
  let data;
  if (contentType.includes('application/json')) {
    data = await responseJson(response, 'seedance.nz Whisper 转写');
  } else {
    data = await response.text();
  }
  if (!response.ok) throw createUpstreamError(data, response);
  const text = typeof data === 'string'
    ? data
    : String(data?.text || data?.data?.text || data?.result?.text || (mai && data?.data?.result?.text) || '').trim();
  if (!text) throw new Error('Whisper 转写完成但未返回文本');
  const segments = responseFormat === 'verbose_json' ? normalizeWhisperSegments(data, mai) : [];
  const raw = data?.data?.result || data?.result || data?.data || data;
  const wordItems = Array.isArray(raw?.words) ? raw.words : [];
  if (!wordItems.length && mai && Array.isArray(raw?.segments)) {
    for (const segment of raw.segments.slice(0, WHISPER_MAX_SEGMENTS)) {
      for (const word of (Array.isArray(segment?.words) ? segment.words : [])) {
        if (wordItems.length >= 10000) break;
        if (word && typeof word === 'object') wordItems.push({ ...word, speaker: word.speaker ?? segment.speaker });
      }
      if (wordItems.length >= 10000) break;
    }
  }
  const words = (mai || speech) && responseFormat === 'verbose_json' ? wordItems.slice(0, 10000).flatMap(item => {
    const start = Number(item?.start), end = Number(item?.end), word = String(item?.word ?? item?.text ?? '').trim().slice(0, 240);
    return word && Number.isFinite(start) && Number.isFinite(end) && start >= 0 && end >= start
      ? [{ start, end, word, ...(item.speaker != null ? { speaker: String(item.speaker).slice(0, 80) } : {}) }] : [];
  }) : [];
  return {
    text,
    model,
    responseFormat,
    segments,
    ...((mai || speech) && responseFormat === 'verbose_json' ? { words, language: typeof raw?.language === 'string' ? raw.language.slice(0, 80) : undefined,
      duration: Number.isFinite(raw?.duration) ? raw.duration : undefined } : {}),
    ...safeProviderTrace(response, typeof data === 'object' ? data : {}),
  };
}

async function buildG26Krea3dPayload(built, apiKey, options = {}) {
  const { sources, maxReferenceBytes, ...result } = built;
  const prepared = [];
  for (const source of sources) {
    const file = await mediaBuffer(source, 'image', 50 * 1024 * 1024, options);
    const buffer = await sharp(file.buffer, { failOn: 'error' }).png().toBuffer();
    ensureSize(buffer, 'image', maxReferenceBytes);
    prepared.push(buffer);
  }
  if (prepared.length) {
    result.payload.images = [];
    for (const buffer of prepared) result.payload.images.push(await uploadMedia(`data:image/png;base64,${buffer.toString('base64')}`, 'image', apiKey,
      { ...options, maxBytes: maxReferenceBytes, allowedMimes: ['image/png'], cacheVariant: 'g26-krea-3d-png' }));
  }
  return result;
}

async function buildPreviewMuseFluxPayload(request, apiKey, options = {}) {
  const { sources, ...built } = previewMuseFlux.buildPreviewMuseFluxPayload(request);
  if (built.model === dec06.dec18.muse.image) {
    const images = await uploadMuse2Images(sources, apiKey, options);
    if (images.length) built.payload.images = images;
    return built;
  }
  const { contract } = previewMuseFlux;
  const muse = [contract.muse.imageModel, contract.muse.videoModel].includes(built.model);
  const maxBytes = contract.flux.models.includes(built.model) ? contract.flux.maxReferenceBytes : muse ? contract.muse.maxReferenceBytes : 50 * 1024 * 1024;
  const prepared = [];
  // Validate every encoded reference before the first upload. Ordered duplicate slots remain intact.
  for (const source of sources) {
    const file = await mediaBuffer(source, 'image', 50 * 1024 * 1024, options);
    const buffer = await sharp(file.buffer, { failOn: 'error' }).png().toBuffer();
    ensureSize(buffer, 'image', maxBytes);
    prepared.push(buffer);
  }
  if (muse && prepared.reduce((sum, buffer) => sum + buffer.length, 0) > contract.muse.maxReferenceBytes) {
    throw new Error('Muse reference images must total at most 11 MiB');
  }
  if (prepared.length) {
    built.payload.images = [];
    for (const buffer of prepared) built.payload.images.push(await uploadMedia(`data:image/png;base64,${buffer.toString('base64')}`, 'image', apiKey,
      { ...options, maxBytes, allowedMimes: ['image/png'], cacheVariant: 'preview-muse-flux-png' }));
  }
  return built;
}

async function uploadMuse2Images(sources, apiKey, options) {
  const max = dec06.dec18.muse.maxImageBytes;
  const prepared = [];
  let total = 0;
  for (const source of sources) {
    const file = await mediaBuffer(source, 'image', max, options);
    total += file.buffer.length;
    if (total > max) throw boundaryError('Muse 2 original reference images must total at most 11 MiB', 'MUSE2_IMAGE_TOTAL', 400);
    const image = sharp(file.buffer, { limitInputPixels: 64_000_000, failOn: 'error' });
    const { format } = await image.metadata();
    if (!['png', 'jpeg', 'webp'].includes(format)) throw boundaryError('Muse 2 local references must be PNG, JPEG or WebP', 'MUSE2_IMAGE_FORMAT', 400);
    await image.stats();
    prepared.push({ mime: `image/${format}`, buffer: file.buffer });
  }
  const urls = [];
  for (const { mime, buffer } of prepared) urls.push(await uploadMedia(`data:${mime};base64,${buffer.toString('base64')}`, 'image', apiKey, {
    ...options, maxBytes: max, cacheVariant: 'muse2-original',
  }));
  return urls;
}

async function buildH3TurboPayload(request, apiKey, options = {}) {
  const api = await h3TurboApi(), payload = api.build(request), spec = api.profile(request.model), video = api.videoModels.includes(spec.model);
  const preparedImages = [], preparedAudios = [], preparedVideos = [];
  // Read and validate all references before the first upload. Preserve order and repeated slots.
  for (const source of request.images || []) {
    const file = await mediaBuffer(source, 'image', video ? spec.imageBytes : undefined, options);
    const info = await sharp(file.buffer).metadata();
    if (!['png','jpeg','webp'].includes(info.format)) throw Object.assign(new Error('H3/Turbo requires PNG/JPEG/WebP'), {status:400});
    await sharp(file.buffer).stats();
    preparedImages.push({buffer:file.buffer,mime:info.format === 'jpeg' ? 'image/jpeg' : 'image/'+info.format});
  }
  if (video && preparedImages.reduce((sum,file)=>sum+file.buffer.length,0)>spec.imagesBytes) throw Object.assign(new Error('H3 image references exceed combined size limit'),{status:400});
  let audioSeconds = 0;
  for (const source of request.audios || []) {
    const file = await mediaBuffer(source,'audio',spec.audioBytes,options), buffer = file.buffer;
    const wav = buffer.subarray(0,4).toString()==='RIFF' && buffer.subarray(8,12).toString()==='WAVE';
    const mp3 = buffer.subarray(0,3).toString()==='ID3' || buffer[0]===255 && (buffer[1]&224)===224;
    const extra = spec.maxAudioSeconds && (buffer.subarray(0,4).toString()==='fLaC' ? 'audio/flac'
      : buffer.subarray(4,8).toString()==='ftyp' ? 'audio/mp4' : null);
    if (spec.maxAudioSeconds) {
      audioSeconds += await probeSeedance25ReferenceDuration(buffer,file,'audio',{...options,requiredReferenceStream:true,audioOnly:true});
      if (audioSeconds > spec.maxAudioSeconds) throw boundaryError('Tudou: 15s total audio limit','TUDOU_DURATION',400);
    }
    if (!wav && !mp3 && !extra) throw Object.assign(new Error('H3 unsupported audio format'),{status:400});
    // Decode locally; do not upload a corrupt header or rename an unsupported container.
    await transcodeReferenceAudio(buffer,{...options,normalizeAudioWav:true,maxBytes:100*1024*1024});
    if(spec.audioCoversDuration && await probeSeedance25ReferenceDuration(buffer,file,'audio',options)>Number(payload.seconds)+0.05)throw Object.assign(new Error('H3 digital-human duration must cover the driving audio'),{status:400});
    preparedAudios.push({buffer,mime:extra || (wav?'audio/wav':'audio/mpeg')});
  }
  if (video && !spec.audioPerFile && preparedAudios.reduce((sum,file)=>sum+file.buffer.length,0)>spec.audioBytes) throw Object.assign(new Error('H3 audio references exceed 10 MiB'),{status:400});
  for (const source of request.videos || []) {
    const file = await mediaBuffer(source, 'video', spec.videoBytes, options);
    if (file.buffer.subarray(4,8).toString() !== 'ftyp') throw Object.assign(new Error('H3 video requires MP4'),{status:400});
    const sourceDuration = await probeSeedance25ReferenceDuration(file.buffer,file,'video',{...options,requireAudioTrack:request.model === H3_TURBO_CONTRACT.charswap.model});
    if (spec.noPrompt && sourceDuration < Number(payload.seconds)) throw boundaryError('快速换角时长不得超过源视频', 'H3_FAST_SOURCE_TOO_SHORT', 400);
    preparedVideos.push({buffer:file.buffer,mime:'video/mp4'});
  }
  if (preparedVideos.reduce((sum,file)=>sum+file.buffer.length,0) > (spec.videoBytes || 0)) throw Object.assign(new Error('H3 video references exceed 50 MiB'),{status:400});
  const upload = async (file,kind) => uploadMedia('data:'+file.mime+';base64,'+file.buffer.toString('base64'),kind,apiKey,{...options,cacheVariant:'h3-turbo-original',...(video?{maxBytes:kind==='image'?spec.imageBytes:kind==='audio'?spec.audioBytes:spec.videoBytes}:{}),allowedMimes:[file.mime]});
  if (preparedImages.length) { payload.images=[]; for (const file of preparedImages) payload.images.push(await upload(file,'image')); }
  if (preparedAudios.length) { payload.metadata.audio_urls=[]; for (const file of preparedAudios) payload.metadata.audio_urls.push(await upload(file,'audio')); }
  if (preparedVideos.length) { payload.metadata.video_url=[]; for (const file of preparedVideos) payload.metadata.video_url.push(await upload(file,'video')); }
  return {payload,model:spec.model,taskType:video?'video':preparedImages.length?'i2i':'t2i'};
}
async function submitH3TurboVideoTask(request, apiKey, options = {}) {
  if (!(await h3TurboApi()).videoModels.includes(request.model)) throw Object.assign(new Error('Invalid H3 Lowprice model'),{status:400});
  if (!String(apiKey || '').trim()) throw new Error('Missing budget-house API Key');
  const built=await buildH3TurboPayload(request,apiKey,options);
  const response=await fetchProviderResponse(getFetchImpl(options),cleanBaseUrl(options.baseUrl)+'/v1/video/generations',{
    method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+apiKey},body:JSON.stringify(built.payload)},options,'H3 Lowprice submit');
  const data=await responseJson(response,'H3 Lowprice submit');
  if (!response.ok) throw createUpstreamError(data,response);
  const taskId=requiredTaskId(data?.task_id||data?.id||data?.data?.task_id||data?.data?.id,'H3 Lowprice submit',response);
  return {taskId,model:built.model,taskType:built.taskType,...safeProviderTrace(response,data,{pollCount:0})};
}
async function queryH3TurboVideoTask(taskId, apiKey, options = {}) {
  return queryNov21LegacyVideoTask(taskId,apiKey,options,(await h3TurboApi()).videoModels,H3_TURBO_CONTRACT.video.model);
}
async function buildHeygenPayload(request,apiKey,options={}) {
  const payload=(await nov21Api()).video(request),source=payload.metadata.audio_urls?.[0];
  if(source){
    const file=await mediaBuffer(source,'audio',undefined,options),b=file.buffer;
    const valid=b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WAVE'||b.subarray(0,3).toString()==='ID3'||b[0]===255&&(b[1]&224)===224&&(b[1]&24)!==8&&(b[1]&6)===2||b.subarray(4,8).toString()==='ftyp';
    if(!valid)throw Object.assign(new Error('HeyGen audio must be MP3/WAV/M4A'),{status:400});
    await transcodeReferenceAudio(b,{...options,normalizeAudioWav:true,maxBytes:100*1024*1024});
    const url=await uploadMedia(source,'audio',apiKey,{...options,cacheVariant:'heygen-original-audio'});
    if(!/^https:\/\//i.test(url))throw Object.assign(new Error('HeyGen requires a public HTTPS audio URL'),{status:400});
    payload.metadata.audio_urls=[url];
  }
  return {payload,model:request.model,taskType:source?'audio':'text'};
}
async function submitHeygenVideoTask(request,apiKey,options={}) {
  if(!String(apiKey||'').trim())throw new Error('Missing budget-house API Key');
  const built=await buildHeygenPayload(request,apiKey,options);
  const response=await fetchProviderResponse(getFetchImpl(options),cleanBaseUrl(options.baseUrl)+'/v1/video/generations',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+apiKey},body:JSON.stringify(built.payload)},options,'HeyGen submit');
  const data=await responseJson(response,'HeyGen submit');if(!response.ok)throw createUpstreamError(data,response);
  return {taskId:requiredTaskId(data?.task_id||data?.id||data?.data?.task_id||data?.data?.id,'HeyGen submit',response),model:built.model,taskType:built.taskType,...safeProviderTrace(response,data,{pollCount:0})};
}
async function queryHeygenVideoTask(taskId,apiKey,options={}) {
  return queryNov21LegacyVideoTask(taskId,apiKey,options,NOV21_CONTRACT.heygen.models,NOV21_CONTRACT.heygen.models[0]);
}

async function buildHappyWanVideoPayload(request, apiKey, options = {}) {
  const { buildHappyWanPayload } = await import('../shared/happyWanContract.mjs');
  const built = buildHappyWanPayload(HAPPYWAN_CONTRACT, request);
  const { payload, references } = built;
  const limits = HAPPYWAN_CONTRACT.reference;
  const specs = [
    ['image', references.images, payload, 'images', limits.imageBytes, ['image/jpeg','image/png','image/webp']],
    ['video', references.videos, payload.metadata, 'video_url', limits.videoBytes, ['video/mp4','video/quicktime']],
    ['audio', references.audios, payload.metadata, 'audio_urls', limits.audioBytes, ['audio/mpeg','audio/mp3','audio/wav','audio/x-wav','audio/wave']],
  ];
  for (const [kind, sources, target, field, maxBytes, formats] of specs) {
    if (!sources.length) continue;
    target[field] = [];
    let total = 0;
    for (const source of sources) {
      // Small files use the shared uploader; its validation runs before posting.
      const validateBuffer = async (buffer, file) => {
        if (kind === 'image') {
          const { format } = await sharp(buffer).metadata();
          if (!['jpeg', 'png', 'webp'].includes(format)) throw boundaryError('HappyWan requires JPEG, PNG or WebP', 'HAPPYWAN_MEDIA_FORMAT', 400);
          return;
        }
        let duration;
        if (kind === 'video') {
          if (buffer.subarray(4, 8).toString() !== 'ftyp') throw boundaryError('HappyWan requires MP4 or MOV', 'HAPPYWAN_MEDIA_FORMAT', 400);
          const probe = await probeFashVsrInput(buffer, file, { ...options, readFrameRate: true });
          if (!(probe.width > 0 && probe.height > 0 && probe.fps >= limits.videoMinFps && probe.fps <= limits.videoMaxFps)) {
            throw boundaryError('HappyWan reference video must be 24–60 fps', 'HAPPYWAN_VIDEO_FPS', 400);
          }
          duration = probe.duration;
        } else {
          const wav = buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WAVE';
          const mp3 = buffer.subarray(0, 3).toString() === 'ID3' || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0);
          if (!wav && !mp3) throw boundaryError('HappyWan requires WAV or MP3', 'HAPPYWAN_MEDIA_FORMAT', 400);
          duration = await probeSeedance25ReferenceDuration(buffer, file, kind, { ...options, requiredReferenceStream: true });
        }
        if (!Number.isFinite(duration) || duration < limits.minSeconds || duration > limits.maxSeconds || total + duration > limits.maxSeconds + 0.001) {
          throw boundaryError('HappyWan references must each be 2–45 seconds, up to 45 seconds total per media type', 'HAPPYWAN_MEDIA_DURATION', 400);
        }
        total += duration;
      };
      if (kind === 'video') {
        const file = await mediaBuffer(source, kind, maxBytes, options);
        const mime = String(file.mime || '').split(';')[0].toLowerCase();
        if (!formats.includes(mime)) throw boundaryError('HappyWan requires MP4 or MOV', 'HAPPYWAN_MEDIA_FORMAT', 400);
        await validateBuffer(file.buffer, file);
        if (file.buffer.length > limits.uploadBytes) {
          const url = normalizeT8LocalMediaRef(source);
          if (!/^https?:\/\//i.test(url) || isT8LocalMediaPath(url)) {
            throw boundaryError('HappyWan videos over 50 MB require a public video URL; the site upload endpoint is limited to 50 MB', 'HAPPYWAN_UPLOAD_SIZE', 400);
          }
          target[field].push(url);
          continue;
        }
        // Avoid a second fetch of ordered video slots; no URL is persisted.
        target[field].push(await uploadMedia(`data:${mime};base64,${file.buffer.toString('base64')}`, kind, apiKey, {
          ...options, maxBytes: limits.uploadBytes,
        }));
      } else {
        target[field].push(await uploadMedia(source, kind, apiKey, {
          ...options, maxBytes, allowedMimes: formats, validateBuffer, cacheVariant: 'happywan',
          // Durations must be counted for every audio slot, including duplicates.
          ...(kind === 'audio' ? { uploadCacheTtlMs: 0 } : {}),
        }));
      }
    }
  }
  return built;
}

async function submitHappyWanVideoTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('Missing budget-house API Key');
  const { payload, taskType } = await buildHappyWanVideoPayload(request, apiKey, options);
  const label = 'HappyWan submit';
  const response = await fetchProviderResponse(getFetchImpl(options), `${cleanBaseUrl(options.baseUrl)}/v1/video/generations`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` }, body: JSON.stringify(payload),
  }, options, label);
  const data = await responseJson(response, label);
  if (!response.ok) throw createUpstreamError(data, response);
  const taskId = requiredTaskId(data?.task_id || data?.id || data?.data?.task_id || data?.data?.id, label, response);
  return { taskId, model: payload.model, taskType, ...safeProviderTrace(response, data, { pollCount: 0 }) };
}

async function queryHappyWanVideoTask(taskId, apiKey, options = {}) {
  if (!HAPPYWAN_CONTRACT.models.includes(options.model)) throw boundaryError('Unknown HappyWan model for this task', 'HAPPYWAN_MODEL', 400);
  return queryNov21LegacyVideoTask(taskId, apiKey, options, HAPPYWAN_CONTRACT.models, undefined, 'HappyWan query');
}

async function buildMagi2VideoPayload(request, apiKey, options = {}) {
  const { buildMagi2Payload } = await import('../shared/magi2Contract.mjs');
  const { payload, references, taskType } = buildMagi2Payload(MAGI2_CONTRACT, request);
  const specs = [
    { kind: 'image', sources: references.images, target: payload, field: 'images' },
    { kind: 'video', sources: references.videos, target: payload.metadata, field: 'video_url' },
    { kind: 'audio', sources: references.audios, target: payload.metadata, field: 'audio_urls' },
  ];
  const { minSeconds, maxSeconds, totalSecondsPerKind } = MAGI2_CONTRACT.reference;
  for (const { kind, sources, target, field } of specs) {
    if (!sources.length) continue;
    let total = 0;
    const uploadOptions = kind === 'image'
      ? { ...options, normalizeImagePng: true, cacheVariant: 'magi2-png' }
      : {
        ...options,
        // Validation uses the duration of each slot, including repeated sources.
        uploadCacheTtlMs: 0,
        async validateBuffer(buffer, file) {
          const duration = await probeSeedance25ReferenceDuration(buffer, file, kind, {
            ...options, requiredReferenceStream: true,
          });
          if (duration < minSeconds || duration > maxSeconds) {
            throw Object.assign(new Error(`Magi 2 ${kind} references must be 2–30 seconds each`), { status: 400 });
          }
          total += duration;
          if (total > totalSecondsPerKind + 0.001) {
            throw Object.assign(new Error(`Magi 2 total ${kind} duration cannot exceed 30 seconds`), { status: 400 });
          }
        },
      };
    target[field] = [];
    for (const source of sources) {
      target[field].push(await uploadMedia(source, kind, apiKey, uploadOptions));
    }
  }
  return { payload, model: payload.model, taskType };
}

async function submitMagi2VideoTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('Missing budget-house API Key');
  const built = await buildMagi2VideoPayload(request, apiKey, options);
  const label = 'Magi 2 submit';
  const response = await fetchProviderResponse(getFetchImpl(options), `${cleanBaseUrl(options.baseUrl)}/v1/video/generations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify(built.payload),
  }, options, label);
  const data = await responseJson(response, label);
  if (!response.ok) throw createUpstreamError(data, response);
  const taskId = requiredTaskId(data?.task_id || data?.id || data?.data?.task_id || data?.data?.id, label, response);
  return { taskId, model: built.model, taskType: built.taskType, ...safeProviderTrace(response, data, { pollCount: 0 }) };
}

async function queryMagi2VideoTask(taskId, apiKey, options = {}) {
  return queryNov21LegacyVideoTask(taskId, apiKey, options, MAGI2_CONTRACT.models, undefined, 'Magi 2 query');
}

async function decideStructured(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw boundaryError('Missing budget-house API Key', 'DECISION_API_KEY', 400);
  const embedding = dec24.contract.embeddings.includes(request.model);
  const snap = request.model === dec24.contract.snap;
  const payload = embedding ? dec24.buildEmbedding(request) : snap ? dec24.buildSnap(request) : dec19.buildDecision(request);
  if (snap && request.images?.length) {
    payload.state = [payload.state];
    for (const source of request.images) {
      const file = await mediaBuffer(source,'image',undefined,options);
      const png = await sharp(file.buffer).png().toBuffer();
      payload.state.push({type:'image_url',image_url:{url:'data:image/png;base64,'+png.toString('base64')}});
    }
  }
  const r = await fetchProviderResponse(getFetchImpl(options), cleanBaseUrl(options.baseUrl) + (embedding ? '/v1/embeddings' : '/v1/decisions'), {
    method: 'POST', headers: {'Content-Type':'application/json', Authorization:`Bearer ${apiKey}`},
    body: JSON.stringify(payload),
  }, {...options,requestFamily:'llm'}, 'seedance.nz decisions');
  const data = await responseJson(r, 'seedance.nz decisions');
  if (!r.ok) throw createUpstreamError(data, r);
  const parse = embedding ? dec24.embeddingResult : snap ? dec24.snapResult : dec19.decisionResult;
  return { ...parse(data, payload), ...safeProviderTrace(r, data) };
}

async function buildDec19VideoPayload(request, apiKey, options) {
  const {payload, model, taskType, references} = dec19.buildVideo(request);
  const prepared = [], totals = {video:0,audio:0};
  const magi25 = model === dec19.contract.magi25;
  const isMagi = model === dec19.contract.magi || magi25;
  const discount = dec19.contract.sd.discount.includes(model);
  let firstFrame;
  for (const [kind, sources] of Object.entries(references)) for (const source of sources) {
    const maxBytes = kind === 'image' ? SEEDANCE25_IMAGE_MAX_BYTES : SEEDANCE25_MEDIA_MAX_BYTES;
    const file = await mediaBuffer(source, kind, maxBytes, options);
    if (discount) {
      const info = await sharp(file.buffer).metadata();
      if (firstFrame && info.width*firstFrame.height !== info.height*firstFrame.width)
        throw boundaryError('Discount first and last frames must have equal aspect ratio','SD26_FRAME_RATIO',400);
      firstFrame = info;
    }
    if (magi25 && kind!=='image') {
      const duration = await probeSeedance25ReferenceDuration(file.buffer,file,kind,{...options,requiredReferenceStream:true});
      if (!(duration>=2)) throw boundaryError('Magi 2.5: references must be at least 2s','MAGI25_DURATION',400);
    }
    if (!isMagi && model !== dec19.contract.sd.flashLowprice && kind !== 'image') {
      const duration = await probeSeedance25ReferenceDuration(file.buffer,file,kind,{...options, requiredReferenceStream:true});
      totals[kind] += duration;
      if (duration < 2 || duration > 30 || totals[kind] > 30.001
        || model !== dec19.contract.sd.lowprice && !model.includes('-flash-') && totals.video + totals.audio > 30.001) {
        throw boundaryError('Each reference must be 2–30 seconds; total reference duration exceeds the limit', 'SD26_REFERENCE_DURATION', 400);
      }
    }
    if (kind === 'image') await sharp(file.buffer,{failOn:'error'}).stats();
    prepared.push({kind,file,maxBytes});
  }
  for (const {kind,file,maxBytes} of prepared) {
    const source = `data:${file.mime};base64,${file.buffer.toString('base64')}`;
    const url = await uploadMedia(source,kind,apiKey,{...options,maxBytes,cacheVariant:'dec19-original'});
    if (!url.startsWith('https://')) throw boundaryError('Provider reference must be HTTPS', 'DEC19_UPLOAD_PROTOCOL', 502);
    if (taskType === 'multi') {
      const type = kind + '_url';
      (payload.metadata.content ||= []).push({type,[type]:{url}});
    } else if (kind === 'image') (payload.images ||= []).push(url);
    else (payload.metadata[kind === 'audio' ? 'audio_urls' : 'video_url'] ||= []).push(url);
  }
  return {payload,model,taskType};
}

async function buildDec06VideoPayload(request, apiKey, options = {}) {
  if (comfyApps.video.includes(request.model) || ['smart-erase','comfyui-astra-fi'].includes(request.model)) return buildComfyApp(request,apiKey,options);
  if (dec19.videoModels.includes(request.model)) return buildDec19VideoPayload(request, apiKey, options);
  const { images, videos, audios, ...built } = dec06.buildVideo(request);
  const { payload } = built;
  const { muse, erase } = dec06.dec18;
  if (built.model === muse.video) {
    const urls = await uploadMuse2Images(images, apiKey, options);
    if (urls.length) payload.images = urls;
    return built;
  }
  if (built.model === erase.model) {
    const source = normalizeT8LocalMediaRef(videos[0]);
    const publicUrl = /^https?:\/\//i.test(source) && !isT8LocalMediaPath(source);
    // Local staging is capped by the shared upload service; eligible larger files may use a verified public URL.
    const file = await mediaBuffer(source, 'video', publicUrl ? erase.maxVideoBytes : erase.uploadBytes, options);
    const webm = file.buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))
      && file.buffer.subarray(0, 4096).includes(Buffer.from([0x42, 0x82, 0x84, 0x77, 0x65, 0x62, 0x6d]));
    const mp4 = file.buffer.subarray(4, 8).toString() === 'ftyp';
    if (!webm && !mp4) throw boundaryError('Subtitle erase accepts MP4, MOV, M4V or WEBM only', 'VOLC_ERASE_FORMAT', 400);
    const mime = webm ? 'video/webm' : /quicktime/i.test(file.mime) ? 'video/quicktime' : 'video/mp4';
    payload.metadata.video_url = webm || file.buffer.length > erase.uploadBytes
      ? publicUrl ? source : (() => { throw boundaryError('WEBM requires a public URL; convert local files to MP4/MOV first', 'VOLC_ERASE_STAGING', 400); })()
      : await uploadMedia(`data:${mime};base64,${file.buffer.toString('base64')}`, 'video', apiKey, { ...options, maxBytes: erase.uploadBytes });
    return built;
  }
  const isRelay = built.model === dec06.relay.model;
  const ltx = dec06.contract.video.ltxSubtitle;
  const { pixverse, kling, segment } = dec06.current;
  const isSubtitle = built.model === ltx.model;
  const isSegment = built.model === segment.model;
  if (isRelay || isSubtitle || isSegment || built.model === dec06.contract.video.flash) {
    const file = await mediaBuffer(videos[0], 'video', undefined, options);
    const mime = String(file.mime || '').split(';')[0];
    if (!['video/mp4', 'video/quicktime'].includes(mime) || file.buffer.subarray(4, 8).toString() !== 'ftyp') throw boundaryError(isSegment ? '视频分割需要 MP4 或 MOV 视频' : isSubtitle ? 'LTX subtitle removal requires an MP4 or MOV file' : isRelay ? 'RelayVSR requires an MP4 or MOV file' : 'FlashVSR+ requires an MP4 or MOV file', isSegment ? 'SEGMENT_VIDEO_FORMAT' : isSubtitle ? 'LTX_SUBTITLE_FORMAT' : isRelay ? 'RELAYVSR_FORMAT' : 'FLASHVSR_PLUS_FORMAT', 400);
    const probe = await probeFashVsrInput(file.buffer, file, isRelay ? { ...options, readFrameRate: true } : options);
    const { width, height, duration } = probe;
    if (isRelay) dec06.validateRelayProbe(probe);
    else if (isSegment) {
      if (!(width > 0 && height > 0 && duration > 0 && duration <= segment.maxSeconds)) {
        throw boundaryError('视频分割需要一段长于 0 秒且不超过 120 秒的视频', 'SEGMENT_VIDEO_DURATION', 400);
      }
    }
    else if (isSubtitle) {
      if (!(width > 0 && height > 0 && duration >= ltx.minSeconds && duration <= ltx.maxSeconds)) {
        throw boundaryError('视频去字幕需要一段 5–20 秒的视频', 'LTX_SUBTITLE_DURATION', 400);
      }
    }
    else if (!(duration > 0 && duration <= 60) || !(Math.max(width, height) < 2560 && Math.min(width, height) > 0)) throw boundaryError('FlashVSR+ requires a video ≤60 seconds with long edge under 2560 pixels', 'FLASHVSR_PLUS_LIMIT', 400);
    payload.metadata.video_url = [await uploadMedia(`data:${mime};base64,${file.buffer.toString('base64')}`, 'video', apiKey, options)];
    return built;
  }
  if (built.model === pixverse.model || built.model === kling.image) {
    const isPixverse = built.model === pixverse.model;
    const mb = 1024 * 1024;
    const prepared = { image: [], video: [], audio: [] };
    for (const source of images) {
      const file = await mediaBuffer(source, 'image', (isPixverse ? 10 : 30) * mb, options);
      const { format, width, height, pages } = await sharp(file.buffer, { failOn: 'error' }).metadata();
      if (payload.metadata.generation_type === 'reference' && !isPixverse) {
        if (!['png','jpeg','webp'].includes(format) || pages > 1 || width * height > 32_000_000)
          throw boundaryError('Kling 4.5 参考图需为静态 JPG/PNG/WebP，最多 3200 万像素', 'VIDEO_REFERENCE_IMAGE_LIMIT', 400);
      } else if (!((isPixverse ? ['png', 'jpeg', 'webp'] : ['png', 'jpeg']).includes(format) && width > 0 && height > 0
        && (isPixverse ? Math.max(width, height) <= 4096 : Math.min(width, height) >= 300 && width / height >= 0.4 && width / height <= 2.5))) {
        throw boundaryError(isPixverse ? 'PixVerse V7 参考图需为 JPG/PNG/WebP，单边 ≤4096px' : 'Kling 4.5 首尾帧需为 JPG/PNG，短边 ≥300px，比例 2:5 至 5:2', 'VIDEO_REFERENCE_IMAGE_LIMIT', 400);
      }
      prepared.image.push({ mime: `image/${format}`, buffer: file.buffer });
    }
    for (const [kind, sources, maxMb, mimes] of [
      ['video', videos, 50, ['video/mp4', 'video/quicktime']],
      ['audio', audios, 15, ['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/m4a', 'audio/x-m4a', 'audio/wav', 'audio/x-wav', 'audio/wave']],
    ]) {
      let total = 0;
      for (const source of sources) {
        const file = await mediaBuffer(source, kind, maxMb * mb, options);
        const mime = String(file.mime || '').split(';')[0];
        if (!mimes.includes(mime)) throw boundaryError('PixVerse V7 参考视频需为 MP4/MOV，音频需为 MP3/M4A/WAV', 'PIXVERSE_V7_MEDIA_FORMAT', 400);
        const probe = kind === 'video' ? await probeFashVsrInput(file.buffer, file, options) : null;
        const duration = probe ? probe.duration : await probeSeedance25ReferenceDuration(file.buffer, file, 'audio', options);
        total += duration;
        if (!(duration >= 3 && total <= 30)
          || (probe && !(Math.min(probe.width, probe.height) > 0 && Math.max(probe.width, probe.height) <= 1920))) {
          throw boundaryError('PixVerse V7 参考音视频每段至少 3 秒、同类合计不超过 30 秒，视频单边不超过 1920px', 'PIXVERSE_V7_MEDIA_LIMIT', 400);
        }
        const uploadMime = kind === 'audio' ? (mime.includes('wav') ? 'audio/wav' : mime.includes('mp3') || mime === 'audio/mpeg' ? 'audio/mpeg' : 'audio/mp4') : mime;
        prepared[kind].push({ mime: uploadMime, buffer: file.buffer });
      }
    }
    for (const [kind, target, field, maxMb] of [
      ['image', payload, 'images', isPixverse ? 10 : 30], ['video', payload.metadata, 'video_url', 50], ['audio', payload.metadata, 'audio_urls', 15],
    ]) {
      if (!prepared[kind].length) continue;
      target[field] = [];
      for (const { mime, buffer } of prepared[kind]) {
        target[field].push(await uploadMedia(`data:${mime};base64,${buffer.toString('base64')}`, kind, apiKey, { ...options, maxBytes: maxMb * mb }));
      }
    }
    return built;
  }
  const specs = [['image', images, payload, 'images'], ['video', videos, payload.metadata, 'video_url'], ['audio', audios, payload.metadata, 'audio_urls']];
  for (const [kind, sources, target, key] of specs) {
    if (!sources.length) continue;
    target[key] = [];
    for (const source of sources) target[key].push(await uploadMedia(source, kind, apiKey, options));
  }
  return built;
}

async function submitDec06VideoTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('Missing budget-house API Key');
  const built = await buildDec06VideoPayload(request, apiKey, options);
  const label = 'seedance.nz video submit';
  const response = await fetchProviderResponse(getFetchImpl(options), `${cleanBaseUrl(options.baseUrl)}/v1/video/generations`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` }, body: JSON.stringify(built.payload),
  }, options, label);
  const data = await responseJson(response, label);
  if (!response.ok) {
    const error = createUpstreamError(data, response);
    if (['comfyui-h3-person-swap', 'comfyui-h3-continue'].includes(built.model) &&
        built.payload.metadata?.video_url?.length && response.status === 400 &&
        data?.code === 'invalid_parameter' && data.message === 'Use an MP4 file up to 40 MiB' &&
        !data.task_id && !data.id && !data.data?.task_id && !data.data?.id) {
      error.code = 'NZ_H3_MP4_REJECTED';
      error.message = 'H3 视频预检未通过（HTTP 400），未返回任务 ID。请核对素材，勿重复提交。';
    }
    throw error;
  }
  const taskId = requiredTaskId(data?.task_id || data?.id || data?.data?.task_id || data?.data?.id, label, response);
  return { taskId, model: built.model, taskType: built.taskType, ...safeProviderTrace(response, data, { pollCount: 0 }) };
}

async function queryDec06VideoTask(taskId, apiKey, options = {}) {
  if (!dec06.videoModels.includes(options.model)) throw boundaryError('Unknown video model for this task', 'DEC06_VIDEO_MODEL', 400);
  const { kling } = dec06.current;
  const result = await queryLegacyVideoTask(taskId, apiKey, { ...options, preserveVideoUrls: true,
    readDraftId: [kling.text, kling.image].includes(options.model),
    readLastFrame: dec19.sdModels.includes(options.model) && options.model.includes('-global-'),
    requireVideoList: options.model === dec06.current.segment.model, expectedModel: options.model }, options.model);
  return { ...result, taskId, model: options.model };
}

async function queryNov21LegacyVideoTask(taskId, apiKey, options, models, fallback, label = 'H3 Lowprice query') {
  if (!String(apiKey || '').trim()) throw new Error('Missing budget-house API Key');
  const response=await fetchProviderResponse(getFetchImpl(options),cleanBaseUrl(options.baseUrl)+'/v1/video/generations/'+encodeURIComponent(taskId),{
    method:'GET',headers:{Authorization:'Bearer '+apiKey}},options,label);
  const data=await responseJson(response,label);
  if (!response.ok) throw createUpstreamError(data,response);
  const record=data?.data||data,nested=record?.data||{};
  const api = await h3TurboApi();
  const model = api.normalizeResultModel(record.model || nested.model || options.model || fallback);
  if (!models.includes(model) || options.model && options.model !== model || [record.model,nested.model].filter(Boolean).some(value=>api.normalizeResultModel(value)!==model)) throw new Error('Video model mismatch');
  const statuses=[record.status,nested.status].filter(v=>typeof v==='string'&&v.trim()).map(normalizeImageTaskStatus);
  const status=statuses.includes('failed')?'failed':statuses.length&&statuses.every(v=>v==='succeeded')?'succeeded':statuses.includes('running')?'running':'pending';
  return {taskId,model,status,progress:String(record.progress??''),videoUrl:record.result_url||nested.result_url||record.content?.video_url||nested?.content?.video_url||'',failReason:record.fail_reason||record.error?.message||'',...safeProviderTrace(response,data)};
}

async function submitMuseVideoTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('Missing budget-house API Key');
  if (request.model !== previewMuseFlux.contract.muse.videoModel) throw new Error('Invalid Muse Video model');
  const built = await buildPreviewMuseFluxPayload(request, apiKey, options);
  const response = await fetchProviderResponse(getFetchImpl(options), `${cleanBaseUrl(options.baseUrl)}/v1/video/generations`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` }, body: JSON.stringify(built.payload),
  }, options, 'Muse Video submit');
  const data = await responseJson(response, 'Muse Video submit');
  if (!response.ok) throw createUpstreamError(data, response);
  const taskId = requiredTaskId(data?.task_id || data?.id || data?.data?.task_id || data?.data?.id, 'Muse Video submit', response);
  return { taskId, model: built.model, taskType: built.taskType, ...safeProviderTrace(response, data, { pollCount: 0 }) };
}

async function queryMuseVideoTask(taskId, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('Missing budget-house API Key');
  const response = await fetchProviderResponse(getFetchImpl(options), `${cleanBaseUrl(options.baseUrl)}/v1/video/generations/${encodeURIComponent(taskId)}`, {
    method: 'GET', headers: { Authorization: `Bearer ${apiKey}` },
  }, options, 'Muse Video query');
  const data = await responseJson(response, 'Muse Video query');
  if (!response.ok) throw createUpstreamError(data, response);
  const record = data?.data || data, nested = record?.data || {};
  if ((record.model || nested.model) && (record.model || nested.model) !== previewMuseFlux.contract.muse.videoModel) throw new Error('Muse Video model mismatch');
  const statuses = [record.status, nested.status].filter(value => typeof value === 'string' && value.trim()).map(normalizeImageTaskStatus);
  const status = statuses.includes('failed') ? 'failed' : statuses.length && statuses.every(value => value === 'succeeded') ? 'succeeded'
    : statuses.includes('running') ? 'running' : 'pending';
  const videoUrl = nested?.content?.video_url || record.result_url || record.video_url || record.metadata?.url || '';
  return { taskId, model: previewMuseFlux.contract.muse.videoModel, status, progress: String(record.progress ?? ''), videoUrl,
    failReason: record.fail_reason || record.error?.message || record.message || '', ...safeProviderTrace(response, data) };
}

async function submitImageTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('请先在 API 设置中填写“贞贞的平价AI小屋 API Key”');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const built = await buildImagePayload(request, apiKey, options);
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/image/generations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(built.payload),
  }, options, 'seedance.nz 图像任务提交');
  const data = await responseJson(response, 'seedance.nz 图像任务提交');
  if (!response.ok) throw createUpstreamError(data, response);
  const taskId = requiredTaskId(
    data?.task_id || data?.id || data?.data?.task_id || data?.data?.id,
    'seedance.nz 图像任务提交',
    response,
  );
  return { taskId, model: built.model, taskType: built.taskType, ...safeProviderTrace(response, data, { pollCount: 0 }) };
}

function normalizeImageTaskStatus(value) {
  const status = String(value || '').trim().toUpperCase();
  if (status === 'SUCCESS' || status === 'COMPLETED' || status === 'SUCCEEDED') return 'succeeded';
  if (status === 'FAILURE' || status === 'FAILED' || status === 'CANCELLED' || status === 'CANCELED') return 'failed';
  if (status === 'IN_PROGRESS' || status === 'PROCESSING' || status === 'RUNNING') return 'running';
  return 'pending';
}

function imageTaskResultUrls(record, nested) {
  const urls = [];
  const add = (value) => {
    if (typeof value === 'string') {
      const normalized = value.trim();
      if (normalized) urls.push(normalized);
      return;
    }
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) {
      for (const item of value) add(item);
      return;
    }
    for (const key of ['url', 'image_url', 'imageUrl', 'result_url', 'resultUrl']) {
      add(value[key]);
    }
  };
  const documentedLayerUrls = nested?.content?.image_urls ?? nested?.content?.imageUrls
    ?? record?.content?.image_urls ?? record?.content?.imageUrls;
  if (Array.isArray(documentedLayerUrls)) {
    add(documentedLayerUrls);
    if (urls.length) return urls;
  }
  const providerLayerResults = nested?.upstream?.response?.results;
  if (Array.isArray(providerLayerResults)) {
    add(providerLayerResults);
    if (urls.length) return urls;
  }
  for (const value of [
    record?.result_urls,
    record?.resultUrls,
    record?.images,
    nested?.content?.images,
    record?.result_url,
    record?.resultUrl,
    nested?.content?.image_url,
    nested?.content?.imageUrl,
    record?.content?.image_url,
    record?.content?.imageUrl,
  ]) add(value);
  return [...new Set(urls)];
}

async function queryImageTask(taskId, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('缺少贞贞的平价AI小屋 API Key');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/image/generations/${encodeURIComponent(taskId)}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  }, options, 'seedance.nz 图像任务查询');
  const data = await responseJson(response, 'seedance.nz 图像任务查询');
  if (!response.ok) throw createUpstreamError(data, response);
  const record = data?.data && typeof data.data === 'object' ? data.data : data;
  const status = normalizeImageTaskStatus(record?.status || data?.status);
  const nested = record?.data && typeof record.data === 'object' ? record.data : {};
  if ([...comfyApps.image, dec06.contract.image.wonder, MOSS_IMAGE_CONTRACT.portrait.model, MOSS_IMAGE_CONTRACT.krea.model].includes(options.model)
    && [record?.model, nested?.model].some(model => model && model !== options.model)) {
    throw boundaryError('Provider returned a different image model', 'IMAGE_MODEL_MISMATCH', 502);
  }
  if ([dec06.ben.model, dec06.current.ideogram.model].includes(options.model)
    && [record?.model, nested?.model].filter(Boolean).some(model => model !== options.model)) {
    throw boundaryError('Provider returned a different image model', options.model === dec06.ben.model ? 'BEN3_MODEL_MISMATCH' : 'IDEOGRAM_MODEL_MISMATCH', 502);
  }
  const nb3 = await import('../shared/banana3BudgetContract.mjs');
  const layerModel = options.model || record.model || nested.model;
  const layered = nb3.isBanana3Layers(layerModel);
  if (nb3.isBanana3Budget(layerModel) && [record.model, nested.model].filter(Boolean).some(model => model !== layerModel)) {
    throw boundaryError('Provider returned a different image model', layered ? 'NB3_LAYER_MODEL_MISMATCH' : 'IMAGE_MODEL_MISMATCH', 502);
  }
  const nb3LayerResults = layered && status === 'succeeded'
    ? nb3.readBanana3Layers([nested.content, record.content].find(value => Array.isArray(value?.image_urls)))
    : undefined;
  const imageUrls = nb3LayerResults?.urls ?? (status === 'succeeded' ? imageTaskResultUrls(record, nested) : []);
  if (status==='succeeded' && comfyApps.image.includes(options.model) && imageUrls.length !== comfyApps.apps[options.model].outputs)
    throw boundaryError('Incomplete ComfyUI image result', 'COMFY_IMAGE_COUNT', 502);
  const rawLayers = nested?.content?.layers;
  let layers = nb3LayerResults?.layers;
  if (rawLayers !== undefined && require('../shared/seedream55DraftContract.json').layerModels.includes(record.model || options.model)) {
    if (!Array.isArray(rawLayers) || rawLayers.length !== imageUrls.length || rawLayers.some((layer, index) => !layer || layer.url !== imageUrls[index])) throw Object.assign(new Error('Seedream layer metadata does not match image order'), { status: 502 });
    layers = rawLayers.map(layer => Object.fromEntries(['url','outputType','size','text','zindex','boundingBox','description','name'].filter(key => layer[key] !== undefined && JSON.stringify(layer[key]).length <= 16384).map(key => [key, layer[key]])));
  }
  const operationResult = status === 'succeeded'
    ? (record?.content?.result || nested?.content?.result || data?.content?.result || null)
    : null;
  const failReason = status === 'failed'
    ? String(
      record?.fail_reason
      || record?.failReason
      || nested?.error?.message
      || nested?.message
      || data?.message
      || '图像任务失败',
    ).trim() || '图像任务失败'
    : null;
  return {
    status,
    progress: safeProgress(record?.progress ?? data?.progress),
    imageUrl: imageUrls[0] || null,
    imageUrls,
    operationResult,
    ...(layers ? { layers } : {}),
    failReason,
    ...safeProviderTrace(response, data),
  };
}

async function buildHunyuan3dPayload(request, apiKey, options = {}) {
  if (dec02.model3d.includes(request.model)) {
    const { model, payload, images, taskType } = dec02.build3d(request);
    const validated = [];
    for (let index = 0; index < images.length; index += 1) {
      const file = await mediaBuffer(images[index], 'image', 10 * 1024 * 1024, options);
      const image = sharp(file.buffer, { failOn: 'error' });
      const { format, width, height } = await image.metadata();
      if (!(index === 0 ? ['jpeg', 'png', 'webp'] : ['jpeg', 'png']).includes(format) || Math.min(width, height) < 128 || Math.max(width, height) > 5000) {
        throw boundaryError('Hunyuan 3D 3.6 views require 128–5000 px JPEG/PNG (WebP allowed for front view only)', 'HUNYUAN36_IMAGE', 400);
      }
      await image.stats();
      validated.push(`data:image/${format};base64,${file.buffer.toString('base64')}`);
    }
    if (validated.length) {
      payload.images = [];
      for (const source of validated) payload.images.push(await uploadMedia(source, 'image', apiKey, {
        ...options, maxBytes: 10 * 1024 * 1024, cacheVariant: 'hunyuan3d-v36-original',
      }));
    }
    return { model, payload, taskType };
  }
  if(request.model===NOV21_CONTRACT.miora.model){
    const payload=(await nov21Api()).model3d(request),prepared=[];
    for(const source of payload.images||[]){const file=await mediaBuffer(source,'image',NOV21_CONTRACT.miora.maxBytes,options),info=await sharp(file.buffer).metadata();if(!['jpeg','png','webp'].includes(info.format))throw Object.assign(new Error('Miora requires JPEG/PNG/WebP views'),{status:400});await sharp(file.buffer).stats();prepared.push({buffer:file.buffer,mime:'image/'+(info.format==='jpeg'?'jpeg':info.format)});}
    if(prepared.length){payload.images=[];for(const file of prepared)payload.images.push(await uploadMedia('data:'+file.mime+';base64,'+file.buffer.toString('base64'),'image',apiKey,{...options,maxBytes:NOV21_CONTRACT.miora.maxBytes,allowedMimes:[file.mime],cacheVariant:'miora-original'}));}
    return {payload,model:request.model,taskType:prepared.length?'i3d':'t3d'};
  }
  if (require('./tripo3d').MODELS.includes(request.model)) {
    const tripo3d = require('./tripo3d');
    const built = (await tripo3d.getContract()).build(request);
    const prepared = [];
    // Validate every input before uploading the first file.
    for (const binding of built.bindings) {
      const file = await mediaBuffer(binding.source, binding.kind, binding.kind === 'image' ? 50 * 1024 * 1024 : tripo3d.contract.maxModelBytes, options);
      if (binding.kind === 'image') {
        const buffer = await sharp(file.buffer, { failOn: 'error' }).png().toBuffer();
        ensureSize(buffer, 'image', tripo3d.contract.maxImageBytes);
        prepared.push({ ...binding, source: `data:image/png;base64,${buffer.toString('base64')}` });
      } else {
        const format = path.extname(file.fileName).slice(1).toLowerCase();
        if (!['glb', 'gltf', 'fbx', 'obj', 'stl'].includes(format)) throw Object.assign(new Error('Tripo source model must be GLB/GLTF/FBX/OBJ/STL'), { status: 400 });
        await tripo3d.validateArtifact(file.buffer, format);
        prepared.push({ ...binding, format });
      }
    }
    for (const binding of prepared) {
      const uploaded = await uploadMedia(binding.source, binding.kind, apiKey, {
        ...options, maxBytes: binding.kind === 'image' ? tripo3d.contract.maxImageBytes : tripo3d.contract.maxModelBytes,
        cacheVariant: `tripo-${binding.kind}`,
        ...(binding.kind === 'image' ? { allowedMimes: ['image/png'] } : { validateBuffer: buffer => tripo3d.validateArtifact(buffer, binding.format) }),
      });
      if (binding.field) built.payload.metadata[binding.field] = uploaded;
      else built.payload.images[binding.index] = uploaded;
    }
    const { bindings, ...result } = built;
    return result;
  }
  if (g26Krea3d.models3d.includes(request.model)) return buildG26Krea3dPayload(g26Krea3d.build3d(request), apiKey, options);
  const model = String(request.model || '').trim().toLowerCase();
  if (!HUNYUAN3D_MODELS.has(model)) throw new Error(`未知 Hunyuan 3D 模型：${model || '(空)'}`);
  const prompt = String(request.prompt || '').trim();
  if (!prompt) throw new Error('Hunyuan 3D 必须填写提示词');
  const faceCount = normalizePositiveInteger(request.face_count ?? request.faceCount, 500000, 10000, 1500000, 'face_count ');
  const generateType = String(request.generate_type || request.generateType || 'Normal').trim();
  if (!HUNYUAN3D_GENERATE_TYPES.has(generateType)) throw new Error(`Hunyuan 3D 不支持 generate_type ${generateType}`);
  const refs = normalizeList(request.images || request.refImages);
  if (model === HUNYUAN3D_TEXT_MODEL && refs.length) throw new Error('文生 3D 不接受参考图');
  if (model === HUNYUAN3D_IMAGE_MODEL && (refs.length < 1 || refs.length > 8)) throw new Error('图生 3D 必须提供 1-8 张有序视图');
  const payload = { model, prompt, face_count: faceCount, enable_pbr: request.enable_pbr === true || request.enablePbr === true, generate_type: generateType };
  if (refs.length) {
    payload.images = [];
    for (const source of refs) {
      payload.images.push(await uploadMedia(source, 'image', apiKey, {
        ...options,
        maxBytes: IMAGE_REFERENCE_MAX_BYTES,
        allowedMimes: ['image/jpeg', 'image/png'],
        cacheVariant: 'hunyuan3d-v31-image',
      }));
    }
  }
  return { payload, model, taskType: model === HUNYUAN3D_IMAGE_MODEL ? 'i3d' : 't3d' };
}

async function submitHunyuan3dTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('请先填写贞贞的平价AI小屋 API Key');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const built = await buildHunyuan3dPayload(request, apiKey, options);
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/3d/generations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify(built.payload),
  }, options, 'seedance.nz Hunyuan 3D 任务提交');
  const data = await responseJson(response, 'seedance.nz Hunyuan 3D 任务提交');
  if (!response.ok) throw createUpstreamError(data, response);
  const taskId = requiredTaskId(data?.task_id || data?.id || data?.data?.task_id || data?.data?.id, 'seedance.nz Hunyuan 3D 任务提交', response);
  return { taskId, model: built.model, taskType: built.taskType, ...safeProviderTrace(response, data, { pollCount: 0 }) };
}

function model3dResultUrls(value) {
  const urls = [];
  const visit = (item) => {
    if (typeof item === 'string') { if (/^https?:\/\//i.test(item.trim())) urls.push(item.trim()); return; }
    if (Array.isArray(item)) { item.forEach(visit); return; }
    if (!item || typeof item !== 'object') return;
    Object.values(item).forEach(visit);
  };
  visit(value);
  const score = (url) => {
    let pathname = '';
    try { pathname = new URL(url).pathname.toLowerCase(); } catch {}
    if (pathname.endsWith('.glb')) return 100;
    if (pathname.endsWith('.gltf')) return 80;
    if (pathname.endsWith('.zip')) return 10;
    return 0;
  };
  return [...new Set(urls)].sort((a, b) => score(b) - score(a));
}

async function queryHunyuan3dTask(taskId, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('缺少贞贞的平价AI小屋 API Key');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/3d/generations/${encodeURIComponent(taskId)}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  }, options, 'seedance.nz Hunyuan 3D 任务查询');
  const data = await responseJson(response, 'seedance.nz Hunyuan 3D 任务查询');
  if (!response.ok) throw createUpstreamError(data, response);
  const record = data?.data && typeof data.data === 'object' ? data.data : data;
  const status = normalizeImageTaskStatus(record?.status || data?.status);
  // A successful Hunyuan response can include previews and ZIP sidecars beside
  // the actual GLB. Keep only the highest-confidence renderable model so the
  // materializer and 3D preview never receive an unrelated attachment.
  const tripo3d = require('./tripo3d');
  const model = String(record.model || record.data?.model || options.model || '');
  if(options.model && model!==options.model)throw new Error('3D result model mismatch');
  const tripoResult = status === 'succeeded' ? model===NOV21_CONTRACT.miora.model ? require('./miora3d').parseFiles(record) : tripo3d.MODELS.includes(model) ? tripo3d.parseFiles(record) : null : null;
  const isHunyuan36 = dec02.model3d.includes(model);
  const content = record.data?.content || record.content || {};
  const rankedModelUrls = status === 'succeeded' ? tripoResult ? tripoResult.modelUrls : isHunyuan36
    ? model3dResultUrls([record.result_url, content.file_url, content.file_urls]) : model3dResultUrls(record) : [];
  const modelUrls = isHunyuan36 ? rankedModelUrls : rankedModelUrls.slice(0, 1);
  return {
    status,
    progress: safeProgress(record?.progress ?? data?.progress),
    modelUrl: modelUrls[0] || null,
    modelUrls,
    model,
    ...(tripoResult || {}),
    failReason: status === 'failed' ? String(record?.fail_reason || record?.failReason || record?.data?.error?.message || record?.message || data?.message || '3D 任务失败') : null,
    ...safeProviderTrace(response, data),
  };
}

async function submitMinimaxH3ContextIrTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('请先在 API 设置中填写“贞贞的平价AI小屋 API Key”');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const built = await buildMinimaxH3ContextIrPayload(request, apiKey, options);
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/video/generations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(built.payload),
  }, options, 'seedance.nz MiniMax H3 Context IR 任务提交');
  const data = await responseJson(response, 'seedance.nz MiniMax H3 Context IR 任务提交');
  if (!response.ok) throw createUpstreamError(data, response);
  const taskId = requiredTaskId(
    data?.task_id || data?.id || data?.data?.task_id || data?.data?.id,
    'seedance.nz MiniMax H3 Context IR 任务提交',
    response,
  );
  return {
    taskId,
    model: built.model,
    taskType: built.taskType,
    ...safeProviderTrace(response, data, { pollCount: 0 }),
  };
}

function normalizeMinimaxH3ContextIrStatus(value) {
  const status = String(value || '').trim().toUpperCase();
  if (['SUCCESS', 'SUCCEEDED', 'COMPLETED'].includes(status)) return 'succeeded';
  if (['FAILURE', 'FAILED', 'CANCELED', 'CANCELLED'].includes(status)) return 'failed';
  if (['IN_PROGRESS', 'PROCESSING', 'RUNNING'].includes(status)) return 'running';
  return 'pending';
}

async function queryMinimaxH3ContextIrTask(taskId, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('缺少贞贞的平价AI小屋 API Key');
  const safeTaskId = requiredTaskId(taskId, 'seedance.nz MiniMax H3 Context IR 任务查询');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const response = await fetchProviderResponse(
    fetchImpl,
    `${baseUrl}/v1/video/generations/${encodeURIComponent(safeTaskId)}`,
    { headers: { Authorization: `Bearer ${apiKey}` } },
    options,
    'seedance.nz MiniMax H3 Context IR 任务查询',
  );
  const data = await responseJson(response, 'seedance.nz MiniMax H3 Context IR 任务查询');
  if (!response.ok) throw createUpstreamError(data, response);
  const record = data?.data && typeof data.data === 'object' ? data.data : data;
  const status = normalizeMinimaxH3ContextIrStatus(record?.status || data?.status);
  const resultText = status === 'succeeded'
    ? String(record?.result_text || data?.result_text || '').trim()
    : '';
  if (status === 'succeeded' && !resultText) {
    throw invalidResponseError('seedance.nz MiniMax H3 Context IR 任务完成但缺少 result_text', response);
  }
  const failReason = status === 'failed'
    ? String(
      record?.fail_reason
      || record?.failReason
      || record?.error?.message
      || data?.message
      || 'MiniMax H3 Context IR 任务失败',
    ).trim() || 'MiniMax H3 Context IR 任务失败'
    : null;
  return {
    status,
    progress: safeProgress(record?.progress ?? data?.progress),
    resultText,
    failReason,
    ...safeProviderTrace(response, data),
  };
}

async function submitFlux3Task(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('请先在 API 设置中填写“贞贞的平价AI小屋 API Key”');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const built = await buildFlux3Payload(request, apiKey, options);
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/videos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(built.payload),
  }, options, 'seedance.nz FLUX 3 Video 任务提交');
  const data = await responseJson(response, 'seedance.nz FLUX 3 Video 任务提交');
  if (!response.ok) throw createUpstreamError(data, response);
  const taskId = requiredTaskId(data?.id || data?.task_id || data?.data?.id, 'seedance.nz FLUX 3 Video 任务提交', response);
  return { taskId, model: built.model, taskType: built.taskType, ...safeProviderTrace(response, data, { pollCount: 0 }) };
}

async function submitTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('请先在 API 设置中填写“贞贞的平价AI小屋 API Key”');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const built = await buildPayload(request, apiKey, options);
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/videos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(built.payload),
  }, options, 'seedance.nz 任务提交');
  const data = await responseJson(response, 'seedance.nz 任务提交');
  if (!response.ok) throw createUpstreamError(data, response);
  const taskId = requiredTaskId(data?.id || data?.task_id || data?.data?.id, 'seedance.nz 任务提交', response);
  return { taskId, taskType: built.taskType, model: built.model, ...safeProviderTrace(response, data, { pollCount: 0 }) };
}

function normalizeStatus(value) {
  const status = String(value || '').trim().toLowerCase();
  if (status === 'completed' || status === 'success' || status === 'succeeded') return 'succeeded';
  if (status === 'failed' || status === 'failure' || status === 'cancelled' || status === 'canceled') return 'failed';
  if (status === 'in_progress' || status === 'processing' || status === 'running') return 'running';
  return 'pending';
}

async function queryTask(taskId, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('缺少贞贞的平价AI小屋 API Key');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const response = await fetchProviderResponse(fetchImpl, `${baseUrl}/v1/videos/${encodeURIComponent(taskId)}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  }, options, 'seedance.nz 任务查询');
  const data = await responseJson(response, 'seedance.nz 任务查询');
  if (!response.ok) throw createUpstreamError(data, response);
  const status = normalizeStatus(data?.status || data?.data?.status);
  const metadata = data?.metadata || data?.data?.metadata || {};
  return {
    status,
    progress: safeProgress(data?.progress ?? data?.data?.progress),
    videoUrl: status === 'succeeded'
      ? String(metadata?.url || data?.url || data?.data?.url || '').trim() || null
      : null,
    draftTaskId: status === 'succeeded' ? String(data?.data?.content?.draft_task_id || data?.content?.draft_task_id || metadata?.draft_task_id || '').trim() : '',
    lastFrameUrl: status === 'succeeded' ? String(metadata?.last_frame_url || data?.data?.content?.last_frame_url || data?.content?.last_frame_url || '').trim() : '',
    draftCache: status === 'succeeded'
      ? String(metadata?.draft_cache || data?.draft_cache || data?.data?.draft_cache || '').trim() || null
      : null,
    failReason: status === 'failed' ? 'Seedance 任务失败' : null,
    ...safeProviderTrace(response, data),
  };
}

async function queryMinimaxH3V2Task(taskId, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('缺少贞贞的平价AI小屋 API Key');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const safeTaskId = requiredTaskId(taskId, 'seedance.nz MiniMax-H3 V2 任务查询');
  const response = await fetchProviderResponse(
    fetchImpl,
    `${baseUrl}/v2/query/video_generation/${encodeURIComponent(safeTaskId)}`,
    { headers: { Authorization: `Bearer ${apiKey}` } },
    options,
    'seedance.nz MiniMax-H3 V2 任务查询',
  );
  const data = await responseJson(response, 'seedance.nz MiniMax-H3 V2 任务查询');
  if (!response.ok) throw createUpstreamError(data, response);
  const task = data?.task;
  if (!task || typeof task !== 'object' || Array.isArray(task)) {
    throw invalidResponseError('seedance.nz MiniMax-H3 V2 任务查询', response);
  }
  const status = normalizeStatus(task.status);
  const videoUrl = String(task?.content?.url || '').trim();
  const failureCode = safeUpstreamCode(task.error, responseBoundaries.get(response)?.sensitiveValues || []);
  return {
    status,
    progress: status === 'succeeded' ? 100 : status === 'running' ? 40 : 10,
    videoUrl: status === 'succeeded' ? videoUrl || null : null,
    failReason: status === 'failed'
      ? failureCode ? `MiniMax-H3 任务失败（${failureCode}）` : 'MiniMax-H3 任务失败'
      : null,
    ...safeProviderTrace(response, data),
  };
}

async function queryFashVsrTask(taskId, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('缺少贞贞的平价AI小屋 API Key');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const response = await fetchProviderResponse(
    fetchImpl,
    `${baseUrl}/v1/video/generations/${encodeURIComponent(taskId)}`,
    { headers: { Authorization: `Bearer ${apiKey}` } },
    options,
    'seedance.nz FlashVSR 任务查询',
  );
  const data = await responseJson(response, 'seedance.nz FlashVSR 任务查询');
  if (!response.ok) throw createUpstreamError(data, response);
  const body = data?.data && typeof data.data === 'object' ? data.data : data;
  const status = normalizeStatus(body?.status || body?.data?.status);
  const videoUrl = String(
    body?.result_url
    || body?.resultUrl
    || body?.video_url
    || body?.videoUrl
    || body?.data?.result_url
    || body?.data?.content?.video_url
    || body?.content?.video_url
    || '',
  ).trim();
  return {
    status,
    progress: safeProgress(body?.progress ?? body?.data?.progress),
    videoUrl: status === 'succeeded' ? videoUrl || null : null,
    failReason: status === 'failed' ? 'FlashVSR 视频超分任务失败' : null,
    ...safeProviderTrace(response, data),
  };
}

async function queryLegacyVideoTask(taskId, apiKey, options = {}, label = 'Vosr2 视频超分') {
  if (!String(apiKey || '').trim()) throw new Error('缺少贞贞的平价AI小屋 API Key');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const response = await fetchProviderResponse(
    fetchImpl,
    `${baseUrl}/v1/video/generations/${encodeURIComponent(taskId)}`,
    { headers: { Authorization: `Bearer ${apiKey}` } },
    options,
    `seedance.nz ${label}任务查询`,
  );
  const data = await responseJson(response, `seedance.nz ${label}任务查询`);
  if (!response.ok) throw createUpstreamError(data, response);
  const body = data?.data && typeof data.data === 'object' && (!data.status || data.data.status) ? data.data : data;
  if (options.expectedModel && [data?.model, body?.model, body?.data?.model].filter(Boolean).some(model => model !== options.expectedModel)) {
    throw boundaryError('Provider returned a different video model', 'DEC06_VIDEO_MODEL_MISMATCH', 502);
  }
  const status = normalizeStatus(body?.status || body?.data?.status);
  if (options.expectedModel==='drama-script') {
    const content=body?.data?.content || body?.content || {};
    const text=body?.result_text ?? body?.data?.result_text ?? content.result_text;
    const urls=[body?.result_url,content.file_url,...(Array.isArray(content.file_urls)?content.file_urls:[])];
    return {status,progress:safeProgress(body?.progress), ...safeProviderTrace(response,data),
      resultText:status==='succeeded' && typeof text==='string' ? text.trim() : '',
      fileUrls:status==='succeeded' ? [...new Set(urls.filter(u=>typeof u==='string' && /^https:\/\//.test(u) && !/\/v1\/videos\/[^/]+\/content(?:\?|$)/.test(u)))] : []};
  }
  const videoUrl = String(
    body?.result_url
    || body?.resultUrl
    || body?.video_url
    || body?.videoUrl
    || body?.data?.result_url
    || body?.data?.content?.video_url
    || body?.content?.video_url
    || '',
  ).trim();
  const listed = body?.data?.content?.video_urls || body?.content?.video_urls || body?.metadata?.video_urls;
  const listComplete = Array.isArray(listed) && listed.length > 0 && listed.every(value => typeof value === 'string' && value.trim());
  const videoUrls = Array.isArray(listed) ? listed.filter((value) => typeof value === 'string' && value.trim()).map((value) => value.trim()) : [];
  // A complete edit list already contains the primary clip first; a freshly
  // signed result_url may point at the same file with a different query.
  if (options.expectedModel==='comfyui-h3-video-edit' && videoUrl && videoUrls.length===1 &&
      videoUrls[0].split('?')[0]!==videoUrl.split('?')[0]) videoUrls.unshift(videoUrl);
  const draftMetadata = [body?.metadata, body?.data?.metadata, body?.data?.content?.metadata, body?.content?.metadata, body?.data?.content, body?.content, data?.metadata];
  const lastFrameUrl = options.readLastFrame && status === 'succeeded'
    ? draftMetadata.map(meta => meta?.last_frame_url || meta?.last_frame_image?.url || meta?.lastFrameUrl).find(url => typeof url === 'string' && /^https?:\/\//i.test(url))
    : undefined;
  const isOwnDraft = options.readDraftId && status === 'succeeded'
    && draftMetadata.some(meta => meta?.draft_task_id === taskId);
  if (options.requireVideoList && !listComplete) videoUrls.length = 0;
  else if (!videoUrls.length && videoUrl) videoUrls.push(videoUrl);
  return {
    status,
    progress: safeProgress(body?.progress ?? body?.data?.progress),
    videoUrl: status === 'succeeded' ? (options.preserveVideoUrls ? videoUrls[0] : videoUrl) || null : null,
    ...(options.preserveVideoUrls ? { videoUrls: status === 'succeeded' ? videoUrls : [] } : {}),
    ...(isOwnDraft ? { draftTaskId: taskId } : {}),
    ...(lastFrameUrl ? {lastFrameUrl} : {}),
    failReason: status === 'failed' ? `${label}任务失败` : null,
    ...safeProviderTrace(response, data),
  };
}

async function submitMotionVideoTask(request, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw motionError('请先设置贞贞的平价AI小屋 API Key');
  const built = buildMotionVideoPayload(request);
  if (built.operation === 'revise') {
    // Read-only ownership/completion preflight. Never use a paid submit to test a base task.
    const base = await queryMotionVideoTask(built.payload.motion.revise_from, apiKey, { ...options, model: built.model });
    if (base.status !== 'succeeded') throw motionError('请选择自己已完成的代码动画作为修改基准', 'MOTION_BASE_NOT_COMPLETED', 409);
  }
  const response = await fetchProviderResponse(getFetchImpl(options), `${cleanBaseUrl(options.baseUrl)}/v1/video/generations`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` }, body: JSON.stringify(built.payload),
  }, options, 'seedance.nz 代码动画提交');
  const data = await responseJson(response, 'seedance.nz 代码动画提交');
  if (!response.ok || data?.success === false) throw createUpstreamError(data, response);
  const taskId = requiredTaskId(data?.task_id || data?.id || data?.data?.task_id || data?.data?.id, 'seedance.nz 代码动画提交', response);
  return { taskId, model: built.model, operation: built.operation, ...safeProviderTrace(response, data, { pollCount: 0 }) };
}

async function queryMotionVideoTask(taskId, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw motionError('请先设置贞贞的平价AI小屋 API Key');
  const id = requiredTaskId(taskId, 'seedance.nz 代码动画查询');
  const response = await fetchProviderResponse(getFetchImpl(options), `${cleanBaseUrl(options.baseUrl)}/v1/video/generations/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  }, options, 'seedance.nz 代码动画查询');
  const data = await responseJson(response, 'seedance.nz 代码动画查询');
  if (!response.ok || data?.success === false) throw createUpstreamError(data, response);
  return { ...normalizeMotionVideoResponse(data, { model: options.model, secrets: [apiKey] }), ...safeProviderTrace(response, data) };
}

async function queryTopazVideoTask(taskId, apiKey, options = {}) {
  // Reuse the legacy transport/status mapping, while preserving the full Topaz output list.
  return queryLegacyVideoTask(taskId, apiKey, { ...options, preserveVideoUrls: true }, 'Topaz 视频修复');
}

async function queryVosr2VideoTask(taskId, apiKey, options = {}) {
  return queryLegacyVideoTask(taskId, apiKey, options);
}

async function queryViduTask(taskId, apiKey, options = {}) {
  if (!VIDU_Q4_MODELS.has(String(options.model || ''))) return queryTask(taskId, apiKey, options);
  // Same documented legacy envelope; Q3 keeps its existing modern route.
  return queryLegacyVideoTask(taskId, apiKey, options, 'Vidu Q4 ');
}

function animateMotionTransferResultUrl(body) {
  const candidates = [
    body?.result_url,
    body?.resultUrl,
    body?.video_url,
    body?.videoUrl,
    body?.data?.result_url,
    body?.data?.content?.video_url,
    body?.content?.video_url,
    body?.data?.content?.video_urls,
    body?.content?.video_urls,
  ];
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      const first = candidate.find((value) => typeof value === 'string' && value.trim());
      if (first) return first.trim();
    } else if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
  }
  return '';
}

async function queryAnimateMotionTransferTask(taskId, apiKey, options = {}) {
  if (!String(apiKey || '').trim()) throw new Error('缺少贞贞的平价AI小屋 API Key');
  const fetchImpl = getFetchImpl(options);
  const baseUrl = cleanBaseUrl(options.baseUrl);
  const response = await fetchProviderResponse(
    fetchImpl,
    `${baseUrl}/v1/video/generations/${encodeURIComponent(taskId)}`,
    { headers: { Authorization: `Bearer ${apiKey}` } },
    options,
    'seedance.nz Animate Motion Transfer 任务查询',
  );
  const data = await responseJson(response, 'seedance.nz Animate Motion Transfer 任务查询');
  if (!response.ok) throw createUpstreamError(data, response);
  const body = data?.data && typeof data.data === 'object' ? data.data : data;
  const status = normalizeStatus(body?.status || body?.data?.status);
  const videoUrl = animateMotionTransferResultUrl(body);
  return {
    status,
    progress: safeProgress(body?.progress ?? body?.data?.progress),
    videoUrl: status === 'succeeded' ? videoUrl || null : null,
    failReason: status === 'failed'
      ? String(body?.fail_reason || body?.failReason || body?.data?.error?.message || 'Animate Motion Transfer 任务失败')
      : null,
    ...safeProviderTrace(response, data),
  };
}

function resetCachesForTests() {
  uploadCache.clear();
  uploadQueues.clear();
}

module.exports = {
  buildMagi2VideoPayload, submitMagi2VideoTask, queryMagi2VideoTask, decideStructured,
  buildHappyWanVideoPayload, submitHappyWanVideoTask, queryHappyWanVideoTask,
  buildDec06VideoPayload, submitDec06VideoTask, queryDec06VideoTask,
  H3_TURBO_CONTRACT, buildH3TurboPayload, submitH3TurboVideoTask, queryH3TurboVideoTask,
  VIDU_Q4_MODELS,
  FLUX3_IMAGE_MODEL,
  NOV19_CONTRACT, NOV19_AUDIO_MODELS,
  MAI_IMAGE_CONTRACT,
  MOSS_IMAGE_CONTRACT,
  MAI_IMAGE_MODELS,
  ZHENZHEN_IMAGE_NB_21_MODEL,
  buildViduQ4Payload,
  queryViduTask,
  BASE_URL,
  HAILUO23_I2V_MODELS,
  HAILUO23_MODELS,
  HAILUO23_RESOLUTIONS,
  HAILUO23_SECONDS,
  HAILUO23_T2V_MODELS,
  HAILUO_H3_I2V_MODEL,
  HAILUO_H3_GLOBAL_I2V_MODEL,
  HAILUO_H3_GLOBAL_MULTI_MODEL,
  HAILUO_H3_GLOBAL_T2V_MODEL,
  HAILUO_H3_I2V_MODELS,
  HAILUO_H3_MODELS,
  HAILUO_H3_MULTI_MODEL,
  HAILUO_H3_MULTI_MODELS,
  HAILUO_H3_RESOLUTIONS,
  HAILUO_H3_SECONDS,
  HAILUO_H3_MAX_MODELS,
  HAILUO_H3_MAX_RATIOS,
  HAILUO_H3_MAX_RESOLUTIONS,
  HAILUO_H3_MAX_STANDARD_RESOLUTIONS,
  HAILUO_H3_MAX_TURBO_RESOLUTIONS,
  HAILUO_H3_MAX_TURBO_MODELS,
  HAILUO_H3_MAX_T2V_MODELS,
  HAILUO_H3_MAX_I2V_MODELS,
  HAILUO_H3_T2V_MODEL,
  HAILUO_H3_T2V_MODELS,
  HAILUO_MODELS,
  MINIMAX_H3_V2_MODEL,
  MINIMAX_H3_V2_RESOLUTIONS,
  MINIMAX_H3_V2_FIXED_RATIOS,
  MINIMAX_H3_V2_RATIOS,
  MINIMAX_H3_V2_AUDIO_MODES,
  MINIMAX_H3_V2_MAX_REFERENCE_IMAGES,
  MINIMAX_H3_V2_MAX_REFERENCE_VIDEOS,
  MINIMAX_H3_V2_MAX_REFERENCE_AUDIOS,
  MINMAX_H3_CONTEXT_IR_IMAGE_MODEL,
  MINMAX_H3_CONTEXT_IR_MAX_AUDIOS,
  MINMAX_H3_CONTEXT_IR_MAX_IMAGES,
  MINMAX_H3_CONTEXT_IR_MAX_VIDEOS,
  MINMAX_H3_CONTEXT_IR_MODELS,
  MINMAX_H3_CONTEXT_IR_MULTIMODAL_MODEL,
  MINMAX_H3_CONTEXT_IR_MULTIMODAL_RATIOS,
  MINMAX_H3_CONTEXT_IR_SECONDS,
  MINMAX_H3_CONTEXT_IR_TEXT_MODEL,
  MINMAX_H3_CONTEXT_IR_TEXT_RATIOS,
  FLUX3_DRAFT_ENHANCE_MODELS,
  FLUX3_I2V_MODELS,
  FLUX3_RATIOS,
  FLUX3_RESOLUTIONS,
  FLUX3_SECONDS,
  FLUX3_T2V_MODELS,
  FLUX3_V2V_MODELS,
  FLUX3_VIDEO_MODELS,
  MINIMAX_H3_OW_I2V_MODEL,
  MINIMAX_H3_OW_I2V_MODELS,
  MINIMAX_H3_OW_FAST_I2V_MODEL,
  MINIMAX_H3_OW_FAST_FL2VA_AUDIO_MODEL,
  MINIMAX_H3_OW_FAST_MODELS,
  MINIMAX_H3_OW_FAST_REF2VA_AUDIO_MODEL,
  MINIMAX_H3_OW_FAST_R2V_MODEL,
  MINIMAX_H3_OW_FAST_T2V_MODEL,
  MINIMAX_H3_OW_AUDIO_DRIVE_MODELS,
  MINIMAX_H3_OW_MODELS,
  MINIMAX_H3_OW_R2V_MODEL,
  MINIMAX_H3_OW_R2V_MODELS,
  MINIMAX_H3_OW_RESOLUTIONS,
  MINIMAX_H3_OW_SECONDS,
  MINIMAX_H3_OW_T2V_MODEL,
  MINIMAX_H3_OW_T2V_MODELS,
  KLING_EDIT_MODELS,
  KLING_I2V_MODELS,
  KLING_MODELS,
  KLING_V4_MODELS,
  KLING_R2V_MODELS,
  KLING_SECONDS,
  KLING_T2V_MODELS,
  KLING_VIDEO_MODELS,
  VIDU_Q3_I2V_MODELS,
  VIDU_Q3_MODELS,
  VIDU_Q3_R2V_MODELS,
  VIDU_Q3_RESOLUTIONS,
  VIDU_Q3_SECONDS,
  VIDU_Q3_SHORT_PLAY_MODELS,
  VIDU_Q3_START_END_MODELS,
  VIDU_Q3_T2V_MODELS,
  VIDU_Q3_VIDEO_MODELS,
  HAPPYHORSE_MODELS,
  HAPPYHORSE_RESOLUTIONS,
  IMAGE_MODEL_PAIRS,
  IMAGE_MODELS,
  IMAGE_RESOLUTIONS,
  SEEDREAM_LAYER_DECOMPOSITION_MODEL,
  DOLA_SEEDREAM_LAYER_DECOMPOSITION_MODEL,
  SEEDREAM_LAYER_DECOMPOSITION_MODELS,
  SEEDREAM_LAYER_RESOLUTIONS,
  QWEN_IMAGE_30_I2I_MODELS,
  QWEN_IMAGE_30_MODELS,
  QWEN_IMAGE_30_RATIOS,
  QWEN_IMAGE_30_RESOLUTIONS,
  QWEN_IMAGE_30_T2I_MODELS,
  QWEN_IMAGE_GLOBAL_21_MODEL,
  QWEN_IMAGE_GLOBAL_21_RATIOS,
  QWEN_IMAGE_GLOBAL_21_RESOLUTIONS,
  WAN27_GLOBAL_T2I_MODEL,
  WAN27_GLOBAL_I2I_MODEL,
  WAN27_GLOBAL_I2I_PRO_MODEL,
  WAN27_GLOBAL_I2I_MODELS,
  WAN27_GLOBAL_IMAGE_MODELS,
  MIDJOURNEY_ACTION_SPECS,
  MIDJOURNEY_ANIMATE_MODES,
  MIDJOURNEY_BATCH_SIZES,
  MIDJOURNEY_DIMENSIONS,
  MIDJOURNEY_DIRECTIONS,
  MIDJOURNEY_MOTIONS,
  MIDJOURNEY_QUALITIES,
  MIDJOURNEY_SPEEDS,
  MIDJOURNEY_VERSIONS,
  MIDJOURNEY_VIDEO_TYPES,
  ZHENZHEN_IMAGE_G2_I2I_MODEL,
  ZHENZHEN_IMAGE_G2_MODELS,
  ZHENZHEN_IMAGE_G2_RATIOS,
  ZHENZHEN_IMAGE_G2_T2I_MODEL,
  ZHENZHEN_APIMART_IMAGE_MODELS,
  ZHENZHEN_APIMART_VIDEO_MODELS,
  ZHENZHEN_IMAGE_G_V2_LOWPRICE_MODEL,
  ZHENZHEN_IMAGE_G25_BACKGROUNDS,
  ZHENZHEN_IMAGE_G25_FLARE_MODEL,
  ZHENZHEN_IMAGE_G25_LOWPRICE_MODEL,
  ZHENZHEN_IMAGE_G25_LOWPRICE_SIZES,
  ZHENZHEN_IMAGE_G25_MODELS,
  ZHENZHEN_IMAGE_G25_MODERATION,
  ZHENZHEN_IMAGE_G25_OFFICIAL_MODELS,
  ZHENZHEN_IMAGE_G25_OFFICIAL_SIZES,
  ZHENZHEN_IMAGE_G25_OUTPUT_FORMATS,
  ZHENZHEN_IMAGE_G25_QUALITIES,
  ZHENZHEN_IMAGE_G25_RESOLUTIONS,
  ZHENZHEN_IMAGE_G25_SUNBURST_MODEL,
  ZHENZHEN_IMAGE_GK_V2_MODEL,
  ZHENZHEN_IMAGE_GK_V2_EDIT_MODEL,
  ZHENZHEN_IMAGE_GK_V2_SEGMENT_MODEL,
  ZHENZHEN_IMAGE_GK_V2_REGION_EDIT_MODEL,
  ZHENZHEN_IMAGE_GK_V15_EDIT_MODEL,
  ZHENZHEN_IMAGE_GK_V15_MODEL,
  ZHENZHEN_IMAGE_NB_2_LITE_MODEL,
  ZHENZHEN_IMAGE_NB_2_MODEL,
  ZHENZHEN_IMAGE_NB_PRO_MODEL,
  ZHENZHEN_IMAGE_NB_MODELS,
  ZHENZHEN_VIDEO_G_OMNI_FLASH_MODEL,
  ZHENZHEN_VIDEO_G_OMNI_FLASH_LOWPRICE_MODEL,
  ZHENZHEN_VIDEO_G_OMNI_11_FLASH_LOWPRICE_MODEL,
  ZHENZHEN_VIDEO_GK_V15_MODEL,
  ZHENZHEN_VIDEO_V31_FAST_MODEL,
  ZHENZHEN_VIDEO_V31_LITE_MODEL,
  ZHENZHEN_VIDEO_V31_QUALITY_MODEL,
  ZHENZHEN_UPSCALER_MODEL,
  ZHENZHEN_UPSCALER_RESOLUTIONS,
  FASHVSR_VIDEO_UPSCALE_MODEL,
  VOSR2_IMAGE_UPSCALE_MODEL,
  VOSR2_VIDEO_UPSCALE_MODEL,
  ANIMATE_MOTION_TRANSFER_MODEL,
  ANIMATE_MOTION_TRANSFER_RESOLUTIONS,
  ANIMATE_MOTION_TRANSFER_POSE_METHODS,
  HUNYUAN3D_TEXT_MODEL,
  HUNYUAN3D_IMAGE_MODEL,
  HUNYUAN3D_MODELS,
  HUNYUAN3D_GENERATE_TYPES,
  PROVIDER_ID,
  RATIOS,
  RESOLUTIONS,
  SEEDANCE25_I2V_MODELS,
  SEEDANCE25_MODELS,
  SEEDANCE25_MULTI_MODELS,
  SEEDANCE25_MULTI_LIMITS,
  SEEDANCE25_RESOLUTIONS,
  SEEDANCE25_T2V_MODELS,
  SEED_AUDIO_FORMATS,
  SEED_AUDIO_MODEL,
  SEED_AUDIO_SAMPLE_RATES,
  QWEN3_TTS_FLASH_MODEL,
  QWEN3_TTS_INSTRUCT_FLASH_MODEL,
  QWEN3_TTS_MODELS,
  QWEN3_TTS_LANGUAGE_TYPES,
  MINIMAX_MUSIC_MODEL,
  MINIMAX_SPEECH_HD_MODEL,
  MINIMAX_SPEECH_TURBO_MODEL,
  MINIMAX_VOICE_CLONE_MODEL,
  MINIMAX_SPEECH_MODELS,
  MINIMAX_AUDIO_MODELS,
  MINIMAX_AUDIO_FORMATS,
  MINIMAX_SAMPLE_RATES,
  MINIMAX_BITRATES,
  MINIMAX_LANGUAGE_BOOSTS,
  MUREKA_BGM_MODELS,
  FLOWMUSIC_MODEL,
  FLOWMUSIC_VERSIONS,
  FLOWMUSIC_FORMATS,
  FLOWMUSIC_VIDEO_PRESETS,
  FLOWMUSIC_ACTION_SPECS,
  SEEDANCE_NZ_AUDIO_MODELS,
  SUNO_ACTION_SPECS,
  SUNO_V6_VERSIONS,
  SUNO_VERSIONS,
  WHISPER_MODEL,
  WHISPER_RESPONSE_FORMATS,
  WAN27_SPICY_MODEL,
  WAN27_SPICY_RESOLUTIONS,
  WAN30_I2V_MODELS,
  WAN30_R2V_MODELS,
  WAN30_MODELS,
  WAN30_THINKING_MODELS,
  WAN30_SECONDS,
  WAN30_RESOLUTIONS,
  WAN30_RATIOS,
  buildAudioPayload,
  buildFlowMusicPayload,
  buildSunoMusicPayload,
  buildHailuoPayload,
  buildMinimaxH3ContextIrPayload,
  buildFlux3Payload,
  buildKlingPayload,
  buildUpscalerPayload,
  buildFashVsrPayload,
  buildVosr2ImagePayload,
  TOPAZ_VIDEO_CONTRACT,
  buildTopazVideoPayload,
  submitTopazVideoTask,
  queryTopazVideoTask,
  buildMotionVideoPayload,
  submitMotionVideoTask,
  queryMotionVideoTask,
  buildVosr2VideoPayload,
  buildAnimateMotionTransferPayload,
  buildViduPayload,
  buildHappyHorsePayload,
  buildWan30Payload,
  buildWanPayload,
  buildPayload,
  buildSeedance25Payload,
  buildApimartImagePayload,
  buildApimartVideoPayload,
  buildHunyuan3dPayload,
  buildImagePayload,
  buildSeedreamLayerDecompositionPayload,
  buildQwenImage30Payload,
  buildQwenImageGlobal21Payload,
  buildWan27GlobalImagePayload,
  buildMidjourneyPayload,
  buildZhenzhenImageG2Payload,
  deriveTaskType,
  fetchRemote: secureFetch,
  normalizePromptMentions,
  normalizeResolution,
  queryImageTask,
  submitHunyuan3dTask,
  queryHunyuan3dTask,
  queryMinimaxH3ContextIrTask,
  queryMidjourneyTask,
  queryAudioTask,
  queryFlowMusicTask,
  querySunoMusicTask,
  queryTask,
  queryMinimaxH3V2Task,
  queryFashVsrTask,
  queryVosr2VideoTask,
  queryAnimateMotionTransferTask,
  resetCachesForTests,
  resolveModel,
  seedancePublicDnsLookup,
  submitAudioTask, qwen4Speech,
  submitFlowMusicTask,
  submitSunoMusicTask,
  submitHailuoTask,
  submitFlux3Task,
  submitKlingTask,
  queryKlingV4Task,
  submitUpscalerTask,
  queryUpscalerTask,
  submitFashVsrTask,
  submitVosr2VideoTask,
  submitAnimateMotionTransferTask,
  submitViduTask,
  submitHappyHorseTask,
  buildPreviewMuseFluxPayload, submitMuseVideoTask, queryMuseVideoTask,
  buildHeygenPayload, submitHeygenVideoTask, queryHeygenVideoTask,
  submitImageTask,
  submitMinimaxH3ContextIrTask,
  submitMidjourneyAction,
  submitTask,
  submitWanTask,
  transcribeAudio,
  uploadMedia,
  normalizeMidjourneyResponse,
};
