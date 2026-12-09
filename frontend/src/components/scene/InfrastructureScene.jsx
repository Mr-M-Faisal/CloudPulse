"use client";

import { RotateCcw, RotateCw, ScanLine } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export default function InfrastructureScene() {
  const canvas = useRef(null);
  const scene = useRef(null);
  const drag = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    function onContextLost(event) {
      event.preventDefault();
      setReady(false);
    }
    function onContextRestored() {
      scene.current?.resize();
      setReady(true);
    }

    import("./infrastructure").then(({ mountInfrastructure }) => {
      if (!active) return;
      scene.current = mountInfrastructure(canvas.current, { onContextLost, onContextRestored });
      setReady(Boolean(scene.current));
    }).catch(() => {
      if (active) setReady(false);
    });

    return () => {
      active = false;
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  function startDrag(event) {
    if (!ready || !event.isPrimary || event.button !== 0) return;
    drag.current = { id: event.pointerId, x: event.clientX };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event) {
    if (drag.current?.id !== event.pointerId) return;
    scene.current?.rotate((event.clientX - drag.current.x) * 0.012);
    drag.current.x = event.clientX;
  }

  function endDrag(event) {
    if (drag.current?.id === event.pointerId) drag.current = null;
  }

  return (
    <figure className="infrastructure-scene">
      <div className="scene-viewport" data-renderer={ready ? "webgl" : "css"}>
        {!ready && (
          <div className="fallback-rack" aria-hidden="true">
            <span /><span /><span /><span />
          </div>
        )}
        <canvas
          ref={canvas}
          aria-hidden="true"
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onLostPointerCapture={endDrag}
        />
      </div>
      <div className="scene-caption">
        <figcaption><span className="scene-dot" aria-hidden="true" /> Infrastructure model</figcaption>
        {ready && (
          <div className="flex items-center gap-1" role="group" aria-label="Rotate the infrastructure model">
            <span className="mr-2 hidden text-xs text-muted min-[440px]:inline">Drag to rotate</span>
            <button type="button" className="scene-control" aria-label="Rotate left" title="Rotate left" onClick={() => scene.current?.rotate(-Math.PI / 6)}><RotateCcw size={17} aria-hidden="true" /></button>
            <button type="button" className="scene-control" aria-label="Reset view" title="Reset view" onClick={() => scene.current?.reset()}><ScanLine size={17} aria-hidden="true" /></button>
            <button type="button" className="scene-control" aria-label="Rotate right" title="Rotate right" onClick={() => scene.current?.rotate(Math.PI / 6)}><RotateCw size={17} aria-hidden="true" /></button>
          </div>
        )}
      </div>
    </figure>
  );
}
