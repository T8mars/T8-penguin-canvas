import contract from '../../backend/src/shared/mossImageContract.json';
import type { SeedreamNzSubmitRequest } from '../services/generation';

export const MOSS_IMAGE_CONTRACT = contract;
export function buildMossPortraitRequest(prompt: string, images: string[], ratio = contract.portrait.defaultRatio): SeedreamNzSubmitRequest {
  if (!prompt.trim() || [...prompt.trim()].length > contract.portrait.maxPrompt) throw new Error('nodes:generation.dec19.portraitPrompt');
  if (images.length) throw new Error('nodes:generation.dec19.portraitTextOnly');
  if (!contract.ratios.includes(ratio)) throw new Error('nodes:generation.moss.invalidRatio');
  return { model: 'comfyui-moss-portrait', prompt: prompt.trim(), ratio: ratio as SeedreamNzSubmitRequest['ratio'] };
}

export function buildMossJcRequest(prompt: string, images: string[], ratio: string = contract.jc.defaultRatio,
  resolution: string = contract.jc.defaultResolution, model: string = contract.jc.model): SeedreamNzSubmitRequest {
  const krea = model === contract.krea.model;
  if (krea && [...prompt.trim()].length > contract.krea.maxPrompt) throw new Error('nodes:generation.dec19.portraitPrompt');
  if (krea && !contract.krea.ratios.includes(ratio)) throw new Error('nodes:generation.moss.invalidRatio');
  if (!prompt.trim()) throw new Error('nodes:generation.moss.promptRequired');
  if (images.length > contract.jc.maxImages) throw new Error('nodes:generation.moss.jcNoReferences');
  if (!contract.ratios.includes(ratio)) throw new Error('nodes:generation.moss.invalidRatio');
  if (resolution !== '1k' && resolution !== '2k' && resolution !== '4k') {
    throw new Error('nodes:generation.moss.jcInvalidResolution');
  }
  return { model: krea ? 'comfyui-moss-krea2' : 'moss-image-jc', prompt: prompt.trim(), ratio: ratio as SeedreamNzSubmitRequest['ratio'], resolution };
}

export function buildMossImageRequest(prompt: string, images: string[], ratio: string = contract.defaultRatio): SeedreamNzSubmitRequest {
  const fail = (key: string): never => { throw new Error(`nodes:generation.moss.${key}`); };
  if (!prompt.trim()) fail('promptRequired');
  if (images.length > contract.maxImages) fail('tooManyImages');
  if (!contract.ratios.includes(ratio)) fail('invalidRatio');
  return { model: 'moss-image', prompt: prompt.trim(), ratio: ratio as SeedreamNzSubmitRequest['ratio'],
    ...(images.length ? { images: [...images] } : {}) };
}
