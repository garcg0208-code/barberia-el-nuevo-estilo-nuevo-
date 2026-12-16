import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  initializeFirestore,
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  setDoc,
  query,
  where,
  getDocs,
  getDocsFromCache,
  runTransaction,
  increment,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: "AIzaSyDho0sKQgH_pBKdf5RXGXz0oeZeioQp048",
  authDomain: "jersonbarberia.firebaseapp.com",
  projectId: "jersonbarberia",
  storageBucket: "jersonbarberia.firebasestorage.app",
  messagingSenderId: "399732858933",
  appId: "1:399732858933:web:226e5a40bbc6bdbd31117c",
  measurementId: "G-3MZ0FZTTEN",
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

export const auth = getAuth(app);
// Caché local persistente (IndexedDB): los datos y los cambios quedan guardados en el
// dispositivo aunque se vaya el internet o la luz, y Firestore los sincroniza solo al volver.
// El gestor de varias pestañas evita que una segunda pestaña abierta pierda la caché.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

// Firestore aplica cada escritura en el dispositivo al instante, pero su promesa solo se
// cumple cuando el servidor confirma, y sin internet eso no pasa hasta que vuelve la red.
// No esperamos al servidor para que la app siga respondiendo; la sincronización es automática.
function sinEsperarServidor(escritura: Promise<unknown>, que: string): Promise<void> {
  escritura.catch((e) => console.error(`No se pudo sincronizar: ${que}`, e));
  return Promise.resolve();
}

// Autenticación anónima automática para que Firestore funcione sin login
export async function iniciarSesionAnonima(): Promise<User | null> {
  return new Promise((resolve) => {
    const sinConfirmar = onAuthStateChanged(auth, async (user) => {
      if (user) {
        sinConfirmar();
        resolve(user);
        return;
      }
      try {
        const cred = await signInAnonymously(auth);
        sinConfirmar();
        resolve(cred.user);
      } catch (e) {
        console.error('signInAnonymously falló', e);
        sinConfirmar();
        resolve(null);
      }
    });
  });
}

export type Cliente = {
  id: string;
  nombre: string;
  apellido: string;
  telefono: string;
  direccion: string;
  sellos: number;
  premios: number;
  creadoEn?: number;
};

export type Reserva = {
  id: string;
  nombre: string;
  servicio: string;
  fecha: string; // yyyy-mm-dd
  hora: string; // HH:mm
  creadoEn?: number;
};

export type Configuracion = {
  nombreNegocio: string;
  recompensa: string;
  premioIntermedio: string;
  selloPremioIntermedio: number;
  iconoSello: 'poste' | 'tijeras' | 'maquina' | 'estrella';
  colorSello: string;
  metaSellos: number; // 4 | 6 | 8 | 10
  pinBarbero: string;
  whatsapp: string;
  showTamborutasLink: boolean;
};

export const configuracionPorDefecto: Configuracion = {
  nombreNegocio: 'El Nuevo Estilo',
  recompensa: 'Corte gratis',
  premioIntermedio: 'Descuento',
  selloPremioIntermedio: 5,
  iconoSello: 'poste',
  colorSello: '#f97316',
  metaSellos: 10,
  pinBarbero: '1234',
  whatsapp: '',
  showTamborutasLink: false,
};

// Colecciones sincronizadas con Firestore
export const colClientes = collection(db, 'clientes');
export const colReservas = collection(db, 'reservas');
export const colConfiguracion = collection(db, 'configuracion');
export const colTurnos = collection(db, 'turnos');

export const docConfig = () => doc(db, 'configuracion', 'principal');

export async function cargarConfiguracion(): Promise<Configuracion> {
  const snap = await getDoc(docConfig());
  if (snap.exists()) {
    return { ...configuracionPorDefecto, ...(snap.data() as Partial<Configuracion>) };
  }
  await sinEsperarServidor(setDoc(docConfig(), configuracionPorDefecto), 'configuración inicial');
  return configuracionPorDefecto;
}

export async function guardarConfiguracion(parcial: Partial<Configuracion>) {
  await sinEsperarServidor(
    updateDoc(docConfig(), parcial).catch(() =>
      setDoc(docConfig(), { ...configuracionPorDefecto, ...parcial })),
    'configuración',
  );
}

export const nuevoIdCliente = () => doc(colClientes).id;

// Con un id fijo, reintentar después de un fallo reescribe el mismo cliente en vez de duplicarlo.
export async function crearCliente(data: Omit<Cliente, 'id' | 'sellos' | 'premios'>, id: string = nuevoIdCliente()) {
  const ref = doc(colClientes, id);
  await sinEsperarServidor(setDoc(ref, { ...data, sellos: 0, premios: 0, creadoEn: Date.now() }), 'nuevo cliente');
  return ref;
}

export type Turno = {
  id: string;
  codigo: string; // T-01, T-02…
  nombre: string;
  estado: 'espera' | 'atendiendo' | 'atendido' | 'saltado';
  fecha: string; // yyyy-mm-dd
  creadoEn: number;
  origen?: 'panel' | 'fila'; // 'fila' = el cliente se anotó solo por el link/QR
};

const pad = (n: number) => String(n).padStart(2, '0');

// Fecha de HOY en hora local (yyyy-mm-dd). toISOString() usa UTC y en Perú
// cambia al día siguiente desde las 7 p. m.
export const fechaLocalISO = (d: Date = new Date()) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Contador del día dentro de la colección turnos. No tiene campo `fecha`, así que no
// aparece en las listas de turnos (que filtran por fecha).
const docContadorTurnos = (fecha: string) => doc(db, 'turnos', `contador-${fecha}`);

const numeroDeCodigo = (codigo: unknown) => {
  const n = typeof codigo === 'string' ? parseInt(codigo.replace(/\D/g, ''), 10) : NaN;
  return Number.isFinite(n) ? n : 0;
};

const mayorNumero = (docs: { data: () => Record<string, unknown> }[]) =>
  docs.reduce((max, d) => Math.max(max, numeroDeCodigo(d.data().codigo)), 0);

// Crea un turno al final de la fila con el siguiente código del día (T-01, T-02…).
// Con internet usa una transacción sobre el contador del día: si dos clientes se anotan
// a la vez por el QR, nunca reciben el mismo número.
// Sin internet (solo desde el panel) numera con los turnos guardados en el dispositivo;
// se usa el mismo documento, así que si la transacción llegara tarde no se duplica.
export async function crearTurno(
  nombre: string,
  fecha: string,
  origen: 'panel' | 'fila' = 'panel',
  id?: string, // mismo id al reintentar: si el intento anterior llegó tarde, no se duplica
): Promise<{ id: string; codigo: string }> {
  const ref = id ? doc(colTurnos, id) : doc(colTurnos);
  const q = query(colTurnos, where('fecha', '==', fecha));
  const datos = (numero: number) => ({
    codigo: `T-${pad(numero)}`,
    nombre: nombre.trim().slice(0, 30) || 'Cliente',
    estado: 'espera' as const,
    fecha,
    creadoEn: Date.now(),
    origen,
  });

  if (navigator.onLine) {
    try {
      const transaccion = (async () => {
        // Base: el mayor código que ya exista hoy (turnos creados sin contador o sin internet).
        const base = mayorNumero((await getDocs(q)).docs);
        return runTransaction(db, async (tx) => {
          const contador = await tx.get(docContadorTurnos(fecha));
          const ultimo = contador.exists() ? numeroDeCodigo(String(contador.data().ultimo)) : 0;
          const numero = Math.max(ultimo, base) + 1;
          tx.set(docContadorTurnos(fecha), { ultimo: numero });
          tx.set(ref, datos(numero));
          return numero;
        });
      })();
      // Ninguna pantalla se queda colgada: el panel espera hasta 6 s y el cliente del QR hasta 12 s.
      const numero = await Promise.race([
        transaccion,
        new Promise<never>((_, rechazar) =>
          setTimeout(() => rechazar(new Error('lento')), origen === 'fila' ? 12000 : 6000)),
      ]);
      return { id: ref.id, codigo: `T-${pad(numero)}` };
    } catch (e) {
      if (origen === 'fila') throw e;
      console.warn('Turno sin transacción, se numera con lo guardado en el dispositivo', e);
    }
  } else if (origen === 'fila') {
    throw new Error('Sin conexión');
  }

  const snap = await getDocsFromCache(q).catch(() => null);
  const numero = (snap ? mayorNumero(snap.docs) : 0) + 1;
  await sinEsperarServidor(setDoc(ref, datos(numero)), 'nuevo turno');
  return { id: ref.id, codigo: `T-${pad(numero)}` };
}

export const nuevoIdTurno = () => doc(colTurnos).id;

// Se usa en "Reiniciar día": la numeración vuelve a T-01.
export async function borrarContadorTurnos(fecha: string) {
  return sinEsperarServidor(deleteDoc(docContadorTurnos(fecha)), 'contador de turnos');
}

export async function actualizarTurno(id: string, cambios: Partial<Omit<Turno, 'id'>>) {
  return sinEsperarServidor(updateDoc(doc(db, 'turnos', id), cambios), 'turno');
}

export async function borrarTurno(id: string) {
  return sinEsperarServidor(deleteDoc(doc(db, 'turnos', id)), 'borrar turno');
}

export async function actualizarCliente(id: string, cambios: Partial<Omit<Cliente, 'id'>>) {
  return sinEsperarServidor(updateDoc(doc(db, 'clientes', id), cambios), 'sello/cliente');
}

// Suma (o resta, para "Deshacer") sellos sobre el valor guardado: si dos dispositivos
// suman sin internet, al sincronizar se respetan los dos sellos en vez de pisarse.
export async function sumarSello(id: string, cantidad = 1) {
  return sinEsperarServidor(updateDoc(doc(db, 'clientes', id), { sellos: increment(cantidad) }), 'sello');
}

export async function borrarCliente(id: string) {
  return sinEsperarServidor(deleteDoc(doc(db, 'clientes', id)), 'borrar cliente');
}

export async function crearReserva(data: Omit<Reserva, 'id'>) {
  return addDoc(colReservas, data);
}

export async function borrarReserva(id: string) {
  return deleteDoc(doc(db, 'reservas', id));
}

export async function horasOcupadas(fecha: string): Promise<string[]> {
  const q = query(colReservas, where('fecha', '==', fecha));
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data().hora as string);
}
