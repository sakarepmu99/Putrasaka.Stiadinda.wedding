import { useEffect, useRef, type CSSProperties } from "react";

// Original botanical linework: repeated on the four folded panels so it moves
// with the paper. The illuminated paths share the exact embossed geometry.
const vines = [
  "M160 202C115 198 101 161 80 142C46 110 47 61 23 36M80 142C70 185 89 213 62 247C35 281 63 321 20 361M80 142C99 116 123 103 130 65M62 247C91 264 117 254 135 283",
  "M52 105C23 109 10 89 15 67C34 69 53 82 52 105ZM52 105Q30 92 15 67M76 133C53 118 55 92 75 79C91 100 92 120 76 133ZM76 133Q75 105 75 79",
  "M79 172C108 174 122 151 116 132C94 136 80 150 79 172ZM79 172Q101 150 116 132M80 197C49 195 35 175 43 153C64 158 79 173 80 197ZM80 197Q56 175 43 153",
  "M61 244C35 231 20 213 29 192C52 195 65 220 61 244ZM61 244Q45 213 29 192M54 281C82 289 100 279 106 257C81 252 62 263 54 281ZM54 281Q81 267 106 257",
  "M49 320C19 309 12 289 20 274C42 277 54 299 49 320ZM49 320Q30 299 20 274M109 103C99 84 109 63 130 65C132 83 122 100 109 103ZM109 103Q121 84 130 65",
  "M121 273C139 252 152 256 153 272C144 285 133 284 121 273ZM121 273Q139 270 153 272",
  "M24 40C16 26 18 11 29 3C41 18 38 31 24 40ZM24 40Q29 23 29 3M20 361C37 353 47 361 45 378C27 382 17 376 20 361ZM20 361Q31 366 45 378",
];

const petal = "M0 0C-7-6-14-17-8-23C-2-31 9-29 10-20C11-12 5-4 0 0Z";
const blossoms = [{ x: 51, y: 123, scale: 1 }, { x: 86, y: 222, scale: 1.1 }, { x: 39, y: 307, scale: .8 }];

function EnvelopeMotif() {
  return <svg className="envelope-art" viewBox="0 0 420 840" preserveAspectRatio="none" aria-hidden="true">
    {[false, true].map((mirror) => <g key={String(mirror)} transform={mirror ? "translate(408 213) scale(-1 1)" : "translate(12 213)"}>
      {vines.map((d, index) => <g key={d} style={{ "--trace-delay": `${index * .075}s` } as CSSProperties}>
        <path className="emboss-shadow" d={d} transform="translate(1 1.3)" />
        <path className="emboss-gold" d={d} />
        <path className="motif-light" d={d} pathLength={100} />
      </g>)}
      {blossoms.map(({ x, y, scale }, flower) => <g key={y} transform={`translate(${x} ${y}) scale(${scale})`}>
        {Array.from({ length: 8 }, (_, petalIndex) => <g key={petalIndex} transform={`rotate(${petalIndex * 45})`} style={{ "--trace-delay": `${.2 + flower * .2 + petalIndex * .025}s` } as CSSProperties}>
          <path className="emboss-shadow" d={petal} transform="translate(1 1.3)" />
          <path className="emboss-gold flower-petal" d={petal} />

        </g>)}
        <circle className="emboss-gold" r="4" />
      </g>)}
    </g>)}
    <path className="envelope-seam" d="M0 0L210 437L420 0M0 840L210 403L420 840" />
    <path className="seam-light" d="M0 0L210 437L420 0M0 840L210 403L420 840" pathLength={100} />
  </svg>;
}


function WaxStamp({ opening }: { opening: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const size = Math.ceil(el.clientWidth * Math.min(window.devicePixelRatio || 1, 3));
    el.width = el.height = size;
    const start = performance.now();
    let frame = 0;
    function paint(now: number) {
      if (!ctx) return;
      const t = opening ? Math.min(1, (now - start) / 850) : 0;
      const ease = t*t*(3-2*t);
      const angle = -.15 - ease*.86;
      const co = Math.cos(angle), si = Math.sin(angle);
      ctx.setTransform(size/144,0,0,size/144,0,0);
      ctx.clearRect(0,0,144,144);
      ctx.translate(72,73-9*ease);
      ctx.rotate(-.08 - .13*ease);
      // Cross section of poured wax: thick outer wall, rolled lip, depressed stamp bed.
      const rings = [[0,-7],[48,-7],[53,-4],[54,0],[52,4],[48,7],[44,6],[41,2],[38,1],[36,3],[34,2],[0,2]];
      const slices = 100;
      const point = (radius: number, height: number, k: number) => {
        const a = k*2*Math.PI/slices;
        const rim = Math.max(0,(radius-37)/17);
        const r = radius + rim*(2.1*Math.sin(3*a+.7)+1.6*Math.cos(5*a)+.95*Math.sin(9*a));
        const y = r*Math.sin(a), z = height + rim*(1.1*Math.cos(4*a)+.7*Math.sin(7*a));
        return [r*Math.cos(a), y*co-z*si, y*si+z*co];
      };
      const faces = [];
      for(let j=1;j<rings.length;j++) for(let k=0;k<slices;k++) {
        const [r,z]=rings[j-1], [r2,z2]=rings[j];
        const pts=[point(r,z,k),point(r,z,k+1),point(r2,z2,k+1),point(r2,z2,k)];
        const a=pts[0], b=pts[1], c=pts[2], d=pts[3];
        const u=b.map((v,i)=>v-a[i]), v=c.map((n,i)=>n-d[i]);
        const w=d.map((n,i)=>n-a[i]);
        const edge=r===0?v:u;
        const nx=edge[1]*w[2]-edge[2]*w[1], ny=edge[2]*w[0]-edge[0]*w[2], nz=edge[0]*w[1]-edge[1]*w[0];
        if(nz<=0) continue;
        const length=Math.hypot(nx,ny,nz);
        const light=Math.max(0,(-.48*nx-.6*ny+.64*nz)/length);
        const gloss=Math.pow(Math.max(0,(-.26*nx-.32*ny+.91*nz)/length),18);
        faces.push({pts,depth:(a[2]+b[2]+c[2]+d[2])/4,color:`rgb(${114+104*light+36*gloss},${73+105*light+49*gloss},${42+95*light+56*gloss})`});
      }
      for(const {pts,color} of faces.sort((a,b)=>a.depth-b.depth)){
        ctx.beginPath(); pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
        ctx.closePath(); ctx.fillStyle=ctx.strokeStyle=color; ctx.lineWidth=.35; ctx.fill();ctx.stroke();
      }
      ctx.translate(0,-2*si);ctx.scale(1,co);ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.font="italic 27px Georgia, serif";
      ctx.fillStyle="#ead4a6";ctx.fillText("S&D",.7,1.3);
      ctx.fillStyle="#785333";ctx.fillText("S&D",0,0);
      if(opening && t<1) frame=requestAnimationFrame(paint);
    }
    paint(start);
    return ()=>cancelAnimationFrame(frame);
  },[opening]);
  return <canvas className="wax-model" ref={canvas} aria-hidden="true" />;
}

export default function EnvelopeCover({ opening, guest, onOpen }: { opening: boolean; guest: string; onOpen: () => void }) {
  return <div className={`envelope-stage ${opening ? "opening" : "sealed"}`}>
    <div className="envelope-shell">
      <div className="envelope-folds" aria-hidden="true">
        {["left", "right", "bottom"].map((side) => <div className={`flap flap-${side}`} key={side} />)}
        <div className="paper-lid"><div className="flap flap-top" /><div className="paper-lining" /></div>
      </div>
      <div className="envelope-decoration"><EnvelopeMotif /></div>
      <div className="envelope-glow" aria-hidden="true" />
      <div className="envelope-heading"><p className="eyebrow">THE WEDDING OF</p><p className="cover-names">Saka <span>&</span> Dinda</p><p className="cover-date">16 . 01 . 2027</p></div>
      <button type="button" className="seal-button" onClick={onOpen} disabled={opening} aria-label="Buka undangan pernikahan Saka dan Dinda">
        <span className="wax-seal"><WaxStamp opening={opening} /></span>
        <span className="open-label">{opening ? "Dengan penuh cinta…" : "Buka undangan"}</span>
      </button>
      <div className="envelope-recipient"><p>Kepada Yth. Bapak/Ibu/Saudara/i</p><strong>{guest}</strong><small>Dengan hormat, kami mengundang Anda.</small></div>
    </div>
    <p className="opening-status" role="status">{opening ? "Membuka undangan Saka dan Dinda…" : ""}</p>
  </div>;
}
