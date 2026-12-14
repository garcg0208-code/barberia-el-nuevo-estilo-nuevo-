import { useEffect, useRef, useState } from 'react';
import { Download, Scissors } from 'lucide-react';
import { toPng } from 'html-to-image';
import TarjetaSellos from './TarjetaSellos';
import { db, configuracionPorDefecto } from '../firebase';
import type { Cliente, Configuracion } from '../firebase';
import { doc, onSnapshot } from 'firebase/firestore';

export default function VistaTarjetaCliente({ id }: { id: string }) {
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [config, setConfig] = useState<Configuracion>(configuracionPorDefecto);
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'noExiste'>('cargando');
  const [descargando, setDescargando] = useState(false);
  const tarjetaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const u1 = onSnapshot(doc(db, 'clientes', id), (snap) => {
      if (snap.exists()) {
        setCliente({ id: snap.id, ...snap.data() } as Cliente);
        setEstado('listo');
      } else {
        setEstado('noExiste');
      }
    }, () => setEstado('noExiste'));
    const u2 = onSnapshot(doc(db, 'configuracion', 'principal'), (snap) => {
      if (snap.exists()) setConfig({ ...configuracionPorDefecto, ...snap.data() } as Configuracion);
    });
    return () => { u1(); u2(); };
  }, [id]);

  const descargar = async () => {
    const nodo = tarjetaRef.current;
    if (!nodo || descargando) return;
    setDescargando(true);
    try {
      const dataUrl = await toPng(nodo, { pixelRatio: 2, backgroundColor: '#faf5f0' });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = 'mi-tarjeta.png';
      a.click();
    } finally {
      setDescargando(false);
    }
  };

  if (estado === 'cargando') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-4 border-orange-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (estado === 'noExiste' || !cliente) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-8 text-center">
        <Scissors size={40} className="text-neutral-300 mb-3" />
        <p className="text-neutral-500 text-sm">Esta tarjeta no existe o el enlace cambió.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen safe-bottom">
      <header className="sticky top-0 z-30 bg-[#faf5f0]/95 backdrop-blur border-b border-neutral-200/70">
        <div className="max-w-md mx-auto px-4 py-3 flex items-center gap-2">
          <div className="w-9 h-9 shrink-0 rounded-xl bg-orange-500 flex items-center justify-center shadow-md shadow-orange-500/30">
            <Scissors className="text-white" size={18} />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="font-extrabold leading-tight truncate">{config.nombreNegocio}</h1>
            <p className="text-[10px] text-neutral-500">Tu tarjeta de fidelidad</p>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 anim-entrada">
        <p className="text-sm font-bold mb-3">Hola, {cliente.nombre}</p>
        <div ref={tarjetaRef}>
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

        <button
          onClick={descargar}
          disabled={descargando}
          className="mt-4 w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold py-3.5 rounded-xl shadow-md shadow-orange-500/25 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
        >
          <Download size={17} /> {descargando ? 'Generando…' : 'Descargar mi tarjeta'}
        </button>
        <p className="text-center text-[11px] text-neutral-400 mt-3 pb-4">
          Esta vista es solo para consulta. Para sumar sellos, pídeselo a tu barbero.
        </p>
      </main>
    </div>
  );
}
