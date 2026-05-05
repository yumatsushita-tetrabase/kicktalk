# Data Model

---

## テーブル一覧

| テーブル名 | 責務 | MVP必須 |
| --- | --- | --- |
| `users` | 認証の主体。全ロール共通 | ✅ |
| `households` | 家庭という管理・決済単位 | ✅ |
| `household_members` | 親・生徒と household の紐づけ | ✅ |
| `teacher_profiles` | 講師としての情報・単価・待機状態 | ✅ |
| `sessions` | 1回の接続・課金の管理単位 | ✅ |
| `session_events` | セッション内の状態変化を時系列で記録 | ✅ |
| `session_adjustments` | 終了時の時間調整を記録 | ✅ |
| `pack_purchases` | パック購入履歴 | ✅ |
| `payments` | セッションごとの課金記録（パック消費・超過） | ✅ |
| `reviews` | 講師への評価 | 後回し |
| `favorites` | お気に入り講師 | 後回し |
| `coupons` | クーポン | 後回し |
| `notifications` | 通知設定・履歴 | 後回し |

---

## 各テーブルの役割と主なカラム

---

### `users`

認証の主体。Supabase Auth と連携する。  
親・生徒・講師・管理者を1テーブルで持ち、`role` で分岐する。

```
id               uuid (PK)
email            text (unique)
role             enum: parent | student | teacher | admin
display_name     text
created_at       timestamp
```

> 管理者は `role = admin` で表現する。MVP段階では別テーブル不要。

---

### `households`

家庭という業務単位。決済主体はここに置く。  
講師はここに属さない。

```
id                      uuid (PK)
name                    text (任意。将来的に「〇〇家」など)
stripe_customer_id      text (Stripe の Customer ID)
pack_minutes_remaining  integer (パック残高。分単位)
created_at              timestamp
```

> Stripe の Customer ID は `households` に持たせる。親個人ではなく家庭が決済主体のため。  
> `pack_minutes_remaining` はパック購入時に加算、セッション終了時に消費する。

---

### `household_members`

親・生徒と household の中間テーブル。  
将来的な複数親・兄弟生徒に対応できる構造にする。

```
id             uuid (PK)
household_id   uuid (FK → households)
user_id        uuid (FK → users)
role           enum: parent | student
created_at     timestamp
```

---

### `teacher_profiles`

講師としての公開情報・単価・待機状態を持つ。  
`users` とは1対1で紐づく。household には属さない。

```
id              uuid (PK)
user_id         uuid (FK → users, unique)
bio             text
avatar_url      text
rate_per_min    integer (円/分。講師が設定)
rate_limit      integer (円/分。運営が設定する上限)
is_waiting      boolean
status          enum: pending | approved | rejected
created_at      timestamp
```

> 単価の上限（`rate_limit`）は運営が管理する。MVPではランク制度を実装しないため、直接数値を持たせる。

---

### `sessions`

1回の接続・課金のコアとなるテーブル。  
household と teacher をここでつなぐ。

```
id                      uuid (PK)
household_id            uuid (FK → households)
student_id              uuid (FK → users)
teacher_id              uuid (FK → users)
status                  enum: in_room | explanation_started | paused | ended
livekit_room_name       text (LiveKit 側の room 識別子)
rate_per_min            integer (このセッション確定時の単価。後から単価変更の影響を受けない)
explanation_seconds     integer (累積説明秒数。pause/end のたびに加算)
started_at              timestamp (生徒が入室した時刻)
explanation_started_at  timestamp (最初の説明開始時刻)
ended_at                timestamp
created_at              timestamp
```

> 説明時間は `session_events` から都度再計算するのではなく、`explanation_seconds` に累積加算する。  
> 理由：集計クエリを軽くするため。イベントログは監査・デバッグ用として別途保持する。

---

### `session_events`

セッション内の状態変化を時系列で記録する。  
監査・問い合わせ対応・時間計算の根拠として使う。

```
id            uuid (PK)
session_id    uuid (FK → sessions)
event_type    enum: entered | explanation_started | paused | resumed | ended
occurred_at   timestamp
note          text (任意。切断理由など)
```

---

### `session_adjustments`

セッション終了時の時間調整を記録する。  
講師または管理者が申告する。

```
id                uuid (PK)
session_id        uuid (FK → sessions)
adjusted_by       uuid (FK → users)
original_seconds  integer
adjusted_seconds  integer
reason            enum: wrong_explanation | operation_error | connection_issue | other
created_at        timestamp
```

> リアルタイム巻き戻しは実装しない。終了時に1回だけ調整を申告する方式（MVP方針）。

---

### `pack_purchases`

パックの購入履歴。  
購入時に即時決済し、`households.pack_minutes_remaining` を加算する。

```
id                         uuid (PK)
household_id               uuid (FK → households)
minutes_purchased          integer (購入した分数)
amount                     integer (購入金額。円)
stripe_payment_intent_id   text
status                     enum: pending | succeeded | failed
created_at                 timestamp
```

---

### `payments`

セッションごとの課金記録。  
パック消費のみの場合も記録する（透明性のため）。

```
id                         uuid (PK)
household_id               uuid (FK → households)
session_id                 uuid (FK → sessions)
payment_type               enum: pack_consumption | overage
pack_minutes_consumed      integer (このセッションで消費した分数)
amount_captured            integer (実際に課金した金額。超過なしは0)
stripe_payment_intent_id   text (nullable。超過時のみ)
status                     enum: pending | succeeded | failed | cancelled
created_at                 timestamp
```

---

## 主なリレーション

```
users 1──0/1 teacher_profiles
users N──M households  (経由: household_members)

households 1──N sessions
users(student) 1──N sessions
users(teacher) 1──N sessions

sessions 1──N session_events
sessions 0──1 session_adjustments
sessions 1──1 payments

households 1──N pack_purchases
```

---

## 論点の結論

screen-list.md に挙げた6つの論点に対する結論。

| # | 論点 | 結論 |
| --- | --- | --- |
| 1 | セッションの状態管理 | `sessions.status` enum で持つ。イベントは `session_events` に別途記録 |
| 2 | 説明時間の計測単位 | `sessions.explanation_seconds` に累積加算。イベントは監査用として保持 |
| 3 | household と決済の紐づけ | `stripe_customer_id` は `households` に置く |
| 4 | 講師の単価上限管理 | `teacher_profiles` に `rate_per_min`（講師設定）と `rate_limit`（運営設定）を並置 |
| 5 | 時間調整の記録方法 | 別テーブル `session_adjustments` で管理（監査・透明性のため） |
| 6 | 管理者ロールの実装 | `users.role = admin` で表現。別テーブル不要（MVP段階） |

---

## 権限境界の注意点

実装時に特に注意すべきアクセス制御。

| テーブル | 境界 |
| --- | --- |
| `households` | 自分が属する household のみアクセス可。講師はアクセス不可 |
| `household_members` | 親のみ閲覧・編集可。生徒は自分の所属のみ閲覧可 |
| `teacher_profiles` | 本人のみ編集可。`rate_limit` は管理者のみ変更可 |
| `sessions` | 関係する student / teacher / 親のみ閲覧可 |
| `session_adjustments` | 該当 teacher と管理者のみ作成可 |
| `pack_purchases` | household に属する親のみ閲覧・作成可。生徒・講師はアクセス不可 |
| `payments` | household に属する親のみ閲覧可。生徒・講師はアクセス不可 |

> Supabase RLS で上記を実装する。`users.role` と `household_members` を組み合わせてポリシーを書く。

---

## MVP必須テーブル（9本）

```
users
households
household_members
teacher_profiles
sessions
session_events
session_adjustments
pack_purchases
payments
```

## 後で追加でよいテーブル

```
reviews             講師評価
favorites           お気に入り講師
coupons             クーポン
notifications       通知設定・履歴
teacher_ranks       講師ランク制度（単価上限の自動管理）
```

---

## この次に決めるべきこと

1. **認証方針** — Supabase Auth の `user.id` を `users.id` として使うか、別管理にするか
2. **通話基盤** — WebRTC直実装 / Agora / Daily.co など。`sessions` に `room_id` などを足す必要があるか
3. **決済フロー** — 分パック制 + 超過従量課金に決定（payment-flow.md 参照）
