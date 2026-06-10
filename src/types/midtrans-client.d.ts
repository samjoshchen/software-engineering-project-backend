declare module 'midtrans-client' {
  export class Snap {
    constructor(options: { isProduction: boolean; serverKey: string; clientKey: string });
    createTransaction(parameter: Record<string, unknown>): Promise<{ token: string; redirect_url: string }>;
    createTransactionToken(parameter: Record<string, unknown>): Promise<string>;
    transaction: {
      notification(notificationJson: Record<string, unknown>): Promise<{
        order_id: string;
        transaction_status: string;
        fraud_status?: string;
      }>;
    };
  }
}
