import React, { useLayoutEffect, useState, useEffect, useRef } from 'react';
import { Gift, Sparkles } from 'lucide-react';

export function ChristmasRibbon({ enabled = true }) {
  const [notice, setNotice] = useState('');
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copyGift = async () => {
    let copied = false;
    try { await navigator.clipboard.writeText('VIGIO10'); copied = true; }
    catch {
      const input = document.createElement('textarea');
      input.value = 'VIGIO10'; input.style.position = 'fixed'; input.style.opacity = '0';
      document.body.appendChild(input); input.select();
      try { copied = document.execCommand('copy'); } catch { /* Show the code if copying is unavailable. */ }
      input.remove();
    }
    setNotice(copied ? '¡Código copiado! Úsalo en tu carrito.' : 'Tu código es VIGIO10');
    clearTimeout(timer.current); timer.current = setTimeout(() => setNotice(''), 3000);
  };
  useLayoutEffect(() => { document.documentElement.dataset.announcement = enabled ? 'open' : 'closed'; }, [enabled]);
  if (!enabled) return null;
  return <>
    <div className="vigio-christmas-ribbon" role="region" aria-label="Navidad en Vigio"><div className="vigio-christmas-marquee">{[0, 1].map(copy => <div className="vigio-christmas-marquee-half" key={copy} aria-hidden={copy === 1 ? true : undefined}>{[0, 1, 2].map(i => <span className="vigio-christmas-message" key={i} aria-hidden={i > 0 ? true : undefined}><Sparkles size={15} aria-hidden="true" /><span>Esta Navidad, regala una forma de estar cerca.</span><span>Tu regalo: 10% de descuento</span><button type="button" onClick={copyGift} tabIndex={copy === 0 && i === 0 ? 0 : -1} className="vigio-christmas-gift" aria-label="Copiar código de descuento del 10%" title="Pulsa el regalo para copiar tu descuento"><Gift size={19} aria-hidden="true" /></button><span className="opacity-40" aria-hidden="true">✦</span></span>)}</div>)}</div></div>
    {enabled && notice && <div role="status" className="vigio-christmas-copy-notice">{notice}</div>}
  </>;
}

export function ChristmasLights() {
  return <div className="vigio-christmas-decor" aria-hidden="true">
    <svg className="vigio-christmas-wire" viewBox="0 0 1200 80" preserveAspectRatio="none"><path d="M-30 5 Q300 105 600 20 Q900 105 1230 5" fill="none" stroke="#506048" strokeWidth="2" /></svg>
    <div className="vigio-christmas-lights">{Array.from({ length: 17 }, (_, i) => <span key={i} style={{ '--light-index': i, '--drop': `${18 + Math.sin(i * Math.PI / 8) ** 2 * 28}px` }} />)}</div>
  </div>;
}

export function ChristmasCardDecor() {
  return <div className="vigio-card-christmas" aria-hidden="true">
    <svg className="vigio-card-natural-garland" viewBox="0 0 400 600" preserveAspectRatio="none">
      <image href="/images/seasonal/christmas-garland.webp" x="-2" y="-12" width="404" height="48" preserveAspectRatio="none" />
      <image href="/images/seasonal/christmas-garland.webp" width="612" height="29" transform="translate(413 -6) rotate(90)" preserveAspectRatio="none" />
      <image href="/images/seasonal/christmas-garland.webp" width="612" height="29" transform="translate(-13 606) rotate(-90)" preserveAspectRatio="none" />
      <image href="/images/seasonal/christmas-garland.webp" width="404" height="40" transform="translate(402 612) rotate(180)" preserveAspectRatio="none" />
    </svg>
    <svg className="vigio-card-santa-hat" viewBox="0 0 100 90">
      <path d="M13 63C16 30 30 12 52 12c18 0 27 14 30 29L70 45C67 30 59 29 55 31c9 9 13 21 13 33Z" fill="#bd3b2d" stroke="#ed7451" strokeWidth="1.5" />
      <path d="M18 57C21 34 32 20 48 17" fill="none" stroke="#e95b3c" strokeWidth="4" strokeLinecap="round" opacity=".7" />
      <rect x="8" y="57" width="67" height="18" rx="8" fill="#fff2dc" />
      <path d="M15 70h52" stroke="#dccdb6" strokeWidth="2" strokeLinecap="round" />
      <circle cx="80" cy="45" r="11" fill="#fff2dc" />
    </svg>
  </div>;
}

export function ChristmasCatalogBackground() {
  const ornaments = [
    { color: 'gold', className: 'catalog-ball-one', size: 92, cord: 120 },
    { color: 'red', className: 'catalog-ball-two', size: 120, cord: 235 },
    { color: 'glitter', className: 'catalog-ball-three', size: 76, cord: 65 },
    { color: 'blue', className: 'catalog-ball-four', size: 90, cord: 150 },
    { color: 'gold', className: 'catalog-ball-five', size: 100, cord: 110 },
    { color: 'red', className: 'catalog-ball-six', size: 80, cord: 180 },
  ];
  return <div className="vigio-catalog-christmas-background" aria-hidden="true">
    {ornaments.map(({ color, className, size, cord }, index) => <div key={className} className={'vigio-catalog-hanging-ball ' + className} style={{ '--ball-size': `${size}px`, '--cord-length': `${cord}px`, '--glow-delay': `${index * -1.7}s`, '--glow-duration': `${7 + index % 3}s` }}><span /><img src={`/images/seasonal/bauble-${color}.webp`} alt="" width="220" height="263" loading="lazy" /></div>)}
  </div>;
}
