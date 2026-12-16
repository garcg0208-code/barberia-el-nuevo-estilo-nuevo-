import { useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, Bell, CheckCircle2, SkipForward, RotateCcw, UserPlus, MonitorPlay, X, Megaphone } from 'lucide-react';
import type { Cliente, Turno } from '../firebase';
import { colTurnos, crearTurno, actualizarTurno, borrarTurno, borrarContadorTurnos, fechaLocalISO } from '../firebase';
import QrFila from './QrFila';
import SelloRapido, { type PendienteSello } from './SelloRapido';
import { onSnapshot, query, where } from 'firebase/firestore';

const hoyISO = () => fechaLocalISO();

type Props = { nombreNegocio: string; clientes: Cliente[]; metaSellos: number };

export default function PestanaTurnos({ nombreNegocio, clientes, metaSellos }: Props) {
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [nombre, setNombre] = useState('');
  const [pantalla, setPantalla] = useState(false);
  const [confirmarReinicio, setConfirmarReinicio] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const temporizadorReinicio = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Turnos atendidos esperando «Dar sello» u «Omitir» (no frenan la fila).
  const [pendientesSello, setPendientesSello] = useState<PendienteSello[]>([]);

  useEffect(() => {
    const fecha = hoyISO();
    const u = onSnapshot(query(colTurnos, where('fecha', '==', fecha)), (snap) => {
      const lista = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Turno))
        .sort((a, b) => a.creadoEn - b.creadoEn);
      setTurnos(lista);
    });
    return () => u();
  }, []);

  const actual = turnos.find((t) => t.estado === 'atendiendo');
  const enEspera = turnos.filter((t) => t.estado === 'espera');
  const siguientes = enEspera.slice(0, 3);

  const quitarPendiente = (turnoId: string) =>
    setPendientesSello((lista) => lista.filter((p) => p.turnoId !== turnoId));

  const llamarSiguiente = async () => {
    if (actual) {
      const atendido = actual;
      setPendientesSello((lista) =>
        lista.some((p) => p.turnoId === atendido.id)
          ? lista
          : [...lista, { turnoId: atendido.id, codigo: atendido.codigo, nombre: atendido.nombre }]);
      await actualizarTurno(actual.id, { estado: 'atendido' });
    }
    const proximo = enEspera[0];
    if (proximo) {
      await actualizarTurno(proximo.id, { estado: 'atendiendo' });
    }
  };

  const saltarActual = async () => {
    if (!actual) return;
    await actualizarTurno(actual.id, { estado: 'saltado' });
    const proximo = enEspera[0];
    if (proximo) {
      await actualizarTurno(proximo.id, { estado: 'atendiendo' });
    }
  };

  // El cliente actual no está: pasa al final de "En espera" con el mismo código
  // (la fila se ordena por creadoEn) y se llama al siguiente.
  const moverAlFinal = async () => {
    if (!actual || ocupado) return;
    setOcupado(true);
    try {
      const proximo = enEspera[0];
      await actualizarTurno(actual.id, { estado: 'espera', creadoEn: Date.now() });
      if (proximo) {
        await actualizarTurno(proximo.id, { estado: 'atendiendo' });
      }
    } finally {
      setOcupado(false);
    }
  };

  const volverALaFila = async (t: Turno) => {
    await actualizarTurno(t.id, { estado: 'espera' });
  };

  const agregarManual = async () => {
    await crearTurno(nombre, hoyISO());
    setNombre('');
  };

  // Borra todos los turnos de hoy (también "Atendidos hoy"); la numeración vuelve a T-01.
  // Pide un segundo toque para confirmar porque no se puede deshacer.
  const reiniciarDia = async () => {
    if (ocupado) return;
    if (!confirmarReinicio) {
      setConfirmarReinicio(true);
      temporizadorReinicio.current = setTimeout(() => setConfirmarReinicio(false), 3000);
      return;
    }
    if (temporizadorReinicio.current) clearTimeout(temporizadorReinicio.current);
    setConfirmarReinicio(false);
    setOcupado(true);
    try {
      await Promise.all([...turnos.map((t) => borrarTurno(t.id)), borrarContadorTurnos(hoyISO())]);
    } finally {
      setOcupado(false);
    }
  };

  if (pantalla) {
    return (
      <div className="min-h-screen bg-neutral-950 text-white flex flex-col">
        <div className="flex items-center justify-between px-4 py-3">
          <p className="text-xs font-bold tracking-widest text-neutral-400">TURNOS · {turnos[0] && ''}HOY</p>
          <button onClick={() => setPantalla(false)} className="p-2 rounded-full bg-neutral-800 hover:bg-neutral-700 transition-colors">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
          {actual ? (
            <>
              <p className="text-xs font-bold tracking-[0.3em] text-orange-400 mb-2">ATENDIENDO</p>
              <p className="text-7xl font-extrabold tracking-tight mb-3">{actual.codigo}</p>
              <p className="text-2xl font-bold text-neutral-200">{actual.nombre}</p>
            </>
          ) : (
            <>
              <Megaphone size={40} className="text-neutral-700 mb-4" />
              <p className="text-xl font-bold text-neutral-400">Sin turno en atención</p>
            </>
          )}
        </div>

        <div className="px-6 pb-10">
          <p className="text-xs font-bold tracking-widest text-neutral-500 mb-3 text-center">SIGUIENTES</p>
          <div className="flex justify-center gap-3">
            {siguientes.map((t) => (
              <div key={t.id} className="bg-neutral-900 border border-neutral-800 rounded-2xl px-5 py-3 text-center">
                <p className="text-xl font-extrabold text-orange-400">{t.codigo}</p>
                <p className="text-[11px] text-neutral-400 max-w-20 truncate">{t.nombre}</p>
              </div>
            ))}
            {siguientes.length === 0 && (
              <p className="text-sm text-neutral-600">Nadie en espera</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div className="bg-neutral-950 text-white rounded-3xl p-6 text-center shadow-lg">
        <p className="text-[10px] font-bold tracking-[0.3em] text-orange-400 mb-2">ATENDIENDO AHORA</p>
        {actual ? (
          <>
            <p className="text-5xl font-extrabold tracking-tight mb-1">{actual.codigo}</p>
            <p className="text-lg font-bold text-neutral-200">{actual.nombre}</p>
          </>
        ) : (
          <p className="text-lg font-bold text-neutral-500 py-3">Nadie en atención</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={llamarSiguiente}
          disabled={!actual && enEspera.length === 0}
          className="flex flex-col items-center gap-1.5 bg-orange-500 text-white rounded-2xl py-4 text-xs font-bold shadow-md shadow-orange-500/25 disabled:opacity-40 active:scale-95 transition-transform"
        >{actual && enEspera.length === 0
          ? <><CheckCircle2 size={20} /> Terminar turno</>
          : <><Bell size={20} /> Llamar siguiente</>}</button>
        <button
          onClick={saltarActual}
          disabled={!actual}
          className="flex flex-col items-center gap-1.5 bg-white border border-neutral-200 rounded-2xl py-4 text-xs font-semibold disabled:opacity-40 active:scale-95 transition-transform"
        ><SkipForward size={20} className="text-orange-500" /> Saltar</button>
        <button
          onClick={moverAlFinal}
          disabled={!actual || ocupado}
          className="flex flex-col items-center gap-1.5 bg-white border border-neutral-200 rounded-2xl py-4 text-xs font-semibold text-center px-1 disabled:opacity-40 active:scale-95 transition-transform"
        ><ArrowDownToLine size={20} className="text-orange-500" /> No está · mover al final</button>
        <button
          onClick={reiniciarDia}
          disabled={turnos.length === 0 || ocupado}
          className={`flex flex-col items-center gap-1.5 border rounded-2xl py-4 text-xs font-semibold text-center px-1 disabled:opacity-40 active:scale-95 transition-all ${
            confirmarReinicio ? 'bg-red-500 border-red-500 text-white' : 'bg-white border-neutral-200'
          }`}
        ><RotateCcw size={20} className={confirmarReinicio ? 'text-white' : 'text-neutral-500'} /> {confirmarReinicio ? '¿Borrar todo? Toca otra vez' : 'Reiniciar día'}</button>
      </div>

      <SelloRapido pendientes={pendientesSello} quitar={quitarPendiente} clientes={clientes} metaSellos={metaSellos} />

      <div className="flex gap-2">
        <input
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && nombre.trim()) agregarManual(); }}
          placeholder="Nombre para turno manual"
          className="flex-1 min-w-0 bg-white border border-neutral-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-orange-400"
        />
        <button
          onClick={agregarManual}
          disabled={!nombre.trim()}
          className="shrink-0 w-11 h-11 rounded-xl bg-neutral-900 text-white flex items-center justify-center disabled:opacity-40 active:scale-95 transition-transform"
        ><UserPlus size={20} /></button>
      </div>

      <QrFila nombreNegocio={nombreNegocio} />

      <div className="bg-white border border-neutral-200 rounded-2xl overflow-hidden">
        <div className="px-4 pt-3 pb-2 flex items-center justify-between">
          <p className="text-xs font-bold text-neutral-500">En espera ({enEspera.length})</p>
          <button
            onClick={() => setPantalla(true)}
            className="flex items-center gap-1 text-[11px] font-bold text-orange-500"
          ><MonitorPlay size={13} /> Vista para pantalla</button>
        </div>
        {enEspera.map((t, i) => (
          <div key={t.id} className="px-4 py-3 border-t border-neutral-100 flex items-center gap-3">
            <p className={`font-extrabold ${i === 0 ? 'text-orange-500 text-base' : 'text-neutral-700 text-sm'}`}>{t.codigo}</p>
            <p className="flex-1 text-sm font-semibold truncate">{t.nombre}</p>
            {t.origen === 'fila' && <span className="text-[9px] font-bold bg-neutral-100 text-neutral-500 rounded-full px-2 py-0.5" title="Se anotó por el QR">QR</span>}
            {i === 0 && <span className="text-[9px] font-bold bg-orange-100 text-orange-600 rounded-full px-2 py-0.5">SIGUIENTE</span>}
          </div>
        ))}
        {enEspera.length === 0 && (
          <p className="px-4 pb-4 text-xs text-neutral-400">Nadie en espera. Agrega un turno manual o comparte el QR de la fila.</p>
        )}
      </div>

      {(turnos.some((t) => t.estado === 'saltado')) && (
        <div className="bg-white border border-neutral-200 rounded-2xl overflow-hidden">
          <p className="px-4 pt-3 pb-2 text-xs font-bold text-neutral-500">Saltados (toca para volver a la fila)</p>
          {turnos.filter((t) => t.estado === 'saltado').map((t) => (
            <button key={t.id} onClick={() => volverALaFila(t)} className="w-full px-4 py-2.5 border-t border-neutral-100 flex items-center gap-3 text-left">
              <p className="text-sm font-extrabold text-neutral-400">{t.codigo}</p>
              <p className="flex-1 text-sm text-neutral-500 truncate">{t.nombre}</p>
              <span className="text-[10px] font-bold text-orange-500">Volver</span>
            </button>
          ))}
        </div>
      )}

      {turnos.length > 0 && (
        <div className="bg-white border border-neutral-200 rounded-2xl overflow-hidden">
          <p className="px-4 pt-3 pb-2 text-xs font-bold text-neutral-500">Atendidos hoy ({turnos.filter((t) => t.estado === 'atendido').length})</p>
          {turnos.filter((t) => t.estado === 'atendido').slice(-6).reverse().map((t) => (
            <div key={t.id} className="px-4 py-2 border-t border-neutral-100 flex items-center gap-3">
              <p className="text-xs font-extrabold text-neutral-300">{t.codigo}</p>
              <p className="text-xs text-neutral-400 truncate">{t.nombre}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
