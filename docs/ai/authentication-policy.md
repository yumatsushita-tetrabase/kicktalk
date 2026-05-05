# Authentication Policy

---

## 結論（MVP方針）

| 項目 | 方針 |
| --- | --- |
| 認証基盤 | Supabase Auth |
| ログイン手段 | Google OAuth + メール/パスワード |
| 親の登録 | 自由登録。登録時に household を作成する |
| 生徒の登録 | MVP では親が household に追加する。単独ログインは後回し |
| 講師の登録 | 自由登録。ただし審査通過後に初めて待機・公開が可能 |
| ロール管理 | `public.users.role` カラムで管理 |

---

## 基本方針

- **household の起点は親**。親が登録して household を作り、生徒を追加する
- **生徒はまず household に紐づく利用者**として扱う。自分のアカウントでログインする仕組みは後で拡張する
- **講師は独立した存在**。household には属さず、審査を経て公開・待機可能になる
- Supabase Auth の `auth.users.id` をそのまま `public.users.id` として使う

---

## ログイン手段

| ロール | Google | メール/パスワード |
| --- | --- | --- |
| 親 | ✅ | ✅ |
| 生徒 | 後回し | ✅（親が設定） |
| 講師 | ✅ | ✅ |
| 管理者 | × | ✅（運営が直接発行） |

---

## ロール別登録導線

### 親

```
1. トップページから「保護者として登録」を選択
2. Google または メール/パスワードで登録
3. 名前など基本情報を入力
4. household が自動作成される
5. 生徒を追加（名前のみ。MVPでは招待不要）
6. 決済情報を登録（Stripe）
```

### 生徒（MVP）

```
1. 親が household 管理画面から「生徒を追加」
2. 生徒の名前・メール・パスワードを親が設定
3. Supabase Auth でアカウントを作成（role = student）
4. household_members に紐づける
5. 生徒はそのメール/パスワードでログインして利用する
```

> 生徒が自分で Google ログインして household に参加するフローは後回し。  
> MVP では「親がアカウントを作って渡す」形を基本とする。

### 講師

```
1. トップページから「講師として登録」を選択
2. Google または メール/パスワードで登録
3. プロフィール情報を入力（名前・自己紹介・顔写真・希望単価）
4. 登録完了 → teacher_profiles.status = pending（審査中）
5. 管理者が審査・承認 → status = approved
6. 承認後に待機開始・生徒一覧への表示が可能になる
```

### 管理者

```
- 運営が直接 Supabase Auth でアカウントを発行する
- role = admin を設定する
- 自由登録は不可
```

---

## household との関係

- 親が登録した時点で `households` レコードを1件作成する
- 親は `household_members` に `role = parent` で追加される
- 親が追加した生徒は `household_members` に `role = student` で追加される
- 講師は `household_members` には追加しない

```
親が登録
  └→ households を作成
       └→ household_members に親を追加（role = parent）
            └→ 親が生徒を追加
                 └→ household_members に生徒を追加（role = student）
```

---

## 講師の審査フロー

```
講師が登録
  └→ teacher_profiles.status = pending

管理者が審査
  ├→ 承認: status = approved
  │    └→ 講師は待機開始・一覧表示が可能になる
  └→ 却下: status = rejected
       └→ 講師に通知（MVP では運営が手動でメール等で対応）
```

### `teacher_profiles` に追加するカラム

```
status   enum: pending | approved | rejected
```

### 審査で確認する項目（MVP運用案）

- 本人確認情報（MVP では書類等は省略可。後続フェーズで整備）
- プロフィール内容の確認
- 希望単価が `rate_limit` の範囲内か
- MVPでは管理者が管理画面から手動で `approved` に変更する

---

## MVPで今やること

- Supabase Auth に Google OAuth とメール/パスワード認証を設定する
- `public.users` テーブルに `role` カラムを持たせ、Auth の `user_metadata` と同期する
- 親の登録フロー + household 自動作成
- 親による生徒アカウント作成フロー
- 講師の登録フロー + `status = pending` の初期設定
- 管理者による講師承認操作（管理画面から status 変更）
- `status = approved` でない講師を待機一覧に表示しない制御

## 後で追加すること

- 生徒が自分で Google ログインして household に招待参加するフロー
- 生徒への招待メール送信
- 講師の書類審査・本人確認フロー
- 親が複数の household を持つケース
- 複数の親が1つの household を管理するケース
- 二要素認証
- パスワードリセットの UI 整備

---

## この次に通話基盤の検討へ進む前に確認すべきこと

1. **生徒のログイン体験の許容範囲** — 「親がアカウントを作って生徒に渡す」方式で実際に使えるか。学年・年齢によっては生徒が自分で操作することが多いため、UXとして成立するかを確認する
2. **講師審査の運用体制** — 管理者が手動承認する前提だが、講師登録が増えたときの対応方針を決めておく
3. **`sessions` に `room_id` などを追加するか** — 通話基盤の選定によって `sessions` テーブルに追加カラムが必要になる可能性がある
