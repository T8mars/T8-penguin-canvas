import contract from '../../backend/src/shared/dec24MediaContract.json';
import type { SeedanceNzAudioModel, WhisperTranscribeRequest } from '../services/generation';
export const DEC24 = contract;

export function speechSelection(mode:string, data:Record<string,any>) {
  const inworld = mode === 'inworld';
  const choices = inworld ? [...contract.tts.slice(0,2), contract.asr[0]] : [contract.tts[2], ...contract.asr.slice(1)];
  const key = inworld ? 'inworldModel' : 'voxtralModel';
  const model:string = choices.includes(data[key]) ? data[key] : choices[0];
  const active = inworld || mode === 'voxtral';
  const asr = active && contract.asr.includes(model);
  const voices: Record<string,string> = inworld ? contract.voices.inworld : contract.voices.voxtral;
  const voiceKey = inworld ? 'inworldVoice' : 'voxtralVoice';
  const voice = data[voiceKey] ?? (inworld ? 'Mei' : 'voice_3142');
  return { active, asr, tts:active && !asr, choices, key, model, voices, voice, voiceKey, inworld,
    asrModel:model as NonNullable<WhisperTranscribeRequest['model']>,
    ttsModel:model as SeedanceNzAudioModel,
    speechFields: {voice, ...(inworld ? {speed:data.inworldSpeed ?? 1}:{}),
      ...(model === 'inworld-tts-2' && data.inworldInstructions?.trim() ? {instructions:data.inworldInstructions.trim()}: {})} };
}

export function embeddingInput(text:string, mode:string): string | string[] {
  if (!text.trim()) throw Error('empty');
  if (mode === 'lines') return text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  if (mode !== 'json') return text;
  const items:unknown = JSON.parse(text);
  if (!Array.isArray(items) || !items.length || items.some(s=>typeof s !== 'string' || !s.trim())) throw Error('invalid');
  return items;
}
export function similarityToFirst(vectors:number[][]) {
  const norm = (a:number[])=>Math.sqrt(a.reduce((n,x)=>n+x*x,0));
  const first = vectors[0], n = norm(first);
  return vectors.slice(1).map((v,index)=>{
    const denom = n * norm(v);
    return {index:index+1, cosine:denom ? v.reduce((s,x,i)=>s+x*first[i],0)/denom : null};
  });
}
