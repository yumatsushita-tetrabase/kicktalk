import Stripe from "stripe";

// サーバーサイド専用の Stripe クライアント
// STRIPE_SECRET_KEY はサーバーサイドのみ使用。クライアントコードに渡さないこと
// モジュール評価時ではなく呼び出し時に初期化することで、
// ビルド時に環境変数が未設定でもクラッシュしない
let _stripe: Stripe | null = null;

export function getStripe(): Stripe {
  if (!_stripe) {
    _stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
      apiVersion: "2026-03-25.dahlia",
    });
  }
  return _stripe;
}
