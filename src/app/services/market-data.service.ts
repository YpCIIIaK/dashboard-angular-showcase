import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { webSocket, WebSocketSubject } from 'rxjs/webSocket';
import { Observable, timer, EMPTY } from 'rxjs';
import { retryWhen, tap, delayWhen, map } from 'rxjs/operators';
import {
  Ticker,
  BinanceRawTicker,
  Candle,
  ConnectionStatus,
} from '../models/ticker.model';

// !miniTicker@arr отдаёт компактный срез по всем парам каждую секунду
// и, в отличие от !ticker@arr, не троттлится на публичном эндпоинте.
const WS_URL = 'wss://stream.binance.com:9443/ws/!miniTicker@arr';
const REST_URL = 'https://api.binance.com/api/v3';

/**
 * Единая точка доступа к рыночным данным Binance.
 *
 * Демонстрирует идиоматику Angular:
 *  - RxJS WebSocketSubject с авто-реконнектом (retryWhen + backoff);
 *  - стрим тысяч тикеров раз в секунду, нормализация в потоке;
 *  - state наружу — через Signals (computed, реактивные вычисления);
 *  - REST через HttpClient + toObservable.
 */
@Injectable({ providedIn: 'root' })
export class MarketDataService {
  private readonly http = inject(HttpClient);
  private socket$?: WebSocketSubject<BinanceRawTicker[]>;

  /** Карта symbol -> Ticker. Сигнал, который читают компоненты. */
  readonly tickers = signal<Map<string, Ticker>>(new Map());
  readonly status = signal<ConnectionStatus>('connecting');

  /** Сколько активных пар видим в стриме. */
  readonly symbolCount = computed(() => this.tickers().size);

  /** Агрегаты для верхних карточек-статистики. */
  readonly stats = computed(() => {
    const list = [...this.tickers().values()].filter((t) => t.quote === 'USDT');
    if (!list.length) {
      return { gainers: 0, losers: 0, totalVolume: 0, topGainer: null as Ticker | null };
    }
    let gainers = 0;
    let losers = 0;
    let totalVolume = 0;
    let topGainer = list[0];
    for (const t of list) {
      if (t.changePercent > 0) gainers++;
      else if (t.changePercent < 0) losers++;
      totalVolume += t.volumeQuote;
      if (t.changePercent > topGainer.changePercent) topGainer = t;
    }
    return { gainers, losers, totalVolume, topGainer };
  });

  /** Запускает поток. Идемпотентно. */
  connect(): void {
    if (this.socket$) return;
    this.status.set('connecting');

    this.socket$ = webSocket<BinanceRawTicker[]>({
      url: WS_URL,
      openObserver: { next: () => this.status.set('live') },
      closeObserver: { next: () => this.status.set('reconnecting') },
    });

    this.socket$
      .pipe(
        // Авто-реконнект с нарастающей задержкой (1с, 2с, 4с… до 10с).
        retryWhen((errors) =>
          errors.pipe(
            tap(() => this.status.set('reconnecting')),
            map((_, i) => Math.min(1000 * 2 ** i, 10_000)),
            delayWhen((ms) => timer(ms)),
          ),
        ),
      )
      .subscribe({
        next: (batch) => this.ingest(batch),
        error: () => this.status.set('offline'),
      });
  }

  /** Историю свечей тянем по REST для детального графика. */
  klines(symbol: string, interval = '1m', limit = 90): Observable<Candle[]> {
    const url = `${REST_URL}/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`;
    return this.http.get<unknown[][]>(url).pipe(
      map((rows) =>
        rows.map((r) => ({
          time: r[0] as number,
          open: +(r[1] as string),
          high: +(r[2] as string),
          low: +(r[3] as string),
          close: +(r[4] as string),
        })),
      ),
    );
  }

  /** Обновляет карту тикеров из батча стрима с сохранением направления тика. */
  private ingest(batch: BinanceRawTicker[]): void {
    const prev = this.tickers();
    const next = new Map(prev);

    for (const raw of batch) {
      const symbol = raw.s;
      // Интересуют только спот-пары к USDT — их достаточно для витрины.
      if (!symbol.endsWith('USDT')) continue;

      const price = +raw.c;
      const open = +raw.o;
      // miniTicker не присылает готовый процент — считаем сами.
      const change = price - open;
      const changePercent = open ? (change / open) * 100 : 0;
      const before = prev.get(symbol);
      const tick: Ticker['tick'] =
        before === undefined || before.price === price
          ? 'flat'
          : price > before.price
            ? 'up'
            : 'down';

      next.set(symbol, {
        symbol,
        base: symbol.slice(0, -4),
        quote: 'USDT',
        price,
        open,
        high: +raw.h,
        low: +raw.l,
        change,
        changePercent,
        volumeQuote: +raw.q,
        tick,
      });
    }

    this.tickers.set(next);
  }
}
