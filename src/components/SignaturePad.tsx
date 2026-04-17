"use client";

/**
 * Canvas-based signature pad shared by the tenant and landlord portals.
 * Captures strokes via pointer events (mouse + touch) and exports a base64
 * PNG data URL with a white background so embedded signatures render cleanly
 * in PDF viewers.
 *
 * Not a legally-bound e-signature — just a visual mark. When Israeli utilities
 * start bouncing these back we'll swap to Comsign / Autoria via a second
 * "certified sign" flow. The parent component decides what to do with the PNG.
 */

import { useCallback, useRef, useState } from "react";

export default function SignaturePad({
  onSubmit,
  submitting,
  disabled,
  submitLabel = "Sign",
}: {
  onSubmit: (png: string) => void;
  submitting: boolean;
  disabled?: boolean;
  submitLabel?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasInk, setHasInk] = useState(false);

  const initCanvas = useCallback((canvas: HTMLCanvasElement | null) => {
    if (!canvas) return;
    canvasRef.current = canvas;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#111";
  }, []);

  const pointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    (e.target as Element).setPointerCapture(e.pointerId);
    setIsDrawing(true);
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = pointerPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };
  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || disabled) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = pointerPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    if (!hasInk) setHasInk(true);
  };
  const handlePointerUp = () => setIsDrawing(false);

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      setHasInk(false);
    }
  };

  const submit = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasInk) return;
    // Composite onto white so PDF readers render the signature without
    // transparent-background surprises.
    const out = document.createElement("canvas");
    out.width = canvas.width;
    out.height = canvas.height;
    const octx = out.getContext("2d");
    if (!octx) return;
    octx.fillStyle = "#ffffff";
    octx.fillRect(0, 0, out.width, out.height);
    octx.drawImage(canvas, 0, 0);
    onSubmit(out.toDataURL("image/png"));
  };

  return (
    <div>
      <div className="relative border-2 border-dashed border-gray-200 rounded-2xl overflow-hidden bg-white">
        <canvas
          ref={initCanvas}
          className="block w-full h-[180px] touch-none"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerUp}
        />
        {!hasInk && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-[12px] text-gray-300 font-medium">
            Sign here with your finger
          </div>
        )}
      </div>
      <div className="flex items-center gap-2 mt-3">
        <button
          type="button"
          onClick={clear}
          disabled={!hasInk || submitting}
          className="px-4 py-2 rounded-xl border border-gray-200 text-[12px] font-semibold text-gray-600 hover:bg-gray-50 transition disabled:opacity-40"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={!hasInk || submitting}
          className="flex-1 bg-gray-900 text-white px-4 py-2 rounded-xl text-[13px] font-semibold hover:bg-gray-800 transition disabled:opacity-50"
        >
          {submitting ? "Signing…" : submitLabel}
        </button>
      </div>
    </div>
  );
}
