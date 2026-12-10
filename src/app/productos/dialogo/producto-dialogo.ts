// src/app/productos/dialogo/producto-dialogo.ts — Modal reutilizable para crear y editar productos
import { ChangeDetectorRef, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { filter, merge } from 'rxjs';
import { ProductosService } from '../productos.service';
import { precioMayorQueCosto, skuUnicoValidator } from '../validadores';
import { CATEGORIAS, Producto, ProductoInput, imagenDe } from '../../shared/producto.model';
import { SKU_REGEX } from '../../shared/producto.schema';
import { ConfirmarDialogo } from '../../shared/confirmar/confirmar-dialogo';

export interface ProductoDialogoData {
  producto?: Producto; // si viene, el modal está en modo edición
}

@Component({
  selector: 'app-producto-dialogo',
  imports: [
    ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule,
    MatSlideToggleModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule,
  ],
  templateUrl: './producto-dialogo.html',
  styleUrl: './producto-dialogo.scss',
})
export class ProductoDialogo {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ProductosService);
  private readonly dialogRef = inject(MatDialogRef<ProductoDialogo, Producto>);
  private readonly dialog = inject(MatDialog);
  private readonly cdr = inject(ChangeDetectorRef);
  protected readonly data = inject<ProductoDialogoData>(MAT_DIALOG_DATA);

  protected readonly categorias = CATEGORIAS;
  protected readonly imagenDe = imagenDe;
  protected readonly modoEdicion = !!this.data.producto;
  protected readonly titulo = this.modoEdicion ? 'Editar Producto' : 'Nuevo Producto';
  protected readonly guardando = signal(false);
  protected readonly errorApi = signal<string | null>(null);

  protected readonly form = this.fb.group({
    identificacion: this.fb.group({
      sku: this.fb.nonNullable.control('', {
        validators: [Validators.required, Validators.pattern(SKU_REGEX)],
        asyncValidators: [skuUnicoValidator(this.service)],
      }),
      nombre: this.fb.nonNullable.control('', [Validators.required, Validators.minLength(4), Validators.maxLength(80)]),
      categoria: this.fb.nonNullable.control('', Validators.required),
    }),
    precios: this.fb.group(
      {
        costoCompra: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01)]),
        precioVenta: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01)]),
      },
      { validators: precioMayorQueCosto }, // validación cruzada a nivel de grupo
    ),
    inventario: this.fb.group({
      stockMinimo: this.fb.control<number | null>(null, [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)]),
      esPerecedero: this.fb.nonNullable.control(false),
      fechaVencimiento: this.fb.nonNullable.control({ value: '', disabled: true }),
    }),
  });

  protected get sku() { return this.form.controls.identificacion.controls.sku; }
  protected get nombre() { return this.form.controls.identificacion.controls.nombre; }
  protected get categoria() { return this.form.controls.identificacion.controls.categoria; }
  protected get precios() { return this.form.controls.precios; }
  protected get costo() { return this.precios.controls.costoCompra; }
  protected get precio() { return this.precios.controls.precioVenta; }
  protected get stockMinimo() { return this.form.controls.inventario.controls.stockMinimo; }
  protected get esPerecedero() { return this.form.controls.inventario.controls.esPerecedero; }
  protected get fechaVencimiento() { return this.form.controls.inventario.controls.fechaVencimiento; }

  constructor() {
    // Validación condicional: el switch habilita y vuelve obligatoria la fecha de vencimiento
    this.esPerecedero.valueChanges.pipe(takeUntilDestroyed()).subscribe((v) => this.configurarFecha(v));

    const p = this.data.producto;
    if (p) {
      // Modo edición: precarga los datos y bloquea el SKU por regla de negocio
      this.form.patchValue({
        identificacion: { sku: p.sku, nombre: p.nombre, categoria: p.categoria },
        precios: { costoCompra: p.costoCompra, precioVenta: p.precioVenta },
        inventario: { stockMinimo: p.stockMinimo, esPerecedero: p.esPerecedero, fechaVencimiento: p.fechaVencimiento ?? '' },
      });
      this.sku.clearAsyncValidators();
      this.sku.disable();
      this.form.markAsPristine();
    }

    // Sin zone.js: refresca la vista cuando termina la validación asíncrona del SKU
    this.form.statusChanges.pipe(takeUntilDestroyed()).subscribe(() => this.cdr.markForCheck());

    // Cierre controlado: clic fuera del modal o tecla Escape
    merge(
      this.dialogRef.backdropClick(),
      this.dialogRef.keydownEvents().pipe(filter((e) => e.key === 'Escape')),
    )
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.intentarCerrar());
  }

  private configurarFecha(perecedero: boolean): void {
    const fecha = this.fechaVencimiento;
    if (perecedero) {
      fecha.enable();
      fecha.setValidators(Validators.required);
    } else {
      fecha.reset('');
      fecha.clearValidators();
      fecha.disable();
    }
    fecha.updateValueAndValidity();
  }

  protected aMayusculas(): void {
    this.sku.setValue(this.sku.value.toUpperCase(), { emitEvent: true });
  }

  protected intentarCerrar(): void {
    if (!this.form.dirty) {
      this.dialogRef.close();
      return;
    }
    this.dialog
      .open(ConfirmarDialogo, {
        data: {
          titulo: '¿Descartar cambios?',
          mensaje: 'Modificaste el formulario. Si cierras ahora, perderás los datos ingresados.',
          aceptar: 'Descartar',
          cancelar: 'Seguir editando',
        },
      })
      .afterClosed()
      .subscribe((descartar) => descartar && this.dialogRef.close());
  }

  protected guardar(): void {
    if (this.form.invalid || this.form.pending) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue(); // incluye el SKU aunque esté bloqueado
    const datos: ProductoInput = {
      sku: v.identificacion.sku,
      nombre: v.identificacion.nombre.trim(),
      categoria: v.identificacion.categoria,
      costoCompra: Number(v.precios.costoCompra),
      precioVenta: Number(v.precios.precioVenta),
      stockMinimo: Number(v.inventario.stockMinimo),
      esPerecedero: v.inventario.esPerecedero,
      fechaVencimiento: v.inventario.esPerecedero ? v.inventario.fechaVencimiento : null,
    };

    this.guardando.set(true);
    this.errorApi.set(null);
    const peticion = this.data.producto
      ? this.service.actualizarProducto(this.data.producto.id, datos)
      : this.service.crearProducto(datos);

    peticion.subscribe({
      next: (producto) => this.dialogRef.close(producto), // el padre refresca la tabla
      error: (e: Error) => {
        this.errorApi.set(e.message);
        this.guardando.set(false);
      },
    });
  }
}
