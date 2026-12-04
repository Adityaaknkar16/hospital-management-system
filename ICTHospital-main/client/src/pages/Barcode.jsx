import React, { useState } from 'react';
import Code128Barcode from '../components/Code128Barcode';
import { Barcode as BarcodeIcon, Printer } from 'lucide-react';

const Barcode = () => {
  const [startCode, setStartCode] = useState('1000000001');
  const [countPerCol, setCountPerCol] = useState(14);
  const [labels, setLabels] = useState([]);
  const [error, setError] = useState('');

  const handleGenerate = (e) => {
    e.preventDefault();
    setError('');
    if (!/^\d{10}$/.test(startCode.trim())) {
      setError('Enter an exact 10-digit numeric starting code.');
      return;
    }

    let num = BigInt(startCode.trim());
    const generated = [];
    const total = Math.max(3, Math.min(60, Number(countPerCol) * 3));
    for (let i = 0; i < total; i += 1) {
      generated.push(String(num).padStart(10, '0'));
      num += 1n;
    }
    setLabels(generated);
  };

  return (
    <div>
      <div className="page-header no-print">
        <div>
          <h1 className="page-title">Code-128 Barcode Label Sheet</h1>
          <p className="page-subtitle">Generate sequential Code-128 labels for patient folders, lab vials, and pharmacy stock</p>
        </div>
        {labels.length > 0 && (
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
            <Printer size={16} /> Print Sheet
          </button>
        )}
      </div>

      <div className="card no-print">
        <form onSubmit={handleGenerate} style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div>
            <label className="form-label" htmlFor="bc-code">Starting 10-digit Code *</label>
            <input
              id="bc-code"
              type="text"
              inputMode="numeric"
              maxLength={10}
              className="form-control"
              style={{ width: '200px' }}
              value={startCode}
              onChange={(e) => setStartCode(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="form-label" htmlFor="bc-rows">Rows (× 3 columns)</label>
            <input
              id="bc-rows"
              type="number"
              min="1"
              max="20"
              className="form-control"
              style={{ width: '130px' }}
              value={countPerCol}
              onChange={(e) => setCountPerCol(Number(e.target.value))}
            />
          </div>
          <button type="submit" className="btn btn-primary">
            <BarcodeIcon size={16} /> Generate Barcodes
          </button>
        </form>
        {error && <p role="alert" style={{ color: '#dc2626', marginTop: '0.6rem', fontSize: '0.85rem' }}>{error}</p>}
      </div>

      {labels.length > 0 && (
        <div className="card print-area">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
            {labels.map((code) => (
              <div key={code} style={{ border: '1px dashed #cbd5e1', borderRadius: '6px', padding: '0.65rem', textAlign: 'center' }}>
                <Code128Barcode value={code} height={42} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default Barcode;

