# KickTalk タスク一覧

## 進行中

### A: ログアウト + 生徒承認ポップアップ（小〜中）

- [ ] `src/app/actions/auth.ts` に `logout()` サーバーアクション作成
- [ ] 講師ホーム (`/teacher`) にログアウトボタン追加
- [ ] 親ホーム (`/parent`) にログアウトボタン追加
- [ ] `TeacherCallUI.tsx` に Supabase Realtime 追加
  - チャネル名: `room:{sessionId}`
  - 「説明を開始する」クリック時に直接 `actionStart()` を呼ばず `consent:request` をブロードキャスト
  - `consent:approved` 受信時に `actionStart()` を呼ぶ
  - 30秒タイムアウト処理
- [ ] `StudentCallUI.tsx`（新規）作成
  - `src/app/student/session/[sessionId]/StudentCallUI.tsx`
  - 既存の `SessionView` + `CallView` を Client Component として統合
  - `room:{sessionId}` チャネルを購読
  - `consent:request` 受信時に承認ポップアップ表示
  - 生徒が OK → `consent:approved` をブロードキャスト
- [ ] `src/app/student/session/[sessionId]/page.tsx` を `StudentCallUI` 使用に更新

---

### B: ホワイトボード基盤（大）

依存: なし（先行して着手可能）

- [ ] `src/app/_components/whiteboard/WhiteboardCanvas.tsx` 作成
  - Fabric.js v6 を `useEffect` 内で動的 import
  - キャンバスサイズ: `window.innerWidth × window.innerHeight`、リサイズ対応
  - オブジェクトに `_id`（`crypto.randomUUID()`）を付与
- [ ] **ツール実装**
  - [ ] ペン: `PencilBrush`、色・太さ・線種（実線/破線/点線）
    - `path:created` 後に `strokeDashArray` で線種適用
  - [ ] 選択（投げ縄）: Fabric.js ネイティブ選択、移動・拡大縮小・削除・色変更UI
  - [ ] ストローク消しゴム: `mouse:down` でオブジェクトをクリックして削除
  - [ ] テキスト: クリック位置に `IText` 作成、色・サイズ・太字
  - [ ] 画像: `<input type="file">` → `FabricImage.fromURL` でキャンバスに配置
- [ ] **Realtime 同期**（チャネル: `room:{sessionId}`）
  - `wb:op` イベントで差分送受信
  - `{ op: 'add', obj }` / `{ op: 'modify', id, obj }` / `{ op: 'delete', id }` / `{ op: 'clear' }`
  - `util.enlivenObjects` でリモートオブジェクトを復元
  - 遅延参加者向けに `{ op: 'init', json: canvas.toJSON() }` を送信
- [ ] **ホワイトボード ON 時の UI**
  - キャンバスが全画面
  - ツールバー: 画面上部横並び（モバイル対応）
  - セッション操作ボタン: 下部折りたたみパネル
- [ ] `WhiteboardCanvas` の Props 定義（C と合意して固める）
  ```typescript
  interface WhiteboardCanvasProps {
    sessionId: string;
    isTeacher: boolean;
    canWrite: boolean;           // 生徒が書き込み可能か
    remoteTrack: TrackReference | undefined;  // PiP用
    onClose: () => void;
    onToggleStudentWrite?: () => void;  // 講師のみ
    // セッション操作（講師のみ）
    status?: SessionStatus;
    baseSeconds?: number;
    startedAt?: string | null;
    actionStart?: () => Promise<void>;
    actionPause?: () => Promise<void>;
    actionResume?: () => Promise<void>;
    actionEnd?: () => Promise<void>;
  }
  ```

---

### C: レーザーポインタ + 生徒側受信 + 書き込み権限（中〜大）

依存: B の `WhiteboardCanvas` Props が確定してから

- [ ] **レーザーポインタ**（overlay canvas で実装、Fabric.js キャンバスとは別レイヤー）
  - `dot` モード: カーソル位置に円を表示
  - `trail-seq` モード: 直近 N 点のトレイル（順次フェードアウト）
  - `trail-timed` モード: 各点が一定時間後にフェードアウト（例: 1.5秒）
  - `wb:laser` イベントでブロードキャスト（スロットリング: 30fps 程度）
  - リモートレーザーを受信して描画
- [ ] **講師の書き込み許可トグル**
  - `TeacherCallUI.tsx` にトグルボタン追加
  - `wb:state { enabled: boolean, studentCanWrite: boolean }` をブロードキャスト
  - 生徒側: `canWrite = false` のときツールバー無効化
- [ ] **生徒側ホワイトボード受信**
  - `StudentCallUI.tsx` で `wb:state` イベントを受信
  - `enabled = true` → ホワイトボード表示
  - `WhiteboardCanvas` を `isTeacher=false, canWrite={studentCanWrite}` で渡す
- [ ] **PiP ドラッグ対応**
  - 相手の映像を右上に配置（`VideoTrack` コンポーネント使用）
  - マウス・タッチドラッグで自由移動
- [ ] `TeacherCallUI.tsx` にホワイトボード起動ボタン追加
  - クリック → `wb:state { enabled: true }` を broadcast
  - UI が `WhiteboardCanvas` に切り替わる

---

## 今回スキップ（将来タスク）

- [ ] PDF アップロード（pdf.js 統合が必要）
- [ ] テキストの下付き/上付き（IText 低レベル API）
- [ ] 点消しゴム（ピクセルレベルの操作）
- [ ] 投げ縄での色一括変更（選択後の再カラーUI）

---

## 完了済み

- [x] 親/生徒モード切り替え（PIN認証）
- [x] `student_profiles` テーブルへの移行（migration 00007）
- [x] RLS 無限ループ修正
- [x] 講師セッション画面 UI 統合（TeacherCallUI）
- [x] TypeScript エラー全解消
