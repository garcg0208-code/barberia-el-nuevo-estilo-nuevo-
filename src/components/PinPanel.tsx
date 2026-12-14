import { useState } from 'react';
import { Delete, Lock } from 'lucide-react';

export default function PinPanel({
  pinCorrecto, onAcceso,
}: { pinCorrecto: string; onAcceso: () => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  const presionar = (d: string) => {
    if (pin.length >= 4) return;
    const nuevo = pin + d;
    setPin(nuevo);
    if (nuevo.length === 4) {
      if (nuevo === pinCorrecto) {
        onAcceso();
      } else {
        setError(true);
        setTimeout(() => { setPin(''); setError(false); }, 600);
      }
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-8 anim-entrada">
      <div className="w-full max-w-xs text-center">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-orange-500 flex items-center justify-center mb-6 shadow-lg shadow-orange-500/30">
          <Lock className="text-white" size={28} />
        </div>
        <h1 className="text-xl font-extrabold mb-1">Panel del barbero</h1>
        <p className="text-sm text-neutral-500 mb-8">Ingresa tu PIN de 4 dígitos</p>

        <div className={`flex justify-center gap-3 mb-2 ${error ? 'anim-entrada' : ''}`}>
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center text-2xl font-extrabold transition-colors ${
                error ? 'border-red-400 bg-red-50 text-red-500' : pin[i] ? 'border-orange-500 bg-orange-50' : 'border-neutral-300'
              }`}
            >
              {pin[i] ? '•' : ''}
            </div>
          ))}
        </div>
        <p className="text-xs text-red-500 h-5 mb-4">{error ? 'PIN incorrecto, intenta otra vez' : ''}</p>

        <div className="grid grid-cols-3 gap-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
            <button
              key={n}
              onClick={() => presionar(n)}
              className="h-16 rounded-2xl bg-white border border-neutral-200 shadow-sm text-xl font-bold active:bg-orange-100 active:scale-95 transition-all"
            >{n}</button>
          ))}
          <div />
          <button
            onClick={() => presionar('0')}
            className="h-16 rounded-2xl bg-white border border-neutral-200 shadow-sm text-xl font-bold active:bg-orange-100 active:scale-95 transition-all"
          >0</button>
          <button
            onClick={() => setPin(pin.slice(0, -1))}
            className="h-16 rounded-2xl bg-white border border-neutral-200 shadow-sm flex items-center justify-center active:scale-95 transition-all"
          ><Delete size={22} /></button>
        </div>
      </div>
    </div>
  );
}
