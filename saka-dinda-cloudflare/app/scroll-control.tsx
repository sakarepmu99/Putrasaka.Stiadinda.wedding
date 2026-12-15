import { useEffect, useRef, useState } from "react";
import { ChevronsDown } from "lucide-react";
import { startPageScroll } from "./invitation-scroll";

const speeds = [2, 1.5, 1, 0.5];
const label = (rate: number) => String(rate).replace(".", ",") + "×";

export default function ScrollControl() {
  const [enabled, setEnabled] = useState(false);
  const [rate, setRate] = useState(1);
  const [expanded, setExpanded] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!enabled) return;
    return startPageScroll(rate, () => setEnabled(false));
  }, [enabled, rate]);

  useEffect(() => {
    if (!expanded) return;
    function outside(event: Event) {
      if (!root.current?.contains(event.target as Node)) setExpanded(false);
    }
    function close(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setExpanded(false);
      trigger.current?.focus({ preventScroll: true });
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", close);
    };
  }, [expanded]);

  function dismiss() {
    trigger.current?.focus({ preventScroll: true });
    setExpanded(false);
  }

  return <div ref={root} className="scroll-control">
    <button ref={trigger} type="button" className="scroll-trigger" data-active={enabled}
      aria-label={enabled ? "Atur gulir otomatis, aktif " + label(rate) : "Atur gulir otomatis, saat ini manual"}
      aria-expanded={expanded} aria-controls="scroll-settings" onClick={() => setExpanded(!expanded)}>
      <ChevronsDown size={16} aria-hidden="true" />
      <span>{enabled ? label(rate) : "Gulir"}</span>
    </button>
    <div id="scroll-settings" hidden={!expanded} className="scroll-settings" role="group" aria-label="Pengaturan gulir">
      <div className="scroll-speeds" role="group" aria-label="Kecepatan gulir">
        {speeds.map(speed => <button key={speed} type="button" aria-pressed={rate === speed}
          onClick={() => { setRate(speed); if (enabled) dismiss(); }}>
          {label(speed)}
        </button>)}
      </div>
      <button className="scroll-switch" type="button" role="switch" aria-label="Gulir otomatis" aria-checked={enabled}
        onClick={() => { dismiss(); setEnabled(!enabled); }}>
        Auto<span aria-hidden="true" />
      </button>
    </div>
  </div>;
}
