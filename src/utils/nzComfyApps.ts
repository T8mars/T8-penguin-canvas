import catalog from '../../backend/src/shared/nzComfyApps.json' with {type:'json'};

type Media = 'video'|'audio'|'image';
type Field = string[] | number[] | boolean | string;
export type AppParams = Record<string, string|number|boolean>;
export interface AppSpec {
  group:string; title:string; en:string; hint:string; kind:Media; outputs:number;
  inputs:Partial<Record<'images'|'videos'|'audios',number[]>>;
  prompt:number|boolean;
  fields:Record<string,Field>;
}
export const apps = catalog as Record<string,AppSpec>;
export const appModels = Object.keys(apps);
export function appSpec(value:unknown = appModels[0]): AppSpec | undefined {
  return typeof value === 'string' && Object.hasOwn(apps,value) ? apps[value] : undefined;
}
export const recoveryKinds = {image:'seedream-nz',audio:'seed-audio',video:'media-dec06'} as const;
export function appInputKinds(spec:AppSpec): ('text'|Media)[] {
  const kinds: ('text'|Media)[] = spec.prompt ? ['text'] : [];
  for (const kind of ['image','video','audio'] as const) if (spec.inputs[`${kind}s`]) kinds.push(kind);
  return kinds;
}
export const isNumberRange = (model:string,key:string) =>
  key==='motion_strength' || (key==='duration_seconds' && ['comfyui-h3-dasiwa-avatar','comfyui-everworld-omni-1','comfyui-h3-dasiwa-v6','comfyui-h3-singularity-v3','comfyui-h3-video-edit'].includes(model)) ||
  ['megapixels','scale_by','max_seconds','seconds','start_time','end_time','frame_load_cap','skip_first_frames'].includes(key) ||
  key==='reference_resolution' && model==='comfyui-h3-character-swap';

export function appDefaults(spec:AppSpec):AppParams {
  return Object.fromEntries(Object.entries(spec.fields).map(([k,v])=>[k,Array.isArray(v)?v[0]:v]));
}
export interface ComfyAppRequest {
  model:string; params:AppParams; prompt?:string;
  images:string[]; videos:string[]; audios:string[];
}
export const emptyAppOutputs = {text:'',texts:[],fileUrls:[],imageUrl:'',imageUrls:[],videoUrl:'',videoUrls:[],audioUrl:'',audioUrls:[]};
export function appOutput(kind:Media, urls:string[]) {
  return {...emptyAppOutputs,[kind+'Url']:urls[0],[kind+'Urls']:urls};
}
