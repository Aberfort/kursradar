export interface TrustScoreInput {
  isVerified: boolean;
  hasNbuLicense: boolean;
  minutesSinceUpdate: number;
  recentMismatchReports: number;
  recentConfirmations: number;
}

export function computeTrustScore(input: TrustScoreInput): number {
  let score = 70;

  if (input.hasNbuLicense) score += 10;
  if (input.isVerified) score += 10;

  if (input.minutesSinceUpdate <= 30) {
    score += 10;
  } else if (input.minutesSinceUpdate <= 180) {
    score += 5;
  } else if (input.minutesSinceUpdate > 720) {
    score -= 15;
  }

  score -= input.recentMismatchReports * 12;
  score += Math.min(8, input.recentConfirmations * 2);

  return Math.max(15, Math.min(100, Math.round(score)));
}
