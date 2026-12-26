import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import contract from '../../../backend/src/shared/dec06MediaContract.json';
import current from '../../../backend/src/shared/dec16MediaContract.json';
import { dec06ImageAspectRatios, dec06ImageSettings, dec06ImageResolutions, pixverseV7Mode } from '../../utils/dec06Media';

type Controls = { data: Record<string, unknown>; update: (patch: Record<string, unknown>) => void };
const fieldClass = 'nodrag nopan nowheel w-full rounded bg-white/5 border border-white/10 px-2 py-1 text-xs text-white outline-none focus:border-white/30';

function Choice({ label, choices, value, change }: {
  label: string; choices: readonly string[]; value: string; change: (value: string) => void;
}) {
  return <label className="block min-w-0 text-[10px] text-white/60">
    {label}
    <select className={fieldClass} value={value} onChange={event => change(event.currentTarget.value)}>
      {choices.map(option => <option className="bg-zinc-900" key={option} value={option}>{option}</option>)}
    </select>
  </label>;
}

function Seed({ label, value, change, max }: {
  label: string; value: unknown; change: (value: number | null) => void; max?: number;
}) {
  return <label className="block min-w-0 text-[10px] text-white/60">
    {label}
    <input type="number" className={fieldClass} step={1} min={max !== undefined ? 0 : undefined} max={max}
      value={typeof value === 'number' ? value : ''} onChange={event => {
        const value = event.currentTarget.valueAsNumber;
        change(Number.isSafeInteger(value) ? value : null);
      }} />
  </label>;
}

export function Dec06ImageControls({ model, data, update }: Controls & { model: string }) {
  const { t } = useTranslation('nodes');
  const { image: I } = contract;
  const settings = dec06ImageSettings(model, data);
  if (model === I.rmbg) return null;
  return <div className="grid grid-cols-2 gap-2">
    {model !== I.kandinsky && model !== I.wonder && <Choice label={t('generation.aspectRatio')} choices={dec06ImageAspectRatios(model)}
      value={settings.aspect_ratio} change={value => update({ dec06AspectRatio: value })} />}
    {model !== I.recraft && <Choice label={t('generation.resolutionLevel')}
      choices={dec06ImageResolutions(model)}
      value={settings.resolution || ''} change={value => update({ dec06Resolution: value })} />}
    {model === I.flux && <>
      <Choice label={t('generation.dec06.quality')} choices={['low', 'high']} value={settings.quality} change={value => update({ dec06Quality: value })} />
      <Choice label={t('audio.format')} choices={['jpeg', 'png']} value={settings.output_format} change={value => update({ dec06Format: value })} />
      <Seed label={t('generation.dec06.seed')} value={data.dec06Seed} change={value => update({ dec06Seed: value })} />
    </>}
  </div>;
}

export function PixverseV7Controls({ data, update }: Controls) {
  const { t } = useTranslation('nodes');
  return <div className="space-y-1 text-[10px] text-white/65">
    <p>{t('generation.dec16.pixverse')}</p>
    <Choice label={t('generation.dec06.mode')} choices={['auto', ...current.pixverse.modes]}
      value={pixverseV7Mode(data.pixverseV7Mode)} change={value => update({ pixverseV7Mode: value })} />
    <label className="block"><input type="checkbox" checked={data.pixverseV7GenerateAudio === true}
      onChange={event => update({ pixverseV7GenerateAudio: event.currentTarget.checked })} /> {t('generation.dec06.audio')}</label>
    <label className="block"><input type="checkbox" checked={data.pixverseV7Nsfw === true}
      onChange={event => update({ pixverseV7Nsfw: event.currentTarget.checked })} /> {t('generation.dec16.nsfw')}</label>
  </div>;
}

export function Kling45Controls({ model, data, update }: Controls & { model: string }) {
  const { t } = useTranslation('nodes');
  const { kling } = current;
  if (model === kling.draft) return <label className="block space-y-1 text-[10px] text-white/65">
    <span>{t('generation.dec16.klingDraft')}</span>
    <input className="nodrag w-full rounded border border-white/10 bg-white/5 px-2 py-1 text-xs"
      value={String(data.kling45DraftId || '')} placeholder="task_…" onChange={event => update({ kling45DraftId: event.target.value })} />
  </label>;
  return <div className="space-y-1 text-[10px] text-white/65">
    {model === kling.image ? <>
      <select className="t8-input nodrag nowheel w-full" aria-label={t('generation.dec16.klingMode')}
        value={data.kling45Mode === 'reference' ? 'reference' : 'frame'}
        onChange={event => update({ kling45Mode: event.currentTarget.value })}>
        <option value="frame">{t('generation.dec16.klingFrame')}</option>
        <option value="reference">{t('generation.dec16.klingMulti')}</option>
      </select>
      <p>{t(data.kling45Mode === 'reference' ? 'generation.dec16.klingReference' : 'generation.dec16.klingImage')}</p>
    </> : <p>{t('generation.dec16.klingText')}</p>}
  </div>;
}

export function Dec06VideoControls({ vivix, data, update }: Controls & { vivix: boolean }) {
  const { t } = useTranslation('nodes');
  if (!vivix) return <label className="flex items-center gap-2 text-xs text-white/60">
    <input className="nodrag nopan" type="checkbox" checked={data.pixverseGenerateAudio !== false}
      onChange={event => update({ pixverseGenerateAudio: event.currentTarget.checked })} />{t('generation.dec06.audio')}
  </label>;
  return <div className="space-y-1">
    <div className="text-[10px] text-white/55">{t('generation.dec06.vivix')}</div>
    <div className="grid grid-cols-2 gap-2">
      <Choice label={t('generation.dec06.mode')} choices={['auto', 'text', 'frame', 'reference']}
        value={String(data.vivixMode || 'auto')} change={value => update({ vivixMode: value })} />
      <Choice label={t('generation.dec06.enhancement')} choices={['auto', 'standard', 'enhanced']}
        value={String(data.vivixPeMode || 'auto')} change={value => update({ vivixPeMode: value })} />
      <Seed label={t('generation.dec06.seed')} value={data.vivixSeed} max={2147483647} change={value => update({ vivixSeed: value })} />
    </div>
  </div>;
}

export function Flux31VideoControls({ data, update }: Controls) {
  const { t } = useTranslation('nodes');
  const spec = contract.video.flux31;
  return <div className="space-y-1">
    <div className="text-[10px] text-white/55">{t('generation.dec06.flux31Hint')}</div>
    <div className="grid grid-cols-2 gap-2">
      <Choice label={t('generation.dec06.mode')} choices={['auto', ...spec.modes]}
        value={spec.modes.includes(String(data.flux31Mode)) ? String(data.flux31Mode) : 'auto'}
        change={value => update({ flux31Mode: value })} />
      <Choice label={t('generation.dec06.quality')} choices={spec.qualities}
        value={data.flux31Quality === 'low' ? 'low' : 'high'} change={value => update({ flux31Quality: value })} />
    </div>
  </div>;
}

export function MaiTranscribeControls({ data, update }: Controls) {
  const { t } = useTranslation('nodes');
  const languageId = useId();
  const verbose = data.maiTranscribeFormat === 'verbose_json';
  return <div className="rounded border border-cyan-300/20 p-2 space-y-2">
    <div className="text-[11px] text-cyan-100">mai-transcribe-2.5</div>
    <div className="text-[10px] text-white/60">{t('generation.dec06.mai')}</div>
    <Choice label={t('audio.format')} choices={['json', 'verbose_json']} value={verbose ? 'verbose_json' : 'json'}
      change={value => update({ maiTranscribeFormat: value })} />
    <label htmlFor={languageId} className="block text-[10px] text-white/60">{t('generation.dec06.language')}</label>
    <input id={languageId} className={fieldClass} type="text" placeholder="en / zh" maxLength={2} value={String(data.maiLanguage || '')}
      onChange={event => update({ maiLanguage: event.currentTarget.value.toLowerCase() })} />
    {verbose && <div className="flex flex-wrap gap-2">
      {(['maiSegments', 'maiWords', 'maiDiarize'] as const).map(key => (
        <label className="flex items-center gap-1 text-[10px] text-white/60" key={key}>
          <input className="nodrag nopan" type="checkbox" checked={data[key] === true}
            onChange={event => update({ [key]: event.currentTarget.checked })} />{t(`generation.dec06.${key}`)}
        </label>
      ))}
    </div>}
  </div>;
}
