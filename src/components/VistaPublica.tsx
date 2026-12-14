import { useEffect, useState } from 'react';
import { Scissors, CalendarDays, Clock, User, Send, ArrowLeft, CheckCircle2 } from 'lucide-react';
import type { Configuracion } from '../firebase';
import { crearReserva, horasOcupadas, fechaLocalISO } from '../firebase';

const servicios = ['Corte Clásico', 'Corte + Barba', 'Servicio VIP'];
const horas = [
  '09:00', '10:00', '11:00', '12:00', '13:00',
  '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00',
];

const hoyISO = () => fechaLocalISO();

export default function VistaPublica({
  config, volverAlPanel,
}: { config: Configuracion; volverAlPanel: () => void }) {
  const [servicio, setServicio] = useState(servicios[0]);
  const [fecha, setFecha] = useState(hoyISO());
  const [hora, setHora] = useState('');
  const [nombre, setNombre] = useState('');
  const [ocupadas, setOcupadas] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [confirmada, setConfirmada] = useState(false);

  useEffect(() => {
    let activo = true;
    horasOcupadas(fecha).then((h) => { if (activo) setOcupadas(h); }).catch(() => setOcupadas([]));
    return () => { activo = false; };
  }, [fecha]);

  const puedeEnviar = nombre.trim().length > 1 && hora !== '' && !enviando;

  const confirmar = async () => {
    if (!puedeEnviar) return;
    setEnviando(true);
    // La pestaña se abre en el mismo toque: si se abre después del await,
    // Safari/iPhone y algunos Android la bloquean como ventana emergente.
    const ventana = window.open('', '_blank');
    try {
      await crearReserva({ nombre: nombre.trim(), servicio, fecha, hora, creadoEn: Date.now() });
      const texto = `Hola, soy ${nombre.trim()}. Quiero reservar: ${servicio} el ${fecha} a las ${hora} en ${config.nombreNegocio}.`;
      const urlWa = `https://wa.me/${config.whatsapp}?text=${encodeURIComponent(texto)}`;
      if (ventana) ventana.location.href = urlWa;
      else window.location.href = urlWa;
      setConfirmada(true);
    } catch (e) {
      ventana?.close();
      console.error(e);
    } finally {
      setEnviando(false);
    }
  };

  if (confirmada) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-8 text-center anim-entrada">
        <CheckCircle2 size={64} className="text-green-500 mb-4" />
        <h1 className="text-xl font-extrabold mb-2">¡Reserva confirmada!</h1>
        <p className="text-sm text-neutral-500 mb-1">{servicio}</p>
        <p className="text-sm font-semibold text-orange-500 mb-6">{fecha} · {hora}</p>
        <p className="text-xs text-neutral-400 mb-8">Te redirigimos a WhatsApp para confirmar con el barbero.</p>
        <button
          onClick={() => { setConfirmada(false); setHora(''); setNombre(''); }}
          className="bg-orange-500 text-white font-bold px-8 py-3 rounded-xl active:scale-95 transition-transform"
        >Hacer otra reserva</button>
      </div>
    );
  }

  return (
    <div className="min-h-screen safe-bottom">
      <header className="sticky top-0 z-30 bg-[#faf5f0]/95 backdrop-blur border-b border-neutral-200/70">
        <div className="max-w-md mx-auto px-4 py-3 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-orange-500 flex items-center justify-center shadow-md shadow-orange-500/30">
            <Scissors className="text-white" size={18} />
          </div>
          <div className="flex-1">
            <h1 className="font-extrabold leading-tight">{config.nombreNegocio}</h1>
            <p className="text-[10px] text-neutral-500">Reserva tu cita online</p>
          </div>
          <button
            onClick={volverAlPanel}
            className="text-neutral-400 hover:text-orange-500 p-2 transition-colors"
            title="Panel del barbero"
          ><ArrowLeft size={18} /></button>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-5 space-y-5 anim-entrada">
        <section>
          <p className="text-xs font-bold text-neutral-500 mb-2 flex items-center gap-1.5"><Scissors size={13} /> ELIGE TU SERVICIO</p>
          <div className="grid gap-2">
            {servicios.map((s) => (
              <button
                key={s}
                onClick={() => setServicio(s)}
                className={`text-left px-4 py-3.5 rounded-2xl border-2 font-semibold text-sm transition-all active:scale-[0.98] ${
                  servicio === s ? 'border-orange-500 bg-orange-50 text-orange-600 shadow-sm' : 'border-neutral-200 bg-white text-neutral-600'
                }`}
              >{s}</button>
            ))}
          </div>
        </section>

        <section>
          <p className="text-xs font-bold text-neutral-500 mb-2 flex items-center gap-1.5"><CalendarDays size={13} /> FECHA</p>
          <input
            type="date"
            min={hoyISO()}
            value={fecha}
            onChange={(e) => { setFecha(e.target.value); setHora(''); }}
            className="w-full bg-white border-2 border-neutral-200 rounded-2xl px-4 py-3 text-sm font-semibold outline-none focus:border-orange-400"
          />
        </section>

        <section>
          <p className="text-xs font-bold text-neutral-500 mb-2 flex items-center gap-1.5"><Clock size={13} /> HORA DISPONIBLE</p>
          <div className="grid grid-cols-4 gap-2">
            {horas.map((h) => {
              const ocupada = ocupadas.includes(h);
              const elegida = hora === h;
              return (
                <button
                  key={h}
                  disabled={ocupada}
                  onClick={() => setHora(h)}
                  className={`py-2.5 rounded-xl text-xs font-bold border-2 transition-all ${
                    ocupada ? 'border-neutral-100 bg-neutral-100 text-neutral-300 line-through'
                    : elegida ? 'border-orange-500 bg-orange-500 text-white shadow-md shadow-orange-500/30'
                    : 'border-neutral-200 bg-white text-neutral-600 active:scale-95'
                  }`}
                >{h}</button>
              );
            })}
          </div>
        </section>

        <section>
          <p className="text-xs font-bold text-neutral-500 mb-2 flex items-center gap-1.5"><User size={13} /> TU NOMBRE</p>
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Escribe tu nombre"
            className="w-full bg-white border-2 border-neutral-200 rounded-2xl px-4 py-3 text-sm outline-none focus:border-orange-400"
          />
        </section>

        <button
          onClick={confirmar}
          disabled={!puedeEnviar}
          className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-40 text-white font-extrabold py-4 rounded-2xl shadow-lg shadow-orange-500/25 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
        >
          <Send size={17} /> {enviando ? 'Confirmando…' : 'Confirmar reserva'}
        </button>
        <p className="text-center text-[11px] text-neutral-400 pb-4">
          Al confirmar se abrirá WhatsApp con los datos de tu cita listos para enviar.
        </p>
      </main>
    </div>
  );
}
