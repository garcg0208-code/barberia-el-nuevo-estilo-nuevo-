import { useMemo, useState } from 'react';
import { X, Share2, Gift, Trash2, QrCode, Download } from 'lucide-react';
import QRCode from 'qrcode';
import { toPng } from 'html-to-image';
import TarjetaSellos from './TarjetaSellos';
import { type Cliente, type Configuracion, borrarCliente } from '../firebase';

type Props = {
  cliente: Cliente;
  config: Configuracion;
  onCerrar: () => void;
  darSello: (c: Cliente) => Promise<void>;
  canjear: (c: Cliente) => Promise<void>;
  DarSelloBtn?: (p: { onClick: () => void; disabled: boolean }) => JSX.Element;
};

export default function TarjetaFidelidad({
  cliente, config, onCerrar, darSello, canjear,
}: Props) {
  const [cargando, setCargando] = useState(false);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  const [qr, setQr] = useState('');
  const [descargando, setDescargando] = useState(false);
  const tarjetaRef = useMemo(() => ({ current: null as HTMLDivElement | null }), []);
  const completo = cliente.sellos >= config.metaSellos;

  const enlaceCliente = `${window.location.origin}/tarjeta/${cliente.id}`;

  const mostrarQr = async () => {
    if (qr) { setQr(''); return; }
    const url = await QRCode.toDataURL(enlaceCliente, { width: 240, margin: 1, color: { dark: '#171717', light: '#ffffff' } });
    setQr(url);
  };

  const descargar = async () => {
    const nodo = tarjetaRef.current;
    if (!nodo || descargando) return;
    setDescargando(true);
    try {
      const dataUrl = await toPng(nodo, { pixelRatio: 2, backgroundColor: '#faf5f0' });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `tarjeta-${cliente.nombre}-${cliente.apellido}.png`;
      a.click();
    } finally {
      setDescargando(false);
    }
  };

  const manejarSello = async () => {
    if (cargando) return;
    setCargando(true);
    await darSello(cliente);
    setCargando(false);
  };

  const manejarCanje = async () => {
    if (cargando) return;
    setCargando(true);
    await canjear(cliente);
    setCargando(false);
  };

  const compartirWhatsApp = () => {
    const faltan = Math.max(config.metaSellos - cliente.sellos, 0);
    const texto = completo
      ? `${cliente.nombre}, ya completaste tus ${config.metaSellos} sellos en ${config.nombreNegocio}. ¡Ven por tu ${config.recompensa.toLowerCase()}!`
      : `${cliente.nombre} lleva ${cliente.sellos} de ${config.metaSellos} sellos en ${config.nombreNegocio}. Le faltan ${faltan} para su ${config.recompensa.toLowerCase()}.`;
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center sm:items-center" onClick={onCerrar}>
      <div
        className="anim-hoja w-full max-w-md bg-[#faf5f0] rounded-t-3xl sm:rounded-3xl p-5 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-lg font-extrabold leading-tight">
              {cliente.nombre} {cliente.apellido}
            </h2>
            <p className="text-xs text-neutral-500">{cliente.direccion}</p>
          </div>
          <button onClick={onCerrar} className="p-2 rounded-full hover:bg-neutral-200 transition-colors">
            <X size={20} />
          </button>
        </div>

        <div ref={(el) => { if (el) tarjetaRef.current = el; }} className="mb-4">
          <TarjetaSellos
            nombreNegocio={config.nombreNegocio}
            recompensa={config.recompensa}
            premioIntermedio={config.premioIntermedio}
            selloPremioIntermedio={config.selloPremioIntermedio}
            metaSellos={config.metaSellos}
            iconoSello={config.iconoSello}
            colorSello={config.colorSello}
            sellos={cliente.sellos}
            premios={cliente.premios}
          />
        </div>

        {qr ? (
          <div className="bg-white border border-neutral-200 rounded-2xl p-4 mb-4 flex flex-col items-center gap-2">
            <img src={qr} alt="QR de la tarjeta del cliente" className="w-40 h-40" />
            <p className="text-[10px] text-neutral-500 text-center break-all">{enlaceCliente}</p>
            <p className="text-[10px] text-neutral-400 text-center">El cliente escanea y ve solo su tarjeta, sin botones para editar.</p>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-2 mb-2">
          <button
            onClick={mostrarQr}
            className="flex items-center justify-center gap-2 border-2 border-neutral-900 hover:bg-neutral-100 active:scale-[0.98] font-semibold py-3 rounded-xl transition-all text-sm col-span-2"
          >
            <QrCode size={16} /> {qr ? 'Ocultar QR' : 'Ver QR para el cliente'}
          </button>
          <button
            onClick={descargar}
            disabled={descargando}
            className="flex items-center justify-center gap-2 bg-neutral-900 hover:bg-neutral-800 active:scale-[0.98] disabled:opacity-40 text-white font-semibold py-3 rounded-xl transition-all text-sm"
          >
            <Download size={16} /> {descargando ? 'Generando…' : 'Descargar imagen'}
          </button>
          <button
            onClick={compartirWhatsApp}
            className="flex items-center justify-center gap-2 border-2 border-neutral-900 hover:bg-neutral-100 active:scale-[0.98] font-semibold py-3 rounded-xl transition-all text-sm"
          >
            <Share2 size={16} /> WhatsApp
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 mb-2">
          <button
            onClick={manejarSello}
            disabled={cargando}
            className="col-span-2 bg-orange-500 hover:bg-orange-600 active:scale-[0.98] disabled:opacity-60 text-white font-bold py-3.5 rounded-xl transition-all"
          >
            Dar sello
          </button>
          <button
            onClick={manejarCanje}
            disabled={!completo || cargando}
            className="bg-neutral-900 hover:bg-neutral-800 active:scale-[0.98] disabled:opacity-30 text-white font-semibold py-3 rounded-xl transition-all text-sm"
          >
            Canjear premio ahora
          </button>
        </div>

        <div className="flex items-center justify-between mt-3 pt-3 border-t border-neutral-200">
          {confirmarBorrar ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-neutral-500">¿Eliminar cliente?</span>
              <button
                onClick={async () => { await borrarCliente(cliente.id); onCerrar(); }}
                className="px-2 py-1 rounded-md bg-red-500 text-white font-semibold"
              >Sí, eliminar</button>
              <button onClick={() => setConfirmarBorrar(false)} className="px-2 py-1 rounded-md bg-neutral-200">No</button>
            </div>
          ) : (
            <button onClick={() => setConfirmarBorrar(true)} className="p-2 text-neutral-400 hover:text-red-500 transition-colors">
              <Trash2 size={16} />
            </button>
          )}
          <div className="flex items-center gap-1 text-xs text-neutral-400">
            <Gift size={12} />
            <span>{cliente.sellos} sellos · {cliente.premios} premios</span>
          </div>
        </div>
      </div>
    </div>
  );
}
