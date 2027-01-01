import { relay, ben } from '../../backend/src/shared/relayBenContract.json';
import contract from '../../backend/src/shared/dec06MediaContract.json';
import current from '../../backend/src/shared/dec16MediaContract.json';
import { dec19VideoModels, sd26Profile } from './dec19Media';
import dec18 from '../../backend/src/shared/dec18MediaContract.json';
import type { SeedreamNzSubmitRequest } from '../services/generation';

export const kling45Models = [current.kling.text, current.kling.image, current.kling.draft];
export const dec06ImageModels = [contract.image.rmbg, contract.image.kandinsky, contract.image.wonder, contract.image.flux, contract.image.recraft, ben.model, current.ideogram.model];
export const dec06VideoModels = [contract.video.flash, ...contract.video.vivix, ...contract.video.pixverse, relay.model, contract.video.ltxSubtitle.model, contract.video.flux31.model, current.pixverse.model, current.segment.model, ...kling45Models, dec18.muse.video, dec18.erase.model, 'smart-erase', 'comfyui-astra-fi', ...dec19VideoModels];
export const dec06ImageMaxRefs = (model: string) => model === current.ideogram.model ? current.ideogram.maxImages
  : model === contract.image.flux ? 10 : model === contract.image.recraft ? 0 : 1;

const selected = <T extends string>(options: readonly T[], value: unknown, fallback: T) =>
  options.includes(value as T) ? value as T : fallback;
export const dec06ImageAspectRatios = (model: string) => model === current.ideogram.model ? current.ideogram.ratios
  : model === contract.image.flux ? contract.image.fluxRatios : contract.image.recraftRatios;
export const dec06ImageResolutions = (model: string) => model === current.ideogram.model ? current.ideogram.resolutions
  : model === contract.image.wonder ? contract.image.wonderLimits.resolutions
  : model === contract.image.kandinsky ? contract.image.kandinskyResolutions : contract.image.fluxResolutions;
export const dec06ImageSettings = (model: string, data: Record<string, unknown>) => ({
  aspect_ratio: selected(dec06ImageAspectRatios(model), data.dec06AspectRatio, model === current.ideogram.model ? '3:4' : '1:1'),
  resolution: selected(dec06ImageResolutions(model), data.dec06Resolution,
    model === current.ideogram.model ? '1k' : model === contract.image.kandinsky || model === contract.image.wonder ? '2k' : '1K') as SeedreamNzSubmitRequest['resolution'],
  quality: selected(['low', 'high'] as const, data.dec06Quality, 'high'),
  output_format: selected(['jpeg', 'png'] as const, data.dec06Format, 'jpeg'),
  seed: Number.isSafeInteger(data.dec06Seed) ? data.dec06Seed as number : undefined,
});

export function buildDec06ImageRequest(model: string, prompt: string, images: string[], data: Record<string, unknown>): SeedreamNzSubmitRequest {
  const { image: I } = contract;
  if (!dec06ImageModels.includes(model)) throw new Error('Unknown budget image model');
  const apiModel = model as NonNullable<SeedreamNzSubmitRequest['model']>;
  if (model === ben.model) return { model: apiModel, images };
  const settings = dec06ImageSettings(model, data);
  if (model === current.ideogram.model) return { model: apiModel, prompt, images, aspect_ratio: settings.aspect_ratio, resolution: settings.resolution };
  if (model === I.kandinsky || model === I.wonder) return { model: apiModel, images, resolution: settings.resolution };
  if (model === I.rmbg) return { model: apiModel, prompt, images };
  if (model === I.recraft) return { model: apiModel, prompt, aspect_ratio: settings.aspect_ratio };
  return { model: apiModel, prompt, images, ...settings };
}

export interface Dec06VideoRequest {
  model: string; prompt?: string; images: string[]; videos: string[]; audios: string[];
  referenceTask?: string; return_last_frame?: boolean;
  frame_rate?: number; presets?: string[]; output_format?: string; output_encode_mode?: string; erase_hint_rules?: unknown;
  mode?: string; erase_type?: string; encode_mode?: string;
  detail?: number; seconds?: number; resolution?: string; ratio?: string; quality?: string;
  generation_type?: 'text' | 'frame' | 'reference'; peMode?: 'standard' | 'enhanced';
  seed?: number; generate_audio?: boolean; nsfw_check?: boolean; watermark?: boolean; draft_task_id?: string;
}

export function pixverseV7Mode(value: unknown) {
  return value === 'text' || value === 'frame' || value === 'reference' ? value : 'auto';
}

export function buildDec06VideoRequest(
  model: string, prompt: string, duration: number, ratio: string, resolution: string,
  data: Record<string, unknown>, media: Pick<Dec06VideoRequest, 'images' | 'videos' | 'audios'>,
): Dec06VideoRequest {
  const { video: V } = contract;
  const { kling, pixverse, segment } = current;
  const request = { model, ...media };
  if (model === 'comfyui-astra-fi') return {...request, frame_rate:Number(data.astraFps ?? 60)};
  if (model === 'smart-erase') {
    const mode = String(data.smartMode ?? 'auto');
    return {...request, mode, presets:String(data.smartPresets ?? 'all').split('+'),
      output_format:String(data.smartFormat ?? 'mp4'), output_encode_mode:String(data.smartEncode ?? 'Quality'),
      ...(mode === 'manual' ? {erase_hint_rules:JSON.parse(String(data.smartRules || '[]'))} : {})};
  }
  const p = sd26Profile(model);
  if (p) {
    const task = p.tasks.includes(String(data.sd26Task || '')) ? String(data.sd26Task) : 'auto';
    return { ...request, prompt, seconds: duration, ratio, resolution,
      ...(p.mode === 'multi' ? {referenceTask:task} : {}),
      ...(!p.magi && !p.lowprice && !p.discount ? {generate_audio: data.generateAudio !== false} : {}),
      ...(p.global ? {seed:Number.isInteger(data.seed) && Number(data.seed)>=0 ? Number(data.seed) : undefined,
        return_last_frame:data.returnLastFrame === true} : {}),
    };
  }
  if (model === dec18.muse.video) {
    const mode = selected(['auto', 'frame', 'reference'] as const, data.muse2Mode, 'auto');
    return { ...request, prompt, seconds: duration, ratio, resolution: '720p',
      generation_type: mode === 'auto' ? undefined : mode };
  }
  if (model === dec18.erase.model) {
    const mode = selected(dec18.erase.modes, data.volcEraseMode, 'standard');
    return { ...request, mode, ...(mode === 'high_precision' ? {
      erase_type: selected(dec18.erase.eraseTypes, data.volcEraseType, 'subtitle'),
      encode_mode: selected(dec18.erase.encodes, data.volcEraseEncode, 'size'),
    } : {}) };
  }
  if (model === V.ltxSubtitle.model || model === segment.model) return request;
  if (model === kling.draft) return { ...request, draft_task_id: String(data.kling45DraftId || '').trim() };
  if (model === kling.text || model === kling.image) {
    const mode = model === kling.image ? (data.kling45Mode === 'reference' ? 'reference' : 'frame') : undefined;
    return { ...request, prompt, seconds: duration, resolution, ...(mode ? { generation_type: mode } : {}),
      ...(mode === 'frame' ? {} : {ratio: kling.ratios.includes(ratio) ? ratio : '16:9'}) };
  }
  if (model === pixverse.model) {
    const mode = pixverseV7Mode(data.pixverseV7Mode);
    return { ...request, prompt, seconds: duration, resolution, ratio: ratio === 'auto' ? undefined : ratio,
      generation_type: mode === 'auto' ? undefined : mode,
      generate_audio: data.pixverseV7GenerateAudio === true, nsfw_check: data.pixverseV7Nsfw === true };
  }
  if (model === V.flux31.model) {
    const mode = selected(['auto', 'text', 'frame', 'reference'] as const, data.flux31Mode, 'auto');
    return { ...request, prompt, seconds: duration,
      ratio: ratio === 'auto' ? undefined : ratio,
      resolution, quality: selected(V.flux31.qualities, data.flux31Quality, 'high'),
      generation_type: mode === 'auto' ? undefined : mode };
  }
  if (model === relay.model) return { ...request, detail: typeof data.relayVsrDetail === 'number' && data.relayVsrDetail !== relay.detail.default ? data.relayVsrDetail : undefined };
  if (model === V.flash) return request;
  if (V.vivix.includes(model)) {
    const mode = selected(['auto', 'text', 'frame', 'reference'] as const, data.vivixMode, 'auto');
    const peMode = selected(['auto', 'standard', 'enhanced'] as const, data.vivixPeMode, 'auto');
    return { ...request, prompt, seconds: duration, ratio, resolution,
      generation_type: mode === 'auto' ? undefined : mode, peMode: peMode === 'auto' ? undefined : peMode,
      seed: Number.isSafeInteger(data.vivixSeed) ? data.vivixSeed as number : undefined };
  }
  if (!V.pixverse.includes(model)) throw new Error('Unknown budget video model');
  return { ...request, prompt, seconds: duration, resolution,
    ratio: model.endsWith('-t2v') ? ratio : undefined, generate_audio: data.pixverseGenerateAudio !== false };
}
