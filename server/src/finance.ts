import { WalletTransactionType } from './moneyTypes';
import { prisma } from './db';
import { AppError } from './auth';

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export interface MoneyOp {
  userId: string;
  amount: number; // со знаком, целые единицы
  type: WalletTransactionType;
  comment?: string;
  orderId?: string;
  adminId?: string;
}

/** Изменение баланса кошелька внутри транзакции + запись в аудит. Баланс не может уйти в минус. */
export async function walletOp(tx: Tx, op: MoneyOp) {
  if (!Number.isInteger(op.amount) || op.amount === 0) throw new AppError(400, 'Некорректная сумма операции');
  const wallet = await tx.wallet.findUnique({ where: { userId: op.userId } });
  if (!wallet) throw new AppError(404, 'Кошелёк не найден');
  const newBalance = wallet.balance + op.amount;
  if (newBalance < 0) throw new AppError(400, 'Недостаточно средств на кошельке');
  await tx.wallet.update({ where: { id: wallet.id }, data: { balance: newBalance } });
  await tx.walletTransaction.create({
    data: {
      walletId: wallet.id,
      amount: op.amount,
      balanceAfter: newBalance,
      type: op.type,
      comment: op.comment,
      orderId: op.orderId,
      adminId: op.adminId,
      userIdRef: op.userId,
    },
  });
  return newBalance;
}

/** Уведомление в приложении + realtime-пуш */
export async function notify(tx: Tx, userId: string, title: string, body = '', kind = 'info', link?: string) {
  const n = await tx.notification.create({ data: { userId, title, body, kind, link } });
  return n;
}
