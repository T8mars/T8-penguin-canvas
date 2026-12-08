import { useTranslation } from 'react-i18next';
import type { HappyWanOperation } from '../../../backend/src/shared/happyWanContract.mjs';

interface Props {
  mode: 't2v' | 'i2v' | 'r2v';
  operations: HappyWanOperation[];
  operation?: HappyWanOperation;
  generateAudio: boolean;
  update: (patch: { happyWanOperation?: HappyWanOperation; happyWanGenerateAudio?: boolean }) => void;
}

export default function HappyWanControls({ mode, operations, operation, generateAudio, update }: Props) {
  const { t } = useTranslation('nodes');
  const prefix = 'generation.dec06.happyWan.';
  const label = (key: string) => t(prefix + key);
  return (
    <div className="nodrag nowheel rounded border p-2 text-xs" data-happywan-controls={mode}
      style={{ background: 'var(--t8-bg-panel)', color: 'var(--t8-text-main)', borderColor: 'var(--t8-border)' }}>
      <p>{label(mode === 't2v' ? 'text' : mode === 'i2v' ? 'frame' : 'references')}</p>
      {operations.length > 0 && (
        <label className="mt-2 block">
          {label('operation')}
          <select className="nodrag nopan nowheel mt-1 w-full rounded border px-2 py-1"
            style={{ background: 'var(--t8-bg-panel)', color: 'var(--t8-text-main)', borderColor: 'var(--t8-border)' }}
            value={operation} onChange={event => {
              const value = event.currentTarget.value as HappyWanOperation;
              if (operations.includes(value)) update({ happyWanOperation: value });
            }}>
            {operations.map(value => <option key={value} value={value}>{label(value)}</option>)}
          </select>
        </label>
      )}
      {(operation === 'edit' || operation === 'extend') && <p className="mt-1">{label('editHint')}</p>}
      <label className="mt-2 flex items-center gap-1.5">
        <input type="checkbox" checked={generateAudio} onChange={event => {
          const checked = event.currentTarget.checked;
          update({ happyWanGenerateAudio: checked });
        }} />
        {label('audio')}
      </label>
    </div>
  );
}
