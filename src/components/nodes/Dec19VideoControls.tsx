import { useTranslation } from 'react-i18next';
import { sd26Profile } from '../../utils/dec19Media';
export function Dec19VideoControls({ profile, data, task, update }: {
  profile: NonNullable<ReturnType<typeof sd26Profile>>; data: Record<string, unknown>;
  task: string; update: (patch: Record<string, unknown>) => void;
}) {
  const { t } = useTranslation('nodes');
  if (profile.lowprice) return <p className="text-xs">{t(profile.flash ? 'generation.dec19.flashLowpriceHint' : 'generation.dec19.lowpriceHint')}</p>;
  if (profile.magi) return <p className="text-xs">{t('generation.dec19.magiHint')}</p>;
  return (
    <div className="nodrag nowheel space-y-2 text-xs">
      {profile.mode === 'i2v' && <p>{t('generation.dec19.keyframes')}</p>}
      {!!profile.tasks.length && <label className="block">{t('generation.dec19.referenceType')}
        <select className="block w-full rounded bg-zinc-900 p-1" value={task} onChange={e => update({sd26Task:e.target.value})}>
          {profile.tasks.map(value => <option key={value} value={value}>{value}</option>)}
        </select>
      </label>}
      <label className="block"><input type="checkbox" checked={data.generateAudio !== false} onChange={e => update({generateAudio:e.target.checked})} /> {t('video.generateAudio')}</label>
      {profile.global && <>
        <label className="block">Seed
          <input type="number" min={-1} max={2147483647} step={1} className="w-full rounded bg-zinc-900 p-1"
            value={typeof data.seed === 'number' ? data.seed : -1} onChange={e => update({seed:e.target.value === '' ? -1 : e.target.valueAsNumber})} />
        </label>
        <label className="block"><input type="checkbox" checked={data.returnLastFrame === true} onChange={e => update({returnLastFrame:e.target.checked})} /> {t('generation.dec19.lastFrame')}</label>
      </>}
    </div>
  );
}
