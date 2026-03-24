"use client";

import { useCallback, useRef } from "react";

// ==============================
// useSoundEffect フック（v2 - UX強化版）
//
// 【改善点】
// - 保存成功音を追加
// - 完了音をより心地よいチャイムに改善
// - 音量バランスを調整
// ==============================

export function useSoundEffect() {
  const audioCtxRef = useRef<AudioContext | null>(null);

  const getCtx = useCallback(() => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext ||
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (window as any).webkitAudioContext)();
    }
    return audioCtxRef.current;
  }, []);

  // --- 単音を再生 ---
  const playTone = useCallback(
    (
      frequency: number,
      duration: number,
      type: OscillatorType = "sine",
      volume: number = 0.12
    ) => {
      try {
        const ctx = getCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(frequency, ctx.currentTime);
        gain.gain.setValueAtTime(volume, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(
          0.001,
          ctx.currentTime + duration
        );

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + duration);
      } catch {
        // 音が鳴らなくても問題なし
      }
    },
    [getCtx]
  );

  // --- ボタン押下音（短いクリック感） ---
  const playClick = useCallback(() => {
    playTone(800, 0.06, "square", 0.08);
  }, [playTone]);

  // --- 生成開始音（キラキラ上昇） ---
  const playStart = useCallback(() => {
    playTone(440, 0.12, "sine", 0.1);
    setTimeout(() => playTone(554, 0.12, "sine", 0.1), 80);
    setTimeout(() => playTone(659, 0.15, "sine", 0.1), 160);
  }, [playTone]);

  // --- 生成完了音（心地よい3和音チャイム） ---
  const playComplete = useCallback(() => {
    playTone(523, 0.2, "sine", 0.12); // ド
    setTimeout(() => playTone(659, 0.2, "sine", 0.12), 120); // ミ
    setTimeout(() => playTone(784, 0.4, "sine", 0.12), 240); // ソ
    setTimeout(() => playTone(1047, 0.5, "sine", 0.08), 400); // 高いド
  }, [playTone]);

  // --- エラー音（低いブザー x2） ---
  const playError = useCallback(() => {
    playTone(200, 0.15, "sawtooth", 0.08);
    setTimeout(() => playTone(180, 0.2, "sawtooth", 0.08), 180);
  }, [playTone]);

  // --- 保存成功音（軽いポップ音） ---
  const playSave = useCallback(() => {
    playTone(880, 0.08, "sine", 0.1);
    setTimeout(() => playTone(1100, 0.12, "sine", 0.08), 60);
  }, [playTone]);

  return { playClick, playStart, playComplete, playError, playSave };
}
