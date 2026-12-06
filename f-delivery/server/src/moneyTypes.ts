// Строковые константы вместо Prisma-enum (в схеме поля String — совместимо с SQLite и легко мигрировать на Postgres)
export const WalletTransactionType = {
  order_payment: 'order_payment',
  order_income: 'order_income',
  order_refund: 'order_refund',
  topup: 'topup',
  withdraw: 'withdraw',
  admin_adjust: 'admin_adjust',
} as const;
export type WalletTransactionType = (typeof WalletTransactionType)[keyof typeof WalletTransactionType];

export const TopupRequestStatus = { pending: 'pending', approved: 'approved', rejected: 'rejected' } as const;
export type TopupRequestStatus = (typeof TopupRequestStatus)[keyof typeof TopupRequestStatus];

export const WithdrawRequestStatus = { pending: 'pending', done: 'done', rejected: 'rejected' } as const;
export type WithdrawRequestStatus = (typeof WithdrawRequestStatus)[keyof typeof WithdrawRequestStatus];
