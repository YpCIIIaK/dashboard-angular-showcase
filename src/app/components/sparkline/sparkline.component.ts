import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

/** Лёгкий SVG-спарклайн: точки -> сглаженная area-линия. */
@Component({
  selector: 'app-sparkline',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (path(); as p) {
      <svg
        [attr.viewBox]="'0 0 ' + w + ' ' + h"
        preserveAspectRatio="none"
        class="spark"
      >
        <defs>
          <linearGradient [attr.id]="gradId()" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" [attr.stop-color]="color()" stop-opacity="0.28" />
            <stop offset="100%" [attr.stop-color]="color()" stop-opacity="0" />
          </linearGradient>
        </defs>
        <path [attr.d]="p.area" [attr.fill]="'url(#' + gradId() + ')'" />
        <path
          [attr.d]="p.line"
          fill="none"
          [attr.stroke]="color()"
          stroke-width="1.6"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    }
  `,
  styles: [
    `
      .spark {
        display: block;
        width: 100%;
        height: 100%;
      }
    `,
  ],
})
export class SparklineComponent {
  /** Серия значений (цены). */
  readonly data = input<number[]>([]);
  readonly positive = input<boolean>(true);

  protected readonly w = 120;
  protected readonly h = 36;

  readonly color = computed(() =>
    this.positive() ? 'var(--up)' : 'var(--down)',
  );

  // Уникальный id градиента, чтобы экземпляры не конфликтовали.
  readonly gradId = computed(
    () => 'sg-' + Math.random().toString(36).slice(2, 8),
  );

  readonly path = computed(() => {
    const d = this.data();
    if (d.length < 2) return null;

    const min = Math.min(...d);
    const max = Math.max(...d);
    const span = max - min || 1;
    const stepX = this.w / (d.length - 1);
    const pad = 3;

    const pts = d.map((v, i) => {
      const x = i * stepX;
      const y = pad + (this.h - pad * 2) * (1 - (v - min) / span);
      return [x, y] as const;
    });

    const line = pts
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ');
    const area = `${line} L${this.w},${this.h} L0,${this.h} Z`;
    return { line, area };
  });
}
