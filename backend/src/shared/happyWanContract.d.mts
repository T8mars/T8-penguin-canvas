import type spec from './happyWanContract.json';

export type HappyWanOperation = 'reference' | 'edit' | 'extend';
export type HappyWanRequest = {
  model: string; prompt: string; duration?: number; ratio?: string; resolution?: string;
  generateAudio?: boolean; operation?: string; images?: string[]; videos?: string[]; audios?: string[];
};
export function happyWanProfile(contract: typeof spec, model: string): {
  mode: 't2v' | 'i2v' | 'r2v'; prime: boolean; operations: HappyWanOperation[];
  images: number; videos: number; audios: number;
  inputKinds: Array<'text' | 'image' | 'video' | 'audio'>;
} | null;
export function buildHappyWanPayload(contract: typeof spec, request: HappyWanRequest): {
  payload: { model: string; prompt: string; seconds?: string; metadata: Record<string, unknown> };
  references: Required<Pick<HappyWanRequest, 'images' | 'videos' | 'audios'>>;
  taskType: string;
};
