import type { ReactNode } from 'react';
import { useI18n } from '../i18n';

/**
 * The sign at the top of the home page: what this is on the left, where to put your files
 * (`children`) on the right. Once files are listed only the place for more files stays.
 */
export function Hero({ compact = false, children }: { compact?: boolean; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <section className={compact ? 'hero hero-compact' : 'hero'}>
      {!compact && (
        <div className="hero-say">
          <h1 className="hero-title">{t('heroA')}<span className="hero-accent">{t('heroB')}</span></h1>
          <p>{t('heroSub')}</p>
          <p>{t('privacy')}</p>
        </div>
      )}
      {children}
    </section>
  );
}
