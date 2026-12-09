import styles from "./keepsake.module.css";

export default function EnvelopeCover({ opening, guest, onOpen }: { opening: boolean; guest: string; onOpen: () => void }) {
  return <div className={styles.stage} data-opening={opening}>
    <div className={styles.sheet}>
      <div className={styles.card} aria-hidden="true"><div className={styles.frame}>
        <small>THE WEDDING OF</small><i>Putrasaka <em>&amp;</em> Stia Dinda</i><small>16 Januari 2027</small>
      </div></div>
      <div className={styles.folds} aria-hidden="true">
        <div className={styles.left}><span className={styles.relief}/></div><div className={styles.right}><span className={styles.relief}/></div><div className={styles.bottom}><span className={styles.relief}/></div><div className={styles.top}/><div className={styles.glow}/>
      </div>
      <button className={styles.seal} disabled={opening} onClick={onOpen} aria-label="Buka undangan Putrasaka dan Stia Dinda"><img src="/assets/rose-stamp.webp" alt="" draggable={false}/></button>
      <div className={styles.caption}><small>Kepada Yth. {guest}</small><button disabled={opening} onClick={onOpen}>Ketuk segel untuk membuka</button></div>
    </div>
  </div>;
}