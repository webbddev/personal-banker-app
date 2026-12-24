import { unstable_cache } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { fetchBnmBaseRate } from '@/utils/bnm-scraper';

export const MARKET_DATA_TAG = 'market-data';

/**
 * Shared (non-user-specific) BNM base rate and inflation series.
 * Revalidated hourly and explicitly invalidated by market-data cron jobs.
 */
export const getCachedMarketIndicators = unstable_cache(
  async () => {
    return prisma.marketIndicator.findMany({
      orderBy: { date: 'asc' },
      select: {
        name: true,
        value: true,
        date: true,
      },
    });
  },
  ['market-indicators-series'],
  { revalidate: 3600, tags: [MARKET_DATA_TAG] },
);

/**
 * Shared (non-user-specific) latest BNM base rate from DB with scraper fallback.
 */
export const getCachedLatestBnmBaseRate = unstable_cache(
  async (): Promise<number | null> => {
    const latestIndicator = await prisma.marketIndicator.findFirst({
      where: { name: 'BASE_RATE' },
      orderBy: { date: 'desc' },
    });
    if (latestIndicator) return latestIndicator.value;

    const latestBnm = await prisma.bnmBaseRate.findFirst({
      orderBy: { createdAt: 'desc' },
    });
    if (latestBnm) return latestBnm.rate;

    return fetchBnmBaseRate();
  },
  ['latest-bnm-base-rate'],
  { revalidate: 3600, tags: [MARKET_DATA_TAG] },
);

export type CachedBondAuction = {
  id: string;
  title: string;
  auctionDate: string;
  gsType: string;
  maturity: string;
  interestRate: number | null;
  createdAt: string;
};

/**
 * Shared (non-user-specific) 10 most recent Government Securities auctions.
 */
export const getCachedLatestAuctions = unstable_cache(
  async (): Promise<CachedBondAuction[]> => {
    const auctions = await prisma.bondAuction.findMany({
      orderBy: { auctionDate: 'desc' },
      take: 10,
    });
    return auctions.map((a) => ({
      id: a.id,
      title: a.title,
      auctionDate: a.auctionDate.toISOString(),
      gsType: a.gsType,
      maturity: a.maturity,
      interestRate: a.interestRate,
      createdAt: a.createdAt.toISOString(),
    }));
  },
  ['latest-bond-auctions'],
  { revalidate: 3600, tags: [MARKET_DATA_TAG] },
);
