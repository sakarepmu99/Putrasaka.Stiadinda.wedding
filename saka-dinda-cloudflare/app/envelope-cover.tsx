import styles from "./keepsake.module.css";

export default function EnvelopeCover({ opening, guest, onOpen }: { opening: boolean; guest: string; onOpen: () => void }) {
  return <div className={styles.stage} data-opening={opening}>
    <div className={styles.set}>
      <div className={styles.case}>
        <div className={styles.front} /><div className={styles.side} />
        <div className={styles.tray}>
          <div className={styles.invite}><div className={styles.arch}><small>THE WEDDING OF</small><i>Saka &amp; Dinda</i><small>16 Januari 2027</small></div></div>
          <div className={styles.note}>Dengan penuh cinta</div>
        </div>
        <button type="button" className={styles.lid} disabled={opening} onClick={onOpen} aria-label="Buka undangan Saka dan Dinda">
          <span className={styles.edge} /><span className={styles.sideEdge} /><span className={styles.face} /><span className={styles.inside}>S &amp; D</span>
        </button>
      </div>
    </div>
    <div className={styles.caption}><i>Saka &amp; Dinda</i><button disabled={opening} onClick={onOpen}>Ketuk untuk membuka undangan</button><small>Kepada Yth. {guest}</small></div>
  </div>;
}