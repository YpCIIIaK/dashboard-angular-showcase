import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { ScrollingModule } from '@angular/cdk/scrolling';
import { MarketDataService } from '../../services/market-data.service';
import { WatchlistService } from '../../services/watchlist.service';
import { PriceHistoryService } from '../../services/price-history.service';
import { Ticker } from '../../models/ticker.model';
import { SparklineComponent } from '../sparkline/sparkline.component';
import { PricePipe, CompactPipe, SignedPercentPipe } from '../../pipes/format.pipe';

type SortKey = 'symbol' | 'price' | 'changePercent' | 'volumeQuote';

@Component({
  selector: 'app-ticker-table',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ScrollingModule,
    SparklineComponent,
    PricePipe,
    CompactPipe,
    SignedPercentPipe,
  ],
  template: `
    <div class="head">
      <button class="col-sym" (click)="sortBy('symbol')">
        Пара {{ arrow('symbol') }}
      </button>
      <button class="col-price" (click)="sortBy('price')">
        Цена {{ arrow('price') }}
      </button>
      <button class="col-change" (click)="sortBy('changePercent')">
        24ч % {{ arrow('changePercent') }}
      </button>
      <span class="col-spark">График</span>
      <button class="col-vol" (click)="sortBy('volumeQuote')">
        Объём {{ arrow('volumeQuote') }}
      </button>
    </div>

    @if (rows().length) {
      <cdk-virtual-scroll-viewport itemSize="52" class="viewport">
        <div
          *cdkVirtualFor="let t of rows(); trackBy: track"
          class="row"
          [class.selected]="t.symbol === selected()"
          (click)="select.emit(t.symbol)"
        >
          <div class="col-sym">
            <button
              class="star"
              [class.on]="watchlist.has(t.symbol)"
              (click)="toggleStar($event, t.symbol)"
              title="В избранное"
            >
              ★
            </button>
            <div class="sym-id">
              <span class="base">{{ t.base }}</span>
              <span class="quote">/USDT</span>
            </div>
          </div>

          <div class="col-price mono" [class]="t.tick">
            {{ t.price | price }}
          </div>

          <div class="col-change">
            <span
              class="pill mono"
              [class.up]="t.changePercent >= 0"
              [class.down]="t.changePercent < 0"
            >
              {{ t.changePercent | signed }}
            </span>
          </div>

          <div class="col-spark">
            <app-sparkline
              [data]="history.series(t.symbol)"
              [positive]="t.changePercent >= 0"
            />
          </div>

          <div class="col-vol mono">\${{ t.volumeQuote | compact }}</div>
        </div>
      </cdk-virtual-scroll-viewport>
    } @else {
      <div class="empty">
        @if (market.status() === 'live') {
          Ничего не найдено по запросу «{{ search() }}»
        } @else {
          Подключение к потоку Binance…
        }
      </div>
    }
  `,
  styleUrl: './ticker-table.component.scss',
})
export class TickerTableComponent {
  readonly market = inject(MarketDataService);
  readonly watchlist = inject(WatchlistService);
  readonly history = inject(PriceHistoryService);

  /** Дебаунснутый поисковый запрос. */
  readonly search = input<string>('');
  /** Активная вкладка. */
  readonly tab = input<'all' | 'watchlist'>('all');
  readonly selected = input<string | null>(null);

  readonly select = output<string>();

  private readonly sortKey = signal<SortKey>('volumeQuote');
  private readonly sortDir = signal<'asc' | 'desc'>('desc');

  readonly rows = computed<Ticker[]>(() => {
    // Зависимость от version заставляет пересчёт при каждом тике стрима.
    this.history.version();
    const q = this.search().trim().toUpperCase();
    const onlyWatch = this.tab() === 'watchlist';
    const watch = this.watchlist.symbols();

    let list = [...this.market.tickers().values()];
    if (onlyWatch) list = list.filter((t) => watch.has(t.symbol));
    if (q) list = list.filter((t) => t.symbol.includes(q) || t.base.includes(q));

    const key = this.sortKey();
    const dir = this.sortDir() === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      const av = a[key];
      const bv = b[key];
      if (typeof av === 'string') return (av as string).localeCompare(bv as string) * dir;
      return ((av as number) - (bv as number)) * dir;
    });

    // В режиме «всё без поиска» показываем топ-150 по обороту — хватает с запасом.
    return !onlyWatch && !q ? list.slice(0, 150) : list;
  });

  protected track = (_: number, t: Ticker) => t.symbol;

  protected sortBy(key: SortKey): void {
    if (this.sortKey() === key) {
      this.sortDir.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortKey.set(key);
      this.sortDir.set(key === 'symbol' ? 'asc' : 'desc');
    }
  }

  protected arrow(key: SortKey): string {
    if (this.sortKey() !== key) return '';
    return this.sortDir() === 'asc' ? '↑' : '↓';
  }

  protected toggleStar(e: Event, symbol: string): void {
    e.stopPropagation();
    this.watchlist.toggle(symbol);
  }
}
