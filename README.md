<div align="center">

# AirMotion

**Pinch a shape. Flick your wrist. Watch it bounce.**

A 3D physics playground for WebXR headsets and webcams.

[**Launch AirMotion ↗**](https://hyuma7.github.io/air-motion/) · [日本語ガイド](#日本語ガイド) · [Run locally](#run-locally)

![AirMotion in zero gravity with a lavender cube, coral sphere and mint ring](demo.png)

</div>

## Immersive VR

Open the [playground](https://hyuma7.github.io/air-motion/) inside a headset browser with immersive WebXR and select **VRで入る**. Look straight ahead when entering. The six objects start within arm's reach in a separate zero-gravity scene. Desktop camera capture stops when entering VR.

- With WebXR hand tracking enabled, bring your thumb and index finger close to a shape until it lights up. Pinch to hold, move in any direction, rotate your wrist and release to throw. Each hand can hold a different shape.
- With tracked controllers, move the mint dot onto a shape and hold the trigger or grip button.
- Distant objects drift back automatically. To recenter all shapes, pinch both hands in empty space for 1.2 seconds until the mint circle fills. With controllers, hold both triggers in empty space. Release early to cancel. Use the headset menu to exit.
- Tested with simulated input and IWER's Quest 3 emulator. Physical headset testing is still pending.

### VRで遊ぶ

ヘッドセットのブラウザで[デモ](https://hyuma7.github.io/air-motion/)を開き、正面を向いて **VRで入る** を押します。通常のカメラ起動は不要です。ハンドトラッキングを有効にし、物体が光るまで指先を近づけます。親指と人差し指でつまみ、前後に動かしたり手首をひねったりしてみてください。左右で別々の物体を持てます。投げた物体は遠くへ行くと戻ります。コントローラーではトリガーかグリップでつかめます。

物体を正面に戻すには、何も持たずに両手で同時につまみ、視界の緑の円が一周するまで約1.2秒待ちます。コントローラーでは左右のトリガーを同時に押します。途中で離すとキャンセルできます。

## First throw

1. Open the [playground](https://hyuma7.github.io/air-motion/) in desktop Chrome. Try dragging the coral sphere with your mouse or trackpad.
2. Click **カメラを開始** (Start camera). Review the privacy prompt and allow camera access. The first run downloads the tracking model.
3. Keep your wrist visible. With your thumb and index finger apart, guide the mint cursor over the sphere. Pinch to grab it.
4. Move sideways and open your fingers mid-swing. Press **G** to bring everything down to the floor.

The scene uses 3D collisions. While pinching, bring your palm toward the webcam to pull the shape closer or move it away to push it back. The depth meter shows its position. Each grab starts from the current depth. This estimates relative movement from palm size, so keep your wrist visible and palm angle steady. Mouse drags stay at the current depth. The interface is currently in Japanese.

## Controls

| Action | Key | Command example |
| --- | --- | --- |
| Add a cube, sphere or ring | 1 / 2 / 3 | `spawn sphere 3` |
| Recolor the selection | Color swatches | `color mint`, `color lilac`, `color coral` |
| Duplicate or delete | D / X | `duplicate`, `delete` |
| Toggle gravity | G | `gravity on`, `gravity off` |
| Restore the starting scene | R | `reset` |

Enter one command at a time in **Control Deck**. The scene holds up to 12 objects. The selected object's number stays visible so a person or a screen-control assistant can target it. Voice control requires a separate tool.

## 日本語ガイド

MacのChromeで[デモを開く](https://hyuma7.github.io/air-motion/)と、インストールなしで遊べます。右上の「カメラを開始」を押し、案内を確認してカメラを許可してください。親指と人差し指を開いて物体に光の輪を合わせ、つまんで移動。手首まで映し、手の向きを保ったままカメラに近づけると手前へ、遠ざけると奥へ移動します。奥行きはつかんだ瞬間の手のひらの大きさを基準にした推定です。手を振りながら指を離すと投げられます。重力は **G**、リセットは **R** です。

Skydiveで試す指示例（実機未検証）

> AirMotionの右下の入力欄に「gravity on」と入力してEnterを押して。次に同じ欄で「spawn sphere 3」を実行して。

## Privacy

Camera use is optional. AirMotion processes frames locally and does not upload camera images or request microphone access. The web demo fetches the [hand model](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) from Google. MediaPipe reports performance and usage metrics to Google. The mirrored preview is visible to screen-sharing tools. [Third-party notices](https://hyuma7.github.io/air-motion/notices.txt)

## Run locally

Use Node.js 24 and npm.

```sh
git clone https://github.com/hyuma7/air-motion.git
cd air-motion
npm ci
npm run dev
```

- `npm run build` generates the web demo in `dist/`. Use `npm run preview` to serve it locally.
- `npm run offline` also creates a standalone `dist/AirMotion.html` with the tracking model embedded. The first build needs network access.
- `npm test` checks VR physics, then runs Chrome with a simulated webcam and an emulated headset. Real hand tracking still needs a live camera check.

Built with [Three.js](https://threejs.org/), [cannon-es](https://github.com/pmndrs/cannon-es) and [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js).

## License

Copyright (c) 2026 Hyuma Hattori

AirMotion's original code is distributed under the [MIT License](LICENSE).
You may use, modify, redistribute and sell copies. Keep the copyright and permission notices in all copies or substantial portions.

AirMotionの独自コードはMITライセンスで公開しています。改変・再配布・商用利用が可能です。複製物または本ソフトウェアの重要な部分には著作権表示と許諾表示を残してください。

Third-party libraries and model weights remain subject to their own terms. See the [dependency notices](https://hyuma7.github.io/air-motion/notices.txt) and the [MediaPipe hand model documentation](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker).
