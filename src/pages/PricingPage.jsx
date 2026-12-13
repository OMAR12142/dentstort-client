import { useTranslation } from 'react-i18next';
import PublicNavbar from '../components/common/PublicNavbar';
import PublicFooter from '../components/common/PublicFooter';
import SEO from '../components/common/SEO';
import PricingShowcaseSection from '../components/subscription/PricingShowcaseSection';

export default function PricingPage() {
  const { t } = useTranslation('subscription');

  return (
    <div className="min-h-screen flex flex-col bg-base-100 text-base-content">
      <SEO
        title={`${t('navPricing')} | DentStory`}
        description={t('pricingSection.subtitle')}
      />
      <PublicNavbar />
      <main className="flex-1">
        <PricingShowcaseSection id="pricing" compactHeader={false} />
      </main>
      <PublicFooter />
    </div>
  );
}
