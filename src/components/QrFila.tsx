import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode, Copy, Check, Download, Share2, X } from 'lucide-react';

// Link y QR de la fila pública (/fila) para que los clientes se anoten solos.

const enlaceFila = () => `${window.location.origin}/fila`;

// Botón de acceso rápido + hoja con el QR. `variante` cambia solo el aspecto del botón.
export default function QrFila({ nombreNegocio, variante = 'tarjeta' }: { nombreNegocio: string; variante?: 'tarjeta' | 'enlace' }) {
  const [abierto, setAbierto] = useState(false);

  return (
    <>
      {variante === 'tarjeta' ? (
        <button
          onClick={() => setAbierto(true)}
          className="w-full flex items-center gap-3 bg-white border border-neutral-200 rounded-2xl px-4 py-3 text-left active:scale-[0.99] transition-transform"
        >
          <span className="w-9 h-9 shrink-0 rounded-xl bg-orange-50 text-orange-500 flex items-center justify-center"><QrCode size={18} /></span>
          <span className="flex-1 min-w-0">
            <span className="block text-sm font-bold">Fila por QR</span>
            <span className="block text-[11px] text-neutral-500 truncate">Los clientes se anotan solos · {enlaceFila().replace(/^https?:\/\//, '')}</span>
          </span>
        </button>
      ) : (
        <button
          onClick={() => setAbierto(true)}
          className="flex items-center justify-center gap-1.5 bg-neutral-900 text-white text-xs font-bold px-3 py-2.5 rounded-xl active:scale-95 transition-transform"
        ><QrCode size={15} /> Ver QR</button>
      )}
      {abierto && <HojaQr nombreNegocio={nombreNegocio} cerrar={() => setAbierto(false)} />}
    </>
  );
}

function HojaQr({ nombreNegocio, cerrar }: { nombreNegocio: string; cerrar: () => void }) {
  const enlace = enlaceFila();
  const [qr, setQr] = useState('');
  const [copiado, setCopiado] = useState(false);
  const puedeCompartir = typeof navigator.share === 'function';

  useEffect(() => {
    QRCode.toDataURL(enlace, { width: 480, margin: 1, color: { dark: '#171717', light: '#ffffff' } })
      .then(setQr)
      .catch((e) => console.error('No se pudo generar el QR', e));
  }, [enlace]);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(enlace);
    } catch {
      window.prompt('Copia el link de la fila:', enlace);
      return;
    }
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };

  const compartir = () => {
    navigator.share({ title: nombreNegocio, text: `Toma tu turno en ${nombreNegocio}:`, url: enlace }).catch(() => {});
  };

  // Cartel PNG listo para imprimir y pegar en el local.
  const descargar = async () => {
    if (!qr) return;
    const img = new Image();
    img.src = qr;
    await img.decode();
    const W = 1080, H = 1440;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    if (!g) return;
    g.fillStyle = '#faf5f0'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f97316'; g.fillRect(0, 0, W, 24);
    g.textAlign = 'center';
    g.fillStyle = '#171717';
    g.font = '800 64px system-ui, -apple-system, Segoe UI, sans-serif';
    g.fillText(nombreNegocio, W / 2, 170, W - 120);
    g.fillStyle = '#f97316';
    g.font = '800 92px system-ui, -apple-system, Segoe UI, sans-serif';
    g.fillText('Toma tu turno', W / 2, 300);
    g.fillStyle = '#525252';
    g.font = '500 40px system-ui, -apple-system, Segoe UI, sans-serif';
    g.fillText('Escanea con la cámara y anótate en la fila', W / 2, 375, W - 120);
    const lado = 720, x = (W - lado) / 2, y = 440;
    g.fillStyle = '#ffffff';
    g.beginPath();
    if (typeof g.roundRect === 'function') g.roundRect(x - 40, y - 40, lado + 80, lado + 80, 48);
    else g.rect(x - 40, y - 40, lado + 80, lado + 80);
    g.fill();
    g.drawImage(img, x, y, lado, lado);
    g.fillStyle = '#171717';
    g.font = '700 40px system-ui, -apple-system, Segoe UI, sans-serif';
    g.fillText(enlace.replace(/^https?:\/\//, ''), W / 2, y + lado + 140, W - 120);
    g.fillStyle = '#a3a3a3';
    g.font = '500 32px system-ui, -apple-system, Segoe UI, sans-serif';
    g.fillText('Verás en vivo cuántos van antes de ti', W / 2, y + lado + 200, W - 120);
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = 'qr-fila.png';
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center" onClick={cerrar}>
      <div className="anim-hoja w-full max-w-md bg-[#faf5f0] rounded-t-3xl sm:rounded-3xl p-5 max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            <h3 className="font-extrabold text-lg leading-tight">Fila por QR</h3>
            <p className="text-xs text-neutral-500">Pégalo en el local o mándalo: el cliente se anota solo en la fila de hoy.</p>
          </div>
          <button onClick={cerrar} className="p-2 -m-1 rounded-full text-neutral-400 hover:bg-neutral-200 transition-colors" aria-label="Cerrar"><X size={18} /></button>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200 p-4 flex justify-center">
          {qr
            ? <img src={qr} alt="Código QR de la fila" className="w-56 h-56" />
            : <div className="w-56 h-56 rounded-xl bg-neutral-100 animate-pulse" />}
        </div>

        <div className="mt-3 flex items-center gap-2 bg-white border border-neutral-200 rounded-xl pl-3 pr-1 py-1">
          <p className="flex-1 min-w-0 text-xs font-semibold text-neutral-600 truncate">{enlace}</p>
          <button
            onClick={copiar}
            className="shrink-0 flex items-center gap-1 text-xs font-bold text-orange-500 px-2.5 py-2 rounded-lg active:scale-95 transition-transform"
          >{copiado ? <><Check size={14} className="text-green-500" /> ¡Copiado!</> : <><Copy size={14} /> Copiar</>}</button>
        </div>

        <div className={`mt-3 grid gap-2 ${puedeCompartir ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <button
            onClick={descargar}
            disabled={!qr}
            className="flex items-center justify-center gap-1.5 bg-orange-500 text-white font-bold text-sm py-3 rounded-xl disabled:opacity-50 active:scale-95 transition-transform"
          ><Download size={16} /> Descargar cartel</button>
          {puedeCompartir && (
            <button
              onClick={compartir}
              className="flex items-center justify-center gap-1.5 border-2 border-neutral-200 bg-white font-bold text-sm py-3 rounded-xl active:scale-95 transition-transform"
            ><Share2 size={16} /> Compartir</button>
          )}
        </div>
      </div>
    </div>
  );
}
