import styles from "./keepsake.module.css";

export default function EnvelopeCover({ opening, guest, onOpen }: { opening: boolean; guest: string; onOpen: () => void }) {
  return <div className={styles.stage} data-opening={opening}>
    <div className={styles.scene}>
      <div className={styles.box}>
        <span className={styles.frontWall} aria-hidden="true" /><span className={styles.rightWall} aria-hidden="true" /><div className={styles.tray}><div className={styles.card}><small>THE WEDDING OF</small><i>Saka &amp; Dinda</i><small>16 Januari 2027</small></div></div>
        <button className={styles.lid} onClick={onOpen} disabled={opening} aria-label="Buka undangan Saka dan Dinda">
          <span className={styles.lip} aria-hidden="true" /><span className={styles.sideLip} aria-hidden="true" /><span className={styles.face}><span className={styles.crest}>S&amp;D</span><span>Buka Undangan</span></span>
          <span className={styles.lining} aria-hidden="true">Saka &amp; Dinda</span>
        </button>
      </div>
    </div>
    <div className={styles.guest}>Kepada Yth. Bapak/Ibu/Saudara/i<strong>{guest}</strong></div>
  </div>;
}
