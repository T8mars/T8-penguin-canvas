import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { resolveComfyComboValue } from '../../../backend/src/shared/comfyuiComboValue.mjs';

interface Props {
  classType: string;
  fieldName: string;
  value: unknown;
  options: Array<string | number>;
  onChange: (value: string | number) => void;
  className: string;
  style?: CSSProperties;
}

export function ComfyuiComboSelect({ classType, fieldName, value, options, onChange, className, style }: Props) {
  const { t } = useTranslation('common');
  const matched = resolveComfyComboValue(classType, fieldName, value, options);
  const index = matched === undefined ? -1 : options.indexOf(matched);
  return (
    <select
      value={index < 0 ? '' : String(index)}
      onChange={(event) => {
        const index = event.currentTarget.value;
        const option = index !== '' ? options[Number(index)] : undefined;
        if (option !== undefined) onChange(option);
      }}
      disabled={!options.length}
      className={className}
      style={style}
    >
      {index < 0 && (
        <option disabled value="">
          {!options.length ? t('comfyLive.empty') : value === '' || value == null
            ? t('comfyLive.choose') : t('comfyLive.reselect', { value: String(value) })}
        </option>
      )}
      {options.map((option, i) => <option key={i} value={String(i)}>{String(option)}</option>)}
    </select>
  );
}

export function ComfyuiComboStatus({ status, refresh }: {
  status: 'idle' | 'loading' | 'ready' | 'partial' | 'unavailable';
  refresh: () => void;
}) {
  const { t } = useTranslation('common');
  if (status === 'idle') return null;
  return (
    <div className="flex flex-wrap items-center gap-x-2 text-[10px]">
      <span role="status">{t(`comfyLive.${status}`)}</span>
      <button type="button" className="nodrag nopan nowheel underline" disabled={status === 'loading'} onClick={refresh}>
        {t('comfyLive.refresh')}
      </button>
    </div>
  );
}
