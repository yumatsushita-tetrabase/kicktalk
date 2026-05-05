import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { getStripe } from "@/lib/stripe/server";

// Stripe webhook エンドポイント
// ローカル開発時は Stripe CLI で転送する:
//   stripe listen --forward-to localhost:3000/api/webhooks/stripe
//
// 対応するイベント（MVP）:
//   payment_intent.succeeded  - パック購入 / 超過課金の成功
//   payment_intent.payment_failed - 決済失敗時の処理

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "No signature" }, { status: 400 });
  }

  let event: Stripe.Event;

  try {
    event = getStripe().webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err) {
    console.error("Webhook signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  switch (event.type) {
    case "payment_intent.succeeded": {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      // TODO: payment_type（pack_purchase / overage）を metadata から判定し
      //       households.pack_minutes_remaining の加算 or payments レコード更新を行う
      console.log("payment_intent.succeeded", paymentIntent.id);
      break;
    }

    case "payment_intent.payment_failed": {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      // TODO: payments.status を failed に更新し、親へ通知する
      console.log("payment_intent.payment_failed", paymentIntent.id);
      break;
    }

    default:
      // 未対応イベントは無視
      break;
  }

  return NextResponse.json({ received: true });
}
