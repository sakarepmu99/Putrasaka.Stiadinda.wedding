import type { CSSProperties } from "react";
import styles from "./keepsake.module.css";

const corners = [[7,0],[93,0],[100,7],[100,93],[93,100],[7,100],[0,93],[0,7]];

function Walls({ depth }: { depth: number }) {
  return <>{corners.map(([x,y], index) => {
    const [nextX,nextY] = corners[(index + 1) % corners.length];
    const dx = nextX - x, dy = nextY - y;
    const style: CSSProperties = {
      left: x + "%", top: y + "%", width: Math.hypot(dx,dy) + "%", height: depth,
      transform: `rotateZ(${Math.atan2(dy,dx)}rad) rotateX(-90deg)`,
      filter: `brightness(${0.84 + 0.14 * dx / Math.hypot(dx,dy)})`
    };
    return <span key={index} className={styles.wall} style={style} />;
  })}</>;
}

export default function EnvelopeCover({ opening, guest, onOpen }: { opening: boolean; guest: string; onOpen: () => void }) {
  return <div className={styles.stage} data-opening={opening}>
    <div className={styles.set}>
      <div className={styles.case} aria-hidden="true">
        <Walls depth={27} />
        <div className={styles.tray}>
          <div className={styles.invite}><div className={styles.arch}><small>THE WEDDING OF</small><i>Saka <em>&amp;</em> Dinda</i><small>16 Januari 2027</small></div></div>
          <div className={styles.shade} />
        </div>
        <div className={styles.lid}>
          <div className={styles.cap}><Walls depth={11}/><div className={styles.face} /></div>
          <div className={styles.inside}><i>Dengan penuh cinta</i></div>
        </div>
      </div>
      <button type="button" className={styles.hit} disabled={opening} onClick={onOpen} aria-label="Buka undangan Saka dan Dinda" />
    </div>
    <div className={styles.caption}><i>Saka <em>&amp;</em> Dinda</i><button disabled={opening} onClick={onOpen}>Ketuk untuk membuka undangan</button><small>Kepada Yth. {guest}</small></div>
  </div>;
}