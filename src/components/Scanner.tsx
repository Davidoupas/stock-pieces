import { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader, type IScannerControls } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";

type Detector = { detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type DetectorCtor = { new (opts?: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> };

// Lecture en direct par la caméra arrière.
// Utilise le lecteur intégré du téléphone quand il existe (Android/Chrome), sinon ZXing.
export function Scanner({ onResult }: { onResult: (text: string) => boolean | void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [torch, setTorch] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);
  const track = useRef<MediaStreamTrack | null>(null);
  const done = useRef(false);
  const ignored = useRef(new Set<string>());

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    let zx: IScannerControls | null = null;
    let stream: MediaStream | null = null;

    const found = (text: string) => {
      if (done.current || ignored.current.has(text)) return;
      // onResult renvoie false si le code n'est pas un numéro de pièce : on continue à scanner
      if (onResult(text) === false) { ignored.current.add(text); return; }
      done.current = true;
      navigator.vibrate?.(80);
    };

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        track.current = stream.getVideoTracks()[0];
        const caps = (track.current.getCapabilities?.() ?? {}) as { torch?: boolean; focusMode?: string[] };
        setHasTorch(Boolean(caps.torch));
        if (caps.focusMode?.includes("continuous")) {
          track.current.applyConstraints({ advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet] }).catch(() => {});
        }

        const BD = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
        const supported = BD?.getSupportedFormats ? await BD.getSupportedFormats() : [];
        if (BD && supported.length) {
          const wanted = ["code_128", "code_39", "code_93", "data_matrix", "qr_code", "ean_13", "itf"].filter((f) => supported.includes(f));
          const det = new BD({ formats: wanted });
          const tick = async () => {
            if (cancelled || done.current) return;
            try {
              const r = await det.detect(v);
              if (r.length) return found(r[0].rawValue);
            } catch { /* image pas prête */ }
            timer = window.setTimeout(tick, 120);
          };
          tick();
        } else {
          const hints = new Map();
          hints.set(DecodeHintType.POSSIBLE_FORMATS, [
            BarcodeFormat.CODE_128, BarcodeFormat.CODE_39, BarcodeFormat.CODE_93, BarcodeFormat.EAN_13,
            BarcodeFormat.ITF, BarcodeFormat.DATA_MATRIX, BarcodeFormat.QR_CODE,
          ]);
          hints.set(DecodeHintType.TRY_HARDER, true);
          const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 120 });
          zx = await reader.decodeFromVideoElement(v, (res) => { if (res) found(res.getText()); });
        }
      } catch {
        setError("Caméra inaccessible. Autorise la caméra pour ce site, ou utilise « Photographier l'étiquette ».");
      }
    })();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      zx?.stop();
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onResult]);

  const toggleTorch = async () => {
    try {
      await track.current?.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] });
      setTorch(!torch);
    } catch { /* pas de lampe */ }
  };

  if (error) return <div className="notice">{error}</div>;
  return (
    <div className="scanner">
      <video ref={video} playsInline muted />
      <div className="scanner-frame" />
      {hasTorch && <button className="torch" onClick={toggleTorch}>{torch ? "Lampe OFF" : "Lampe ON"}</button>}
    </div>
  );
}
