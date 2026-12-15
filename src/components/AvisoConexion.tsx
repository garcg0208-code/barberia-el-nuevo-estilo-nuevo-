import { useEffect, useState } from 'react';
import { CloudOff, RefreshCw } from 'lucide-react';

// Aviso discreto: sin internet los cambios se guardan en el dispositivo
// y Firestore los sincroniza solo cuando vuelve la conexión.
export default function AvisoConexion() {
  const [enLinea, setEnLinea] = useState(() => navigator.onLine);
  const [reconectado, setReconectado] = useState(false);

  useEffect(() => {
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    const alPerder = () => {
      clearTimeout(temporizador);
      setEnLinea(false);
      setReconectado(false);
    };
    const alVolver = () => {
      setEnLinea(true);
      setReconectado(true);
      clearTimeout(temporizador);
      temporizador = setTimeout(() => setReconectado(false), 3000);
    };
    window.addEventListener('offline', alPerder);
    window.addEventListener('online', alVolver);
    return () => {
      window.removeEventListener('offline', alPerder);
      window.removeEventListener('online', alVolver);
      clearTimeout(temporizador);
    };
  }, []);

  if (enLinea && !reconectado) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-16 z-[60] flex justify-center px-3 pointer-events-none"
    >
      <div
        className={`anim-entrada w-full max-w-sm flex items-start gap-2 rounded-2xl px-3 py-2 text-[11px] leading-snug font-medium shadow-lg ${
          enLinea ? 'bg-green-600 text-white' : 'bg-neutral-900/90 text-white backdrop-blur'
        }`}
      >
        {enLinea ? (
          <>
            <RefreshCw size={14} className="shrink-0 mt-px" />
            <span>Conexión restablecida. Sincronizando tus cambios…</span>
          </>
        ) : (
          <>
            <CloudOff size={14} className="shrink-0 mt-px text-orange-400" />
            <span>
              <strong className="font-bold">Sin conexión.</strong> Tus cambios se guardan en este
              dispositivo y se sincronizarán solos al volver el internet.
            </span>
          </>
        )}
      </div>
    </div>
  );
}
