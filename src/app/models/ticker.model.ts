/** Нормализованный тикер, который потребляет UI. */
export interface Ticker {
  symbol: string;        // напр. BTCUSDT
  base: string;          // BTC
  quote: string;         // USDT
  price: number;         // последняя цена
  changePercent: number; // изменение за 24ч, %
  change: number;        // изменение за 24ч, абсолют
  high: number;          // максимум за 24ч
  low: number;           // минимум за 24ч
  volumeQuote: number;   // объём в котируемой валюте (USDT)
  open: number;          // цена открытия 24ч назад
  /** Направление последнего тика — для подсветки строки. */
  tick: 'up' | 'down' | 'flat';
}

/** Сырой элемент из Binance-стрима `!miniTicker@arr`. */
export interface BinanceRawTicker {
  s: string;  // symbol
  c: string;  // last (close) price
  o: string;  // open price (24ч назад)
  h: string;  // high
  l: string;  // low
  q: string;  // quote volume
}

/** Свеча из REST `klines`. */
export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export type ConnectionStatus = 'connecting' | 'live' | 'reconnecting' | 'offline';
