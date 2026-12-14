import { useEffect, useRef } from "react";
import { preparePaper } from "./paper-motion";
import styles from "./keepsake.module.css";

export default function EnvelopeCover({ opening, guest, onOpen }: { opening: boolean; guest: string; onOpen: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const waxRef = useRef<HTMLImageElement>(null);
  const renderer = useRef<ReturnType<typeof preparePaper>>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wax = waxRef.current;
    if (!canvas || !wax || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let disposed = false;
    const paper = new Image();
    paper.src = "/assets/botanical-paper.webp";
    // The original CSS animation remains available while images decode or if WebGL is unavailable.
    Promise.all([paper.decode(), wax.decode()]).then(() => {
      if (disposed) return;
      renderer.current = preparePaper(canvas, paper, wax);
      renderer.current?.draw(0, canvas.clientWidth, canvas.clientHeight);
    }).catch(() => { renderer.current = null; });
    return () => {
      disposed = true;
      renderer.current?.dispose();
      renderer.current = null;
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const scene = renderer.current;
    if (!opening || !canvas || !scene || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = performance.now();
    let frame = 0;
    const bounds = { width: canvas.clientWidth, height: canvas.clientHeight };
    const resize = () => {
      bounds.width = canvas.clientWidth;
      bounds.height = canvas.clientHeight;
    };
    const fallback = () => {
      cancelAnimationFrame(frame);
      delete canvas.dataset.active;
    };
    function tick(now: number) {
      if (!canvas || !scene) return;
      const seconds = Math.max(0, (now - start) / 1000);
      scene.draw(seconds, bounds.width, bounds.height);
      if (seconds < 3.5) frame = requestAnimationFrame(tick);
    }
    window.addEventListener("resize", resize);
    canvas.addEventListener("webglcontextlost", fallback);
    tick(start);
    canvas.dataset.active = "true";
    return () => {
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("webglcontextlost", fallback);
      fallback();
    };
  }, [opening]);

  return <div className={styles.stage} data-opening={opening}>
    <div className={styles.sheet}>
      <div className={styles.card} aria-hidden="true"><div className={styles.frame}>
        <small>THE WEDDING OF</small><i>Putrasaka <em>&amp;</em> Stia Dinda</i><small>16 Januari 2027</small>
      </div></div>
      <canvas className={styles.paper} ref={canvasRef} aria-hidden="true" />
      <div className={styles.folds} aria-hidden="true">
        <div className={styles.left}><span className={styles.relief}/></div><div className={styles.right}><span className={styles.relief}/></div><div className={styles.bottom}><span className={styles.relief}/></div><div className={styles.top}/><div className={styles.glow}/>
      </div>
      <button className={styles.seal} disabled={opening} onClick={onOpen} aria-label="Buka undangan Putrasaka dan Stia Dinda"><img ref={waxRef} src="/assets/rose-stamp.webp" alt="" draggable={false}/></button>
      <div className={styles.caption}><small>Kepada Yth. {guest}</small><button disabled={opening} onClick={onOpen}>Ketuk segel untuk membuka</button></div>
    </div>
  </div>;
}