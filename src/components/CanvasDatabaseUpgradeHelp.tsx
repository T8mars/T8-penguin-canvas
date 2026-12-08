import { useTranslation } from 'react-i18next';
import type { CanvasDatabaseVersionMismatch } from '../services/api';

const releaseUrl = 'https://github.com/T8mars/T8-penguin-canvas/releases/latest';
const guideUrl = 'https://github.com/T8mars/T8-penguin-canvas/blob/main/docs/troubleshooting.md';

export default function CanvasDatabaseUpgradeHelp({ mismatch }: { mismatch: CanvasDatabaseVersionMismatch }) {
  const { t } = useTranslation('canvas');
  return (
    <div className="mt-3 space-y-2 text-sm leading-6" data-canvas-database-version-mismatch>
      <p>{mismatch.foundVersion === null
        ? t('state.schemaTooNew')
        : t('state.schemaTooNewWithVersions', mismatch)}</p>
      <p>{t('state.schemaUpgradeSteps')}</p>
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
        <a className="t8-canvas-startup-retry no-underline" href={releaseUrl} target="_blank" rel="noopener noreferrer">
          {t('state.schemaUpgradeLink')}
        </a>
        <a className="pointer-events-auto underline underline-offset-2" href={guideUrl} target="_blank" rel="noopener noreferrer">
          {t('state.schemaTroubleshootingLink')}
        </a>
      </div>
    </div>
  );
}
