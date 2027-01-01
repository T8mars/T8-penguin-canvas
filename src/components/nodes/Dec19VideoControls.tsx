import { useTranslation } from 'react-i18next';
import { sd26Profile } from '../../utils/dec19Media';
export function Dec19VideoControls({ profile, data, task, update }: {
  profile: NonNullable<ReturnType<typeof sd26Profile>>; data: Record<string, unknown>;
  task: string; update: (patch: Record<string, unknown>) => void;
}) {
  const { t, i18n } = useTranslation('nodes');
  const en = i18n?.language?.startsWith('en');
  if (profile.discount) return <p className="text-xs">{en ? 'Discount · 4–30 s · up to 7000 characters' : '折扣版 · 4–30 秒 · 提示词上限 7000 字符'}{profile.mode === 'i2v' && (en ? ' · 1–2 images of the same ratio' : ' · 1–2 张同比例图')}</p>;
  if (profile.magi25) return <p className="text-xs">{en ? 'Up to 50 images, 10 videos and 10 audio clips' : '最多 50 张图、10 段视频、10 段音频'}</p>;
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
