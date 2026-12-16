import { useEffect, useMemo, useRef, useState } from 'react';
import { Stamp, X, Check, UserPlus, Undo2, Search } from 'lucide-react';
import type { Cliente } from '../firebase';
import { sumarSello, crearCliente, nuevoIdCliente } from '../firebase';

// Paso rápido y opcional después de atender un turno: «Dar sello» u «Omitir».
// No bloquea la fila: la tarjeta aparece debajo de los botones y el barbero puede
// seguir llamando turnos; si se atienden varios seguidos, quedan en cola aquí.

export type PendienteSello = { turnoId: string; codigo: string; nombre: string };

type Props = {
  pendientes: PendienteSello[];
  quitar: (turnoId: string) => void;
  clientes: Cliente[];
  metaSellos: number;
};

// ---------- Búsqueda de coincidencias ----------

const normalizar = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim();

const PALABRAS_VACIAS = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'da', 'do', 'san', 'sr', 'sra', 'don']);

const palabras = (s: string) => normalizar(s).split(' ').filter((p) => p.length >= 2 && !PALABRAS_VACIAS.has(p));

const distancia = (a: string, b: string) => {
  const fila = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let anterior = fila[0];
    fila[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = fila[j];
      fila[j] = Math.min(fila[j] + 1, fila[j - 1] + 1, anterior + (a[i - 1] === b[j - 1] ? 0 : 1));
      anterior = temp;
    }
  }
  return fila[b.length];
};

// 2 = misma palabra; 1 = parecida (una letra distinta, o una es el inicio de la otra: "Gabo"/"Gabriel").
const parecido = (a: string, b: string) => {
  if (a === b) return 2;
  const corta = Math.min(a.length, b.length);
  if (corta >= 4 && distancia(a, b) <= 1) return 1;
  if (corta >= 3 && (a.startsWith(b) || b.startsWith(a))) return 1;
  return 0;
};

const nombreCompleto = (c: Cliente) => `${c.nombre} ${c.apellido}`.trim();

function buscar(nombreTurno: string, clientes: Cliente[]) {
  const objetivo = palabras(nombreTurno);
  if (objetivo.length === 0) return { exactos: [] as Cliente[], parecidos: [] as Cliente[] };
  const clave = [...objetivo].sort().join(' ');

  // Exacto: mismas palabras (sin importar mayúsculas, tildes, espacios ni el orden).
  const exactos = clientes.filter((c) => [...palabras(nombreCompleto(c))].sort().join(' ') === clave);

  const parecidos = clientes
    .filter((c) => !exactos.includes(c))
    .map((c) => {
      const delCliente = palabras(nombreCompleto(c));
      const puntos = objetivo.reduce((suma, p) => suma + Math.max(0, ...delCliente.map((q) => parecido(p, q))), 0);
      return { c, puntos };
    })
    .filter((x) => x.puntos > 0)
    .sort((a, b) => b.puntos - a.puntos || b.c.sellos - a.c.sellos)
    .slice(0, 6)
    .map((x) => x.c);

  return { exactos, parecidos };
}

// ---------- Interfaz ----------

export default function SelloRapido({ pendientes, quitar, clientes, metaSellos }: Props) {
  const actual = pendientes[0];
  if (!actual) return null;
  // `key` reinicia el estado interno al pasar al siguiente pendiente.
  return (
    <TarjetaSello
      key={actual.turnoId}
      pendiente={actual}
      restantes={pendientes.length - 1}
      cerrar={() => quitar(actual.turnoId)}
      clientes={clientes}
      metaSellos={metaSellos}
    />
  );
}

type Paso =
  | { tipo: 'pregunta' }
  | { tipo: 'eligiendo' }
  | { tipo: 'hecho'; clienteId: string; nuevo: boolean };

function TarjetaSello({ pendiente, restantes, cerrar, clientes, metaSellos }: {
  pendiente: PendienteSello;
  restantes: number;
  cerrar: () => void;
  clientes: Cliente[];
  metaSellos: number;
}) {
  const [paso, setPaso] = useState<Paso>({ tipo: 'pregunta' });
  const [nombreNuevo, setNombreNuevo] = useState(pendiente.nombre === 'Cliente' ? '' : pendiente.nombre);
  const [filtro, setFiltro] = useState('');
  const [creando, setCreando] = useState(false);
  // Id fijo por turno: aunque se toque dos veces «Crear», es un solo cliente.
  const [idNuevo] = useState(nuevoIdCliente);

  const { exactos, parecidos } = useMemo(() => buscar(pendiente.nombre, clientes), [pendiente.nombre, clientes]);
  const filtrados = useMemo(() => {
    const f = normalizar(filtro);
    if (!f) return [];
    return clientes.filter((c) => normalizar(`${nombreCompleto(c)} ${c.telefono}`).includes(f)).slice(0, 6);
  }, [filtro, clientes]);

  // Se cierra sola unos segundos después de dar el sello (hay tiempo para «Deshacer»).
  const cerrarRef = useRef(cerrar);
  cerrarRef.current = cerrar;
  useEffect(() => {
    if (paso.tipo !== 'hecho') return;
    const t = setTimeout(() => cerrarRef.current(), 8000);
    return () => clearTimeout(t);
  }, [paso]);

  const darA = (c: Cliente) => {
    sumarSello(c.id);
    setPaso({ tipo: 'hecho', clienteId: c.id, nuevo: false });
  };

  const darSello = () => {
    // Una sola coincidencia exacta: sello directo. Si hay varias, que elija el barbero.
    if (exactos.length === 1) darA(exactos[0]);
    else setPaso({ tipo: 'eligiendo' });
  };

  const crearNuevo = async () => {
    const limpio = nombreNuevo.trim().replace(/\s+/g, ' ');
    if (!limpio || creando) return;
    setCreando(true);
    const [nombre, ...resto] = limpio.split(' ');
    try {
      await crearCliente({ nombre, apellido: resto.join(' '), telefono: '', direccion: '' }, idNuevo);
      await sumarSello(idNuevo);
      setPaso({ tipo: 'hecho', clienteId: idNuevo, nuevo: true });
    } finally {
      setCreando(false);
    }
  };

  const deshacer = () => {
    if (paso.tipo !== 'hecho') return;
    sumarSello(paso.clienteId, -1);
    setPaso({ tipo: 'eligiendo' });
  };

  const encabezado = (
    <div className="flex items-center gap-2">
      <span className="w-8 h-8 shrink-0 rounded-xl bg-orange-50 text-orange-500 flex items-center justify-center"><Stamp size={16} /></span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold truncate"><span className="text-orange-500">{pendiente.codigo}</span> · {pendiente.nombre}</p>
        <p className="text-[10px] text-neutral-500">
          Atendido{restantes > 0 ? ` · ${restantes} más por revisar` : ''}
        </p>
      </div>
      <button onClick={cerrar} className="p-1.5 -m-1 rounded-full text-neutral-400 hover:bg-neutral-100" aria-label="Omitir"><X size={16} /></button>
    </div>
  );

  const filaCliente = (c: Cliente) => (
    <button
      key={c.id}
      onClick={() => darA(c)}
      className="w-full flex items-center gap-3 px-3 py-2.5 border-t border-neutral-100 text-left active:bg-orange-50 transition-colors"
    >
      <div className="w-8 h-8 shrink-0 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center font-extrabold text-[11px]">
        {(c.nombre[0] ?? 'C').toUpperCase()}{(c.apellido[0] ?? '').toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold truncate">{nombreCompleto(c)}</p>
        {c.telefono && <p className="text-[10px] text-neutral-400 truncate">{c.telefono}</p>}
      </div>
      <span className="text-xs font-extrabold text-orange-500">{c.sellos}/{metaSellos}</span>
      <span className="text-[10px] font-bold text-white bg-orange-500 rounded-full px-2 py-1">+1</span>
    </button>
  );

  if (paso.tipo === 'hecho') {
    const c = clientes.find((x) => x.id === paso.clienteId);
    const sellos = c?.sellos ?? 1;
    return (
      <div className="anim-entrada bg-green-50 border border-green-200 rounded-2xl p-3 flex items-center gap-3">
        <span className="w-8 h-8 shrink-0 rounded-full bg-green-500 text-white flex items-center justify-center"><Check size={16} /></span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-green-800 leading-tight break-words">
            Sello para {c ? nombreCompleto(c) : nombreNuevo}{paso.nuevo ? ' (nuevo)' : ''}
          </p>
          <p className="text-[11px] text-green-700">
            {sellos >= metaSellos ? '¡Tarjeta completa! Canjéalo en Clientes.' : `Lleva ${sellos} de ${metaSellos} sellos`}
          </p>
        </div>
        <div className="shrink-0 flex flex-col items-end gap-0.5">
          {!paso.nuevo && (
            <button onClick={deshacer} className="flex items-center gap-1 text-[11px] font-bold text-green-800 px-2 py-1 rounded-lg hover:bg-green-100">
              <Undo2 size={13} /> Deshacer
            </button>
          )}
          <button onClick={cerrar} className="text-[11px] font-bold text-green-800 px-2 py-1 rounded-lg hover:bg-green-100">Listo</button>
        </div>
      </div>
    );
  }

  if (paso.tipo === 'pregunta') {
    return (
      <div className="anim-entrada bg-white border-2 border-orange-200 rounded-2xl p-3 space-y-3">
        {encabezado}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={darSello}
            className="flex items-center justify-center gap-1.5 bg-orange-500 text-white text-sm font-bold py-2.5 rounded-xl active:scale-95 transition-transform"
          ><Stamp size={15} /> Dar sello</button>
          <button
            onClick={cerrar}
            className="border-2 border-neutral-200 text-sm font-semibold py-2.5 rounded-xl active:scale-95 transition-transform"
          >Omitir</button>
        </div>
        {exactos.length === 1 && (
          <p className="text-[10px] text-neutral-400 -mt-1">Se sumará a {nombreCompleto(exactos[0])} ({exactos[0].sellos}/{metaSellos}).</p>
        )}
      </div>
    );
  }

  // Eligiendo: parecidos, buscador y crear nuevo.
  const candidatos = [...exactos, ...parecidos];
  return (
    <div className="anim-entrada bg-white border-2 border-orange-200 rounded-2xl p-3 space-y-3">
      {encabezado}

      <div className="rounded-xl border border-neutral-200 overflow-hidden">
        <p className="px-3 py-2 text-[11px] font-bold text-neutral-500">
          {candidatos.length > 0 ? '¿Es alguno de estos? Toca para sumarle el sello' : 'No hay clientes parecidos'}
        </p>
        {candidatos.map(filaCliente)}
      </div>

      <div>
        <div className="flex items-center gap-2 bg-[#faf5f0] border border-neutral-200 rounded-xl px-3">
          <Search size={14} className="text-neutral-400" />
          <input
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            placeholder="Buscar otro cliente (nombre o teléfono)"
            className="w-full py-2 text-xs bg-transparent outline-none"
          />
        </div>
        {filtrados.length > 0 && (
          <div className="mt-2 rounded-xl border border-neutral-200 overflow-hidden">
            {filtrados.map(filaCliente)}
          </div>
        )}
      </div>

      <div className="border-t border-neutral-100 pt-3">
        <p className="text-[11px] font-bold text-neutral-500 mb-1.5">¿Ninguno es la persona?</p>
        <input
          value={nombreNuevo}
          onChange={(e) => setNombreNuevo(e.target.value)}
          maxLength={40}
          placeholder="Nombre y apellido"
          className="w-full bg-[#faf5f0] border border-neutral-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-orange-400"
        />
        <button
          onClick={crearNuevo}
          disabled={!nombreNuevo.trim() || creando}
          className="mt-2 w-full flex items-center justify-center gap-1.5 bg-neutral-900 text-white text-sm font-bold py-2.5 rounded-xl disabled:opacity-40 active:scale-95 transition-transform"
        ><UserPlus size={15} /> Crear como cliente nuevo y dar sello</button>
      </div>

      <button onClick={cerrar} className="w-full text-xs font-semibold text-neutral-500 py-1">Omitir</button>
    </div>
  );
}
