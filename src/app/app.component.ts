import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { MarketDataService } from './services/market-data.service';
import { PriceHistoryService } from './services/price-history.service';
import { StatCardsComponent } from './components/stat-cards/stat-cards.component';
import { TickerTableComponent } from './components/ticker-table/ticker-table.component';
import { CoinDetailComponent } from './components/coin-detail/coin-detail.component';

@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StatCardsComponent, TickerTableComponent, CoinDetailComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent implements OnInit {
  private readonly market = inject(MarketDataService);
  // Инициализируем сервис истории, чтобы его effect начал копить данные.
  private readonly history = inject(PriceHistoryService);

  protected readonly searchRaw = signal('');
  protected readonly tab = signal<'all' | 'watchlist'>('all');
  protected readonly selected = signal<string | null>('BTCUSDT');

  /** Дебаунс поиска через RxJS — показательный кусок реактивности. */
  protected readonly search = toSignal(
    toObservable(this.searchRaw).pipe(
      debounceTime(200),
      distinctUntilChanged(),
    ),
    { initialValue: '' },
  );

  ngOnInit(): void {
    this.market.connect();
  }

  protected onSearch(value: string): void {
    this.searchRaw.set(value);
  }

  protected onSelect(symbol: string): void {
    this.selected.set(symbol);
  }
}
