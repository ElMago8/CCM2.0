import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertCircle, AlertTriangle, Droplets, Eye, FlaskConical, Leaf, MoreHorizontal, Pencil, Plus, Sprout, Trash2, X } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DateInput } from "@/components/ui/date-input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useSortable } from "@/hooks/useSortable";
import { SortHead } from "@/components/ui/sort-head";
import { getGrowBeds } from "@/services/growBedService";
import { getGrowRooms } from "@/services/growRoomService";
import { getMotherPlants } from "@/services/motherPlantService";
import { getPlants } from "@/services/plantService";
import {
  createMeasurement,
  deleteMeasurement,
  getLocalMeasurementStatus,
  getMeasurements,
  updateMeasurement,
  type MeasurementFilters,
} from "@/services/measurementService";
import type {
  CultivationMeasurement,
  GrowBed,
  GrowRoom,
  MeasurementMethod,
  MeasurementStatus,
  MeasurementType,
  MotherPlant,
  Plant,
} from "@/types/cultivation";

export const Route = createFileRoute("/app/cultivo/mediciones")({
  validateSearch: (search: Record<string, unknown>) => ({
    roomId: typeof search.roomId === "string" ? search.roomId : undefined,
    bedId: typeof search.bedId === "string" ? search.bedId : undefined,
  }),
  head: () => ({ meta: [{ title: "Mediciones PH / PPM - Cannabis Club Manager" }] }),
  component: MeasurementsPage,
});

type MeasurementForm = {
  measurementType: MeasurementType;
  date: string;
  time: string;
  roomId: string;
  bedId: string;
  plantId: string;
  motherPlantId: string;
  batchId: string;
  substratePH: string;
  substratePPM: string;
  substrateEC: string;
  liquidPH: string;
  liquidPPM: string;
  liquidEC: string;
  runoffPH: string;
  runoffPPM: string;
  runoffEC: string;
  waterTempC: string;
  substrateTempC: string;
  measurementMethod: MeasurementMethod;
  responsibleName: string;
  notes: string;
};

const today = new Date().toISOString().slice(0, 10);

const initialForm: MeasurementForm = {
  measurementType: "mixed",
  date: today,
  time: new Date().toTimeString().slice(0, 5),
  roomId: "none",
  bedId: "none",
  plantId: "none",
  motherPlantId: "none",
  batchId: "",
  substratePH: "",
  substratePPM: "",
  substrateEC: "",
  liquidPH: "",
  liquidPPM: "",
  liquidEC: "",
  runoffPH: "",
  runoffPPM: "",
  runoffEC: "",
  waterTempC: "",
  substrateTempC: "",
  measurementMethod: "gota",
  responsibleName: "Operador demo",
  notes: "",
};

const STATUS_LABEL: Record<MeasurementStatus, string> = {
  normal: "Normal",
  observation: "Observacion",
  alert: "Alerta",
  critical: "Critico",
};

const STATUS_CLASS: Record<MeasurementStatus, string> = {
  normal: "border-emerald-200 bg-emerald-500/10 text-emerald-700",
  observation: "border-sky-200 bg-sky-500/10 text-sky-700",
  alert: "border-amber-200 bg-amber-500/10 text-amber-700",
  critical: "border-red-200 bg-red-500/10 text-red-700",
};

const TYPE_LABEL: Record<MeasurementType, string> = {
  substrate: "Sustrato",
  liquid_input: "Liquido entrada",
  runoff: "Drenaje",
  mixed: "Mixta",
  corrective: "Correctiva",
  routine_check: "Control rutinario",
};

const METHOD_LABEL: Record<MeasurementMethod, string> = {
  gota: "Gota",
  sensor: "Sensor",
  riego_continuo: "Riego continuo",
  riego_manual: "Riego manual",
  otro: "Otro",
};

function optionalNumber(value: string) {
  return value === "" ? undefined : Number(value);
}

function latestValue(measurements: CultivationMeasurement[], key: keyof CultivationMeasurement) {
  return measurements.find((item) => typeof item[key] === "number")?.[key] as number | undefined;
}

function statusBadge(status: MeasurementStatus) {
  return <Badge variant="outline" className={STATUS_CLASS[status]}>{STATUS_LABEL[status]}</Badge>;
}

function measurementToForm(m: CultivationMeasurement): MeasurementForm {
  return {
    measurementType: m.measurementType,
    date: m.date,
    time: m.time,
    roomId: m.roomId ?? "none",
    bedId: m.bedId ?? "none",
    plantId: m.plantId ?? "none",
    motherPlantId: m.motherPlantId ?? "none",
    batchId: m.batchId ?? "",
    substratePH: m.substratePH != null ? String(m.substratePH) : "",
    substratePPM: m.substratePPM != null ? String(m.substratePPM) : "",
    substrateEC: m.substrateEC != null ? String(m.substrateEC) : "",
    liquidPH: m.liquidPH != null ? String(m.liquidPH) : "",
    liquidPPM: m.liquidPPM != null ? String(m.liquidPPM) : "",
    liquidEC: m.liquidEC != null ? String(m.liquidEC) : "",
    runoffPH: m.runoffPH != null ? String(m.runoffPH) : "",
    runoffPPM: m.runoffPPM != null ? String(m.runoffPPM) : "",
    runoffEC: m.runoffEC != null ? String(m.runoffEC) : "",
    waterTempC: m.waterTempC != null ? String(m.waterTempC) : "",
    substrateTempC: m.substrateTempC != null ? String(m.substrateTempC) : "",
    measurementMethod: m.measurementMethod ?? "gota",
    responsibleName: m.responsibleName ?? "",
    notes: m.notes ?? "",
  };
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border/50 py-2 last:border-0">
      <span className="shrink-0 text-xs text-muted-foreground">{label}</span>
      <span className="text-right text-sm font-medium">{value ?? "-"}</span>
    </div>
  );
}

function MeasurementsPage() {
  const { roomId: prefillRoomId, bedId: prefillBedId } = Route.useSearch();
  const [rooms, setRooms] = useState<GrowRoom[]>([]);
  const [beds, setBeds] = useState<GrowBed[]>([]);
  const [plants, setPlants] = useState<Plant[]>([]);
  const [mothers, setMothers] = useState<MotherPlant[]>([]);
  const [measurements, setMeasurements] = useState<CultivationMeasurement[]>([]);
  const [form, setForm] = useState<MeasurementForm>(() => ({
    ...initialForm,
    roomId: prefillRoomId ?? "none",
    bedId: prefillBedId ?? "none",
  }));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewItem, setViewItem] = useState<CultivationMeasurement | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    dateFrom: "",
    dateTo: "",
    roomId: "all",
    bedId: "all",
    plantId: "all",
    motherPlantId: "all",
    measurementType: "all",
    status: "all",
  });
  const [message, setMessage] = useState("");
  const formRef = useRef<HTMLDivElement>(null);

  async function loadMeasurements(nextFilters = filters) {
    const apiFilters: MeasurementFilters = {};
    if (nextFilters.dateFrom) apiFilters.dateFrom = nextFilters.dateFrom;
    if (nextFilters.dateTo) apiFilters.dateTo = nextFilters.dateTo;
    if (nextFilters.roomId !== "all") apiFilters.roomId = nextFilters.roomId;
    if (nextFilters.bedId !== "all") apiFilters.bedId = nextFilters.bedId;
    if (nextFilters.plantId !== "all") apiFilters.plantId = nextFilters.plantId;
    if (nextFilters.motherPlantId !== "all") apiFilters.motherPlantId = nextFilters.motherPlantId;
    if (nextFilters.measurementType !== "all") apiFilters.measurementType = nextFilters.measurementType as MeasurementType;
    if (nextFilters.status !== "all") apiFilters.status = nextFilters.status as MeasurementStatus;
    setMeasurements(await getMeasurements(apiFilters));
  }

  useEffect(() => {
    void Promise.all([getGrowRooms(), getGrowBeds(), getPlants(), getMotherPlants()]).then(
      ([nextRooms, nextBeds, nextPlants, nextMothers]) => {
        setRooms(nextRooms);
        setBeds(nextBeds);
        setPlants(nextPlants);
        setMothers(nextMothers);
      },
    );
  }, []);

  useEffect(() => {
    void loadMeasurements(filters);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.dateFrom, filters.dateTo, filters.roomId, filters.bedId, filters.plantId, filters.motherPlantId, filters.measurementType, filters.status]);

  const plantsForBed = useMemo(() => {
    if (form.bedId === "none") return [];
    // GrowBed.id es "1" pero Plant.bedId llega como "camilla-1" desde la API
    return plants.filter((p) => p.bedId === form.bedId || p.bedId === `camilla-${form.bedId}`);
  }, [plants, form.bedId]);

  const flatMeasurements = useMemo(() => measurements.map((m) => ({
    ...m,
    _roomName: rooms.find((r) => r.id === m.roomId)?.name ?? m.roomId ?? "-",
    _bedName:  beds.find((b) => b.id === m.bedId)?.name  ?? "-",
  })), [measurements, rooms, beds]);

  const { sorted, col: sCol, dir: sDir, toggle: sort } = useSortable(flatMeasurements);

  // Mantener viewItem sincronizado con el estado actualizado de measurements
  const viewItemFresh = useMemo(
    () => viewItem ? (measurements.find((m) => m.id === viewItem.id) ?? viewItem) : null,
    [viewItem, measurements],
  );

  const summary = useMemo(() => {
    const latest = measurements.slice(0, 6);
    return {
      latestMeasurements: latest,
      latestLiquidPH: latestValue(measurements, "liquidPH"),
      latestSubstratePH: latestValue(measurements, "substratePH"),
      latestLiquidPPM: latestValue(measurements, "liquidPPM"),
      latestSubstratePPM: latestValue(measurements, "substratePPM"),
      alertsCount: measurements.filter((item) => item.status === "alert").length,
      criticalCount: measurements.filter((item) => item.status === "critical").length,
    };
  }, [measurements]);

  const previewStatus = getLocalMeasurementStatus({
    substratePH: optionalNumber(form.substratePH),
    substratePPM: optionalNumber(form.substratePPM),
    liquidPH: optionalNumber(form.liquidPH),
    liquidPPM: optionalNumber(form.liquidPPM),
  });

  function roomName(id?: string) {
    if (!id) return "-";
    return rooms.find((room) => room.id === id)?.name ?? id;
  }

  function bedName(id?: string) {
    if (!id) return "-";
    return beds.find((bed) => bed.id === id)?.name ?? id;
  }

  function plantName(id?: string) {
    if (!id) return "-";
    return plants.find((plant) => plant.id === id)?.internalCode ?? id;
  }

  function motherName(id?: string) {
    if (!id) return "-";
    return mothers.find((mother) => mother.id === id)?.code ?? id;
  }

  function handleEdit(item: CultivationMeasurement) {
    setEditingId(item.id);
    setForm(measurementToForm(item));
    setMessage("");
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(initialForm);
    setMessage("");
  }

  async function handleSave() {
    if (!form.date || !form.time) {
      setMessage("Fecha y hora son obligatorias.");
      return;
    }
    if (form.roomId === "none") {
      setMessage("Selecciona una sala.");
      return;
    }

    const payload = {
      measurementType: form.measurementType,
      date: form.date,
      time: form.time,
      roomId: form.roomId === "none" ? undefined : form.roomId,
      bedId: form.bedId === "none" ? undefined : form.bedId,
      plantId: form.plantId === "none" ? undefined : form.plantId,
      motherPlantId: form.motherPlantId === "none" ? undefined : form.motherPlantId,
      batchId: form.batchId || undefined,
      relatedModule: form.motherPlantId !== "none" ? "mother" : form.plantId !== "none" ? "plant" : form.bedId !== "none" ? "bed" : "general",
      substratePH: optionalNumber(form.substratePH),
      substratePPM: optionalNumber(form.substratePPM),
      substrateEC: optionalNumber(form.substrateEC),
      liquidPH: optionalNumber(form.liquidPH),
      liquidPPM: optionalNumber(form.liquidPPM),
      liquidEC: optionalNumber(form.liquidEC),
      runoffPH: optionalNumber(form.runoffPH),
      runoffPPM: optionalNumber(form.runoffPPM),
      runoffEC: optionalNumber(form.runoffEC),
      waterTempC: optionalNumber(form.waterTempC),
      substrateTempC: optionalNumber(form.substrateTempC),
      measurementMethod: form.measurementMethod,
      responsibleName: form.responsibleName || undefined,
      notes: form.notes || undefined,
    } as const;

    try {
      if (editingId) {
        await updateMeasurement(editingId, payload);
        await loadMeasurements();
        setMessage("Medicion actualizada correctamente.");
        setEditingId(null);
        setForm(initialForm);
      } else {
        const created = await createMeasurement(payload);
        setForm((current) => ({ ...initialForm, roomId: current.roomId, bedId: current.bedId }));
        setMessage(`Medicion guardada con estado ${STATUS_LABEL[created.status]}.`);
        await loadMeasurements();
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "No se pudo guardar la medicion.");
    }
  }

  async function handleDelete() {
    if (!confirmDeleteId) return;
    await deleteMeasurement(confirmDeleteId);
    setMeasurements((current) => current.filter((m) => m.id !== confirmDeleteId));
    if (editingId === confirmDeleteId) cancelEdit();
    setConfirmDeleteId(null);
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Mediciones PH / PPM</h1>
        <p className="text-sm text-muted-foreground">Control quimico de liquidos, sustrato y drenaje.</p>
      </header>

      <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
          {([
            { label: "Ultimo PH liquido",   value: summary.latestLiquidPH ?? "-",    Icon: Droplets,      accent: "bg-sky-500",    panel: "bg-sky-500/10",    iconClass: "text-sky-600 dark:text-sky-400" },
            { label: "Ultimo PH sustrato",  value: summary.latestSubstratePH ?? "-", Icon: Sprout,        accent: "bg-lime-500",   panel: "bg-lime-500/10",   iconClass: "text-lime-600 dark:text-lime-400" },
            { label: "Ultimo PPM liquido",  value: summary.latestLiquidPPM ?? "-",   Icon: FlaskConical,  accent: "bg-teal-500",   panel: "bg-teal-500/10",   iconClass: "text-teal-600 dark:text-teal-400" },
            { label: "Ultimo PPM sustrato", value: summary.latestSubstratePPM ?? "-", Icon: Leaf,         accent: "bg-emerald-500", panel: "bg-emerald-500/10", iconClass: "text-emerald-600 dark:text-emerald-400" },
            { label: "En alerta",           value: summary.alertsCount,              Icon: AlertTriangle, accent: "bg-amber-500",  panel: "bg-amber-500/10",  iconClass: "text-amber-600 dark:text-amber-400" },
            { label: "Criticas",            value: summary.criticalCount,            Icon: AlertCircle,   accent: "bg-red-500",    panel: "bg-red-500/10",    iconClass: "text-red-600 dark:text-red-400" },
          ] as const).map(({ label, value, Icon, accent, panel, iconClass }) => (
            <div key={label} className={`relative overflow-hidden rounded-lg ${panel} px-5 py-4`}>
              <span className={`absolute left-0 top-3 h-[calc(100%-1.5rem)] w-1 rounded-r-full ${accent}`} />
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{label}</p>
                  <p className="mt-2 font-mono text-3xl font-semibold leading-none text-foreground">{value}</p>
                </div>
                <Icon className={`mt-1 h-5 w-5 shrink-0 ${iconClass}`} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[440px_1fr] [&>*]:min-w-0">
        {/* ─── Formulario ─── */}
        <div ref={formRef}>
          <Card className={editingId ? "ring-2 ring-primary/40" : ""}>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle>{editingId ? "Editando medicion" : "Nueva medicion"}</CardTitle>
                  <CardDescription>El estado se calcula automaticamente al guardar.</CardDescription>
                </div>
                {editingId ? (
                  <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={cancelEdit} title="Cancelar edición">
                    <X className="h-4 w-4" />
                  </Button>
                ) : null}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2 sm:col-span-2">
                  <Label>Tipo de medicion</Label>
                  <Select value={form.measurementType} onValueChange={(measurementType) => setForm({ ...form, measurementType: measurementType as MeasurementType })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(TYPE_LABEL).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label>Fecha</Label><DateInput value={form.date} onChange={(v) => setForm({ ...form, date: v })} /></div>
                <div className="space-y-2"><Label>Hora</Label><Input type="time" value={form.time} onChange={(event) => setForm({ ...form, time: event.target.value })} /></div>
                <div className="space-y-2 sm:col-span-2">
                  <Label>Sala</Label>
                  <Select value={form.roomId} onValueChange={(roomId) => setForm({ ...form, roomId, bedId: "none", plantId: "none" })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="none">Sin sala</SelectItem>{rooms.map((room) => <SelectItem key={room.id} value={room.id}>{room.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label>Camilla</Label><Select value={form.bedId} onValueChange={(bedId) => setForm({ ...form, bedId, plantId: "none" })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Sin camilla</SelectItem>{beds.map((bed) => <SelectItem key={bed.id} value={bed.id}>{bed.name}</SelectItem>)}</SelectContent></Select></div>
                <div className="space-y-2"><Label>Planta</Label><Select value={form.plantId} onValueChange={(plantId) => setForm({ ...form, plantId })} disabled={form.bedId === "none"}><SelectTrigger><SelectValue placeholder={form.bedId === "none" ? "Seleccioná una camilla" : "Sin planta"} /></SelectTrigger><SelectContent><SelectItem value="none">Sin planta</SelectItem>{plantsForBed.map((plant) => <SelectItem key={plant.id} value={plant.id}>{plant.internalCode}</SelectItem>)}</SelectContent></Select></div>
                <div className="space-y-2"><Label>Madre</Label><Select value={form.motherPlantId} onValueChange={(motherPlantId) => setForm({ ...form, motherPlantId })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Sin madre</SelectItem>{mothers.map((mother) => <SelectItem key={mother.id} value={mother.id}>{mother.code}</SelectItem>)}</SelectContent></Select></div>
                <div className="space-y-2"><Label>Lote</Label><Input value={form.batchId} onChange={(event) => setForm({ ...form, batchId: event.target.value })} /></div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-2"><Label>PH sustrato</Label><Input type="number" min={0} max={14} value={form.substratePH} onChange={(event) => setForm({ ...form, substratePH: event.target.value })} /></div>
                <div className="space-y-2"><Label>PPM sustrato</Label><Input type="number" min={0} value={form.substratePPM} onChange={(event) => setForm({ ...form, substratePPM: event.target.value })} /></div>
                <div className="space-y-2"><Label>EC sustrato</Label><Input type="number" min={0} value={form.substrateEC} onChange={(event) => setForm({ ...form, substrateEC: event.target.value })} /></div>
                <div className="space-y-2"><Label>PH liquido</Label><Input type="number" min={0} max={14} value={form.liquidPH} onChange={(event) => setForm({ ...form, liquidPH: event.target.value })} /></div>
                <div className="space-y-2"><Label>PPM liquido</Label><Input type="number" min={0} value={form.liquidPPM} onChange={(event) => setForm({ ...form, liquidPPM: event.target.value })} /></div>
                <div className="space-y-2"><Label>EC liquido</Label><Input type="number" min={0} value={form.liquidEC} onChange={(event) => setForm({ ...form, liquidEC: event.target.value })} /></div>
                <div className="space-y-2"><Label>PH drenaje</Label><Input type="number" min={0} max={14} value={form.runoffPH} onChange={(event) => setForm({ ...form, runoffPH: event.target.value })} /></div>
                <div className="space-y-2"><Label>PPM drenaje</Label><Input type="number" min={0} value={form.runoffPPM} onChange={(event) => setForm({ ...form, runoffPPM: event.target.value })} /></div>
                <div className="space-y-2"><Label>EC drenaje</Label><Input type="number" min={0} value={form.runoffEC} onChange={(event) => setForm({ ...form, runoffEC: event.target.value })} /></div>
                <div className="space-y-2"><Label>Temp. agua</Label><Input type="number" min={0} max={50} value={form.waterTempC} onChange={(event) => setForm({ ...form, waterTempC: event.target.value })} /></div>
                <div className="space-y-2"><Label>Temp. sustrato</Label><Input type="number" min={0} max={50} value={form.substrateTempC} onChange={(event) => setForm({ ...form, substrateTempC: event.target.value })} /></div>
                <div className="space-y-2">
                  <Label>Metodo</Label>
                  <Select value={form.measurementMethod} onValueChange={(measurementMethod) => setForm({ ...form, measurementMethod: measurementMethod as MeasurementMethod })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(METHOD_LABEL).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2"><Label>Responsable</Label><Input value={form.responsibleName} onChange={(event) => setForm({ ...form, responsibleName: event.target.value })} /></div>
              <div className="space-y-2"><Label>Observaciones</Label><Textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></div>
              <div className="flex items-center justify-between rounded-md border bg-muted/40 px-3 py-2 text-sm">
                <span>Estado previsto</span>
                {statusBadge(previewStatus)}
              </div>
              {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
              <div className="flex gap-2">
                {editingId ? (
                  <Button variant="outline" className="flex-1" onClick={cancelEdit}>
                    Cancelar
                  </Button>
                ) : null}
                <Button className="flex-1 gap-2" onClick={() => void handleSave()}>
                  {editingId ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  {editingId ? "Actualizar medicion" : "Guardar medicion"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ─── Historial ─── */}
        <Card>
          <CardHeader>
            <CardTitle>Historial</CardTitle>
            <CardDescription>Mediciones por sala, camilla, planta, madre y lote.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <DateInput className="h-8 w-36 text-xs" value={filters.dateFrom} onChange={(v) => setFilters({ ...filters, dateFrom: v })} />
              <DateInput className="h-8 w-36 text-xs" value={filters.dateTo} onChange={(v) => setFilters({ ...filters, dateTo: v })} />
              <Select value={filters.roomId} onValueChange={(roomId) => setFilters({ ...filters, roomId })}>
                <SelectTrigger className="h-8 w-36 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="all">Todas las salas</SelectItem>{rooms.map((room) => <SelectItem key={room.id} value={room.id}>{room.name}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={filters.bedId} onValueChange={(bedId) => setFilters({ ...filters, bedId })}>
                <SelectTrigger className="h-8 w-36 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="all">Todas las camillas</SelectItem>{beds.map((bed) => <SelectItem key={bed.id} value={bed.id}>{bed.name}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={filters.measurementType} onValueChange={(measurementType) => setFilters({ ...filters, measurementType })}>
                <SelectTrigger className="h-8 w-40 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="all">Todos los tipos</SelectItem>{Object.entries(TYPE_LABEL).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={filters.status} onValueChange={(status) => setFilters({ ...filters, status })}>
                <SelectTrigger className="h-8 w-36 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="all">Todos los estados</SelectItem>{Object.entries(STATUS_LABEL).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
              </Select>
            </div>

            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <SortHead label="Tipo"        sortKey="measurementType" col={sCol} dir={sDir} onSort={sort} />
                    <SortHead label="Sala"        sortKey="_roomName"       col={sCol} dir={sDir} onSort={sort} />
                    <SortHead label="Camilla"     sortKey="_bedName"        col={sCol} dir={sDir} onSort={sort} />
                    <TableHead>Planta/Madre</TableHead>
                    <SortHead label="PH liq."    sortKey="liquidPH"        col={sCol} dir={sDir} onSort={sort} />
                    <SortHead label="PPM liq."   sortKey="liquidPPM"       col={sCol} dir={sDir} onSort={sort} />
                    <SortHead label="PH sust."   sortKey="substratePH"     col={sCol} dir={sDir} onSort={sort} />
                    <SortHead label="PPM sust."  sortKey="substratePPM"    col={sCol} dir={sDir} onSort={sort} />
                    <SortHead label="PH dren."   sortKey="runoffPH"        col={sCol} dir={sDir} onSort={sort} />
                    <SortHead label="PPM dren."  sortKey="runoffPPM"       col={sCol} dir={sDir} onSort={sort} />
                    <SortHead label="Estado"      sortKey="status"          col={sCol} dir={sDir} onSort={sort} />
                    <SortHead label="Responsable" sortKey="responsibleName" col={sCol} dir={sDir} onSort={sort} />
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sorted.map((item) => (
                    <TableRow key={item.id} className={editingId === item.id ? "bg-primary/5" : ""}>
                      <TableCell>{TYPE_LABEL[item.measurementType]}</TableCell>
                      <TableCell>{roomName(item.roomId)}</TableCell>
                      <TableCell>{bedName(item.bedId)}</TableCell>
                      <TableCell>{item.plantId ? plantName(item.plantId) : motherName(item.motherPlantId)}</TableCell>
                      <TableCell className="font-mono text-xs">{item.liquidPH ?? "-"}</TableCell>
                      <TableCell className="font-mono text-xs">{item.liquidPPM ?? "-"}</TableCell>
                      <TableCell className="font-mono text-xs">{item.substratePH ?? "-"}</TableCell>
                      <TableCell className="font-mono text-xs">{item.substratePPM ?? "-"}</TableCell>
                      <TableCell className="font-mono text-xs">{item.runoffPH ?? "-"}</TableCell>
                      <TableCell className="font-mono text-xs">{item.runoffPPM ?? "-"}</TableCell>
                      <TableCell>{statusBadge(item.status)}</TableCell>
                      <TableCell>{item.responsibleName ?? "-"}</TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-7 w-7">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => setViewItem(item)}>
                              <Eye className="mr-2 h-4 w-4" />
                              Ver
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleEdit(item)}>
                              <Pencil className="mr-2 h-4 w-4" />
                              Editar
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onClick={() => setConfirmDeleteId(item.id)}
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Borrar
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ─── Modal Ver ─── */}
      <Dialog open={!!viewItem} onOpenChange={(open) => !open && setViewItem(null)}>
        <DialogContent className="max-h-[90vh] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Detalle de medicion</DialogTitle>
          </DialogHeader>
          {viewItemFresh ? (
            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              <div className="flex items-center gap-2">
                {statusBadge(viewItemFresh.status)}
                <span className="text-sm text-muted-foreground">{TYPE_LABEL[viewItemFresh.measurementType]}</span>
              </div>

              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">General</p>
                <div className="rounded-lg border bg-muted/30 px-4">
                  <DetailRow label="Fecha" value={viewItemFresh.date} />
                  <DetailRow label="Hora" value={viewItemFresh.time} />
                  <DetailRow label="Sala" value={roomName(viewItemFresh.roomId)} />
                  <DetailRow label="Camilla" value={bedName(viewItemFresh.bedId)} />
                  <DetailRow label="Planta" value={viewItemFresh.plantId ? plantName(viewItemFresh.plantId) : undefined} />
                  <DetailRow label="Madre" value={viewItemFresh.motherPlantId ? motherName(viewItemFresh.motherPlantId) : undefined} />
                  <DetailRow label="Lote" value={viewItemFresh.batchId} />
                  <DetailRow label="Metodo" value={viewItemFresh.measurementMethod ? METHOD_LABEL[viewItemFresh.measurementMethod] : undefined} />
                  <DetailRow label="Responsable" value={viewItemFresh.responsibleName} />
                </div>
              </div>

              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Liquido</p>
                <div className="rounded-lg border bg-muted/30 px-4">
                  <DetailRow label="PH liquido" value={viewItemFresh.liquidPH != null ? `${viewItemFresh.liquidPH}` : undefined} />
                  <DetailRow label="PPM liquido" value={viewItemFresh.liquidPPM != null ? `${viewItemFresh.liquidPPM} ppm` : undefined} />
                  <DetailRow label="EC liquido" value={viewItemFresh.liquidEC != null ? `${viewItemFresh.liquidEC} mS/cm` : undefined} />
                </div>
              </div>

              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Sustrato</p>
                <div className="rounded-lg border bg-muted/30 px-4">
                  <DetailRow label="PH sustrato" value={viewItemFresh.substratePH != null ? `${viewItemFresh.substratePH}` : undefined} />
                  <DetailRow label="PPM sustrato" value={viewItemFresh.substratePPM != null ? `${viewItemFresh.substratePPM} ppm` : undefined} />
                  <DetailRow label="EC sustrato" value={viewItemFresh.substrateEC != null ? `${viewItemFresh.substrateEC} mS/cm` : undefined} />
                  <DetailRow label="Temp. sustrato" value={viewItemFresh.substrateTempC != null ? `${viewItemFresh.substrateTempC} °C` : undefined} />
                </div>
              </div>

              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Drenaje</p>
                <div className="rounded-lg border bg-muted/30 px-4">
                  <DetailRow label="PH drenaje" value={viewItemFresh.runoffPH != null ? `${viewItemFresh.runoffPH}` : undefined} />
                  <DetailRow label="PPM drenaje" value={viewItemFresh.runoffPPM != null ? `${viewItemFresh.runoffPPM} ppm` : undefined} />
                  <DetailRow label="EC drenaje" value={viewItemFresh.runoffEC != null ? `${viewItemFresh.runoffEC} mS/cm` : undefined} />
                  <DetailRow label="Temp. agua" value={viewItemFresh.waterTempC != null ? `${viewItemFresh.waterTempC} °C` : undefined} />
                </div>
              </div>

              {viewItemFresh.notes ? (
                <div>
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Observaciones</p>
                  <p className="rounded-lg border bg-muted/30 px-4 py-3 text-sm">{viewItemFresh.notes}</p>
                </div>
              ) : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* ─── Confirmación borrar ─── */}
      <AlertDialog open={!!confirmDeleteId} onOpenChange={(open) => !open && setConfirmDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar medicion?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta accion no se puede deshacer. El registro sera eliminado permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => void handleDelete()}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
