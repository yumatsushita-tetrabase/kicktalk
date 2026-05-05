# Payment Flow

---

## 結論（MVP方針）

| 項目 | 方針 |
| --- | --- |
| 決済主体 | household（親が管理） |
| 課金モデル | 分パック制 + 超過従量課金 |
| パック消費タイミング | セッション終了時に説明時間分を残高から減算 |
| 超過時 | 超過分をセッション終了時に PaymentIntent で即時決済 |
| Stripe Customer の置き場 | `households.stripe_customer_id` |
| 決済失敗時 | 親に通知 → 再試行 → 一定期間後にアクセス制限 |
| 月額サブスクリプション | 後回し |

---

## 決済主体

- 決済主体は **household**
- 親ユーザーが Stripe の Payment Method を登録・管理する
- 生徒は決済情報に触れない（画面にも出さない）
- 同一 household 内に複数生徒がいる場合も、決済は household 単位で行う

---

## 課金モデル：分パック制 + 超過従量課金

### 基本概念

- 親が事前に「分パック」を購入する（例：30分・60分・120分）
- セッション終了時に説明時間分をパック残高から消費する
- 残高が不足した場合、超過分のみ従量課金する

### なぜ完全従量課金ではないか

- 「使うほど料金が増える」という不安が生徒・親に生まれやすい
- パック制なら「残り〇分」という残高感覚で安心して使える
- 親への料金説明がしやすく、継続利用につながりやすい

### パック単位（MVP案）

| パック名 | 分数 | 想定価格（例） |
| --- | --- | --- |
| スモール | 30分 | 任意 |
| スタンダード | 60分 | 任意 |
| ラージ | 120分 | 任意 |

> 単価は講師ごとに異なるため、パック価格は「分数」だけ定義し、金額換算はセッション終了時に行う。

### セッション終了時のフロー

```
1. 生徒が入室する
     ↓
2. session 作成
     ↓
3. セッション進行（説明開始・一時停止・終了）
     ↓
4. 講師が「終了」を押す
   → explanation_seconds が確定
   → session_adjustments があれば減算
   → 確定説明分数 = 説明秒数 / 60
     ↓
5. household のパック残高を確認
   → 残高 ≥ 確定分数：残高から減算のみ。決済なし
   → 残高 < 確定分数：残高を全消費 + 超過分を PaymentIntent で即時決済
     ↓
6. payments レコードを記録（超過なしの場合も記録する）
```

### 超過課金の計算

```
超過分数 = 確定説明分数 - パック残高（消費前）
超過金額 = 超過分数 × rate_per_min
```

### パック購入フロー

```
親が購入画面でパックを選択
  ↓
PaymentIntent で即時決済
  ↓
households.pack_minutes_remaining に分数を加算
```

---

## session と payment の関係

- 原則 1 session : 1 payment（超過がなくてもパック消費の記録として作成）
- 説明開始前にセッションが終了した場合 → `payments.amount_captured = 0` で記録
- 切断による中断で再接続した場合 → 同一 session を継続。payment も同一
- 超過なし → `payment_type = pack_consumption`、`amount_captured = 0`
- 超過あり → `payment_type = overage`、`amount_captured = 超過金額`

```
sessions 1──1 payments
households 1──N pack_purchases（パック購入履歴）
```

---

## Stripe の構成

### Customer

- `households` に `stripe_customer_id` を持たせる
- 親がはじめてカード登録するときに Stripe Customer を作成する
- 複数の生徒がいても Customer は household に1つ

### Payment Method

- Stripe Customer に紐づく（Stripe 側で管理）
- KickTalk の DB には保存しない（PCI DSS 対応のため）
- 親が画面から登録・変更・削除できる

### PaymentIntent

- パック購入時に作成（即時決済）
- 超過発生時にも作成（即時決済）
- セッション開始時のオーソリは不要（パック残高があれば入室できる）

### 主なカラム補足

**payments テーブル**
```
id                         uuid (PK)
household_id               uuid (FK → households)
session_id                 uuid (FK → sessions, nullable)
payment_type               enum: pack_purchase | overage | pack_consumption
amount_captured            integer  // 実際に課金した金額（円）。0も有効
pack_minutes_consumed      integer  // このセッションで消費した分数
stripe_payment_intent_id   text (nullable。超過・パック購入時のみ)
status                     enum: pending | succeeded | failed | cancelled
created_at                 timestamp
```

**pack_purchases テーブル（新規追加）**
```
id                         uuid (PK)
household_id               uuid (FK → households)
minutes_purchased          integer
stripe_payment_intent_id   text
amount                     integer  // 購入金額（円）
status                     enum: pending | succeeded | failed
created_at                 timestamp
```

**households テーブルへの追加カラム**
```
pack_minutes_remaining     integer  // パック残高（分）
```

---

## 決済失敗時の扱い

### 失敗のタイミング

- パック購入時の決済失敗（カード無効・残高不足）
- 超過発生時の決済失敗

### MVP方針

| タイミング | 対応 |
| --- | --- |
| パック購入時に失敗 | 購入をブロック。残高は増やさない |
| 入室時に残高ゼロ | 入室をブロックし、親にパック購入を促す |
| 超過決済に失敗 | `payments.status = failed` で記録。親に通知 |
| 通知後も未解決 | 一定期間（例：7日）後に新規セッションをブロック |

- 再試行は親が決済情報を更新した後に手動で行う
- 自動リトライは後回し

### 生徒への表示

- 決済失敗の詳細は生徒画面に出さない
- 「現在ご利用いただけません。保護者にご確認ください」などの間接表示にとどめる

---

## household 単位の請求の考え方

- 請求は household に対して発生する
- 生徒ごとの利用明細は `sessions` を通じて確認できる
- 親向け画面では「誰が・いつ・誰と・何分・いくら」を明細として見せる
- 請求書発行・月次まとめは後回し

---

## MVPで実装すること

- Stripe Customer の作成・保存（household に紐づける）
- Payment Method の登録・確認・変更（Stripe hosted UI or Elements）
- パックの購入フロー（PaymentIntent 即時決済）
- `households.pack_minutes_remaining` の加算・減算
- セッション終了時の残高消費 + 超過分の即時決済
- 残高ゼロ時の入室ブロック
- 超過決済失敗時の通知と新規セッションブロック
- 親向けの利用履歴・残高確認・請求明細画面

## 後で追加でよいこと

- 月額サブスクリプション（Stripe Subscription）
- 自動リトライ
- 返金フロー（Stripe Refund）
- 領収書の自動発行
- 生徒ごとの利用上限設定
- 兄弟利用の按分表示
- パック有効期限の設定

---

## この後に認証方針で決めること

1. **Supabase Auth の user.id をそのまま `users.id` として使うか** — 使う方が自然だが、外部認証に切り替える場合に注意が必要
2. **ロール情報をどこで持つか** — Supabase Auth の `user_metadata` か、`users.role` カラムか（RLS の書き方に影響する）
3. **親・生徒の初期登録フロー** — 親が先に登録して生徒を招待するか、生徒が自分で登録して household に参加するか
4. **講師のアカウント作成フロー** — 自由登録か、運営承認制か（単価上限の管理に関係する）
