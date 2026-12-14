import { useEffect, useRef } from "react";
import { preparePaper } from "./paper-motion";
import { wedding } from "@/lib/wedding-data";
import styles from "./keepsake.module.css";

const turnStart = 4.25;
const turnDuration = 1.75;
export const openingDurationMs = (turnStart + turnDuration) * 1000;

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
    let envelopeCleared = false;
    const bounds = { width: canvas.clientWidth, height: canvas.clientHeight };
    const resize = () => {
      bounds.width = canvas.clientWidth;
      bounds.height = canvas.clientHeight;
    };
    const fallback = () => {
      cancelAnimationFrame(frame);
      delete canvas.dataset.active;
      canvas.parentElement?.style.removeProperty("--cut");
      canvas.parentElement?.removeAttribute("data-curl");
    };
    function tick(now: number) {
      if (!canvas || !scene) return;
      const seconds = Math.max(0, (now - start) / 1000);
      if (seconds < turnStart) {
        if (!envelopeCleared) scene.draw(seconds, bounds.width, bounds.height);
        envelopeCleared = seconds >= 3.5;
      } else {
        const t = Math.min(1, (seconds - turnStart) / turnDuration);
        const cut = 1.29 - 1.5 * t * t * (3 - 2 * t);
        canvas.parentElement?.style.setProperty("--cut", (cut * 100) + "%");
        scene.draw(seconds, bounds.width, bounds.height, cut);
      }
      if (seconds < turnStart + turnDuration) frame = requestAnimationFrame(tick);
    }
    window.addEventListener("resize", resize);
    canvas.addEventListener("webglcontextlost", fallback);
    tick(start);
    canvas.dataset.active = "true";
    canvas.parentElement?.setAttribute("data-curl", "");
    return () => {
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("webglcontextlost", fallback);
      fallback();
    };
  }, [opening]);

  return <div className={styles.stage} data-opening={opening}>
    <div className={styles.sheet}>
      <div className={styles.card} aria-hidden="true"><div className={styles.frame}>
        <small>THE WEDDING OF</small><i>Putrasaka <em>&amp;</em> Stia Dinda</i><small>{wedding.dateLabel}</small>
      </div></div>
      <canvas className={styles.paper} ref={canvasRef} aria-hidden="true" />
      <div className={styles.folds} aria-hidden="true">
        <div className={styles.left}><span className={styles.relief}/></div><div className={styles.right}><span className={styles.relief}/></div><div className={styles.bottom}><span className={styles.relief}/></div><div className={styles.top}/><div className={styles.glow}/>
      </div>
      <button className={styles.seal} disabled={opening} onClick={onOpen} aria-label="Buka undangan Putrasaka dan Stia Dinda"><img ref={waxRef} src="/assets/rose-stamp.webp" alt="" draggable={false}/></button>
      <div className={styles.caption}>
        <small>Kepada Yth.</small>
        <bdi className={styles.guest}>{guest}</bdi>
        <button disabled={opening} onClick={onOpen}>Ketuk segel untuk membuka</button>
      </div>
    </div>
  </div>;
}