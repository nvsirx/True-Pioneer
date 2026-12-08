// types/pi.d.ts

declare global {
  interface PiUser {
    uid: string;
    username: string;
    roles?: string[];
  }

  interface PiAuthResult {
    accessToken: string;
    user: PiUser;
  }

  interface PiPaymentMetadata {
    [key: string]: unknown;
  }

  interface PiPayment {
    identifier: string;
    user_uid: string;
    amount: number;
    memo: string;
    metadata: PiPaymentMetadata;
    from_address: string;
    to_address: string;
    direction: "user_to_app" | "app_to_user";
    status: {
      developer_approved: boolean;
      transaction_verified: boolean;
      developer_completed: boolean;
      cancelled: boolean;
      user_cancelled: boolean;
    };
    transaction: {
      txid: string;
      verified: boolean;
      _link: string;
    } | null;
    created_at: string;
  }

  type PiPaymentCallbacks = {
    onReadyForServerApproval: (paymentId: string) => void;
    onReadyForServerCompletion: (paymentId: string, txid: string) => void;
    onCancel: (paymentId: string) => void;
    onError: (error: Error, payment?: PiPayment) => void;
  };

  interface PiSDK {
    init: (config: { version: string; sandbox?: boolean }) => void;
    authenticate: (
      scopes: Array<"username" | "payments" | "wallet_address" | "roles">,
      onIncompletePaymentFound: (payment: PiPayment) => void
    ) => Promise<PiAuthResult>;
    createPayment: (
      paymentData: {
        amount: number;
        memo: string;
        metadata: PiPaymentMetadata;
      },
      callbacks: PiPaymentCallbacks
    ) => void;
    openShareDialog?: (title: string, message: string) => void;
  }

  interface Window {
    Pi?: PiSDK;
  }
}

export {};
