/**
 * GET /api/fx-rates — O'zbekiston Markaziy banki (cbu.uz) rasmiy valyuta kurslari.
 * 1 soat keshlanadi; CBU javob bermasa — oxirgi muvaffaqiyatli natija (stale: true) qaytadi.
 */
import { Controller, Get, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

const CBU_URL = 'https://cbu.uz/uz/arkhiv-kursov-valyut/json/';
const TTL_MS = 60 * 60 * 1000;

export type FxRate = { code: string; numeric: string; rate: number; diff: number; nominal: number };
export type FxResponse = { date: string | null; source: string; stale: boolean; rates: FxRate[] };

@ApiTags('fx')
@Controller('api/fx-rates')
export class FxController {
  private readonly logger = new Logger('FX');
  private cache: { at: number; data: FxResponse } | null = null;

  @Get()
  async rates(): Promise<FxResponse> {
    if (this.cache && Date.now() - this.cache.at < TTL_MS) return this.cache.data;
    try {
      const res = await fetch(CBU_URL, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const raw = (await res.json()) as Record<string, string>[];
      const rates: FxRate[] = raw.map((r) => ({
        code: r.Ccy,
        numeric: r.Code,
        rate: parseFloat(r.Rate),
        diff: parseFloat(r.Diff),
        nominal: parseInt(r.Nominal, 10) || 1,
      }));
      const data: FxResponse = { date: raw[0]?.Date ?? null, source: 'cbu.uz', stale: false, rates };
      this.cache = { at: Date.now(), data };
      return data;
    } catch (e) {
      this.logger.warn(`CBU kurslari olinmadi: ${(e as Error).message}`);
      if (this.cache) return { ...this.cache.data, stale: true };
      throw new ServiceUnavailableException("Valyuta kurslarini olib bo'lmadi (cbu.uz)");
    }
  }
}
