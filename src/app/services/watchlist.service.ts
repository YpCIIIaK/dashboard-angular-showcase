import { Injectable, signal, effect } from '@angular/core';

const KEY = 'crypto-dashboard.watchlist';

/** Список избранных пар с персистом в localStorage. */
@Injectable({ providedIn: 'root' })
export class WatchlistService {
  readonly symbols = signal<Set<string>>(this.load());

  constructor() {
    // Любое изменение сигнала автоматически сохраняем.
    effect(() => {
      localStorage.setItem(KEY, JSON.stringify([...this.symbols()]));
    });
  }

  has(symbol: string): boolean {
    return this.symbols().has(symbol);
  }

  toggle(symbol: string): void {
    const next = new Set(this.symbols());
    next.has(symbol) ? next.delete(symbol) : next.add(symbol);
    this.symbols.set(next);
  }

  private load(): Set<string> {
    try {
      const raw = localStorage.getItem(KEY);
      const arr = raw ? (JSON.parse(raw) as string[]) : ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'];
      return new Set(arr);
    } catch {
      return new Set(['BTCUSDT', 'ETHUSDT', 'SOLUSDT']);
    }
  }
}
