import { getRateHistory } from '@/lib/data/repository';
import { RateHistoryChart } from './RateHistoryChart';

interface RateHistorySectionProps {
  citySlug: string;
  currencyCode: string;
  locationLabel: string;
}

export async function RateHistorySection({
  citySlug,
  currencyCode,
  locationLabel,
}: RateHistorySectionProps) {
  const [history7, history30, history90, history365] = await Promise.all([
    getRateHistory({ citySlug, currencyCode, days: 7 }).catch(() => []),
    getRateHistory({ citySlug, currencyCode, days: 30 }).catch(() => []),
    getRateHistory({ citySlug, currencyCode, days: 90 }).catch(() => []),
    getRateHistory({ citySlug, currencyCode, days: 365 }).catch(() => []),
  ]);

  return (
    <RateHistoryChart
      currencyCode={currencyCode}
      locationLabel={locationLabel}
      history7={history7}
      history30={history30}
      history90={history90}
      history365={history365}
    />
  );
}
