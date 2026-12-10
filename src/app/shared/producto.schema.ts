// Capa compartida de validación con Zod: la misma regla se puede usar en la web y en el móvil
// antes de enviar datos a la API.
import { z } from 'zod';

export const SKU_REGEX = /^[A-Z]{3}-\d{4}$/; // Ej.: PRD-0000, MED-4821

export const productoSchema = z
  .object({
    sku: z.string().regex(SKU_REGEX, 'El SKU debe tener el formato AAA-0000'),
    nombre: z.string().trim().min(4, 'Mínimo 4 caracteres').max(80, 'Máximo 80 caracteres'),
    categoria: z.string().min(1, 'La categoría es obligatoria'),
    costoCompra: z.number().positive('El costo debe ser mayor a 0'),
    precioVenta: z.number().positive('El precio debe ser mayor a 0'),
    stockMinimo: z.number().int('Debe ser un número entero').positive('Debe ser mayor a 0'),
    esPerecedero: z.boolean(),
    fechaVencimiento: z.string().nullable(),
  })
  .refine((p) => p.precioVenta > p.costoCompra, {
    message: 'El precio de venta debe ser mayor al costo de compra',
    path: ['precioVenta'],
  })
  .refine((p) => !p.esPerecedero || !!p.fechaVencimiento, {
    message: 'La fecha de vencimiento es obligatoria para productos perecederos',
    path: ['fechaVencimiento'],
  });

/** Devuelve el primer mensaje de error, o null si los datos son válidos */
export function validarProducto(data: unknown): string | null {
  const resultado = productoSchema.safeParse(data);
  return resultado.success ? null : resultado.error.issues[0].message;
}
