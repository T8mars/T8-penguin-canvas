import { relay, ben } from '../../backend/src/shared/relayBenContract.json';
import contract from '../../backend/src/shared/dec06MediaContract.json';
import type { SeedreamNzSubmitRequest } from '../services/generation';

export const dec06ImageModels = [contract.image.rmbg, contract.image.kandinsky, contract.image.flux, contract.image.recraft, ben.model];
export const dec06VideoModels = [contract.video.flash, ...contract.video.vivix, ...contract.video.pixverse, relay.model, contract.video.ltxSubtitle.model, contract.video.flux31.model];
export const dec06ImageMaxRefs = (model: string) => model === contract.image.flux ? 10 : model === contract.image.recraft ? 0 : 1;

const selected = <T extends string>(options: readonly T[], value: unknown, fallback: T) =>
  options.includes(value as T) ? value as T : fallback;
export const dec06ImageAspectRatios = (model: string) => model === contract.image.flux ? contract.image.fluxRatios : contract.image.recraftRatios;
export const dec06ImageSettings = (model: string, data: Record<string, unknown>) => ({
  aspect_ratio: selected(dec06ImageAspectRatios(model), data.dec06AspectRatio, '1:1'),
  resolution: selected(model === contract.image.kandinsky ? contract.image.kandinskyResolutions : contract.image.fluxResolutions,
    data.dec06Resolution, model === contract.image.kandinsky ? '2k' : '1K') as SeedreamNzSubmitRequest['resolution'],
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
  if (model === I.kandinsky) return { model: apiModel, images, resolution: settings.resolution };
  if (model === I.rmbg) return { model: apiModel, prompt, images };
  if (model === I.recraft) return { model: apiModel, prompt, aspect_ratio: settings.aspect_ratio };
  return { model: apiModel, prompt, images, ...settings };
}

export interface Dec06VideoRequest {
  model: string; prompt?: string; images: string[]; videos: string[]; audios: string[];
  detail?: number; seconds?: number; resolution?: string; ratio?: string; quality?: string;
  generation_type?: 'text' | 'frame' | 'reference'; peMode?: 'standard' | 'enhanced';
  seed?: number; generate_audio?: boolean;
}

export function buildDec06VideoRequest(
  model: string, prompt: string, duration: number, ratio: string, resolution: string,
  data: Record<string, unknown>, media: Pick<Dec06VideoRequest, 'images' | 'videos' | 'audios'>,
): Dec06VideoRequest {
  const { video: V } = contract;
  const request = { model, ...media };
  if (model === V.ltxSubtitle.model) return request;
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
