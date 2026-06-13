import { Injectable, effect, inject, signal } from '@angular/core';
import { MarketDataService } from './market-data.service';

const MAX_POINTS = 32;

/**
 * Копит короткую историю цены по каждому символу прямо из живого стрима —
 * данные для спарклайнов в таблице. Реагирует на сигнал тикеров через effect.
 */
@Injectable({ providedIn: 'root' })
export class PriceHistoryService {
  private readonly market = inject(MarketDataService);
  private readonly buffers = new Map<string, number[]>();

  /** Версия-счётчик, чтобы потребители пересчитывались при апдейте. */
  readonly version = signal(0);

  constructor() {
    effect(() => {
      const tickers = this.market.tickers();
      tickers.forEach((t, symbol) => {
        const buf = this.buffers.get(symbol) ?? [];
        // Новая ссылка на массив — иначе signal-input спарклайна
        // не заметит изменение (===) и не перерисуется.
        const next = [...buf, t.price];
        if (next.length > MAX_POINTS) next.shift();
        this.buffers.set(symbol, next);
      });
      this.version.update((v) => v + 1);
    });
  }

  series(symbol: string): number[] {
    return this.buffers.get(symbol) ?? [];
  }
}
