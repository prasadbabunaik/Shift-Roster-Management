/* Transmission-tower watermark for the login branding panel (from the FTC Communication Portal). */
export function TowerIllustration() {
  return (
    <svg viewBox="0 0 600 500" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="ti-glow">
          <feGaussianBlur stdDeviation="2.5" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
        <filter id="ti-glow-lg">
          <feGaussianBlur stdDeviation="6" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
        <style>{`
          @keyframes ti-fl { from{stroke-dashoffset:60}to{stroke-dashoffset:0} }
          @keyframes ti-fr { from{stroke-dashoffset:0}to{stroke-dashoffset:60} }
          @keyframes ti-pulse { 0%,100%{opacity:.45}50%{opacity:1} }
          @keyframes ti-blink { 0%,100%{opacity:1}50%{opacity:.25} }
          .ti-fl  { stroke-dasharray:10 7; animation:ti-fl  2s   linear infinite }
          .ti-fr  { stroke-dasharray:10 7; animation:ti-fr  2.5s linear infinite }
          .ti-fls { stroke-dasharray:14 9; animation:ti-fl  3.5s linear infinite }
          .ti-p   { animation:ti-pulse 2.5s ease-in-out infinite }
          .ti-bl  { animation:ti-blink 2s  ease-in-out infinite }
        `}</style>
      </defs>
      <ellipse cx="300" cy="492" rx="290" ry="48" fill="rgba(59,130,246,0.07)"/>
      {[30,88,145,202,258,315,372,428,484,540,60,118,175,232,290,346,403,460,516,572].map((cx, i) => (
        <circle key={i} cx={cx} cy={14 + (i * 19) % 175} r={i % 5 === 0 ? 1.4 : 0.7}
          fill="rgba(255,255,255,0.22)" className={i % 4 === 0 ? 'ti-p' : ''}
          style={{ animationDelay: `${i * 0.27}s` }}/>
      ))}
      <path className="ti-fl" d="M 95,106 Q 76,122 62,128" fill="none" stroke="rgba(99,179,237,0.78)" strokeWidth="1.9" filter="url(#ti-glow)"/>
      <path d="M 95,111 Q 75,126 62,132" fill="none" stroke="rgba(147,197,253,0.45)" strokeWidth="1.2"/>
      <path className="ti-fr" d="M 505,106 Q 524,122 538,128" fill="none" stroke="rgba(99,179,237,0.78)" strokeWidth="1.9" filter="url(#ti-glow)"/>
      <path d="M 505,111 Q 525,126 538,132" fill="none" stroke="rgba(147,197,253,0.45)" strokeWidth="1.2"/>
      <path className="ti-fl" d="M 125,156 Q 93,167 58,172" fill="none" stroke="rgba(96,165,250,0.65)" strokeWidth="1.6"/>
      <path d="M 125,161 Q 92,171 58,176" fill="none" stroke="rgba(147,197,253,0.35)" strokeWidth="1.1"/>
      <path className="ti-fr" d="M 475,156 Q 507,167 542,172" fill="none" stroke="rgba(96,165,250,0.65)" strokeWidth="1.6"/>
      <path d="M 475,161 Q 508,171 542,176" fill="none" stroke="rgba(147,197,253,0.35)" strokeWidth="1.1"/>
      {/* Left bg tower */}
      <line x1="40" y1="94" x2="34" y2="152" stroke="rgba(255,255,255,0.22)" strokeWidth="0.9"/>
      <line x1="40" y1="94" x2="46" y2="152" stroke="rgba(255,255,255,0.22)" strokeWidth="0.9"/>
      <line x1="18" y1="128" x2="62" y2="128" stroke="rgba(255,255,255,0.36)" strokeWidth="1.5"/>
      <line x1="22" y1="172" x2="58" y2="172" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2"/>
      <line x1="34" y1="152" x2="28" y2="270" stroke="rgba(255,255,255,0.22)" strokeWidth="0.9"/>
      <line x1="46" y1="152" x2="52" y2="270" stroke="rgba(255,255,255,0.22)" strokeWidth="0.9"/>
      <line x1="22" y1="455" x2="28" y2="270" stroke="rgba(255,255,255,0.19)" strokeWidth="0.9"/>
      <line x1="58" y1="455" x2="52" y2="270" stroke="rgba(255,255,255,0.19)" strokeWidth="0.9"/>
      {/* Right bg tower */}
      <line x1="560" y1="94" x2="554" y2="152" stroke="rgba(255,255,255,0.24)" strokeWidth="0.9"/>
      <line x1="560" y1="94" x2="566" y2="152" stroke="rgba(255,255,255,0.24)" strokeWidth="0.9"/>
      <line x1="538" y1="128" x2="582" y2="128" stroke="rgba(255,255,255,0.38)" strokeWidth="1.5"/>
      <line x1="542" y1="172" x2="578" y2="172" stroke="rgba(255,255,255,0.32)" strokeWidth="1.2"/>
      <line x1="554" y1="152" x2="548" y2="270" stroke="rgba(255,255,255,0.24)" strokeWidth="0.9"/>
      <line x1="566" y1="152" x2="572" y2="270" stroke="rgba(255,255,255,0.24)" strokeWidth="0.9"/>
      <line x1="542" y1="455" x2="548" y2="270" stroke="rgba(255,255,255,0.21)" strokeWidth="0.9"/>
      <line x1="578" y1="455" x2="572" y2="270" stroke="rgba(255,255,255,0.21)" strokeWidth="0.9"/>
      {/* Main tower */}
      <polyline points="252,182 237,248 219,322 203,392 185,470" fill="none" stroke="rgba(255,255,255,0.84)" strokeWidth="2.3"/>
      <polyline points="348,182 363,248 381,322 397,392 415,470" fill="none" stroke="rgba(255,255,255,0.84)" strokeWidth="2.3"/>
      <line x1="185" y1="470" x2="415" y2="470" stroke="rgba(255,255,255,0.78)" strokeWidth="2.3"/>
      <line x1="252" y1="182" x2="348" y2="182" stroke="rgba(255,255,255,0.66)" strokeWidth="1.6"/>
      <line x1="237" y1="248" x2="363" y2="248" stroke="rgba(255,255,255,0.56)" strokeWidth="1.4"/>
      <line x1="219" y1="322" x2="381" y2="322" stroke="rgba(255,255,255,0.56)" strokeWidth="1.4"/>
      <line x1="203" y1="392" x2="397" y2="392" stroke="rgba(255,255,255,0.56)" strokeWidth="1.4"/>
      <line x1="252" y1="182" x2="363" y2="248" stroke="rgba(255,255,255,0.43)" strokeWidth="1.3"/>
      <line x1="348" y1="182" x2="237" y2="248" stroke="rgba(255,255,255,0.43)" strokeWidth="1.3"/>
      <line x1="237" y1="248" x2="381" y2="322" stroke="rgba(255,255,255,0.41)" strokeWidth="1.2"/>
      <line x1="363" y1="248" x2="219" y2="322" stroke="rgba(255,255,255,0.41)" strokeWidth="1.2"/>
      <line x1="219" y1="322" x2="397" y2="392" stroke="rgba(255,255,255,0.38)" strokeWidth="1.2"/>
      <line x1="381" y1="322" x2="203" y2="392" stroke="rgba(255,255,255,0.38)" strokeWidth="1.2"/>
      <line x1="260" y1="110" x2="252" y2="182" stroke="rgba(255,255,255,0.74)" strokeWidth="1.9"/>
      <line x1="340" y1="110" x2="348" y2="182" stroke="rgba(255,255,255,0.74)" strokeWidth="1.9"/>
      <line x1="95" y1="106" x2="505" y2="106" stroke="rgba(255,255,255,0.9)" strokeWidth="2.5" filter="url(#ti-glow)"/>
      <line x1="125" y1="156" x2="475" y2="156" stroke="rgba(255,255,255,0.8)" strokeWidth="2.1"/>
      <line x1="292" y1="32" x2="260" y2="110" stroke="rgba(255,255,255,0.8)" strokeWidth="2"/>
      <line x1="308" y1="32" x2="340" y2="110" stroke="rgba(255,255,255,0.8)" strokeWidth="2"/>
      <line x1="300" y1="22" x2="292" y2="32" stroke="rgba(255,255,255,0.88)" strokeWidth="2.2"/>
      <line x1="300" y1="22" x2="308" y2="32" stroke="rgba(255,255,255,0.88)" strokeWidth="2.2"/>
      <circle cx="300" cy="20" r="3.5" fill="rgba(255,255,255,0.96)" filter="url(#ti-glow)"/>
      <polyline points="252,182 237,248 219,322 203,392 185,470" fill="none" stroke="rgba(147,197,253,0.15)" strokeWidth="10" filter="url(#ti-glow-lg)"/>
      <polyline points="348,182 363,248 381,322 397,392 415,470" fill="none" stroke="rgba(147,197,253,0.15)" strokeWidth="10" filter="url(#ti-glow-lg)"/>
    </svg>
  );
}
