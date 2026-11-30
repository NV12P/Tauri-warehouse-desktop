import { stockMovementService } from '../inventory/stockMovementService';
import type { MovementType } from '../inventory/types';
import type {
  StockMovementChartPeriod,
  StockMovementChartPoint,
} from './types';

/** Hanya dua tipe yang ditampilkan di grafik dashboard. */
export type StockChartMovementType = Extract<MovementType, 'stock_in' | 'stock_out'>;

/** Batasan pengaman agar loop pagination tidak berjalan tanpa henti. */
const MAX_PAGES = 50;
const MAX_PAGES_YEAR = 200;

function toYmd(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Mengambil pergerakan stok dari API lalu diagregasi di client.
 * Sumber: GET /stock-movements?movement_type&date_from&date_to
 * (lihat api.md). Tidak ada data dummy.
 *
 * - week/month: agregasi per hari (7 atau 30 hari terakhir).
 * - year: agregasi per bulan untuk tahun berjalan (Januari–Desember).
 */
export const stockMovementChartService = {
  async getSeries(
    movementType: StockChartMovementType,
    period: StockMovementChartPeriod,
  ): Promise<StockMovementChartPoint[]> {
    const isYear = period === 'year';
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let dateFrom: string;
    let dateTo: string;
    let bucketCount: number;

    if (isYear) {
      const year = today.getFullYear();
      dateFrom = `${year}-01-01`;
      dateTo = `${year}-12-31`;
      bucketCount = 12;
    } else {
      const dayCount = period === 'week' ? 7 : 30;
      const startDate = new Date(today);
      startDate.setDate(startDate.getDate() - (dayCount - 1));
      dateFrom = toYmd(startDate);
      dateTo = toYmd(today);
      bucketCount = dayCount;
    }

    const totals = new Map<string, number>();
    const maxPages = isYear ? MAX_PAGES_YEAR : MAX_PAGES;
    let page = 1;
    let lastPage = 1;

    do {
      const response = await stockMovementService.getMovements({
        movement_type: movementType,
        date_from: dateFrom,
        date_to: dateTo,
        per_page: 100,
        page,
      });

      for (const movement of response.data) {
        // created_at dari Laravel berbentuk "YYYY-MM-DD HH:mm:ss".
        const date = movement.created_at;
        if (typeof date !== 'string') continue;

        const key = date.slice(0, isYear ? 7 : 10);
        // quantity pergerakan bertanda tangan: stok keluar biasanya negatif.
        const signedQuantity = Number(movement.quantity);
        if (!Number.isFinite(signedQuantity)) continue;
        const quantity = Math.abs(signedQuantity);
        if (quantity <= 0) continue;

        totals.set(key, (totals.get(key) ?? 0) + quantity);
      }

      lastPage = response.meta?.last_page ?? 1;
      page += 1;
    } while (page <= lastPage && page <= maxPages);

    if (isYear) {
      const year = today.getFullYear();
      const monthShortFormatter = new Intl.DateTimeFormat('id-ID', { month: 'short' });
      const monthLongFormatter = new Intl.DateTimeFormat('id-ID', {
        month: 'long',
        year: 'numeric',
      });

      return Array.from({ length: bucketCount }, (_, index): StockMovementChartPoint => {
        const month = new Date(year, index, 1);
        const key = `${year}-${String(index + 1).padStart(2, '0')}`;
        return {
          date: `${key}-01`,
          label: monthShortFormatter.format(month),
          fullLabel: monthLongFormatter.format(month),
          quantity: totals.get(key) ?? 0,
        };
      });
    }

    const startDate = new Date(`${dateFrom}T00:00:00`);
    const weekdayFormatter = new Intl.DateTimeFormat('id-ID', { weekday: 'short' });
    const shortDateFormatter = new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
    });
    const fullDateFormatter = new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    return Array.from({ length: bucketCount }, (_, offset): StockMovementChartPoint => {
      const day = new Date(startDate);
      day.setDate(startDate.getDate() + offset);
      const key = toYmd(day);
      return {
        date: key,
        label:
          period === 'week'
            ? weekdayFormatter.format(day)
            : shortDateFormatter.format(day),
        fullLabel: fullDateFormatter.format(day),
        quantity: totals.get(key) ?? 0,
      };
    });
  },
};
