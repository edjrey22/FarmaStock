// Modelo de producto compartido por el listado, el formulario y el servicio
export interface Producto {
  id: string;
  sku: string;
  nombre: string;
  categoria: string;
  costoCompra: number;
  precioVenta: number;
  /** Calculado a partir de entradas y salidas (Kardex): nunca se edita directamente */
  stockActual: number;
  stockMinimo: number;
  esPerecedero: boolean;
  fechaVencimiento: string | null;
  activo: boolean;
  /** Imagen del producto (ilustración); si falta se usa la de su categoría */
  imagen?: string;
}

/** Datos que el formulario envía al crear o editar (sin id ni stockActual) */
export type ProductoInput = Omit<Producto, 'id' | 'stockActual' | 'activo' | 'imagen'>;

export const CATEGORIAS = [
  'Analgésicos',
  'Antibióticos',
  'Antialérgicos',
  'Vitaminas',
  'Cuidado personal',
  'Material médico',
] as const;

/** Regla de negocio: alerta de punto de reorden */
export const esStockCritico = (p: Pick<Producto, 'stockActual' | 'stockMinimo'>): boolean =>
  p.stockActual <= p.stockMinimo;

/** Imagen ilustrada (diseñada en Figma) de cada categoría */
export const IMAGEN_CATEGORIA: Record<string, string> = {
  'Analgésicos': 'ilustraciones/categorias/analgesicos.svg',
  'Antibióticos': 'ilustraciones/categorias/antibioticos.svg',
  'Antialérgicos': 'ilustraciones/categorias/antialergicos.svg',
  'Vitaminas': 'ilustraciones/categorias/vitaminas.svg',
  'Cuidado personal': 'ilustraciones/categorias/cuidado-personal.svg',
  'Material médico': 'ilustraciones/categorias/material-medico.svg',
};

export const imagenDe = (p: Pick<Producto, 'imagen' | 'categoria'>): string =>
  p.imagen || IMAGEN_CATEGORIA[p.categoria] || 'ilustraciones/icono.svg';
