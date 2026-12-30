import { isPreviewImage, isFluxVariant, buildPreviewImageRequest } from './previewMuseFlux';
import {NEW_IMAGE_CONTRACT as nc,isNewImageModel,isAnimaModel,newImageSettings,buildNewImageRequest} from './g26Krea';
import { ZHENZHEN_IMAGE_G25_MODELS, ZHENZHEN_IMAGE_G25_LOWPRICE_MODEL, ZHENZHEN_IMAGE_G25_RESOLUTIONS,
  ZHENZHEN_IMAGE_G25_LOWPRICE_SIZES, ZHENZHEN_IMAGE_G25_OFFICIAL_SIZES, ZHENZHEN_IMAGE_G25_QUALITIES,
  ZHENZHEN_IMAGE_G25_OUTPUT_FORMATS, ZHENZHEN_IMAGE_G25_BACKGROUNDS, ZHENZHEN_IMAGE_G25_MODERATION,
  ZHENZHEN_IMAGE_G25_PROMPT_MAX_LENGTH, ZHENZHEN_IMAGE_G25_LOWPRICE_MAX_IMAGES,
  ZHENZHEN_IMAGE_G25_OFFICIAL_MAX_IMAGES, validateGptImage25Size } from '../providers/models';
import { banana3Budget, buildBanana3Budget } from '../../backend/src/shared/banana3BudgetContract.mjs';
import { historyImageBasicSettings } from './historyImageBasicSettings';
import {NOV21,buildLongImageRequest,longImageSettings} from './nov21Models';
import {NOV19,buildKlingImageRequest,klingImageSettings} from './nov19Models';
import { MAI_IMAGE_TAB, isMaiImageModel, buildMaiImageRequest } from './maiImage';
import { MOSS_IMAGE_CONTRACT, buildMossImageRequest, buildMossJcRequest } from './mossImage';

const baseKeys = ['model', 'apiModel', 'aspectRatio', 'sizeLevel', 'imageBuiltinSource', 'providerSource', 'providerId', 'providerModel',
  'zhenzhenImageG25Size', 'zhenzhenImageG25Resolution', 'zhenzhenImageG25Count'];
const officialKeys = ['zhenzhenImageG25CustomWidth', 'zhenzhenImageG25CustomHeight', 'zhenzhenImageG25Quality',
  'zhenzhenImageG25OutputFormat', 'zhenzhenImageG25OutputCompression', 'zhenzhenImageG25Background', 'zhenzhenImageG25Moderation'];

/** Read-only Image G 2.5 preparation. The draft caller separately verifies
 * scope, fixed assets and mention rebinding before confirmation/persistence. */
export function readHistoryBudgetImageInput(data: Record<string, unknown>) {
  const settings = historyImageBasicSettings(data);
  if (!settings) throw new Error('历史未记录完整图像输入，未套用当前默认值');
  if (settings.apiModel === banana3Budget.standard || settings.apiModel === banana3Budget.lowprice) {
    const invalid = () => new Error('历史香蕉3输入不完整或已不兼容，未套用当前默认值');
    const { prompt, referenceImages } = data.historyResolvedInput as { prompt: string; referenceImages: string[] };
    if (settings.model !== 'nano-banana-3' || settings.imageBuiltinSource !== 'seedance-nz'
      || settings.providerSource !== 'zhenzhen' || settings.providerId !== '' || settings.providerModel !== '') throw invalid();
    // The legacy low-price model could only produce opaque images.
    const background = settings.banana3Background ?? (settings.apiModel === banana3Budget.lowprice ? 'opaque' : undefined);
    if (!background) throw invalid();
    try {
      buildBanana3Budget({ model: settings.apiModel, prompt, images: referenceImages, background,
        aspect_ratio: settings.aspectRatio, resolution: settings.sizeLevel });
    } catch { throw invalid(); }
    const keys = ['model', 'apiModel', 'aspectRatio', 'sizeLevel', 'imageBuiltinSource', 'providerSource', 'providerId', 'providerModel'];
    return { settings: { ...Object.fromEntries(keys.map(k => [k, settings[k]])), banana3Background: background }, prompt,
      media: referenceImages.map((url, index) => ({ kind: 'image' as const, url, label: '图片 ' + (index + 1) })) };
  }
  if(isNewImageModel(String(settings.apiModel))){
    const model=String(settings.apiModel),family=nc.g26.models.includes(model)?nc.g26.tab:nc.krea.models.includes(model)?nc.krea.tab:isAnimaModel(model)?nc.anima.tab:nc.zimage.tab;
    const keys=['model','apiModel','aspectRatio','sizeLevel','imageBuiltinSource','providerSource','providerId','providerModel',...Object.keys(newImageSettings(model,{}))];
    const context=data.historyResolvedInput as {prompt:string;referenceImages:string[]},invalid=()=>new Error('历史图像输入不完整或已不兼容，未套用当前默认值');
    if(settings.model!==family||settings.imageBuiltinSource!=='seedance-nz'||settings.providerSource!=='zhenzhen'||settings.providerId!==''||settings.providerModel!==''||keys.some(k=>!Object.hasOwn(settings,k)))throw invalid();
    try{buildNewImageRequest(model,context.prompt,context.referenceImages,settings);}catch{throw invalid();}
    return {settings:Object.fromEntries(keys.map(k=>[k,settings[k]])),prompt:context.prompt,media:context.referenceImages.map((url,index)=>({kind:'image' as const,url,label:`图片 ${index+1}`}))};
  }
  if (isPreviewImage(String(settings.apiModel)) || isFluxVariant(String(settings.apiModel))) {
    const model = String(settings.apiModel), hy = model === 'zhenzhen-image-hy-v3.5-preview', flux = isFluxVariant(model);
    const keys = ['model','apiModel','aspectRatio','sizeLevel','imageBuiltinSource','providerSource','providerId','providerModel',
      ...(hy ? ['hyWidth','hyHeight','hySeed','hyNegativePrompt'] : flux ? ['fluxImageGrounding','fluxImageSafetyTolerance','fluxImageSeed','fluxImageSteps','fluxImageOutputFormat'] : [])];
    const invalid = () => new Error('历史图像参数不完整或已不兼容，未套用当前默认值');
    const context = data.historyResolvedInput as {prompt:string;referenceImages:string[]};
    if (settings.model !== (flux ? 'flux-3-image' : model) || settings.imageBuiltinSource !== 'seedance-nz' || settings.providerSource !== 'zhenzhen'
      || settings.providerId !== '' || settings.providerModel !== '' || keys.some(key => !Object.hasOwn(settings,key))) throw invalid();
    try {buildPreviewImageRequest(model,context.prompt,context.referenceImages,String(settings.aspectRatio),String(settings.sizeLevel),settings);} catch {throw invalid();}
    return {settings:Object.fromEntries(keys.map(key=>[key,settings[key]])),prompt:context.prompt,
      media:context.referenceImages.map((url,index)=>({kind:'image' as const,url,label:`图片 ${index+1}`}))};
  }
  if (settings.model === MOSS_IMAGE_CONTRACT.model) {
    const keys = ['model', 'apiModel', 'aspectRatio', 'sizeLevel', 'imageBuiltinSource', 'providerSource', 'providerId', 'providerModel'];
    const context = data.historyResolvedInput as { prompt: string; referenceImages: string[] };
    const invalid = () => new Error('历史 Moss 输入不完整或已不兼容，未套用当前默认值');
    const jc = settings.apiModel === MOSS_IMAGE_CONTRACT.jc.model || settings.apiModel === MOSS_IMAGE_CONTRACT.krea.model;
    if ((!jc && settings.apiModel !== MOSS_IMAGE_CONTRACT.model) || settings.imageBuiltinSource !== 'seedance-nz'
      || settings.providerSource !== 'zhenzhen' || settings.providerId !== '' || settings.providerModel !== ''
      || (!jc && settings.sizeLevel !== '') || keys.some(key => !Object.hasOwn(settings, key))
      || context.referenceImages.some(url => !url.trim())) throw invalid();
    try {
      if (jc) buildMossJcRequest(context.prompt, context.referenceImages, String(settings.aspectRatio), String(settings.sizeLevel), String(settings.apiModel));
      else buildMossImageRequest(context.prompt, context.referenceImages, String(settings.aspectRatio));
    } catch { throw invalid(); }
    return { settings: Object.fromEntries(keys.map(key => [key, settings[key]])), prompt: context.prompt,
      media: context.referenceImages.map((url, index) => ({ kind: 'image' as const, url, label: `图片 ${index + 1}` })) };
  }
  if(settings.model===NOV19.contract.kling.model){
    const keys=['model','apiModel','aspectRatio','sizeLevel','imageBuiltinSource','providerSource','providerId','providerModel',...Object.keys(NOV21.isImage(String(settings.apiModel))?longImageSettings({}):klingImageSettings({}))],invalid=()=>new Error('Kling image history inputs are incomplete');
    if(settings.apiModel!==NOV19.contract.kling.model&&!NOV21.isImage(String(settings.apiModel))||settings.imageBuiltinSource!=='seedance-nz'||settings.providerSource!=='zhenzhen'||settings.providerId!==''||settings.providerModel!==''||keys.some(k=>!Object.hasOwn(settings,k)))throw invalid();
    const context=data.historyResolvedInput as {prompt:string;referenceImages:string[]};try{(NOV21.isImage(String(settings.apiModel))?buildLongImageRequest:buildKlingImageRequest)(context.prompt,context.referenceImages,settings);}catch{throw invalid();}
    return {settings:Object.fromEntries(keys.map(k=>[k,settings[k]])),prompt:context.prompt,media:context.referenceImages.map((url,index)=>({kind:'image' as const,url,label:'image '+(index+1)}))};
  }
  if (settings.model === MAI_IMAGE_TAB) {
    const keys = ['model', 'apiModel', 'aspectRatio', 'sizeLevel', 'imageBuiltinSource', 'providerSource', 'providerId', 'providerModel',
      'maiSize', 'maiResolution', 'maiCustomRatio', 'maiWidth', 'maiHeight', 'maiAutoAspectRatio', 'maiWebGrounding',...(NOV19.isMai(String(settings.apiModel))?['maiBackground','maiNsfw']:[])];
    const invalid = () => new Error('历史 Mai 输入不完整或已不兼容，未套用当前默认值');
    if (!isMaiImageModel(String(settings.apiModel)) || settings.imageBuiltinSource !== 'seedance-nz'
      || settings.providerSource !== 'zhenzhen' || settings.providerId !== '' || settings.providerModel !== ''
      || keys.some(key => !Object.hasOwn(settings, key))) throw invalid();
    const context = data.historyResolvedInput as { prompt: string; referenceImages: string[] };
    if (context.referenceImages.some(url => !url.trim())) throw invalid();
    try { buildMaiImageRequest(String(settings.apiModel), context.prompt, context.referenceImages, settings); }
    catch { throw invalid(); }
    return { settings: Object.fromEntries(keys.map(key => [key, settings[key]])), prompt: context.prompt,
      media: context.referenceImages.map((url, index) => ({ kind: 'image' as const, url, label: `图片 ${index + 1}` })) };
  }
  if (settings.model !== 'gpt-image-2' || settings.imageBuiltinSource !== 'seedance-nz'
    || settings.providerSource !== 'zhenzhen' || settings.providerId !== '' || settings.providerModel !== ''
    || !(ZHENZHEN_IMAGE_G25_MODELS as readonly string[]).includes(String(settings.apiModel))) {
    throw new Error('此图像渠道尚未支持完整输入恢复');
  }
  const lowprice = settings.apiModel === ZHENZHEN_IMAGE_G25_LOWPRICE_MODEL;
  const keys = [...baseKeys, ...(lowprice ? ['zhenzhenImageG25NsfwCheck'] : officialKeys)];
  const invalid = () => new Error('历史图像参数不完整或已不兼容，未套用当前默认值');
  const member = (key: string, values: readonly string[]) => values.includes(String(settings[key]));
  const integer = (key: string, min: number, max: number) => Number.isSafeInteger(settings[key])
    && Number(settings[key]) >= min && Number(settings[key]) <= max;
  if (keys.some(key => !Object.hasOwn(settings, key))
    || !member('zhenzhenImageG25Size', lowprice ? ZHENZHEN_IMAGE_G25_LOWPRICE_SIZES : ZHENZHEN_IMAGE_G25_OFFICIAL_SIZES)
    || !member('zhenzhenImageG25Resolution', ZHENZHEN_IMAGE_G25_RESOLUTIONS)
    || !integer('zhenzhenImageG25Count', 1, lowprice ? 1 : 4)) throw invalid();
  if (!lowprice && (!integer('zhenzhenImageG25CustomWidth', 16, 3840) || !integer('zhenzhenImageG25CustomHeight', 16, 3840)
    || !integer('zhenzhenImageG25OutputCompression', 0, 100)
    || !member('zhenzhenImageG25Quality', ZHENZHEN_IMAGE_G25_QUALITIES)
    || !member('zhenzhenImageG25OutputFormat', ZHENZHEN_IMAGE_G25_OUTPUT_FORMATS)
    || !member('zhenzhenImageG25Background', ZHENZHEN_IMAGE_G25_BACKGROUNDS)
    || !member('zhenzhenImageG25Moderation', ZHENZHEN_IMAGE_G25_MODERATION)
    || (settings.zhenzhenImageG25Background === 'transparent' && settings.zhenzhenImageG25OutputFormat === 'jpeg')
    || (settings.zhenzhenImageG25Size === 'custom'
      && validateGptImage25Size(`${settings.zhenzhenImageG25CustomWidth}x${settings.zhenzhenImageG25CustomHeight}`)))) throw invalid();
  const context = data.historyResolvedInput as { prompt: string; referenceImages: string[] };
  if (!context.prompt.trim() || (lowprice && context.prompt.length > ZHENZHEN_IMAGE_G25_PROMPT_MAX_LENGTH)
    || context.referenceImages.length > (lowprice ? ZHENZHEN_IMAGE_G25_LOWPRICE_MAX_IMAGES : ZHENZHEN_IMAGE_G25_OFFICIAL_MAX_IMAGES)
    || context.referenceImages.some(url => !url.trim())) throw invalid();
  // This node branch sends a closed submitSeedreamNz object, not providerParams.
  // Do not introduce raw unused overrides, runtime outputs, or old adjustments.
  return { settings: Object.fromEntries(keys.map(key => [key, settings[key]])), prompt: context.prompt,
    media: context.referenceImages.map((url, index) => ({ kind: 'image' as const, url, label: `图片 ${index + 1}` })) };
}
