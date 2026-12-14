import { Home, Users, CreditCard, Settings, CalendarDays, Ticket } from 'lucide-react';
import { MOSTRAR_RESERVAS } from '../opciones';

export type Pestana = 'inicio' | 'clientes' | 'turnos' | 'tarjeta' | 'reservas' | 'ajustes';

const items: { id: Pestana; etiqueta: string; icono: typeof Home }[] = [
  { id: 'inicio', etiqueta: 'Inicio', icono: Home },
  { id: 'clientes', etiqueta: 'Clientes', icono: Users },
  { id: 'turnos', etiqueta: 'Turnos', icono: Ticket },
  { id: 'tarjeta', etiqueta: 'Tarjeta', icono: CreditCard },
  { id: 'reservas', etiqueta: 'Reservas', icono: CalendarDays },
  { id: 'ajustes', etiqueta: 'Ajustes', icono: Settings },
];

export default function BottomNav({
  activa, onChange,
}: { activa: Pestana; onChange: (p: Pestana) => void }) {
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-neutral-200">
      <div className="max-w-md mx-auto flex">
        {items.filter((it) => MOSTRAR_RESERVAS || it.id !== 'reservas').map(({ id, etiqueta, icono: Icono }) => {
          const esActiva = activa === id;
          return (
            <button
              key={id}
              onClick={() => onChange(id)}
              className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 text-[9px] font-semibold transition-colors ${
                esActiva ? 'text-orange-500' : 'text-neutral-400 hover:text-neutral-600'
              }`}
            >
              <Icono size={20} strokeWidth={esActiva ? 2.4 : 2} />
              {etiqueta}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
