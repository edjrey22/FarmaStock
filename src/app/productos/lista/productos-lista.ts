// src/app/productos/lista/productos-lista.ts — Listado con búsqueda dinámica (RxJS)
import { AfterViewInit, Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AsyncPipe, CurrencyPipe, DatePipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import {
  BehaviorSubject, catchError, combineLatest, debounceTime, distinctUntilChanged,
  map, of, startWith, switchMap, tap,
} from 'rxjs';
import { ProductosService } from '../productos.service';
import { CATEGORIAS, IMAGEN_CATEGORIA, Producto, esStockCritico, imagenDe } from '../../shared/producto.model';
import { ProductoDialogo, ProductoDialogoData } from '../dialogo/producto-dialogo';
import { ConfirmarDialogo } from '../../shared/confirmar/confirmar-dialogo';

@Component({
  selector: 'app-productos-lista',
  imports: [
    ReactiveFormsModule, AsyncPipe, CurrencyPipe, DatePipe, MatTableModule, MatPaginatorModule, MatProgressBarModule,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatSlideToggleModule, MatButtonModule,
    MatIconModule, MatTooltipModule, MatButtonToggleModule,
  ],
  templateUrl: './productos-lista.html',
  styleUrl: './productos-lista.scss',
})
export class ProductosLista implements AfterViewInit {
  private readonly service = inject(ProductosService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly categorias = CATEGORIAS;
  protected readonly columnas = ['producto', 'categoria', 'costoCompra', 'precioVenta', 'stock', 'vencimiento', 'acciones'];
  protected readonly dataSource = new MatTableDataSource<Producto>([]);
  protected readonly esCritico = esStockCritico;
  protected readonly imagen = IMAGEN_CATEGORIA;
  protected readonly imagenDe = imagenDe;
  /** Página actual del paginador: la usa la vista de tarjetas */
  protected readonly paginaActual$ = this.dataSource.connect();
  protected readonly vista = signal<'tabla' | 'tarjetas'>('tabla');

  // Filtros de la barra superior
  protected readonly busqueda = new FormControl('', { nonNullable: true });
  protected readonly categoria = new FormControl('', { nonNullable: true });
  protected readonly soloCriticos = new FormControl(false, { nonNullable: true });

  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly total = signal(0);

  // Banda de situación del inventario (se calcula sobre todo el catálogo activo)
  protected readonly resumen = signal({ activos: 0, criticos: 0, porVencer: 0, valor: 0 });
  protected readonly porCategoria = signal<Record<string, number>>({});

  private readonly paginator = viewChild.required(MatPaginator);
  private readonly refrescar$ = new BehaviorSubject<void>(undefined);

  constructor() {
    // 1) Texto del buscador: espera 350 ms y evita repetir la misma búsqueda
    const termino$ = this.busqueda.valueChanges.pipe(
      debounceTime(350),
      map((t) => t.trim()),
      distinctUntilChanged(),
      startWith(''),
    );
    const categoria$ = this.categoria.valueChanges.pipe(startWith(this.categoria.value));
    const soloCriticos$ = this.soloCriticos.valueChanges.pipe(startWith(this.soloCriticos.value));

    // 2) combineLatest une los tres filtros en una sola consulta;
    //    switchMap cancela la petición anterior si el usuario sigue escribiendo
    combineLatest([termino$, categoria$, soloCriticos$, this.refrescar$])
      .pipe(
        tap(() => this.cargando.set(true)),
        switchMap(([termino, categoria, criticos]) =>
          this.service.buscarProductos(termino, categoria, criticos).pipe(
            tap(() => this.error.set(null)),
            catchError((e: Error) => {
              this.error.set(e.message); // el flujo sigue vivo aunque la API falle
              return of<Producto[]>([]);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((productos) => {
        this.dataSource.data = productos;
        this.total.set(productos.length);
        this.cargando.set(false);
      });

    // Resumen general: se recalcula al iniciar y cada vez que se guarda un cambio
    this.refrescar$
      .pipe(
        switchMap(() => this.service.buscarProductos('', '', false).pipe(catchError(() => of<Producto[]>([])))),
        takeUntilDestroyed(),
      )
      .subscribe((todos) => {
        this.porCategoria.set(
          todos.reduce<Record<string, number>>((acc, p) => ({ ...acc, [p.categoria]: (acc[p.categoria] ?? 0) + 1 }), {}),
        );
        this.resumen.set({
          activos: todos.length,
          criticos: todos.filter(esStockCritico).length,
          porVencer: todos.filter((p) => this.vencePronto(p)).length,
          valor: todos.reduce((suma, p) => suma + p.stockActual * p.costoCompra, 0),
        });
      });
  }

  /** Nivel del indicador: el stock mínimo queda marcado al 40 % de la barra */
  protected nivel(p: Producto): number {
    return Math.min(p.stockActual / (p.stockMinimo * 2.5), 1) * 100;
  }

  /** Perecederos que vencen en los próximos 6 meses */
  protected vencePronto(p: Producto): boolean {
    if (!p.esPerecedero || !p.fechaVencimiento) return false;
    const dias = (new Date(p.fechaVencimiento).getTime() - Date.now()) / 86_400_000;
    return dias <= 180;
  }

  protected elegirCategoria(c: string): void {
    this.categoria.setValue(this.categoria.value === c ? '' : c);
  }

  protected reintentar(): void {
    this.refrescar$.next();
  }

  protected verCriticos(): void {
    this.soloCriticos.setValue(!this.soloCriticos.value);
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator();
  }

  protected limpiarFiltros(): void {
    this.busqueda.setValue('');
    this.categoria.setValue('');
    this.soloCriticos.setValue(false);
  }

  /** Abre el modal reutilizable: sin producto = crear, con producto = editar */
  protected abrirDialogo(producto?: Producto): void {
    this.dialog
      .open<ProductoDialogo, ProductoDialogoData, Producto>(ProductoDialogo, {
        data: { producto },
        width: '760px',
        maxWidth: '95vw',
        disableClose: true, // el propio modal controla el cierre (confirma si hay cambios)
      })
      .afterClosed()
      .subscribe((guardado) => {
        if (!guardado) return;
        this.snackBar.open(`${producto ? 'Producto actualizado' : 'Producto creado'}: ${guardado.nombre}`, 'OK', { duration: 3000 });
        this.refrescar$.next();
      });
  }

  /** Borrado lógico: el producto pasa a inactivo y deja de mostrarse */
  protected desactivar(producto: Producto): void {
    this.dialog
      .open(ConfirmarDialogo, {
        data: {
          titulo: 'Desactivar producto',
          mensaje: `"${producto.nombre}" se marcará como inactivo. Su historial se conserva para los reportes.`,
          aceptar: 'Desactivar',
          cancelar: 'Cancelar',
        },
      })
      .afterClosed()
      .subscribe((ok) => {
        if (!ok) return;
        this.service.desactivarProducto(producto.id).subscribe({
          next: () => {
            this.snackBar.open('Producto desactivado', 'OK', { duration: 3000 });
            this.refrescar$.next();
          },
          error: (e: Error) => this.snackBar.open(e.message, 'Cerrar', { duration: 5000 }),
        });
      });
  }
}
