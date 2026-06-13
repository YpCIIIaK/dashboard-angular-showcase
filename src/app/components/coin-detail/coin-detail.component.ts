import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { switchMap, startWith, catchError } from 'rxjs/operators';
import { of } from 'rxjs';
import { MarketDataService } from '../../services/market-data.service';
import { WatchlistService } from '../../services/watchlist.service';
import { Candle } from '../../models/ticker.model';
import { PriceChartComponent } from '../price-chart/price-chart.component';
import { PricePipe, CompactPipe, SignedPercentPipe } from '../../pipes/format.pipe';

const INTERVALS = ['1m', '5m', '15m', '1h'] as const;
type Interval = (typeof INTERVALS)[number];

@Component({
  selector: 'app-coin-detail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PriceChartComponent, PricePipe, CompactPipe, SignedPercentPipe],
  template: `
    @let t = ticker();
    @if (t) {
      <div class="head">
        <div class="id">
          <div class="logo">{{ t.base.slice(0, 1) }}</div>
          <div>
            <div class="name">{{ t.base }}<span class="quote">/USDT</span></div>
            <div class="muted">Binance · спот</div>
          </div>
        </div>
        <button
          class="watch"
          [class.on]="watchlist.has(t.symbol)"
          (click)="watchlist.toggle(t.symbol)"
        >
          ★ {{ watchlist.has(t.symbol) ? 'В избранном' : 'В избранное' }}
        </button>
      </div>

      <div class="price-row">
        <div class="big mono" [class]="t.tick">\${{ t.price | price }}</div>
        <div
          class="delta mono"
          [class.up]="t.changePercent >= 0"
          [class.down]="t.changePercent < 0"
        >
          {{ t.changePercent | signed }}
          <span class="abs">({{ t.change >= 0 ? '+' : '' }}{{ t.change | price }})</span>
        </div>
      </div>

      <div class="intervals">
        @for (iv of intervals; track iv) {
          <button [class.active]="iv === interval()" (click)="interval.set(iv)">
            {{ iv }}
          </button>
        }
      </div>

      <app-price-chart [candles]="candles()" [positive]="t.changePercent >= 0" />

      <div class="metrics">
        <div class="metric">
          <span class="m-label">Максимум 24ч</span>
          <span class="mono">\${{ t.high | price }}</span>
        </div>
        <div class="metric">
          <span class="m-label">Минимум 24ч</span>
          <span class="mono">\${{ t.low | price }}</span>
        </div>
        <div class="metric">
          <span class="m-label">Открытие 24ч</span>
          <span class="mono">\${{ t.open | price }}</span>
        </div>
        <div class="metric">
          <span class="m-label">Объём 24ч</span>
          <span class="mono">\${{ t.volumeQuote | compact }}</span>
        </div>
      </div>
    } @else {
      <div class="placeholder">
        <div class="ph-icon">📈</div>
        <p>Выберите пару в таблице слева,<br />чтобы увидеть детали и график.</p>
      </div>
    }
  `,
  styleUrl: './coin-detail.component.scss',
})
export class CoinDetailComponent {
  readonly market = inject(MarketDataService);
  readonly watchlist = inject(WatchlistService);

  readonly symbol = input<string | null>(null);
  protected readonly intervals = INTERVALS;
  protected readonly interval = signal<Interval>('15m');

  /** Текущий тикер из живого стрима. */
  readonly ticker = computed(() => {
    const s = this.symbol();
    return s ? (this.market.tickers().get(s) ?? null) : null;
  });

  // Перезапрашиваем свечи при смене символа ИЛИ интервала.
  // switchMap отменяет предыдущий запрос — классика RxJS.
  private readonly request = computed(() => ({
    symbol: this.symbol(),
    interval: this.interval(),
  }));

  readonly candles = toSignal(
    toObservable(this.request).pipe(
      switchMap(({ symbol, interval }) => {
        if (!symbol) return of<Candle[]>([]);
        return this.market.klines(symbol, interval, 90).pipe(
          startWith<Candle[]>([]),
          catchError(() => of<Candle[]>([])),
        );
      }),
    ),
    { initialValue: [] as Candle[] },
  );
}
