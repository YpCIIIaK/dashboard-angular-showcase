import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
} from '@angular/core';
import { DecimalPipe, DatePipe } from '@angular/common';
import { Candle } from '../../models/ticker.model';

interface Pt {
  x: number;
  y: number;
  c: Candle;
}

/** Интерактивный area-график цены по свечам с сеткой и кросс-хэром. */
@Component({
  selector: 'app-price-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (geometry(); as g) {
      <svg
        viewBox="0 0 600 260"
        preserveAspectRatio="none"
        class="chart"
        (mousemove)="onMove($event)"
        (mouseleave)="hover.set(null)"
      >
        <defs>
          <linearGradient id="area-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" [attr.stop-color]="stroke()" stop-opacity="0.25" />
            <stop offset="100%" [attr.stop-color]="stroke()" stop-opacity="0" />
          </linearGradient>
        </defs>

        <!-- Горизонтальная сетка -->
        @for (gl of g.grid; track gl.y) {
          <line x1="0" [attr.y1]="gl.y" x2="600" [attr.y2]="gl.y" class="grid" />
          <text x="6" [attr.y]="gl.y - 4" class="axis">{{ gl.label }}</text>
        }

        <path [attr.d]="g.area" fill="url(#area-fill)" />
        <path
          [attr.d]="g.line"
          fill="none"
          [attr.stroke]="stroke()"
          stroke-width="2"
          stroke-linejoin="round"
        />

        <!-- Кросс-хэр -->
        @if (hovered(); as hp) {
          <line [attr.x1]="hp.x" y1="0" [attr.x2]="hp.x" y2="260" class="cross" />
          <circle [attr.cx]="hp.x" [attr.cy]="hp.y" r="4" [attr.fill]="stroke()" />
          <circle [attr.cx]="hp.x" [attr.cy]="hp.y" r="8" [attr.fill]="stroke()" fill-opacity="0.18" />
        }
      </svg>

      @if (hovered(); as hp) {
        <div class="tip" [style.left.%]="(hp.x / 600) * 100">
          <span class="mono">{{ hp.c.close | number: '1.2-6' }}</span>
          <small>{{ hp.c.time | date: 'HH:mm' }}</small>
        </div>
      }
    } @else {
      <div class="empty">нет данных</div>
    }
  `,
  styles: [
    `
      :host {
        display: block;
        position: relative;
        width: 100%;
        height: 260px;
      }
      .chart {
        width: 100%;
        height: 100%;
        cursor: crosshair;
      }
      .grid {
        stroke: var(--border-soft);
        stroke-width: 1;
      }
      .axis {
        fill: var(--text-faint);
        font:
          500 9px/1 var(--mono);
      }
      .cross {
        stroke: var(--text-dim);
        stroke-width: 1;
        stroke-dasharray: 3 3;
      }
      .tip {
        position: absolute;
        top: 8px;
        transform: translateX(-50%);
        background: var(--bg-elev-2);
        border: 1px solid var(--border);
        border-radius: 8px;
        padding: 4px 8px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1px;
        pointer-events: none;
        white-space: nowrap;
      }
      .tip span {
        font-size: 13px;
        font-weight: 600;
      }
      .tip small {
        color: var(--text-faint);
        font-size: 10px;
      }
      .empty {
        height: 100%;
        display: grid;
        place-items: center;
        color: var(--text-faint);
        font-size: 13px;
      }
    `,
  ],
  imports: [DecimalPipe, DatePipe],
})
export class PriceChartComponent {
  readonly candles = input<Candle[]>([]);
  readonly positive = input<boolean>(true);

  protected readonly hover = signal<number | null>(null);
  readonly stroke = computed(() =>
    this.positive() ? 'var(--up)' : 'var(--down)',
  );

  readonly geometry = computed(() => {
    const c = this.candles();
    if (c.length < 2) return null;

    const W = 600;
    const H = 260;
    const padTop = 14;
    const padBottom = 18;

    const closes = c.map((x) => x.close);
    const min = Math.min(...closes);
    const max = Math.max(...closes);
    const span = max - min || 1;
    const stepX = W / (c.length - 1);

    const pts: Pt[] = c.map((cd, i) => ({
      x: i * stepX,
      y: padTop + (H - padTop - padBottom) * (1 - (cd.close - min) / span),
      c: cd,
    }));

    const line = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ');
    const area = `${line} L${W},${H} L0,${H} Z`;

    const grid = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
      y: padTop + (H - padTop - padBottom) * t,
      label: (max - span * t).toLocaleString('en-US', {
        maximumFractionDigits: max >= 100 ? 0 : 2,
      }),
    }));

    return { line, area, grid, pts, stepX };
  });

  readonly hovered = computed(() => {
    const idx = this.hover();
    const g = this.geometry();
    if (idx == null || !g) return null;
    return g.pts[idx] ?? null;
  });

  protected onMove(e: MouseEvent): void {
    const g = this.geometry();
    if (!g) return;
    const rect = (e.currentTarget as SVGElement).getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    const idx = Math.round(ratio * (g.pts.length - 1));
    this.hover.set(Math.max(0, Math.min(g.pts.length - 1, idx)));
  }
}
