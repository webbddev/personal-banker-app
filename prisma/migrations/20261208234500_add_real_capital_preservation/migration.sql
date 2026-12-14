-- AlterEnum
BEGIN;
CREATE TYPE "InvestmentType_new" AS ENUM ('bankDeposit', 'governmentBond', 'corporateBond', 'eVMS', 'realEstate');
ALTER TYPE "InvestmentType" RENAME TO "InvestmentType_old";
ALTER TYPE "InvestmentType_new" RENAME TO "InvestmentType";
DROP TYPE "public"."InvestmentType_old";
COMMIT;

-- CreateTable
CREATE TABLE "MonthlySpending" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "spentTotalMDL" DOUBLE PRECISION NOT NULL,
    "spentEssentialMDL" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "spentDiscretionaryMDL" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "note" VARCHAR(200),
    "inflationConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MonthlySpending_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InflationAssumption" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "valuePct" DOUBLE PRECISION NOT NULL,
    "validFromMonth" TEXT NOT NULL,
    "validToMonth" TEXT,
    "source" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InflationAssumption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MonthlyPortfolioSnapshot" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "totalPrincipalMDL" DOUBLE PRECISION NOT NULL,
    "autoMonthlyIncomeMDL" DOUBLE PRECISION NOT NULL,
    "extraIncomeMDL" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "extraIncomeNote" VARCHAR(200),
    "cashIncomeMDL" DOUBLE PRECISION NOT NULL,
    "accruedIncomeMDL" DOUBLE PRECISION NOT NULL,
    "govBondsYieldPct" DOUBLE PRECISION NOT NULL,
    "depositsYieldPct" DOUBLE PRECISION NOT NULL,
    "bnmBaseRatePct" DOUBLE PRECISION,
    "isManualOverride" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MonthlyPortfolioSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RealCapitalSettings" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expectedInflationAnnual" DOUBLE PRECISION NOT NULL DEFAULT 7.3,
    "baselineMonth" TEXT,
    "baselinePrincipalMDL" DOUBLE PRECISION,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RealCapitalSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MonthlySpending_userId_month_idx" ON "MonthlySpending"("userId", "month");

-- CreateIndex
CREATE UNIQUE INDEX "MonthlySpending_userId_month_key" ON "MonthlySpending"("userId", "month");

-- CreateIndex
CREATE INDEX "InflationAssumption_userId_validFromMonth_idx" ON "InflationAssumption"("userId", "validFromMonth");

-- CreateIndex
CREATE INDEX "MonthlyPortfolioSnapshot_userId_month_idx" ON "MonthlyPortfolioSnapshot"("userId", "month");

-- CreateIndex
CREATE UNIQUE INDEX "MonthlyPortfolioSnapshot_userId_month_key" ON "MonthlyPortfolioSnapshot"("userId", "month");

-- CreateIndex
CREATE UNIQUE INDEX "RealCapitalSettings_userId_key" ON "RealCapitalSettings"("userId");

-- AddForeignKey
ALTER TABLE "MonthlySpending" ADD CONSTRAINT "MonthlySpending_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("clerkUserId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InflationAssumption" ADD CONSTRAINT "InflationAssumption_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("clerkUserId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonthlyPortfolioSnapshot" ADD CONSTRAINT "MonthlyPortfolioSnapshot_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("clerkUserId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RealCapitalSettings" ADD CONSTRAINT "RealCapitalSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("clerkUserId") ON DELETE CASCADE ON UPDATE CASCADE;
