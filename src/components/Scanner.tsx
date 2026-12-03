import { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader, type IScannerControls } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";

// Lecture de code-barres / DataMatrix / QR par la caméra arrière
export function Scanner({ onResult }: { onResult: (text: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [torch, setTorch] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);
  const controls = useRef<IScannerControls | null>(null);
  const done = useRef(false);

  useEffect(() => {
    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.CODE_128, BarcodeFormat.CODE_39, BarcodeFormat.CODE_93, BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8, BarcodeFormat.ITF, BarcodeFormat.DATA_MATRIX, BarcodeFormat.QR_CODE,
    ]);
    hints.set(DecodeHintType.TRY_HARDER, true);
    const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 150 });
    let cancelled = false;
    reader
      .decodeFromConstraints(
        { video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } },
        video.current!,
        (result) => {
          if (result && !done.current) {
            done.current = true;
            navigator.vibrate?.(80);
            onResult(result.getText());
          }
        },
      )
      .then((c) => {
        if (cancelled) c.stop(); else { controls.current = c; setHasTorch(Boolean(c.switchTorch)); }
      })
      .catch(() => setError("Caméra inaccessible. Autorise la caméra pour ce site, ou tape le numéro."));
    return () => { cancelled = true; controls.current?.stop(); };
  }, [onResult]);

  const toggleTorch = async () => {
    try { await controls.current?.switchTorch?.(!torch); setTorch(!torch); } catch { /* pas de lampe */ }
  };

  if (error) return <div className="notice">{error}</div>;
  return (
    <div className="scanner">
      <video ref={video} playsInline muted />
      <div className="scanner-frame" />
      {hasTorch && (
        <button className="torch" onClick={toggleTorch}>{torch ? "Lampe OFF" : "Lampe ON"}</button>
      )}
    </div>
  );
}
