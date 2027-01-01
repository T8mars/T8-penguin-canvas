import dec24 from '../../backend/src/shared/dec24MediaContract.json';
import { DEC19 } from './dec19Media';
import { appSpec, recoveryKinds } from './nzComfyApps';
import { dec06ImageModels, dec06VideoModels } from './dec06Media';
import { isBanana3Budget } from '../../backend/src/shared/banana3BudgetContract.mjs';
import happyWan from '../../backend/src/shared/happyWanContract.json';
import magi2 from '../../backend/src/shared/magi2Contract.json';
import nov21 from '../../backend/src/shared/nov21ModelsContract.json';
import nov19 from '../../backend/src/shared/nov19ModelsContract.json';
import h3Turbo from '../../backend/src/shared/h3TurboContract.json';
import { isPreviewImage, isFluxVariant, PREVIEW_MUSE_FLUX } from './previewMuseFlux';
import { minimumProviderMediaPollCount } from './providerTimeoutPolicy';
import nbDoubao from '../../backend/src/shared/nbLowpriceDoubaoContract.json';
import seedTts3 from '../../backend/src/shared/seedTts3Contract.json';
import mossImage from '../../backend/src/shared/mossImageContract.json';
import dec02 from '../../backend/src/shared/dec02MediaContract.json';
import midjourneyNz from '../../backend/src/shared/midjourneyNzVersionContract.json';
import motionVideo from '../../backend/src/shared/motionVideoContract.json';
import {isNewImageModel,isAnimaModel,NEW_IMAGE_CONTRACT} from './g26Krea';
import {flashVideoProfile} from './flashVideo';
import { TRIPO } from './tripo3d';

export type RunRecoveryKind =
  | 'runninghub'
  | 'seedance'
  | 'seedream-nz'
  | 'model3d'
  | 'wan'
  | 'happyhorse'
  | 'hailuo'
  | 'flux3'
  | 'kling'
  | 'upscaler'
  | 'fashvsr'
  | 'vosr2'
  | 'h3-lowprice'
  | 'muse' | 'heygen' | 'magi' | 'happywan' | 'media-dec06'
  | 'topaz'
  | 'motion'
  | 'animate'
  | 'vidu'
  | 'seed-audio'
  | 'suno'
  | 'image'
  | 'mj'
  | 'midjourney-nz'
  | 'video'
  | 'image-fal'
  | 'video-fal';

export interface RunRecoveryDescriptor {
  version: 1;
  kind: RunRecoveryKind;
  taskId?: string;
  taskIds?: string[];
  requestId?: string;
  endpoint?: string;
  model?: string;
  connectionRef?: string;
  outputFormat?: 'pcm';
  channels?: string;
  sampleRate?: string;
  site?: 'cn' | 'intl';
  taskProvider?: 'seedance-nz' | 'zhenzhen-legacy';
  speed?: 'relax' | 'fast' | 'turbo';
  pollIntervalMs?: number;
  maxPolls?: number;
}
const RECOVERY_KINDS = new Set<RunRecoveryKind>([
  'runninghub', 'seedance', 'seedream-nz', 'wan', 'happyhorse', 'hailuo', 'flux3', 'kling', 'upscaler', 'fashvsr', 'vosr2', 'animate', 'vidu', 'seed-audio', 'suno',
  'model3d', 'h3-lowprice', 'heygen', 'magi', 'happywan', 'media-dec06', 'muse', 'topaz', 'motion', 'image', 'mj', 'midjourney-nz', 'video', 'image-fal', 'video-fal',
]);

function text(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function normalizeExplicitRecovery(value: unknown): RunRecoveryDescriptor | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const kind = text(raw.kind, 80).toLowerCase() as RunRecoveryKind;
  if (!RECOVERY_KINDS.has(kind)) return null;
  const taskIds = Array.isArray(raw.taskIds)
    ? [...new Set(raw.taskIds.map((item) => text(item, 512)).filter(Boolean))].slice(0, 20)
    : [];
  const pollIntervalMs = Math.max(250, Math.min(30000, Math.trunc(Number(raw.pollIntervalMs) || 3000)));
  const descriptor: RunRecoveryDescriptor = {
    version: 1,
    kind,
    taskId: text(raw.taskId, 512) || undefined,
    taskIds: taskIds.length ? taskIds : undefined,
    requestId: text(raw.requestId, 512) || undefined,
    endpoint: text(raw.endpoint, 1024) || undefined,
    model: text(raw.model, 240) || undefined,
    ...(kind === 'motion' && /^seedance-nz:[a-f0-9]{64}$/.test(String(raw.connectionRef || '')) ? { connectionRef: String(raw.connectionRef) } : {}),
    ...(nov19.audio.models.includes(String(raw.model)) && raw.outputFormat==='pcm'?{outputFormat:'pcm' as const,sampleRate:(String(raw.model).endsWith('-next')?nov19.audio.nextRates:nov19.audio.systemRates).includes(String(raw.sampleRate))?String(raw.sampleRate):String(raw.model).endsWith('-next')?'48000':'22050',channels:raw.channels==='2'&&String(raw.model).endsWith('-next')?'2':'1'}:{}),
    ...(raw.model === nbDoubao.audio.iclModel && raw.outputFormat === 'pcm' ? {
      outputFormat: 'pcm' as const,
      sampleRate: nbDoubao.audio.iclFields.sample_rate.options.includes(String(raw.sampleRate)) ? String(raw.sampleRate) : '24000',
    } : {}),
    site: ['cn', 'intl'].includes(text(raw.site, 20).toLowerCase()) ? text(raw.site, 20).toLowerCase() as 'cn' | 'intl' : undefined,
    taskProvider: ['seedance-nz', 'zhenzhen-legacy'].includes(text(raw.taskProvider, 80)) ? text(raw.taskProvider, 80) as 'seedance-nz' | 'zhenzhen-legacy' : undefined,
    speed: ['relax', 'fast', 'turbo'].includes(text(raw.speed, 20).toLowerCase()) ? text(raw.speed, 20).toLowerCase() as 'relax' | 'fast' | 'turbo' : undefined,
    pollIntervalMs,
    maxPolls: Math.min(7200, minimumProviderMediaPollCount(pollIntervalMs, Number(raw.maxPolls) || 1200)),
  };
  if (kind === 'happywan' && !happyWan.models.includes(descriptor.model || '')) return null;
  if (kind === 'media-dec06' && appSpec(descriptor.model || '')?.kind !== 'video' && !dec06VideoModels.includes(descriptor.model || '')) return null;
  if (kind === 'motion' && (!descriptor.connectionRef || !motionVideo.models.includes(descriptor.model || ''))) return null;
  if (kind === 'midjourney-nz' && !midjourneyNz.versionedActions.includes(descriptor.model || '')) return null;
  if (kind === 'suno') return descriptor.taskIds?.length ? descriptor : null;
  if (kind === 'image-fal' || kind === 'video-fal') {
    return descriptor.requestId && descriptor.endpoint ? descriptor : null;
  }
  return descriptor.taskId ? descriptor : null;
}

/**
 * Stores only an allowlisted, credential-free polling recipe. The backend maps
 * `kind` to a fixed loopback route after restart; arbitrary URLs are never
 * executed as recovery endpoints.
 */
export function inferRunRecoveryDescriptor(payload: Record<string, unknown>): RunRecoveryDescriptor | null {
  const explicit = normalizeExplicitRecovery(payload.recovery);
  if (explicit) return explicit;
  const provider = text(payload.provider, 120).toLowerCase();
  const model = text(payload.model, 240);
  const taskId = text(payload.taskId ?? payload.upstreamTaskId, 512);
  const taskIds = Array.isArray(payload.taskIds) ? payload.taskIds.map((item) => text(item, 512)).filter(Boolean) : [];
  const pollIntervalMs = Math.max(250, Math.min(30000, Math.trunc(Number(payload.pollIntervalMs) || 3000)));
  const maxPolls = Math.min(7200, minimumProviderMediaPollCount(pollIntervalMs, Number(payload.pollLimit) || 1200));
  if (provider === 'suno' && taskIds.length) return { version: 1, kind: 'suno', taskIds, model, pollIntervalMs, maxPolls };
  if (!taskId) return null;
  if(provider==='seedance-nz-3d'&&[nov21.miora.model,...TRIPO.models,...NEW_IMAGE_CONTRACT.hitem.models,...NEW_IMAGE_CONTRACT.meshy.models,'hunyuan3d-v3.1-text-to-3d','hunyuan3d-v3.1-image-to-3d',dec02.hunyuan.text,dec02.hunyuan.image].includes(model))return {version:1,kind:'model3d',taskId,model,pollIntervalMs,maxPolls:Math.max(maxPolls,1350)};
  if (provider === 'runninghub') {
    const site = text(payload.site, 20).toLowerCase() === 'intl' ? 'intl' : 'cn';
    return { version: 1, kind: 'runninghub', taskId, model, site, pollIntervalMs, maxPolls };
  }
  if (provider === 'seedance-nz') {
    const app = appSpec(model);
    if (app) return {version:1,kind:recoveryKinds[app.kind],taskId,model,pollIntervalMs,maxPolls};
    const lowerModel = model.toLowerCase();
    if (midjourneyNz.versionedActions.includes(lowerModel)) return { version: 1, kind: 'midjourney-nz', taskId, model: lowerModel, pollIntervalMs, maxPolls };
    if (flashVideoProfile(model)) return {version:1,kind:'seedance',taskId,model,taskProvider:'seedance-nz',pollIntervalMs,maxPolls};
    if (motionVideo.models.includes(model)) return normalizeExplicitRecovery({ kind: 'motion', taskId, model, connectionRef: payload.connectionRef, pollIntervalMs, maxPolls });
    if (nov21.gemini.models.includes(lowerModel) || nov19.audio.models.includes(lowerModel) || lowerModel.includes('seed-audio') || [...dec24.tts,DEC19.lyria4.model, DEC19.tts.model, seedTts3.model, nbDoubao.audio.cloneModel, nbDoubao.audio.iclModel].includes(lowerModel)) return { version: 1, kind: 'seed-audio', taskId, model, pollIntervalMs, maxPolls,
      ...(nov19.audio.models.includes(lowerModel)&&payload.outputFormat==='pcm'?{outputFormat:'pcm',sampleRate:String(payload.sampleRate|| (lowerModel.endsWith('-next')?'48000':'22050')),channels:payload.channels==='2'&&lowerModel.endsWith('-next')?'2':'1'}:{}),
      ...(lowerModel === nbDoubao.audio.iclModel && payload.outputFormat === 'pcm' ? {
        outputFormat: 'pcm', sampleRate: nbDoubao.audio.iclFields.sample_rate.options.includes(String(payload.sampleRate)) ? String(payload.sampleRate) : '24000',
      } : {}),
    };
    if ([nov21.longImage.model,nov19.kling.model,...nov19.mai.models,h3Turbo.minimax.model,h3Turbo.qwen.model].includes(lowerModel) || isAnimaModel(model) || isNewImageModel(lowerModel) || isPreviewImage(lowerModel) || isFluxVariant(lowerModel) || lowerModel === mossImage.model || lowerModel === mossImage.jc.model || lowerModel === mossImage.krea.model || lowerModel === mossImage.portrait.model || lowerModel.startsWith('qwen-image-3.5-') || lowerModel.includes('seedream') || nbDoubao.banana.models.includes(lowerModel) || lowerModel === 'mai-image-2-6' || lowerModel === 'mai-image-2-6-flash' || lowerModel === 'vosr2-image-upscale' || lowerModel === 'flux-3-image' || lowerModel === 'zhenzhen-image-nb-2.1') {
      return { version: 1, kind: 'seedream-nz', taskId, model, pollIntervalMs, maxPolls };
    }
    if (dec06ImageModels.includes(model) || isBanana3Budget(model)) return { version: 1, kind: 'seedream-nz', taskId, model, pollIntervalMs, maxPolls };
    if (dec06VideoModels.includes(model)) return { version: 1, kind: 'media-dec06', taskId, model, pollIntervalMs, maxPolls };
    if (happyWan.models.includes(model)) return { version: 1, kind: 'happywan', taskId, model, pollIntervalMs, maxPolls };
    if (magi2.models.includes(model)) return { version: 1, kind: 'magi', taskId, model, pollIntervalMs, maxPolls };
    if (nov21.heygen.models.includes(model))return {version:1,kind:'heygen',taskId,model,pollIntervalMs,maxPolls};
    if (lowerModel.startsWith('wan-')) return { version: 1, kind: 'wan', taskId, model, pollIntervalMs, maxPolls };
    if (lowerModel.startsWith('happyhorse-')) return { version: 1, kind: 'happyhorse', taskId, model, pollIntervalMs, maxPolls };
    if (lowerModel.startsWith('hailuo-')) return { version: 1, kind: 'hailuo', taskId, model, pollIntervalMs, maxPolls };
    if (lowerModel.startsWith('flux-3-video-')) return { version: 1, kind: 'flux3', taskId, model, pollIntervalMs, maxPolls };
    if (lowerModel.startsWith('kling-')) return { version: 1, kind: 'kling', taskId, model, pollIntervalMs, maxPolls };
    if (model === 'FlashVSR_video_upscale' || model === 'FashVSR_video_upscale') {
      return { version: 1, kind: 'fashvsr', taskId, model, pollIntervalMs, maxPolls };
    }
    if (lowerModel === 'vosr2-video-upscale') {
      return { version: 1, kind: 'vosr2', taskId, model, pollIntervalMs, maxPolls };
    }
    if (Object.values(h3Turbo).some(spec => (spec === h3Turbo.video || 'video' in spec && spec.video) && spec.model === model)) return {version:1,kind:'h3-lowprice',taskId,model,pollIntervalMs,maxPolls};
    if (model === PREVIEW_MUSE_FLUX.muse.videoModel) return {version:1,kind:'muse',taskId,model,pollIntervalMs,maxPolls};
    if (model === 'Topaz-Upscale-LowPirce') return { version: 1, kind: 'topaz', taskId, model, pollIntervalMs, maxPolls };
    if (lowerModel === 'animate-motion-transfer') {
      return { version: 1, kind: 'animate', taskId, model, pollIntervalMs, maxPolls };
    }
    if (lowerModel === dec24.upscale || lowerModel === 'zhenzhen-upscaler') return { version: 1, kind: 'upscaler', taskId, model, pollIntervalMs, maxPolls };
    if (lowerModel.startsWith('vidu-')) return { version: 1, kind: 'vidu', taskId, model, pollIntervalMs, maxPolls };
    if (lowerModel.includes('seedance')) return { version: 1, kind: 'seedance', taskId, model, taskProvider: 'seedance-nz', pollIntervalMs, maxPolls };
  }
  if (provider === 'zhenzhen-legacy' && model.toLowerCase().includes('seedance')) {
    return { version: 1, kind: 'seedance', taskId, model, taskProvider: 'zhenzhen-legacy', pollIntervalMs, maxPolls };
  }
  return null;
}
