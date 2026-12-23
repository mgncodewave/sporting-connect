import type { Metadata } from 'next';
import { t } from '@sc/shared';
import { Card, TextField } from '@sc/ui';
import { SimpleForm } from '@/components/simple-form';
import { PageHero } from '@/components/site/page-hero';
import { sendContactAction } from '@/lib/site/actions';
import { pageMeta } from '@/components/site/page-meta';

export const metadata: Metadata = pageMeta('/contact', t('site.contact.title'), t('site.contact.lead'));

export default function ContactPage() {
  return (
    <div className="sc-stagger flex flex-col gap-8">
      <PageHero title={t('site.contact.title')} lead={t('site.contact.lead')} />
      <Card className="mx-auto w-full max-w-3xl rounded-2xl p-6 sm:p-10">
        <SimpleForm action={sendContactAction} fields={{}} submit={t('contact.send')}>
          <TextField id="c-name" name="name" label={t('contact.name')} autoComplete="name" required maxLength={100} />
          <TextField
            id="c-email"
            name="email"
            type="email"
            label={t('contact.email')}
            autoComplete="email"
            required
            maxLength={254}
          />
          <TextField
            id="c-org"
            name="organization"
            label={t('contact.organization')}
            autoComplete="organization"
            maxLength={150}
            className="sm:col-span-full"
          />
          <div className="flex flex-col gap-1.5 sm:col-span-full">
            <label htmlFor="c-message" className="text-app font-medium text-ink">
              {t('contact.message')}
            </label>
            <textarea
              id="c-message"
              name="message"
              required
              minLength={10}
              maxLength={2000}
              rows={6}
              className="w-full rounded-xl border border-line bg-surface p-4 text-body text-ink hover:border-line-strong"
            />
          </div>
          {/* Honeypot, hidden from people and assistive technologies. */}
          <div aria-hidden className="absolute -left-[9999px]">
            <label htmlFor="c-website">Website</label>
            <input id="c-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
          </div>
        </SimpleForm>
      </Card>
    </div>
  );
}
