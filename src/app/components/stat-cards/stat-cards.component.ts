import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MarketDataService } from '../../services/market-data.service';
import { CompactPipe, SignedPercentPipe, PricePipe } from '../../pipes/format.pipe';

/** Верхняя полоса агрегированной статистики рынка. */
@Component({
  selector: 'app-stat-cards',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CompactPipe, SignedPercentPipe, PricePipe],
  template: `
    @let s = market.stats();
    <div class="cards">
      <div class="card cyan-card">
        <span class="label">Объём рынка · 24ч</span>
        <span class="value mono cyan">\${{ s.totalVolume | compact }}</span>
        <span class="sub">{{ market.symbolCount() }} активных пар к USDT</span>
      </div>

      <div class="card">
        <span class="label">Растут / Падают</span>
        <span class="value">
          <span class="up mono">{{ s.gainers }}</span>
          <span class="slash">/</span>
          <span class="down mono">{{ s.losers }}</span>
        </span>
        <div class="bar">
          <div
            class="bar-up"
            [style.width.%]="(s.gainers / (s.gainers + s.losers || 1)) * 100"
          ></div>
        </div>
      </div>

      @if (s.topGainer; as g) {
        <div class="card">
          <span class="label">Лидер роста · 24ч</span>
          <span class="value">
            {{ g.base }}<span class="quote">/USDT</span>
          </span>
          <span class="sub">
            <span class="mono">\${{ g.price | price }}</span>
            <span class="up mono">{{ g.changePercent | signed }}</span>
          </span>
        </div>
      } @else {
        <div class="card skeleton"></div>
      }

      <div class="card accent-card">
        <span class="label">Статус потока</span>
        <span class="value status">
          <span class="dot" [class]="market.status()"></span>
          {{ statusLabel(market.status()) }}
        </span>
        <span class="sub">Binance WebSocket · реальное время</span>
      </div>
    </div>
  `,
  styles: [
    `
      .cards {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 14px;
      }
      .card {
        background: linear-gradient(180deg, var(--bg-elev), var(--bg-elev-2));
        border: 1px solid var(--border-soft);
        border-radius: var(--radius);
        padding: 16px 18px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-height: 96px;
      }
      .label {
        color: var(--text-dim);
        font-size: 12px;
        font-weight: 500;
      }
      .value {
        font-size: 22px;
        font-weight: 700;
        display: flex;
        align-items: baseline;
        gap: 6px;
      }
      .quote {
        color: var(--text-faint);
        font-size: 14px;
        font-weight: 500;
      }
      .slash {
        color: var(--text-faint);
        font-weight: 400;
      }
      .sub {
        color: var(--text-faint);
        font-size: 12px;
        display: flex;
        gap: 8px;
      }
      .bar {
        height: 6px;
        border-radius: 6px;
        background: var(--down-soft);
        overflow: hidden;
      }
      .bar-up {
        height: 100%;
        background: var(--up);
        transition: width 0.4s ease;
      }
      .cyan-card {
        border-color: var(--accent-2-soft);
        background:
          radial-gradient(120% 120% at 0% 100%, var(--accent-2-soft), transparent 55%),
          linear-gradient(180deg, var(--bg-elev), var(--bg-elev-2));
      }
      .accent-card {
        border-color: var(--accent-soft);
        background:
          radial-gradient(120% 120% at 100% 0%, var(--accent-soft), transparent 55%),
          linear-gradient(180deg, var(--bg-elev), var(--bg-elev-2));
      }
      .status {
        font-size: 18px;
        text-transform: capitalize;
        align-items: center;
      }
      .dot {
        width: 9px;
        height: 9px;
        border-radius: 50%;
        background: var(--text-faint);
      }
      .dot.live {
        background: var(--up);
        box-shadow: 0 0 0 0 rgba(22, 199, 132, 0.6);
        animation: pulse 1.8s infinite;
      }
      .dot.connecting,
      .dot.reconnecting {
        background: var(--warn);
      }
      .dot.offline {
        background: var(--down);
      }
      @keyframes pulse {
        0% {
          box-shadow: 0 0 0 0 rgba(22, 199, 132, 0.5);
        }
        100% {
          box-shadow: 0 0 0 9px rgba(22, 199, 132, 0);
        }
      }
      .skeleton {
        background: var(--bg-elev);
      }
      @media (max-width: 1100px) {
        .cards {
          grid-template-columns: repeat(2, 1fr);
        }
      }
    `,
  ],
})
export class StatCardsComponent {
  readonly market = inject(MarketDataService);

  statusLabel(s: string): string {
    return (
      { live: 'Live', connecting: 'Подключение', reconnecting: 'Переподключение', offline: 'Офлайн' } as Record<
        string,
        string
      >
    )[s] ?? s;
  }
}
