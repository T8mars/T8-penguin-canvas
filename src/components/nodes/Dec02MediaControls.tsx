import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import shared from '../../../backend/src/shared/dec02MediaContract.json';

const fieldClass = 'mt-1 w-full rounded border border-white/10 bg-zinc-900 px-2 py-1 text-xs text-white';
type Patch = (data: Record<string, unknown>) => void;
function Select({ label, options, value, onChange }: { label: string; options: (string|number)[]; value: string|number; onChange: (v: string) => void }) {
  return <label className="block text-[10px] text-white/70">{label}<select className={fieldClass} value={value}
    onChange={event => { const value = event.currentTarget.value; onChange(value); }}>
    {options.map(option => <option key={option} value={option}>{option || 'Auto'}</option>)}
  </select></label>;
}
function NumberField({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  return <label className="block text-[10px] text-white/70">{label}<input className={fieldClass} type="number" min={min} max={max} step={step} value={value}
    onChange={event => { const value = event.currentTarget.valueAsNumber; if (Number.isFinite(value)) onChange(value); }} /></label>;
}
function Check({ label, value, update }: { label: string; value: boolean; update: (v: boolean) => void }) {
  return <label className="flex items-center gap-2 text-[10px] text-white/70">
    <input type="checkbox" checked={value} onChange={event => { const checked = event.currentTarget.checked; update(checked); }} />{label}
  </label>;
}
function Panel({ children }: { children: ReactNode }) {
  return <div className="nodrag nowheel space-y-2 rounded border border-white/10 bg-white/5 p-2">{children}</div>;
}
export function Hunyuan36Controls({ model, data, update, imageCount }: { model: string; data: Record<string, any>; update: Patch; imageCount: number }) {
  const { t } = useTranslation('nodes');
  const h = shared.hunyuan, image = model === h.image;
  const params = data.hunyuan36Params || {}, mode = params.generate_type ?? 'Normal';
  const change = (key: string, value: unknown) => update({ hunyuan36Params: { ...params, [key]: value } });
  return <Panel>
    {!image && <textarea aria-label={t('model3d.promptPlaceholder')} className={fieldClass} value={data.prompt || ''}
      maxLength={1024} onChange={event => { const value = event.currentTarget.value; update({ prompt: value }); }} />}
    <Select label={t('model3d.generationType')} options={h.generateTypes} value={mode} onChange={v => change('generate_type', v)} />
    <NumberField label={t('model3d.faceCount')} min={1000} max={2000000} value={params.face_count ?? h.defaultFaces} onChange={v => change('face_count', v)} />
    <Check label={t('model3d.hunyuan36.strictFaces')} value={params.face_strict_mode === true} update={v => change('face_strict_mode', v)} />
    {!image && <Select label={t('model3d.hunyuan36.style')} options={['', ...h.styles]} value={params.style || ''} onChange={v => change('style', v)} />}
    {mode === 'Normal' && <>
      <Check label={t('model3d.pbr')} value={params.enable_pbr === true} update={v => change('enable_pbr', v)} />
      <Select label={t('model3d.hunyuan36.textureResolution')} options={h.textureResolutions} value={params.texture_resolution ?? '4k'} onChange={v => change('texture_resolution', v)} />
      <Select label={t('model3d.hunyuan36.textureFormat')} options={h.textureFormats} value={params.texture_format ?? 'jpeg'} onChange={v => change('texture_format', v)} />
      <Check label={t('model3d.hunyuan36.seamless')} value={params.seamless_texture === true} update={v => change('seamless_texture', v)} />
      {image && <Check label={t('model3d.hunyuan36.lighting')} value={params.bake_lighting === true} update={v => change('bake_lighting', v)} />}
    </>}
    {image && imageCount > 1 && <>
      <label className="block text-[10px] text-white/70">{t('model3d.hunyuan36.views')}<input className={fieldClass} value={params.views || ''} placeholder={h.views.join(',')}
        onChange={event => { const value = event.currentTarget.value; change('views', value); }} /></label>
      <NumberField label={t('model3d.hunyuan36.ao')} min={0} max={1} step={0.01} value={params.ao_strength ?? 0} onChange={v => change('ao_strength', v)} />
    </>}
  </Panel>;
}
export function SeedAudio15Controls({ model, data, update }: { model: string; data: Record<string, any>; update: Patch }) {
  const { t } = useTranslation('nodes');
  const a = shared.audio, dub = model === a.dub, split = model === a.split, vo = a.voiceOver.includes(model);
  const params = data.seedAudio15Params || {};
  const change = (key: string, value: unknown) => update({ seedAudio15Params: { ...params, [key]: value } });
  return <Panel>
    <p className="text-[10px] text-white/70">{t(`audio.seedAudio15.${dub ? 'dub' : split ? 'split' : vo ? 'voiceOver' : 'generate'}`)}</p>
    {dub ? <>
      <Select label={t('audio.seedAudio15.language')} options={a.languages} value={params.target_language ?? 'zh'} onChange={v => change('target_language', v)} />
      <Select label={t('audio.seedAudio15.enhancement')} options={a.enhancement} value={params.dialogue_enhancement ?? 'off'} onChange={v => change('dialogue_enhancement', v)} />
      <label className="block text-[10px] text-white/70">{t('audio.seedAudio15.subtitle')}<input className={fieldClass} value={params.custom_subtitle_url || ''}
        onChange={event => { const value = event.currentTarget.value; change('custom_subtitle_url', value); }} /></label>
    </> : <>
      <Select label={t('audio.format')} options={split ? ['wav', 'mp3'] : a.formats} value={params.format ?? 'wav'} onChange={v => change('format', v)} />
      {!split && <>
        <Select label={t('audio.sampleRate')} options={a.sampleRates} value={params.sample_rate ?? 44100} onChange={v => change('sample_rate', Number(v))} />
        {(['speech_rate', 'loudness_rate', 'pitch_rate'] as const).map((key, index) => <NumberField key={key}
          label={t(`audio.${['speechRate', 'volume', 'pitch'][index]}`)} value={params[key] ?? 0} min={key === 'pitch_rate' ? -12 : -50} max={key === 'pitch_rate' ? 12 : 100}
          onChange={value => change(key, value)} />)}
      </>}
    </>}
  </Panel>;
}
