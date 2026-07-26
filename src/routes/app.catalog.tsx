import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  AlertTriangle,
  BarChart3,
  BoxIcon,
  ClipboardList,
  Eye,
  FlaskConical,
  Layers,
  MoreVertical,
  Package,
  PackageCheck,
  Pencil,
  Plus,
  Search,
  Trash2,
  Warehouse,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  getCategorias,
  createProducto,
  updateProducto,
  deleteProducto,
  getProductos,
} from "@/services/productService";
import { getGenetics } from "@/services/geneticsService";
import type { Genetics } from "@/types/cultivation";
import {
  createLoteProducto,
  descartarLote,
  getLotesProducto,
  getProductBatchSummary,
  updateLoteProducto,
} from "@/services/productBatchService";
import {
  createUbicacion,
  deleteUbicacion,
  getUbicaciones,
  updateUbicacion,
} from "@/services/stockLocationService";
import type {
  CategoriaProducto,
  CreateLoteProductoPayload,
  CreateProductoPayload,
  CreateUbicacionPayload,
  EstadoLote,
  LoteProducto,
  ProductBatchSummary,
  Producto,
  TipoProducto,
  TipoUbicacion,
  UbicacionStock,
  UpdateProductoPayload,
  UnidadMedida,
} from "@/types/products";
import { format } from "date-fns";

export const Route = createFileRoute("/app/catalog")({
  component: CatalogPage,
  head: () => ({ meta: [{ title: "Productos · Stock · Cannabis Club Manager" }] }),
});

// ─── Helpers ─────────────────────────────────────────────────────────────────

const TIPO_LABEL: Record<TipoProducto, string> = {
  flor: "Flor",
  aceite: "Aceite",
  extracto: "Extracto",
  comestible: "Comestible",
  insumo: "Insumo",
  otro: "Otro",
};

const TIPO_UBICACION_LABEL: Record<TipoUbicacion, string> = {
  deposito: "Depósito",
  freezer: "Freezer",
  heladera: "Heladera",
  sala_curado: "Sala de curado",
  armario: "Armario",
  otro: "Otro",
};

const ESTADO_LOTE_LABEL: Record<EstadoLote, string> = {
  disponible: "Disponible",
  reservado: "Reservado",
  agotado: "Agotado",
  bloqueado: "Bloqueado",
  descartado: "Descartado",
  en_analisis: "En análisis",
};

const ESTADO_LOTE_CLASS: Record<EstadoLote, string> = {
  disponible: "border-emerald-200 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  reservado:  "border-sky-200 bg-sky-500/10 text-sky-700 dark:text-sky-400",
  agotado:    "border-slate-200 bg-slate-500/10 text-slate-600 dark:text-slate-400",
  bloqueado:  "border-red-200 bg-red-500/10 text-red-700 dark:text-red-400",
  descartado: "border-slate-200 bg-slate-100/50 text-slate-400",
  en_analisis:"border-amber-200 bg-amber-500/10 text-amber-700 dark:text-amber-400",
};

function fmtDate(iso?: string | null) {
  if (!iso) return "—";
  return format(new Date(iso), "dd/MM/yyyy");
}

function generateCodigo(prefix: string) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}`;
}

// ─── KPI Cards ───────────────────────────────────────────────────────────────

interface KpiCardDef {
  label: string;
  value: string | number;
  hint: string;
  Icon: React.ComponentType<{ className?: string }>;
  accent: string;
  panel: string;
  iconClass: string;
}

function KpiCards({ summary }: { summary: ProductBatchSummary | null }) {
  const cards: KpiCardDef[] = [
    {
      label: "Productos activos",
      value: summary?.productosActivos ?? "—",
      hint: "Registrados en el sistema",
      Icon: Package,
      accent: "bg-sky-500",
      panel: "bg-sky-500/10",
      iconClass: "text-sky-600 dark:text-sky-400",
    },
    {
      label: "Stock disponible",
      value: summary ? `${summary.stockTotalDisponible.toFixed(0)} u` : "—",
      hint: "Suma de lotes disponibles",
      Icon: BarChart3,
      accent: "bg-emerald-500",
      panel: "bg-emerald-500/10",
      iconClass: "text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Lotes disponibles",
      value: summary?.lotesDisponibles ?? "—",
      hint: `${summary?.totalLotes ?? 0} en total`,
      Icon: Layers,
      accent: "bg-teal-500",
      panel: "bg-teal-500/10",
      iconClass: "text-teal-600 dark:text-teal-400",
    },
    {
      label: "Bloqueados / análisis",
      value: summary?.lotesBloqueadosAnalisis ?? "—",
      hint: summary?.lotesBloqueadosAnalisis ? "Requieren atención" : "Sin alertas",
      Icon: AlertTriangle,
      accent: "bg-amber-500",
      panel: "bg-amber-500/10",
      iconClass: "text-amber-600 dark:text-amber-400",
    },
    {
      label: "Próximos a vencer",
      value: summary?.proximosVencimientos ?? "—",
      hint: "Vencen en los próximos 30 días",
      Icon: PackageCheck,
      accent: "bg-violet-500",
      panel: "bg-violet-500/10",
      iconClass: "text-violet-600 dark:text-violet-400",
    },
  ];

  return (
    <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map(({ label, value, hint, Icon, accent, panel, iconClass }) => (
          <div key={label} className={`relative overflow-hidden rounded-lg ${panel} px-5 py-4`}>
            <span className={`absolute left-0 top-3 h-[calc(100%-1.5rem)] w-1 rounded-r-full ${accent}`} />
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{label}</p>
                <p className="mt-2 font-mono text-3xl font-semibold leading-none text-foreground">{value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
              </div>
              <Icon className={`mt-1 h-5 w-5 shrink-0 ${iconClass}`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Tab Productos / Insumos / Inventario (componente genérico) ───────────────

type ProductoForm = {
  codigoProducto: string;
  nombre: string;
  tipoProducto: TipoProducto;
  unidadMedida: UnidadMedida;
  cantidad: string;
  categoriaProductoId: string;
  descripcion: string;
  requiereLote: boolean;
  requiereTrazabilidad: boolean;
  estado: "activo" | "inactivo";
};

interface TabProductosConfig {
  /** Tipos que se muestran y se pueden crear en esta pestaña. */
  tiposPermitidos: TipoProducto[];
  tipoDefault: TipoProducto;
  codigoPrefix: string;
  /** Texto del botón "Nuevo …" */
  labelNuevo: string;
  /** Nombre singular de la entidad para mensajes ("producto", "insumo", "artículo") */
  labelEntidad: string;
  /** Mostrar selector de tipo en el formulario (falso cuando hay un solo tipo fijo) */
  mostrarSelectorTipo?: boolean;
  /** Mostrar checkboxes de trazabilidad */
  mostrarTrazabilidad?: boolean;
  /** Mostrar campo cantidad en formulario y columna en tabla */
  mostrarCantidad?: boolean;
  requiereLoteDefault?: boolean;
  requiereTrazabilidadDefault?: boolean;
  unidadDefault?: UnidadMedida;
}

function TabProductos({
  productos,
  categorias,
  onRefresh,
  config,
}: {
  productos: Producto[];
  categorias: CategoriaProducto[];
  onRefresh: () => void;
  config: TabProductosConfig;
}) {
  const {
    tiposPermitidos,
    tipoDefault,
    codigoPrefix,
    labelNuevo,
    labelEntidad,
    mostrarSelectorTipo = true,
    mostrarTrazabilidad = true,
    mostrarCantidad = false,
    requiereLoteDefault = false,
    requiereTrazabilidadDefault = false,
    unidadDefault = "gramos",
  } = config;

  const emptyForm: ProductoForm = {
    codigoProducto: "",
    nombre: "",
    tipoProducto: tipoDefault,
    unidadMedida: unidadDefault,
    cantidad: "",
    categoriaProductoId: "",
    descripcion: "",
    requiereLote: requiereLoteDefault,
    requiereTrazabilidad: requiereTrazabilidadDefault,
    estado: "activo",
  };

  const [search, setSearch] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Producto | null>(null);
  const [viewTarget, setViewTarget] = useState<Producto | null>(null);
  const [form, setForm] = useState<ProductoForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [confirmInactivar, setConfirmInactivar] = useState<Producto | null>(null);
  const [confirmEliminar, setConfirmEliminar] = useState<Producto | null>(null);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return productos
      .filter((p) => tiposPermitidos.includes(p.tipoProducto))
      .filter((p) => showInactive || p.estado === "activo")
      .filter(
        (p) =>
          p.nombre.toLowerCase().includes(q) ||
          p.codigoProducto.toLowerCase().includes(q) ||
          (p.categoria?.nombre.toLowerCase().includes(q) ?? false),
      );
  }, [productos, search, tiposPermitidos, showInactive]);

  function openCreate() {
    setEditTarget(null);
    setForm({ ...emptyForm, codigoProducto: generateCodigo(codigoPrefix) });
    setDialogOpen(true);
  }

  function openEdit(p: Producto) {
    setEditTarget(p);
    setForm({
      codigoProducto: p.codigoProducto,
      nombre: p.nombre,
      tipoProducto: p.tipoProducto,
      unidadMedida: p.unidadMedida,
      cantidad: p.cantidad != null ? String(p.cantidad) : "",
      categoriaProductoId: p.categoriaProductoId ? String(p.categoriaProductoId) : "",
      descripcion: p.descripcion ?? "",
      requiereLote: p.requiereLote,
      requiereTrazabilidad: p.requiereTrazabilidad,
      estado: p.estado,
    });
    setDialogOpen(true);
  }

  async function handleSave() {
    if (!form.nombre.trim() || !form.codigoProducto.trim()) {
      toast.error("Nombre y código son obligatorios.");
      return;
    }
    setSaving(true);
    try {
      const parsedCantidad = form.cantidad !== "" ? parseFloat(form.cantidad) : null;
      const payload: CreateProductoPayload = {
        codigoProducto: form.codigoProducto,
        nombre: form.nombre,
        tipoProducto: form.tipoProducto,
        unidadMedida: form.unidadMedida,
        cantidad: mostrarCantidad && parsedCantidad != null && !isNaN(parsedCantidad) ? parsedCantidad : null,
        categoriaProductoId: form.categoriaProductoId ? Number(form.categoriaProductoId) : null,
        descripcion: form.descripcion || null,
        requiereLote: mostrarTrazabilidad ? form.requiereLote : false,
        requiereTrazabilidad: mostrarTrazabilidad ? form.requiereTrazabilidad : false,
        estado: form.estado,
      };
      if (editTarget) {
        await updateProducto(editTarget.id, payload);
        toast.success(`${labelEntidad.charAt(0).toUpperCase() + labelEntidad.slice(1)} actualizado`);
      } else {
        await createProducto(payload);
        toast.success(`${labelEntidad.charAt(0).toUpperCase() + labelEntidad.slice(1)} creado`);
      }
      setDialogOpen(false);
      onRefresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : `No se pudo guardar el ${labelEntidad}.`);
    } finally {
      setSaving(false);
    }
  }

  async function handleInactivar(p: Producto) {
    setConfirmInactivar(null);
    try {
      await updateProducto(p.id, { estado: "inactivo" } as UpdateProductoPayload);
      toast.success(`${p.nombre} inactivado`);
      onRefresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : `No se pudo inactivar el ${labelEntidad}.`);
    }
  }

  async function handleActivar(p: Producto) {
    try {
      await updateProducto(p.id, { estado: "activo" } as UpdateProductoPayload);
      toast.success(`${p.nombre} reactivado`);
      onRefresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : `No se pudo reactivar el ${labelEntidad}.`);
    }
  }

  async function handleEliminar(p: Producto) {
    setConfirmEliminar(null);
    try {
      await deleteProducto(p.id);
      toast.success(`${p.nombre} eliminado definitivamente`);
      onRefresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : `No se pudo eliminar el ${labelEntidad}.`);
    }
  }

  const colSpan = (mostrarSelectorTipo ? 7 : 6) + (mostrarCantidad ? 1 : 0);

  return (
    <div className="space-y-4">
      {/* Modal ver detalle */}
      <Dialog open={Boolean(viewTarget)} onOpenChange={(o) => { if (!o) setViewTarget(null); }}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Detalle del {labelEntidad}</DialogTitle>
          </DialogHeader>
          {viewTarget && (
            <div className="grid gap-3 py-2 text-sm">
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">Código</span>
                <span className="font-mono">{viewTarget.codigoProducto}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">Nombre</span>
                <span className="font-medium">{viewTarget.nombre}</span>
              </div>
              {mostrarSelectorTipo && (
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Tipo</span>
                  <span>{TIPO_LABEL[viewTarget.tipoProducto]}</span>
                </div>
              )}
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">Unidad</span>
                <span className="capitalize">{viewTarget.unidadMedida}</span>
              </div>
              {mostrarCantidad && (
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Cantidad</span>
                  <span>{viewTarget.cantidad ?? "—"}</span>
                </div>
              )}
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">Categoría</span>
                <span>{viewTarget.categoria?.nombre ?? "—"}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">Estado</span>
                <Badge
                  variant="outline"
                  className={
                    viewTarget.estado === "activo"
                      ? "border-emerald-200 bg-emerald-500/10 text-emerald-700"
                      : "border-slate-200 bg-slate-100/50 text-slate-400"
                  }
                >
                  {viewTarget.estado === "activo" ? "Activo" : "Inactivo"}
                </Badge>
              </div>
              {viewTarget.descripcion && (
                <div className="flex flex-col gap-1">
                  <span className="text-muted-foreground">Descripción</span>
                  <span>{viewTarget.descripcion}</span>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewTarget(null)}>Cerrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal confirmar inactivar */}
      <Dialog open={Boolean(confirmInactivar)} onOpenChange={(o) => { if (!o) setConfirmInactivar(null); }}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Inactivar {labelEntidad}</DialogTitle>
            <DialogDescription className="pt-1">
              ¿Confirmás que querés inactivar{" "}
              <span className="font-semibold text-foreground">{confirmInactivar?.nombre}</span>?
              Podrás reactivarlo más adelante.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setConfirmInactivar(null)}>Cancelar</Button>
            <Button variant="destructive" onClick={() => { if (confirmInactivar) void handleInactivar(confirmInactivar); }}>
              Sí, inactivar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal confirmar eliminación definitiva */}
      <Dialog open={Boolean(confirmEliminar)} onOpenChange={(o) => { if (!o) setConfirmEliminar(null); }}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="text-destructive">Eliminar definitivamente</DialogTitle>
            <DialogDescription className="pt-1">
              Estás por eliminar permanentemente{" "}
              <span className="font-semibold text-foreground">{confirmEliminar?.nombre}</span>.
              <br />
              Esta acción <span className="font-semibold">no se puede deshacer</span>.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setConfirmEliminar(null)}>Cancelar</Button>
            <Button variant="destructive" onClick={() => { if (confirmEliminar) void handleEliminar(confirmEliminar); }}>
              Sí, eliminar para siempre
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="flex items-center justify-between gap-3">
        <div className="relative max-w-xs flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={`Buscar ${labelEntidad}s…`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer select-none">
            <Checkbox
              checked={showInactive}
              onCheckedChange={(v) => setShowInactive(!!v)}
            />
            Mostrar inactivos
          </label>
          <Button onClick={openCreate} className="gap-1.5">
            <Plus className="h-4 w-4" />
            {labelNuevo}
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Código</TableHead>
              <TableHead>Nombre</TableHead>
              {mostrarSelectorTipo && <TableHead>Tipo</TableHead>}
              <TableHead>Unidad</TableHead>
              {mostrarCantidad && <TableHead>Cantidad</TableHead>}
              <TableHead>Categoría</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="w-24 text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={colSpan} className="py-12 text-center text-muted-foreground">
                  No hay {labelEntidad}s{search ? " que coincidan con la búsqueda" : " registrados"}.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-xs text-muted-foreground">{p.codigoProducto}</TableCell>
                  <TableCell className="font-medium">{p.nombre}</TableCell>
                  {mostrarSelectorTipo && <TableCell>{TIPO_LABEL[p.tipoProducto]}</TableCell>}
                  <TableCell className="capitalize">{p.unidadMedida}</TableCell>
                  {mostrarCantidad && <TableCell>{p.cantidad ?? "—"}</TableCell>}
                  <TableCell>{p.categoria?.nombre ?? "—"}</TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        p.estado === "activo"
                          ? "border-emerald-200 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "border-slate-200 bg-slate-100/50 text-slate-400"
                      }
                    >
                      {p.estado === "activo" ? "Activo" : "Inactivo"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setViewTarget(p)}>
                          <Eye className="mr-2 h-4 w-4" />
                          Ver
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => openEdit(p)}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Editar
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        {p.estado === "activo" ? (
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => setConfirmInactivar(p)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Inactivar
                          </DropdownMenuItem>
                        ) : (
                          <>
                            <DropdownMenuItem onClick={() => void handleActivar(p)}>
                              <PackageCheck className="mr-2 h-4 w-4" />
                              Reactivar
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onClick={() => setConfirmEliminar(p)}
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Eliminar definitivamente
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>
              {editTarget
                ? `Editar ${labelEntidad}`
                : labelNuevo}
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto grid gap-4 py-2">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Código</Label>
                <Input
                  value={form.codigoProducto}
                  onChange={(e) => setForm((f) => ({ ...f, codigoProducto: e.target.value }))}
                  disabled={!!editTarget}
                />
              </div>
              <div className="space-y-1">
                <Label>Nombre *</Label>
                <Input
                  value={form.nombre}
                  onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {mostrarSelectorTipo && (
                <div className="space-y-1">
                  <Label>Tipo</Label>
                  <Select
                    value={form.tipoProducto}
                    onValueChange={(v) => setForm((f) => ({ ...f, tipoProducto: v as TipoProducto }))}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {tiposPermitidos.map((t) => (
                        <SelectItem key={t} value={t}>{TIPO_LABEL[t]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-1">
                <Label>Unidad de medida</Label>
                <Select
                  value={form.unidadMedida}
                  onValueChange={(v) => setForm((f) => ({ ...f, unidadMedida: v as UnidadMedida }))}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="gramos">Gramos</SelectItem>
                    <SelectItem value="mililitros">Mililitros</SelectItem>
                    <SelectItem value="litros">Litros</SelectItem>
                    <SelectItem value="unidades">Unidades</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {mostrarCantidad && (
                <div className="space-y-1">
                  <Label>Cantidad</Label>
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    placeholder="0"
                    value={form.cantidad}
                    onChange={(e) => setForm((f) => ({ ...f, cantidad: e.target.value }))}
                  />
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Categoría</Label>
                <Select
                  value={form.categoriaProductoId || "_none"}
                  onValueChange={(v) => setForm((f) => ({ ...f, categoriaProductoId: v === "_none" ? "" : v }))}
                >
                  <SelectTrigger><SelectValue placeholder="Sin categoría" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">Sin categoría</SelectItem>
                    {categorias.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>{c.nombre}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Estado</Label>
                <Select
                  value={form.estado}
                  onValueChange={(v) => setForm((f) => ({ ...f, estado: v as "activo" | "inactivo" }))}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="activo">Activo</SelectItem>
                    <SelectItem value="inactivo">Inactivo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Descripción</Label>
              <Textarea
                value={form.descripcion}
                onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
                rows={2}
              />
            </div>
            {mostrarTrazabilidad && (
              <div className="flex gap-4 text-sm">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.requiereLote}
                    onChange={(e) => setForm((f) => ({ ...f, requiereLote: e.target.checked }))}
                    className="rounded"
                  />
                  Requiere lote
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.requiereTrazabilidad}
                    onChange={(e) => setForm((f) => ({ ...f, requiereTrazabilidad: e.target.checked }))}
                    className="rounded"
                  />
                  Requiere trazabilidad
                </label>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Guardando…" : editTarget ? "Guardar cambios" : labelNuevo}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Tab Lotes ────────────────────────────────────────────────────────────────

type LoteForm = {
  codigoLoteProducto: string;
  productoId: string;
  ubicacionStockId: string;
  geneticaId: string;
  cantidadInicial: string;
  cantidadDisponible: string;
  unidadMedida: UnidadMedida;
  estado: EstadoLote;
  fechaIngreso: string;
  fechaVencimiento: string;
  observaciones: string;
};

const EMPTY_LOTE_FORM: LoteForm = {
  codigoLoteProducto: "",
  productoId: "",
  ubicacionStockId: "",
  geneticaId: "",
  cantidadInicial: "0",
  cantidadDisponible: "0",
  unidadMedida: "gramos",
  estado: "disponible",
  fechaIngreso: new Date().toISOString().slice(0, 10),
  fechaVencimiento: "",
  observaciones: "",
};

function TabLotes({
  lotes,
  productos,
  ubicaciones,
  genetics,
  onRefresh,
}: {
  lotes: LoteProducto[];
  productos: Producto[];
  ubicaciones: UbicacionStock[];
  genetics: Genetics[];
  onRefresh: () => void;
}) {
  const [search, setSearch] = useState("");
  const [filterEstado, setFilterEstado] = useState<EstadoLote | "todos">("todos");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<LoteProducto | null>(null);
  const [form, setForm] = useState<LoteForm>(EMPTY_LOTE_FORM);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return lotes.filter((l) => {
      if (filterEstado !== "todos" && l.estado !== filterEstado) return false;
      return (
        l.codigoLoteProducto.toLowerCase().includes(q) ||
        (l.producto?.nombre.toLowerCase().includes(q) ?? false) ||
        (l.ubicacionStock?.nombre.toLowerCase().includes(q) ?? false)
      );
    });
  }, [lotes, search, filterEstado]);

  const productoMap = useMemo(() => new Map(productos.map((p) => [p.id, p])), [productos]);

  function selectedProductType(productoId: string): TipoProducto | null {
    if (!productoId) return null;
    return productoMap.get(Number(productoId))?.tipoProducto ?? null;
  }

  function isLoteGeneticaProducto(l: LoteProducto) {
    const tipo = productoMap.get(l.productoId)?.tipoProducto;
    return tipo === "flor" || tipo === "aceite";
  }

  function openCreate() {
    setEditTarget(null);
    setForm({ ...EMPTY_LOTE_FORM, codigoLoteProducto: generateCodigo("PRODLOT") });
    setDialogOpen(true);
  }

  function openEdit(l: LoteProducto) {
    setEditTarget(l);
    setForm({
      codigoLoteProducto: l.codigoLoteProducto,
      productoId: String(l.productoId),
      ubicacionStockId: l.ubicacionStockId ? String(l.ubicacionStockId) : "",
      geneticaId: l.geneticaId ? String(l.geneticaId) : "",
      cantidadInicial: String(l.cantidadInicial),
      cantidadDisponible: String(l.cantidadDisponible),
      unidadMedida: l.unidadMedida,
      estado: l.estado,
      fechaIngreso: l.fechaIngreso.slice(0, 10),
      fechaVencimiento: l.fechaVencimiento?.slice(0, 10) ?? "",
      observaciones: l.observaciones ?? "",
    });
    setDialogOpen(true);
  }

  async function handleSave() {
    if (!form.productoId) { toast.error("Seleccioná un producto."); return; }
    const cantInicial = parseInt(form.cantidadInicial, 10);
    const cantDisponible = parseInt(form.cantidadDisponible, 10);
    if (isNaN(cantInicial) || isNaN(cantDisponible)) { toast.error("Las cantidades deben ser números enteros."); return; }
    if (cantDisponible > cantInicial) { toast.error("La cantidad disponible no puede superar la inicial."); return; }

    setSaving(true);
    try {
      const payload: CreateLoteProductoPayload = {
        codigoLoteProducto: form.codigoLoteProducto,
        productoId: Number(form.productoId),
        ubicacionStockId: form.ubicacionStockId ? Number(form.ubicacionStockId) : null,
        geneticaId: form.geneticaId ? Number(form.geneticaId) : null,
        cantidadInicial: cantInicial,
        cantidadDisponible: cantDisponible,
        unidadMedida: form.unidadMedida,
        estado: form.estado,
        fechaIngreso: form.fechaIngreso || undefined,
        fechaVencimiento: form.fechaVencimiento || null,
        observaciones: form.observaciones || null,
      };
      if (editTarget) {
        await updateLoteProducto(editTarget.id, payload);
        toast.success("Lote actualizado");
      } else {
        await createLoteProducto(payload);
        toast.success("Lote creado");
      }
      setDialogOpen(false);
      onRefresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo guardar el lote.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDescartar(l: LoteProducto) {
    try {
      await descartarLote(l.id);
      toast.success(`Lote ${l.codigoLoteProducto} descartado`);
      onRefresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo descartar el lote.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <div className="relative max-w-xs">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar lotes…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 w-52"
            />
          </div>
          <Select
            value={filterEstado}
            onValueChange={(v) => setFilterEstado(v as EstadoLote | "todos")}
          >
            <SelectTrigger className="w-40"><SelectValue placeholder="Estado" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos los estados</SelectItem>
              {(Object.keys(ESTADO_LOTE_LABEL) as EstadoLote[]).map((e) => (
                <SelectItem key={e} value={e}>{ESTADO_LOTE_LABEL[e]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button onClick={openCreate} className="gap-1.5">
          <Plus className="h-4 w-4" />
          Nuevo lote
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Código lote</TableHead>
              <TableHead>Producto</TableHead>
              <TableHead>Genética</TableHead>
              <TableHead>Disponible</TableHead>
              <TableHead>Inicial</TableHead>
              <TableHead>Ubicación</TableHead>
              <TableHead>Vencimiento</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="w-24 text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="py-12 text-center text-muted-foreground">
                  No hay lotes{search || filterEstado !== "todos" ? " que coincidan" : " registrados"}.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((l) => (
                <TableRow key={l.id} className={l.estado === "descartado" ? "opacity-50" : undefined}>
                  <TableCell className="font-mono text-xs text-muted-foreground">{l.codigoLoteProducto}</TableCell>
                  <TableCell className="font-medium">{l.producto?.nombre ?? `Producto #${l.productoId}`}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {isLoteGeneticaProducto(l) ? (l.genetica?.nombre ?? "—") : "—"}
                  </TableCell>
                  <TableCell>
                    {l.cantidadDisponible} <span className="text-xs text-muted-foreground">{l.unidadMedida}</span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{l.cantidadInicial}</TableCell>
                  <TableCell>{l.ubicacionStock?.nombre ?? "—"}</TableCell>
                  <TableCell>{fmtDate(l.fechaVencimiento)}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={ESTADO_LOTE_CLASS[l.estado]}>
                      {ESTADO_LOTE_LABEL[l.estado]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" disabled={l.estado === "descartado"}>
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEdit(l)}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Editar
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={() => handleDescartar(l)}
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Descartar lote
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>{editTarget ? "Editar lote" : "Nuevo lote de producto"}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto grid gap-4 py-2">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Código lote</Label>
                <Input
                  value={form.codigoLoteProducto}
                  onChange={(e) => setForm((f) => ({ ...f, codigoLoteProducto: e.target.value }))}
                  disabled={!!editTarget}
                />
              </div>
              <div className="space-y-1">
                <Label>Producto *</Label>
                <Select
                  value={form.productoId || "_none"}
                  onValueChange={(v) => {
                    if (v === "_none") return;
                    const p = productos.find((p) => String(p.id) === v);
                    setForm((f) => ({
                      ...f,
                      productoId: v,
                      unidadMedida: p?.unidadMedida ?? f.unidadMedida,
                    }));
                  }}
                  disabled={!!editTarget}
                >
                  <SelectTrigger><SelectValue placeholder="Seleccionar…" /></SelectTrigger>
                  <SelectContent>
                    {productos.filter((p) => p.estado === "activo").map((p) => (
                      <SelectItem key={p.id} value={String(p.id)}>{p.nombre}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {(selectedProductType(form.productoId) === "flor" || selectedProductType(form.productoId) === "aceite") && (
              <div className="space-y-1">
                <Label>Genética</Label>
                <Select
                  value={form.geneticaId || "_none"}
                  onValueChange={(v) => setForm((f) => ({ ...f, geneticaId: v === "_none" ? "" : v }))}
                >
                  <SelectTrigger><SelectValue placeholder="Sin genética" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">Sin genética</SelectItem>
                    {genetics.map((g) => (
                      <SelectItem key={g.id} value={String(g.id)}>{g.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>Cant. inicial</Label>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  value={form.cantidadInicial}
                  onChange={(e) => setForm((f) => ({ ...f, cantidadInicial: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label>Cant. disponible</Label>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  value={form.cantidadDisponible}
                  onChange={(e) => setForm((f) => ({ ...f, cantidadDisponible: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label>Unidad</Label>
                <Select
                  value={form.unidadMedida}
                  onValueChange={(v) => setForm((f) => ({ ...f, unidadMedida: v as UnidadMedida }))}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="gramos">Gramos</SelectItem>
                    <SelectItem value="mililitros">Mililitros</SelectItem>
                    <SelectItem value="litros">Litros</SelectItem>
                    <SelectItem value="unidades">Unidades</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Ubicación</Label>
                <Select
                  value={form.ubicacionStockId || "_none"}
                  onValueChange={(v) => setForm((f) => ({ ...f, ubicacionStockId: v === "_none" ? "" : v }))}
                >
                  <SelectTrigger><SelectValue placeholder="Sin ubicación" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">Sin ubicación</SelectItem>
                    {ubicaciones.filter((u) => u.estado === "activa").map((u) => (
                      <SelectItem key={u.id} value={String(u.id)}>{u.nombre}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Estado</Label>
                <Select
                  value={form.estado}
                  onValueChange={(v) => setForm((f) => ({ ...f, estado: v as EstadoLote }))}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(ESTADO_LOTE_LABEL) as EstadoLote[])
                      .filter((e) => e !== "descartado")
                      .map((e) => (
                        <SelectItem key={e} value={e}>{ESTADO_LOTE_LABEL[e]}</SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Fecha ingreso</Label>
                <DateInput
                  value={form.fechaIngreso}
                  onChange={(v) => setForm((f) => ({ ...f, fechaIngreso: v }))}
                />
              </div>
              <div className="space-y-1">
                <Label>Fecha vencimiento</Label>
                <DateInput
                  value={form.fechaVencimiento}
                  onChange={(v) => setForm((f) => ({ ...f, fechaVencimiento: v }))}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Observaciones</Label>
              <Textarea
                value={form.observaciones}
                onChange={(e) => setForm((f) => ({ ...f, observaciones: e.target.value }))}
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Guardando…" : editTarget ? "Guardar cambios" : "Crear lote"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Tab Ubicaciones ─────────────────────────────────────────────────────────

type UbicacionForm = {
  codigoUbicacion: string;
  nombre: string;
  tipo: TipoUbicacion;
  descripcion: string;
  estado: "activa" | "inactiva";
};

const EMPTY_UBICACION_FORM: UbicacionForm = {
  codigoUbicacion: "",
  nombre: "",
  tipo: "deposito",
  descripcion: "",
  estado: "activa",
};

function TabUbicaciones({
  ubicaciones,
  onRefresh,
}: {
  ubicaciones: UbicacionStock[];
  onRefresh: () => void;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<UbicacionStock | null>(null);
  const [form, setForm] = useState<UbicacionForm>(EMPTY_UBICACION_FORM);
  const [saving, setSaving] = useState(false);

  function openCreate() {
    setEditTarget(null);
    setForm({ ...EMPTY_UBICACION_FORM, codigoUbicacion: generateCodigo("UB") });
    setDialogOpen(true);
  }

  function openEdit(u: UbicacionStock) {
    setEditTarget(u);
    setForm({
      codigoUbicacion: u.codigoUbicacion,
      nombre: u.nombre,
      tipo: u.tipo,
      descripcion: u.descripcion ?? "",
      estado: u.estado,
    });
    setDialogOpen(true);
  }

  async function handleSave() {
    if (!form.nombre.trim() || !form.codigoUbicacion.trim()) {
      toast.error("Nombre y código son obligatorios.");
      return;
    }
    setSaving(true);
    try {
      const payload: CreateUbicacionPayload = {
        codigoUbicacion: form.codigoUbicacion,
        nombre: form.nombre,
        tipo: form.tipo,
        descripcion: form.descripcion || null,
        estado: form.estado,
      };
      if (editTarget) {
        await updateUbicacion(editTarget.id, payload);
        toast.success("Ubicación actualizada");
      } else {
        await createUbicacion(payload);
        toast.success("Ubicación creada");
      }
      setDialogOpen(false);
      onRefresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo guardar la ubicación.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(u: UbicacionStock) {
    try {
      await deleteUbicacion(u.id);
      toast.success(`${u.nombre} eliminada/inactivada`);
      onRefresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo eliminar la ubicación.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end">
        <Button onClick={openCreate} className="gap-1.5">
          <Plus className="h-4 w-4" />
          Nueva ubicación
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Código</TableHead>
              <TableHead>Nombre</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Descripción</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="w-24 text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ubicaciones.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                  No hay ubicaciones registradas.
                </TableCell>
              </TableRow>
            ) : (
              ubicaciones.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-mono text-xs text-muted-foreground">{u.codigoUbicacion}</TableCell>
                  <TableCell className="font-medium">{u.nombre}</TableCell>
                  <TableCell>{TIPO_UBICACION_LABEL[u.tipo]}</TableCell>
                  <TableCell className="text-muted-foreground">{u.descripcion ?? "—"}</TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        u.estado === "activa"
                          ? "border-emerald-200 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "border-slate-200 bg-slate-100/50 text-slate-400"
                      }
                    >
                      {u.estado === "activa" ? "Activa" : "Inactiva"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEdit(u)}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Editar
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={() => handleDelete(u)}
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          {u.estado === "activa" ? "Inactivar" : "Eliminar"}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>{editTarget ? "Editar ubicación" : "Nueva ubicación de stock"}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto grid gap-4 py-2">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Código</Label>
                <Input
                  value={form.codigoUbicacion}
                  onChange={(e) => setForm((f) => ({ ...f, codigoUbicacion: e.target.value }))}
                  disabled={!!editTarget}
                />
              </div>
              <div className="space-y-1">
                <Label>Nombre *</Label>
                <Input
                  value={form.nombre}
                  onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Tipo</Label>
                <Select
                  value={form.tipo}
                  onValueChange={(v) => setForm((f) => ({ ...f, tipo: v as TipoUbicacion }))}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(TIPO_UBICACION_LABEL) as TipoUbicacion[]).map((t) => (
                      <SelectItem key={t} value={t}>{TIPO_UBICACION_LABEL[t]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Estado</Label>
                <Select
                  value={form.estado}
                  onValueChange={(v) => setForm((f) => ({ ...f, estado: v as "activa" | "inactiva" }))}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="activa">Activa</SelectItem>
                    <SelectItem value="inactiva">Inactiva</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Descripción</Label>
              <Textarea
                value={form.descripcion}
                onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Guardando…" : editTarget ? "Guardar cambios" : "Crear ubicación"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────

function CatalogPage() {
  const [summary, setSummary] = useState<ProductBatchSummary | null>(null);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [lotes, setLotes] = useState<LoteProducto[]>([]);
  const [ubicaciones, setUbicaciones] = useState<UbicacionStock[]>([]);
  const [categorias, setCategorias] = useState<CategoriaProducto[]>([]);
  const [genetics, setGenetics] = useState<Genetics[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes, prodRes, lotesRes, ubRes, catRes, genRes] = await Promise.all([
        getProductBatchSummary(),
        getProductos(),
        getLotesProducto(),
        getUbicaciones(),
        getCategorias(),
        getGenetics(),
      ]);
      setSummary(sumRes);
      setProductos(prodRes);
      setLotes(lotesRes);
      setUbicaciones(ubRes);
      setCategorias(catRes);
      setGenetics(genRes);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudieron cargar los datos de productos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadAll(); }, [loadAll]);

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Productos · Stock</h1>
          <p className="text-sm text-muted-foreground">Control de productos, lotes y ubicaciones de stock.</p>
        </div>
        {loading && (
          <span className="text-sm text-muted-foreground">Cargando…</span>
        )}
      </div>

      <KpiCards summary={summary} />

      <Tabs defaultValue="productos">
        <div className="overflow-x-auto pb-0.5">
          <TabsList className="mb-2 w-max">
            <TabsTrigger value="productos" className="gap-2">
              <Package className="h-4 w-4" />
              Productos
            </TabsTrigger>
            <TabsTrigger value="insumos" className="gap-2">
              <FlaskConical className="h-4 w-4" />
              Insumos
            </TabsTrigger>
            <TabsTrigger value="inventario" className="gap-2">
              <ClipboardList className="h-4 w-4" />
              Inventario
            </TabsTrigger>
            <TabsTrigger value="lotes" className="gap-2">
              <BoxIcon className="h-4 w-4" />
              Lotes
            </TabsTrigger>
            {/* Ubicaciones oculto: no relevante para demo */}
          </TabsList>
        </div>

        <TabsContent value="productos">
          <TabProductos
            productos={productos}
            categorias={categorias}
            onRefresh={loadAll}
            config={{
              tiposPermitidos: ["flor", "aceite", "extracto", "comestible"],
              tipoDefault: "flor",
              codigoPrefix: "PROD",
              labelNuevo: "Nuevo producto",
              labelEntidad: "producto",
              mostrarSelectorTipo: true,
              mostrarTrazabilidad: true,
              requiereLoteDefault: true,
              requiereTrazabilidadDefault: true,
              unidadDefault: "gramos",
            }}
          />
        </TabsContent>

        <TabsContent value="insumos">
          <TabProductos
            productos={productos}
            categorias={categorias}
            onRefresh={loadAll}
            config={{
              tiposPermitidos: ["insumo"],
              tipoDefault: "insumo",
              codigoPrefix: "INS",
              labelNuevo: "Nuevo insumo",
              labelEntidad: "insumo",
              mostrarSelectorTipo: false,
              mostrarTrazabilidad: true,
              mostrarCantidad: true,
              requiereLoteDefault: false,
              requiereTrazabilidadDefault: false,
              unidadDefault: "unidades",
            }}
          />
        </TabsContent>

        <TabsContent value="inventario">
          <TabProductos
            productos={productos}
            categorias={categorias}
            onRefresh={loadAll}
            config={{
              tiposPermitidos: ["otro"],
              tipoDefault: "otro",
              codigoPrefix: "INV",
              labelNuevo: "Nuevo artículo",
              labelEntidad: "artículo",
              mostrarSelectorTipo: false,
              mostrarTrazabilidad: false,
              mostrarCantidad: true,
              requiereLoteDefault: false,
              requiereTrazabilidadDefault: false,
              unidadDefault: "unidades",
            }}
          />
        </TabsContent>

        <TabsContent value="lotes">
          <TabLotes
            lotes={lotes}
            productos={productos}
            ubicaciones={ubicaciones}
            genetics={genetics}
            onRefresh={loadAll}
          />
        </TabsContent>

        {/* TabContent ubicaciones oculto */}
      </Tabs>
    </div>
  );
}
