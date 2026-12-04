import React from 'react';

// Standard Code-128B patterns (codes 0..106)
const CODE128_PATTERNS = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];

const encodeCode128B = (text) => {
  const str = String(text || '0000000000');
  const codes = [104]; // Start Code B
  let checksum = 104;
  for (let i = 0; i < str.length; i += 1) {
    const ascii = str.charCodeAt(i);
    const code = ascii >= 32 && ascii <= 126 ? ascii - 32 : 16;
    codes.push(code);
    checksum += code * (i + 1);
  }
  codes.push(checksum % 103);
  codes.push(106); // Stop

  const bars = [];
  let x = 0;
  for (const c of codes) {
    const pattern = CODE128_PATTERNS[c] || CODE128_PATTERNS[0];
    for (let i = 0; i < pattern.length; i += 1) {
      const w = Number(pattern[i]);
      if (i % 2 === 0) {
        bars.push({ x, w });
      }
      x += w;
    }
  }
  return { bars, totalWidth: x };
};

const Code128Barcode = ({ value, height = 46, showText = true }) => {
  const { bars, totalWidth } = encodeCode128B(value);
  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', background: '#ffffff', padding: '0.25rem 0.5rem' }}>
      <svg
        role="img"
        aria-label={`Barcode ${value}`}
        viewBox={`0 0 ${totalWidth} ${height}`}
        style={{ width: '100%', maxWidth: '220px', height: `${height}px`, display: 'block' }}
        preserveAspectRatio="none"
      >
        <rect x="0" y="0" width={totalWidth} height={height} fill="#ffffff" />
        {bars.map((b, idx) => (
          <rect key={idx} x={b.x} y={0} width={b.w} height={height} fill="#0f172a" />
        ))}
      </svg>
      {showText && (
        <span style={{ fontSize: '0.72rem', fontFamily: 'monospace', letterSpacing: '0.12em', color: '#0f172a', marginTop: '2px' }}>
          {value}
        </span>
      )}
    </div>
  );
};

export default Code128Barcode;

