import { useState } from 'react';
import { KeyRound, ExternalLink, Link2, Check, Copy, Eye } from 'lucide-react';
import type { Configuracion } from '../firebase';
import { guardarConfiguracion } from '../firebase';
import { MOSTRAR_RESERVAS } from '../opciones';
import QrFila from './QrFila';

type Props = {
  config: Configuracion;
  setConfig: (c: Configuracion) => void;
};

export default function Ajustes({ config, setConfig }: Props) {
  const [pinActual, setPinActual] = useState('');
  const [pinNuevo, setPinNuevo] = useState('');
  const [msgPin, setMsgPin] = useState('');
  const [copiado, setCopiado] = useState(false);

  const cambiarPin = async () => {
    if (pinActual !== config.pinBarbero) {
      setMsgPin('El PIN actual no es correcto');
      return;
    }
    if (!/^\d{4}$/.test(pinNuevo)) {
      setMsgPin('El nuevo PIN debe tener 4 dígitos');
      return;
    }
    await guardarConfiguracion({ pinBarbero: pinNuevo });
    setConfig({ ...config, pinBarbero: pinNuevo });
    setMsgPin('PIN actualizado');
    setPinActual('');
    setPinNuevo('');
    setTimeout(() => setMsgPin(''), 2500);
  };

  const toggleTamborutas = async () => {
    const nuevo = !config.showTamborutasLink;
    await guardarConfiguracion({ showTamborutasLink: nuevo });
    setConfig({ ...config, showTamborutasLink: nuevo });
  };

  const urlReservas = typeof window !== 'undefined' ? `${window.location.origin}/reservar` : '/reservar';

  const copiarLink = async () => {
    try { await navigator.clipboard.writeText(urlReservas); } catch { /* sin permiso */ }
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1800);
  };

  return (
    <section className="space-y-4">
      <QrFila nombreNegocio={config.nombreNegocio} />
      <div className="bg-white border border-neutral-200 rounded-2xl p-4">
        <p className="text-sm font-bold mb-1 flex items-center gap-1.5">
          <KeyRound size={15} className="text-orange-500" /> Cambiar PIN del panel
        </p>
        <p className="text-[11px] text-neutral-500 mb-3">Escribe tu PIN actual y luego el nuevo</p>
        <input
          value={pinActual}
          onChange={(e) => setPinActual(e.target.value.replace(/\D/g, '').slice(0, 4))}
          placeholder="PIN actual"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          className="w-full min-w-0 border border-neutral-200 rounded-xl px-3 py-2.5 text-sm mb-2 outline-none focus:border-orange-400"
        />
        <input
          value={pinNuevo}
          onChange={(e) => setPinNuevo(e.target.value.replace(/\D/g, '').slice(0, 4))}
          placeholder="Nuevo PIN (4 dígitos)"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          className="w-full min-w-0 border border-neutral-200 rounded-xl px-3 py-2.5 text-sm mb-2 outline-none focus:border-orange-400"
        />
        <button
          onClick={cambiarPin}
          disabled={pinActual.length !== 4 || pinNuevo.length !== 4}
          className="w-full bg-neutral-900 text-white font-semibold py-2.5 rounded-xl disabled:opacity-40 active:scale-[0.98] transition-transform"
        >Guardar nuevo PIN</button>
        {msgPin && <p className="text-xs mt-2 text-orange-600 font-semibold">{msgPin}</p>}
      </div>

      <div className="bg-white border border-neutral-200 rounded-2xl p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-bold">Botón TAMBORUTAS</p>
            <p className="text-[11px] text-neutral-500">Muéstralo o escóndalo arriba a la derecha</p>
          </div>
          <button
            onClick={toggleTamborutas}
            aria-label="Mostrar u ocultar botón TAMBORUTAS"
            className={`shrink-0 w-12 h-7 rounded-full p-1 transition-colors ${
              config.showTamborutasLink ? 'bg-orange-500' : 'bg-neutral-300'
            }`}
          >
            <div className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
              config.showTamborutasLink ? 'translate-x-5' : ''
            }`} />
          </button>
        </div>
        <a
          href="https://tamborutas.vercel.app"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-orange-500"
        >Abrir TAMBORUTAS <ExternalLink size={12} /></a>
      </div>

      {MOSTRAR_RESERVAS && (
      <div className="bg-white border border-neutral-200 rounded-2xl p-4">
        <p className="text-sm font-bold mb-1 flex items-center gap-1.5">
          <Link2 size={15} className="text-orange-500" /> Enlace público de reservas
        </p>
        <p className="text-[11px] text-neutral-500 mb-3 break-all">Compárte este link con tus clientes: {urlReservas}</p>
        <div className="flex gap-2">
          <button
            onClick={() => { window.location.pathname = '/reservar'; }}
            className="flex-1 flex items-center justify-center gap-1.5 border-2 border-neutral-900 font-semibold py-2.5 rounded-xl text-sm active:scale-[0.98] transition-transform"
          ><Eye size={15} /> Abrir</button>
          <button
            onClick={copiarLink}
            className="flex-1 flex items-center justify-center gap-1.5 bg-orange-500 text-white font-semibold py-2.5 rounded-xl text-sm active:scale-[0.98] transition-transform"
          >{copiado ? <><Check size={15} /> ¡Copiado!</> : <><Copy size={15} /> Copiar</>}</button>
        </div>
      </div>
      )}
    </section>
  );
}
