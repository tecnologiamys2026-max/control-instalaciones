"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BellRing,
  Bot,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  ListChecks,
  MessageCircle,
  PauseCircle,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Server,
  Settings2,
  Trash2,
  User,
  UserCheck,
  X,
} from "lucide-react";

const STATUS_META = {
  EN_PROCESO: {
    label: "En proceso",
    badge: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  },
  EN_SEGUIMIENTO: {
    label: "En seguimiento",
    badge: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  COMPLETADO: {
    label: "Completado",
    badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  PAUSADO: {
    label: "Pausado",
    badge: "bg-slate-500/20 text-slate-300 border-slate-500/30",
  },
};

const FOLLOW_UP_STAGES = {
  DIA_SIGUIENTE: {
    label: "Día siguiente",
    shortLabel: "Día +1",
    nextStage: "SEMANAL",
    nextDays: 6,
    hint: "Verificar que estén saliendo los mensajes desde la plataforma ISP.",
  },
  SEMANAL: {
    label: "Semanal (7d)",
    shortLabel: "Semanal",
    nextStage: "QUINCENAL",
    nextDays: 8,
    hint: "Revisión de la primera semana de operación con el cliente.",
  },
  QUINCENAL: {
    label: "Quincenal (15d)",
    shortLabel: "Quincenal",
    nextStage: "MENSUAL",
    nextDays: 15,
    hint: "Revisión de mitad de mes y estabilidad de envíos.",
  },
  MENSUAL: {
    label: "Mensual (30d)",
    shortLabel: "Mensual",
    nextStage: "COMPLETADO",
    nextDays: 0,
    hint: "Cierre y evaluación del primer mes completo.",
  },
  COMPLETADO: {
    label: "1er mes completado",
    shortLabel: "Cerrado",
    nextStage: "COMPLETADO",
    nextDays: 0,
    hint: "Seguimiento del primer mes finalizado.",
  },
};

const STAGE_ORDER = ["DIA_SIGUIENTE", "SEMANAL", "QUINCENAL", "MENSUAL"];

function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("es-VE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("es-VE", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getFollowUpState(client) {
  if (!client.nextFollowUpDate || client.status === "COMPLETADO" || client.followUpStage === "COMPLETADO") {
    return { kind: "none", label: "Sin seguimiento pendiente" };
  }
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrowStart = new Date(todayStart);
  tomorrowStart.setDate(tomorrowStart.getDate() + 1);
  const target = new Date(client.nextFollowUpDate);

  if (target < todayStart) {
    return { kind: "overdue", label: `Vencido (${formatDate(target)})` };
  }
  if (target < tomorrowStart) {
    return { kind: "today", label: "Toca hoy" };
  }
  return { kind: "upcoming", label: `Próx: ${formatDate(target)}` };
}

function buildWhatsAppUrl(phone, contactName, businessName) {
  const digits = (phone || "").replace(/\D/g, "");
  if (!digits) return null;
  const text = encodeURIComponent(
    `Hola ${contactName}, te escribo para hacer seguimiento a la instalación de ${businessName}. ¿Cómo va funcionando el bot y la mensajería?`
  );
  return `https://wa.me/${digits}?text=${text}`;
}

function buildFollowUpDefaults(client) {
  const stageKey = client?.followUpStage || "DIA_SIGUIENTE";
  const stageMeta = FOLLOW_UP_STAGES[stageKey] || FOLLOW_UP_STAGES.DIA_SIGUIENTE;
  return {
    dayLabel: stageMeta.label,
    notes: "",
    messagingVerified: true,
    advanceStage: true,
    nextFollowUpDays: String(stageMeta.nextDays || 7),
    markCompleted: stageKey === "MENSUAL",
  };
}

export default function HomePage() {
  const [clients, setClients] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [platforms, setPlatforms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [onlyPendingFollowUp, setOnlyPendingFollowUp] = useState(false);

  const [showNewClient, setShowNewClient] = useState(false);
  const [showTemplatesModal, setShowTemplatesModal] = useState(false);
  const [showPlatformsModal, setShowPlatformsModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    businessName: "",
    contactName: "",
    phone: "",
    email: "",
    serviceType: "Bot + Mensajería",
    ispPlatform: "WispHub",
    hasSmartOlt: false,
    hasRegistroMercantil: false,
    followUpDays: 30,
    installDate: "",
    notes: "",
  });

  const [newClientForm, setNewClientForm] = useState({
    businessName: "",
    contactName: "",
    phone: "",
    email: "",
    serviceType: "Bot + Mensajería",
    ispPlatform: "WispHub",
    hasSmartOlt: false,
    hasRegistroMercantil: false,
    followUpDays: 30,
    notes: "",
  });
  const [savingClient, setSavingClient] = useState(false);

  const [newStepTitle, setNewStepTitle] = useState("");
  const [newStepDesc, setNewStepDesc] = useState("");
  const [followUpForm, setFollowUpForm] = useState(buildFollowUpDefaults(null));
  const [notesDraft, setNotesDraft] = useState("");

  const [newTemplateTitle, setNewTemplateTitle] = useState("");
  const [newTemplateDesc, setNewTemplateDesc] = useState("");
  const [newTemplateScope, setNewTemplateScope] = useState("");
  const [newTemplateSmartOlt, setNewTemplateSmartOlt] = useState(false);
  const [newTemplateRegMerc, setNewTemplateRegMerc] = useState(false);

  const [editingTemplate, setEditingTemplate] = useState(null);
  const [editingStep, setEditingStep] = useState(null);

  const [newPlatformName, setNewPlatformName] = useState("");
  const [newPlatformDesc, setNewPlatformDesc] = useState("");

  const refreshData = useCallback(async () => {
    const [clientsRes, templatesRes, platformsRes] = await Promise.all([
      fetch("/api/clients", { cache: "no-store" }),
      fetch("/api/templates", { cache: "no-store" }),
      fetch("/api/platforms", { cache: "no-store" }),
    ]);
    if (clientsRes.ok) {
      const data = await clientsRes.json();
      setClients(data);
      setSelectedId((prev) => {
        if (prev && data.some((c) => c.id === prev)) return prev;
        return data[0]?.id ?? null;
      });
    }
    if (templatesRes.ok) {
      setTemplates(await templatesRes.json());
    }
    if (platformsRes.ok) {
      setPlatforms(await platformsRes.json());
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/clients", { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])),
      fetch("/api/templates", { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])),
      fetch("/api/platforms", { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([cData, tData, pData]) => {
        if (!active) return;
        setClients(cData);
        setTemplates(tData);
        setPlatforms(pData);
        if (cData.length > 0) {
          setSelectedId(cData[0].id);
          setNotesDraft(cData[0].notes || "");
          setFollowUpForm(buildFollowUpDefaults(cData[0]));
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedId) || null,
    [clients, selectedId]
  );

  function selectClient(client) {
    setSelectedId(client.id);
    setNotesDraft(client.notes || "");
    setFollowUpForm(buildFollowUpDefaults(client));
  }

  const dueAlerts = useMemo(() => {
    return clients.filter((c) => {
      const f = getFollowUpState(c);
      return f.kind === "overdue" || f.kind === "today";
    });
  }, [clients]);

  const stats = useMemo(() => {
    let inProgress = 0;
    let inFollowUp = 0;
    let completed = 0;

    for (const c of clients) {
      if (c.status === "EN_PROCESO") inProgress++;
      if (c.status === "EN_SEGUIMIENTO") inFollowUp++;
      if (c.status === "COMPLETADO") completed++;
    }
    return {
      total: clients.length,
      inProgress,
      inFollowUp,
      completed,
      dueTodayOrOverdue: dueAlerts.length,
    };
  }, [clients, dueAlerts]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
      if (onlyPendingFollowUp) {
        const f = getFollowUpState(c);
        if (f.kind !== "overdue" && f.kind !== "today") return false;
      }
      if (!q) return true;
      return (
        c.businessName.toLowerCase().includes(q) ||
        c.contactName.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.ispPlatform.toLowerCase().includes(q)
      );
    });
  }, [clients, search, statusFilter, onlyPendingFollowUp]);

  async function handleCreateClient(e) {
    e.preventDefault();
    if (!newClientForm.businessName.trim() || !newClientForm.contactName.trim() || !newClientForm.phone.trim()) {
      return;
    }
    setSavingClient(true);
    try {
      const res = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newClientForm),
      });
      if (res.ok) {
        const created = await res.json();
        await refreshData();
        selectClient(created);
        setShowNewClient(false);
        setNewClientForm({
          businessName: "",
          contactName: "",
          phone: "",
          email: "",
          serviceType: "Bot + Mensajería",
          ispPlatform: platforms.find((p) => p.active)?.name || "WispHub",
          hasSmartOlt: false,
          hasRegistroMercantil: false,
          followUpDays: 30,
          notes: "",
        });
      }
    } finally {
      setSavingClient(false);
    }
  }

  async function handleToggleStep(step) {
    const res = await fetch("/api/steps", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: step.id, completed: !step.completed }),
    });
    if (res.ok) {
      await refreshData();
    }
  }

  async function handleMoveStep(stepId, direction) {
    const res = await fetch("/api/steps", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: stepId, move: direction }),
    });
    if (res.ok) {
      await refreshData();
    }
  }

  async function handleAddStep(e) {
    e.preventDefault();
    if (!selectedClient || !newStepTitle.trim()) return;
    const res = await fetch("/api/steps", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        installationId: selectedClient.id,
        title: newStepTitle.trim(),
        description: newStepDesc.trim(),
      }),
    });
    if (res.ok) {
      setNewStepTitle("");
      setNewStepDesc("");
      await refreshData();
    }
  }

  async function handleDeleteStep(stepId) {
    const res = await fetch(`/api/steps?id=${encodeURIComponent(stepId)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await refreshData();
    }
  }

  async function handleUpdateClient(payload) {
    if (!selectedClient) return;
    const res = await fetch("/api/clients", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: selectedClient.id, ...payload }),
    });
    if (res.ok) {
      await refreshData();
    }
  }

  function openClientProfile(client, startEditing = false) {
    const installIso = client.installDate
      ? new Date(client.installDate).toISOString().slice(0, 10)
      : "";
    setProfileForm({
      businessName: client.businessName || "",
      contactName: client.contactName || "",
      phone: client.phone || "",
      email: client.email || "",
      serviceType: client.serviceType || "Bot + Mensajería",
      ispPlatform: client.ispPlatform || "WispHub",
      hasSmartOlt: Boolean(client.hasSmartOlt),
      hasRegistroMercantil: Boolean(client.hasRegistroMercantil),
      followUpDays: client.followUpDays || 30,
      installDate: installIso,
      notes: client.notes || "",
    });
    setEditingProfile(startEditing);
    setShowProfileModal(true);
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    if (!selectedClient || !profileForm.businessName.trim() || !profileForm.contactName.trim() || !profileForm.phone.trim()) {
      return;
    }
    await handleUpdateClient({
      businessName: profileForm.businessName.trim(),
      contactName: profileForm.contactName.trim(),
      phone: profileForm.phone.trim(),
      email: profileForm.email.trim(),
      serviceType: profileForm.serviceType,
      ispPlatform: profileForm.ispPlatform,
      hasSmartOlt: profileForm.hasSmartOlt,
      hasRegistroMercantil: profileForm.hasRegistroMercantil,
      followUpDays: Number(profileForm.followUpDays) || 30,
      installDate: profileForm.installDate || undefined,
      notes: profileForm.notes,
    });
    setNotesDraft(profileForm.notes);
    setEditingProfile(false);
  }

  async function handleScheduleFollowUpStage(stageKey, days) {
    if (days === null) {
      await handleUpdateClient({ nextFollowUpDate: null });
      return;
    }
    const target = new Date();
    target.setDate(target.getDate() + days);
    await handleUpdateClient({
      followUpStage: stageKey,
      nextFollowUpDate: target.toISOString(),
      status:
        selectedClient?.status === "EN_PROCESO"
          ? "EN_SEGUIMIENTO"
          : selectedClient?.status,
    });
  }

  async function handleDeleteClient(id) {
    if (!window.confirm("¿Eliminar este cliente y su historial de pasos?")) return;
    const res = await fetch(`/api/clients?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await refreshData();
    }
  }

  async function handleCreateFollowUp(e) {
    e.preventDefault();
    if (!selectedClient || !followUpForm.dayLabel.trim() || !followUpForm.notes.trim()) {
      return;
    }

    const currentStageKey = selectedClient.followUpStage || "DIA_SIGUIENTE";
    const stageMeta = FOLLOW_UP_STAGES[currentStageKey] || FOLLOW_UP_STAGES.DIA_SIGUIENTE;

    const nextStage = followUpForm.markCompleted
      ? "COMPLETADO"
      : followUpForm.advanceStage
      ? stageMeta.nextStage
      : currentStageKey;

    const nextDays = followUpForm.markCompleted
      ? 0
      : followUpForm.advanceStage
      ? stageMeta.nextDays
      : Number(followUpForm.nextFollowUpDays);

    const res = await fetch("/api/followups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        installationId: selectedClient.id,
        dayLabel: followUpForm.dayLabel.trim(),
        stage: currentStageKey,
        messagingVerified: followUpForm.messagingVerified,
        notes: followUpForm.notes.trim(),
        nextFollowUpDays: nextDays,
        nextStage,
        newStatus:
          followUpForm.markCompleted || nextStage === "COMPLETADO"
            ? "COMPLETADO"
            : "EN_SEGUIMIENTO",
      }),
    });

    if (res.ok) {
      await refreshData();
      const updatedRes = await fetch("/api/clients", { cache: "no-store" });
      if (updatedRes.ok) {
        const list = await updatedRes.json();
        const fresh = list.find((c) => c.id === selectedClient.id);
        if (fresh) setFollowUpForm(buildFollowUpDefaults(fresh));
      }
    }
  }

  async function handleAddTemplate(e) {
    e.preventDefault();
    if (!newTemplateTitle.trim()) return;
    const res = await fetch("/api/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTemplateTitle.trim(),
        description: newTemplateDesc.trim(),
        platformScope: newTemplateScope || null,
        requiresSmartOlt: newTemplateSmartOlt,
        requiresRegistroMercantil: newTemplateRegMerc,
      }),
    });
    if (res.ok) {
      setNewTemplateTitle("");
      setNewTemplateDesc("");
      setNewTemplateScope("");
      setNewTemplateSmartOlt(false);
      setNewTemplateRegMerc(false);
      await refreshData();
    }
  }

  async function handleMoveTemplate(id, direction) {
    const res = await fetch("/api/templates", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, move: direction }),
    });
    if (res.ok) {
      await refreshData();
    }
  }

  async function handleToggleTemplate(tpl) {
    const res = await fetch("/api/templates", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: tpl.id, active: !tpl.active }),
    });
    if (res.ok) {
      await refreshData();
    }
  }

  async function handleDeleteTemplate(id) {
    const res = await fetch(`/api/templates?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await refreshData();
    }
  }

  async function handleResetTemplates() {
    if (!window.confirm("¿Restaurar los 13 pasos estándar de instalación ISP?")) return;
    const res = await fetch("/api/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset_defaults" }),
    });
    if (res.ok) {
      setEditingTemplate(null);
      await refreshData();
    }
  }

  async function handleSaveTemplateEdit(e) {
    e.preventDefault();
    if (!editingTemplate || !editingTemplate.title.trim()) return;
    const res = await fetch("/api/templates", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editingTemplate.id,
        title: editingTemplate.title.trim(),
        description: editingTemplate.description.trim(),
        platformScope: editingTemplate.platformScope || null,
        requiresSmartOlt: Boolean(editingTemplate.requiresSmartOlt),
        requiresRegistroMercantil: Boolean(editingTemplate.requiresRegistroMercantil),
      }),
    });
    if (res.ok) {
      setEditingTemplate(null);
      await refreshData();
    }
  }

  async function handleSaveStepEdit(e) {
    e.preventDefault();
    if (!editingStep || !editingStep.title.trim()) return;
    const res = await fetch("/api/steps", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editingStep.id,
        title: editingStep.title.trim(),
        description: editingStep.description.trim(),
      }),
    });
    if (res.ok) {
      setEditingStep(null);
      await refreshData();
    }
  }

  async function handleAddPlatform(e) {
    e.preventDefault();
    if (!newPlatformName.trim()) return;
    const res = await fetch("/api/platforms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newPlatformName.trim(),
        description: newPlatformDesc.trim(),
      }),
    });
    if (res.ok) {
      setNewPlatformName("");
      setNewPlatformDesc("");
      await refreshData();
    }
  }

  async function handleTogglePlatform(p) {
    const res = await fetch("/api/platforms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: p.id, active: !p.active }),
    });
    if (res.ok) {
      await refreshData();
    }
  }

  async function handleDeletePlatform(id) {
    const res = await fetch(`/api/platforms?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await refreshData();
    }
  }

  const completedStepsCount = selectedClient
    ? selectedClient.steps.filter((s) => s.completed).length
    : 0;
  const totalStepsCount = selectedClient ? selectedClient.steps.length : 0;
  const progressPct =
    totalStepsCount > 0
      ? Math.round((completedStepsCount / totalStepsCount) * 100)
      : 0;

  const currentStageMeta = selectedClient
    ? FOLLOW_UP_STAGES[selectedClient.followUpStage] || FOLLOW_UP_STAGES.DIA_SIGUIENTE
    : FOLLOW_UP_STAGES.DIA_SIGUIENTE;

  return (
    <div className="min-h-screen bg-[#0b0f17] text-slate-100">
      {/* Header */}
      <header className="border-b border-slate-800/80 bg-[#0f1522]/90 backdrop-blur sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white">
                Control de Instalaciones ISP
              </h1>
              <p className="text-xs text-slate-400">
                Bot + Mensajería · WispHub / Mikrowisp / Domi · Seguimiento 1er Mes
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPlatformsModal(true)}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-700 bg-slate-800/70 hover:bg-slate-800 text-sm text-slate-200 transition cursor-pointer"
            >
              <Server className="h-4 w-4 text-cyan-400" />
              Plataformas ISP
            </button>
            <button
              type="button"
              onClick={() => setShowTemplatesModal(true)}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-700 bg-slate-800/70 hover:bg-slate-800 text-sm text-slate-200 transition cursor-pointer"
            >
              <Settings2 className="h-4 w-4 text-slate-400" />
              Plantilla de Pasos
            </button>
            <button
              type="button"
              onClick={() => setShowNewClient(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-medium text-white shadow-sm transition cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Nuevo Cliente
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Alert Banner for Follow-ups Due Today / Overdue */}
        {dueAlerts.length > 0 && (
          <section className="bg-amber-950/30 border border-amber-500/40 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-amber-200">
              <BellRing className="h-5 w-5 text-amber-400 shrink-0" />
              <div>
                <span className="font-semibold">
                  Alertas de seguimiento ({dueAlerts.length}):
                </span>{" "}
                <span className="text-amber-300/90 text-xs sm:text-sm">
                  Tienes clientes que requieren verificación hoy o están vencidos.
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {dueAlerts.slice(0, 5).map((c) => {
                const st = FOLLOW_UP_STAGES[c.followUpStage] || FOLLOW_UP_STAGES.DIA_SIGUIENTE;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => selectClient(c)}
                    className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-xs text-amber-100 font-medium cursor-pointer"
                  >
                    {c.businessName} · {st.shortLabel}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* KPIs */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <KpiCard
            label="Total Clientes"
            value={stats.total}
            icon={<UserCheck className="h-4 w-4 text-indigo-400" />}
          />
          <KpiCard
            label="En Proceso"
            value={stats.inProgress}
            icon={<ListChecks className="h-4 w-4 text-blue-400" />}
          />
          <KpiCard
            label="En Seguimiento"
            value={stats.inFollowUp}
            icon={<CalendarClock className="h-4 w-4 text-amber-400" />}
          />
          <KpiCard
            label="Alertas Hoy / Vencidas"
            value={stats.dueTodayOrOverdue}
            highlight={stats.dueTodayOrOverdue > 0}
            icon={<Clock className="h-4 w-4 text-rose-400" />}
          />
          <KpiCard
            label="Completados (1er Mes)"
            value={stats.completed}
            icon={<CheckCircle2 className="h-4 w-4 text-emerald-400" />}
          />
        </section>

        {/* Filters */}
        <section className="flex flex-wrap items-center justify-between gap-3 bg-[#111827] border border-slate-800 rounded-xl p-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por ISP, contacto, teléfono, plataforma (WispHub, Mikrowisp...)"
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-900/90 border border-slate-700/80 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: "ALL", label: "Todos" },
              { id: "EN_PROCESO", label: "En proceso" },
              { id: "EN_SEGUIMIENTO", label: "Seguimiento" },
              { id: "COMPLETADO", label: "Completados" },
              { id: "PAUSADO", label: "Pausados" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  statusFilter === tab.id
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-800/80 text-slate-300 hover:bg-slate-800"
                }`}
              >
                {tab.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setOnlyPendingFollowUp((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                onlyPendingFollowUp
                  ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                  : "bg-slate-800/60 text-slate-300 border-slate-700 hover:bg-slate-800"
              }`}
            >
              Solo alertas hoy
            </button>
          </div>
        </section>

        {/* Main Workspace */}
        {loading ? (
          <div className="text-center py-16 text-slate-400 text-sm">
            Cargando instalaciones...
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Client List */}
            <div className="lg:col-span-5 space-y-2.5">
              {filteredClients.length === 0 ? (
                <div className="bg-[#111827] border border-slate-800 rounded-xl p-8 text-center space-y-3">
                  <p className="text-sm text-slate-400">
                    {clients.length === 0
                      ? "Aún no tienes clientes registrados."
                      : "No hay clientes que coincidan con el filtro."}
                  </p>
                  {clients.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setShowNewClient(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-medium text-white cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      Registrar primer cliente
                    </button>
                  )}
                </div>
              ) : (
                filteredClients.map((client) => {
                  const done = client.steps.filter((s) => s.completed).length;
                  const total = client.steps.length;
                  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                  const followState = getFollowUpState(client);
                  const meta = STATUS_META[client.status] || STATUS_META.EN_PROCESO;
                  const stMeta =
                    FOLLOW_UP_STAGES[client.followUpStage] ||
                    FOLLOW_UP_STAGES.DIA_SIGUIENTE;
                  const isSelected = client.id === selectedId;

                  return (
                    <button
                      key={client.id}
                      type="button"
                      onClick={() => selectClient(client)}
                      className={`w-full text-left p-4 rounded-xl border transition cursor-pointer ${
                        isSelected
                          ? "bg-[#151e30] border-indigo-500/70 shadow-lg shadow-indigo-950/30"
                          : "bg-[#111827] border-slate-800 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-semibold text-white truncate">
                            {client.businessName}
                          </h3>
                          <p className="text-xs text-slate-400 mt-0.5 truncate">
                            {client.contactName} · {client.phone}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 text-[11px] px-2 py-0.5 rounded-full border ${meta.badge}`}
                        >
                          {meta.label}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                          {client.ispPlatform}
                        </span>
                        {client.hasSmartOlt && (
                          <span className="text-[10px] px-2 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/30">
                            SmartOLT
                          </span>
                        )}
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                          Etapa: {stMeta.shortLabel}
                        </span>
                      </div>

                      <div className="mt-3 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">
                            Pasos: {done}/{total}
                          </span>
                          <span className="text-slate-300 font-medium">
                            {pct}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              pct === 100 ? "bg-emerald-500" : "bg-indigo-500"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between text-[11px]">
                        <span className="text-slate-500">
                          {client.serviceType}
                        </span>
                        {followState.kind === "overdue" && (
                          <span className="text-rose-400 font-medium flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            {followState.label}
                          </span>
                        )}
                        {followState.kind === "today" && (
                          <span className="text-amber-300 font-medium flex items-center gap-1">
                            <BellRing className="h-3 w-3" />
                            {followState.label}
                          </span>
                        )}
                        {followState.kind === "upcoming" && (
                          <span className="text-slate-400">
                            {followState.label}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Client Detail */}
            <div className="lg:col-span-7">
              {!selectedClient ? (
                <div className="bg-[#111827] border border-slate-800 rounded-xl p-10 text-center text-slate-400 text-sm">
                  Selecciona un cliente de la lista para ver sus pasos numerados
                  y seguimiento.
                </div>
              ) : (
                <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 sm:p-6 space-y-6">
                  {/* Top info */}
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-xl font-bold text-white">
                          {selectedClient.businessName}
                        </h2>
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                          {selectedClient.ispPlatform}
                        </span>
                        {selectedClient.hasSmartOlt && (
                          <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30">
                            SmartOLT
                          </span>
                        )}
                        {selectedClient.hasRegistroMercantil && (
                          <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            Reg. Mercantil
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-300 mt-1">
                        Contacto: {selectedClient.contactName} ·{" "}
                        <span className="text-slate-400">
                          {selectedClient.serviceType}
                        </span>
                      </p>
                      <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5" />
                          {selectedClient.phone}
                        </span>
                        {selectedClient.email && (
                          <span>{selectedClient.email}</span>
                        )}
                        <span>
                          Instalación: {formatDate(selectedClient.installDate)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openClientProfile(selectedClient, false)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium transition cursor-pointer"
                      >
                        <User className="h-3.5 w-3.5 text-indigo-400" />
                        Ver Perfil
                      </button>

                      {buildWhatsAppUrl(
                        selectedClient.phone,
                        selectedClient.contactName,
                        selectedClient.businessName
                      ) && (
                        <a
                          href={buildWhatsAppUrl(
                            selectedClient.phone,
                            selectedClient.contactName,
                            selectedClient.businessName
                          )}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-medium transition"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp
                        </a>
                      )}

                      <select
                        value={selectedClient.status}
                        onChange={(e) =>
                          handleUpdateClient({ status: e.target.value })
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                      >
                        <option value="EN_PROCESO">En proceso</option>
                        <option value="EN_SEGUIMIENTO">En seguimiento</option>
                        <option value="COMPLETADO">Completado</option>
                        <option value="PAUSADO">Pausado</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => handleDeleteClient(selectedClient.id)}
                        title="Eliminar cliente"
                        className="p-1.5 rounded-lg border border-slate-700 text-slate-400 hover:text-rose-400 hover:border-rose-500/40 transition cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Quick Technical Parameters Bar */}
                  <div className="flex flex-wrap items-center gap-4 bg-slate-900/60 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">Plataforma ISP:</span>
                      <select
                        value={selectedClient.ispPlatform}
                        onChange={(e) =>
                          handleUpdateClient({ ispPlatform: e.target.value })
                        }
                        className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-100 focus:outline-none focus:border-indigo-500"
                      >
                        {platforms.map((p) => (
                          <option key={p.id} value={p.name}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedClient.hasSmartOlt}
                        onChange={(e) =>
                          handleUpdateClient({ hasSmartOlt: e.target.checked })
                        }
                        className="rounded border-slate-600"
                      />
                      Tiene SmartOLT
                    </label>

                    <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedClient.hasRegistroMercantil}
                        onChange={(e) =>
                          handleUpdateClient({
                            hasRegistroMercantil: e.target.checked,
                          })
                        }
                        className="rounded border-slate-600"
                      />
                      Registro Mercantil
                    </label>
                  </div>

                  {/* Checklist Section */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                        <ListChecks className="h-4 w-4 text-indigo-400" />
                        Pasos de Instalación ({completedStepsCount}/
                        {totalStepsCount} · {progressPct}%)
                      </h3>
                      {progressPct === 100 &&
                        selectedClient.status === "EN_PROCESO" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateClient({
                                status: "EN_SEGUIMIENTO",
                                followUpStage: "DIA_SIGUIENTE",
                                nextFollowUpDate: new Date(
                                  Date.now() + 24 * 60 * 60 * 1000
                                ).toISOString(),
                              })
                            }
                            className="text-xs px-2.5 py-1 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 cursor-pointer"
                          >
                            Iniciar Seguimiento (Día siguiente)
                          </button>
                        )}
                    </div>

                    <div className="space-y-2">
                      {selectedClient.steps.map((step, index) =>
                        editingStep?.id === step.id ? (
                          <form
                            key={step.id}
                            onSubmit={handleSaveStepEdit}
                            className="p-3 rounded-lg bg-slate-900 border border-indigo-500/60 space-y-2"
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-mono text-indigo-400">
                                {index + 1}.
                              </span>
                              <input
                                type="text"
                                required
                                value={editingStep.title}
                                onChange={(e) =>
                                  setEditingStep((p) => ({
                                    ...p,
                                    title: e.target.value,
                                  }))
                                }
                                className="flex-1 px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                              />
                            </div>
                            <input
                              type="text"
                              value={editingStep.description}
                              onChange={(e) =>
                                setEditingStep((p) => ({
                                  ...p,
                                  description: e.target.value,
                                }))
                              }
                              placeholder="Descripción breve (opcional)"
                              className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingStep(null)}
                                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                type="submit"
                                className="px-3 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white cursor-pointer"
                              >
                                Guardar
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div
                            key={step.id}
                            className={`flex items-start justify-between gap-3 px-3.5 py-2.5 rounded-lg border transition ${
                              step.completed
                                ? "bg-emerald-950/20 border-emerald-500/25"
                                : "bg-slate-900/70 border-slate-800 hover:border-slate-700"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleStep(step)}
                              className="flex items-start gap-3 text-left flex-1 min-w-0 cursor-pointer"
                            >
                              {step.completed ? (
                                <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                              ) : (
                                <Circle className="h-5 w-5 text-slate-500 shrink-0 mt-0.5" />
                              )}
                              <div className="min-w-0">
                                <div className="flex items-baseline gap-2">
                                  <span className="text-xs font-mono text-indigo-400 shrink-0">
                                    {index + 1}.
                                  </span>
                                  <span
                                    className={`text-sm font-medium ${
                                      step.completed
                                        ? "line-through text-slate-400"
                                        : "text-slate-100"
                                    }`}
                                  >
                                    {step.title}
                                  </span>
                                </div>
                                {step.description && (
                                  <p className="text-xs text-slate-400 mt-0.5 pl-5">
                                    {step.description}
                                  </p>
                                )}
                              </div>
                            </button>

                            <div className="flex items-center gap-1 shrink-0">
                              {step.completedAt && (
                                <span className="text-[11px] text-slate-500 hidden sm:inline mr-1">
                                  {formatDate(step.completedAt)}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingStep({
                                    id: step.id,
                                    title: step.title,
                                    description: step.description || "",
                                  })
                                }
                                className="p-1 text-slate-500 hover:text-indigo-300 cursor-pointer"
                                title="Editar paso"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={index === 0}
                                onClick={() => handleMoveStep(step.id, "up")}
                                className="p-1 text-slate-500 hover:text-slate-200 disabled:opacity-25 cursor-pointer"
                                title="Subir paso"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={index === selectedClient.steps.length - 1}
                                onClick={() => handleMoveStep(step.id, "down")}
                                className="p-1 text-slate-500 hover:text-slate-200 disabled:opacity-25 cursor-pointer"
                                title="Bajar paso"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteStep(step.id)}
                                className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer"
                                title="Quitar paso"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        )
                      )}
                    </div>

                    <form
                      onSubmit={handleAddStep}
                      className="bg-slate-900/50 border border-slate-800 rounded-xl p-3 space-y-2"
                    >
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={newStepTitle}
                          onChange={(e) => setNewStepTitle(e.target.value)}
                          placeholder="Nuevo paso para este cliente..."
                          className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700/80 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                        />
                        <input
                          type="text"
                          value={newStepDesc}
                          onChange={(e) => setNewStepDesc(e.target.value)}
                          placeholder="Descripción breve (opcional)"
                          className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700/80 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                        />
                        <button
                          type="submit"
                          className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 border border-slate-700 cursor-pointer shrink-0"
                        >
                          + Agregar paso
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* Follow-up Section */}
                  <div className="border-t border-slate-800 pt-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                          <CalendarClock className="h-4 w-4 text-amber-400" />
                          Seguimiento 1er Mes · Etapa actual:{" "}
                          <span className="text-amber-300">
                            {currentStageMeta.label}
                          </span>
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {currentStageMeta.hint} · Próximo contacto:{" "}
                          <span className="text-slate-200 font-medium">
                            {selectedClient.nextFollowUpDate
                              ? formatDate(selectedClient.nextFollowUpDate)
                              : "No programado"}
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            handleScheduleFollowUpStage("DIA_SIGUIENTE", 1)
                          }
                          className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700 cursor-pointer"
                        >
                          Día +1
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleScheduleFollowUpStage("SEMANAL", 7)
                          }
                          className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700 cursor-pointer"
                        >
                          Semanal (+7d)
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleScheduleFollowUpStage("QUINCENAL", 15)
                          }
                          className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700 cursor-pointer"
                        >
                          Quincenal (+15d)
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleScheduleFollowUpStage("MENSUAL", 30)
                          }
                          className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700 cursor-pointer"
                        >
                          Mensual (+30d)
                        </button>
                      </div>
                    </div>

                    {/* Visual Stage Progress */}
                    <div className="grid grid-cols-4 gap-2">
                      {STAGE_ORDER.map((stageKey) => {
                        const info = FOLLOW_UP_STAGES[stageKey];
                        const isCurrent = selectedClient.followUpStage === stageKey;
                        const currentIdx = STAGE_ORDER.indexOf(
                          selectedClient.followUpStage
                        );
                        const thisIdx = STAGE_ORDER.indexOf(stageKey);
                        const isDone =
                          selectedClient.followUpStage === "COMPLETADO" ||
                          (currentIdx > -1 && thisIdx < currentIdx);

                        return (
                          <button
                            key={stageKey}
                            type="button"
                            onClick={() =>
                              handleUpdateClient({ followUpStage: stageKey })
                            }
                            className={`px-2 py-1.5 rounded-lg border text-center text-[11px] font-medium transition cursor-pointer ${
                              isDone
                                ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
                                : isCurrent
                                ? "bg-amber-500/20 border-amber-400/50 text-amber-200"
                                : "bg-slate-900/60 border-slate-800 text-slate-400 hover:border-slate-700"
                            }`}
                          >
                            {info.shortLabel}
                          </button>
                        );
                      })}
                    </div>

                    {/* Log a follow-up */}
                    <form
                      onSubmit={handleCreateFollowUp}
                      className="bg-slate-900/70 border border-slate-800 rounded-xl p-3.5 space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={followUpForm.dayLabel}
                          onChange={(e) =>
                            setFollowUpForm((p) => ({
                              ...p,
                              dayLabel: e.target.value,
                            }))
                          }
                          placeholder="Etapa (Ej: Día siguiente, Semanal)"
                          className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                        />

                        <label className="flex items-center gap-2 text-xs text-emerald-300 bg-emerald-950/20 border border-emerald-500/25 rounded-lg px-3 py-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={followUpForm.messagingVerified}
                            onChange={(e) =>
                              setFollowUpForm((p) => ({
                                ...p,
                                messagingVerified: e.target.checked,
                              }))
                            }
                            className="rounded border-emerald-500"
                          />
                          Mensajería saliendo desde {selectedClient.ispPlatform}
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={followUpForm.advanceStage}
                            disabled={followUpForm.markCompleted}
                            onChange={(e) =>
                              setFollowUpForm((p) => ({
                                ...p,
                                advanceStage: e.target.checked,
                              }))
                            }
                            className="rounded border-slate-600"
                          />
                          Avanzar automáticamente a{" "}
                          <span className="text-amber-300 font-medium">
                            {FOLLOW_UP_STAGES[currentStageMeta.nextStage]?.label}
                          </span>
                        </label>

                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={followUpForm.markCompleted}
                            onChange={(e) =>
                              setFollowUpForm((p) => ({
                                ...p,
                                markCompleted: e.target.checked,
                              }))
                            }
                            className="rounded border-slate-600"
                          />
                          Cerrar 1er mes (Completado)
                        </label>
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={followUpForm.notes}
                          onChange={(e) =>
                            setFollowUpForm((p) => ({
                              ...p,
                              notes: e.target.value,
                            }))
                          }
                          placeholder="¿Salen los mensajes de la plataforma ISP? ¿Qué comentó el cliente?"
                          className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-white cursor-pointer"
                        >
                          Registrar
                        </button>
                      </div>
                    </form>

                    {/* Follow-up history */}
                    {selectedClient.followUps.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Sin registros de seguimiento todavía.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                        {selectedClient.followUps.map((log) => (
                          <div
                            key={log.id}
                            className="p-3 rounded-lg bg-slate-900/50 border border-slate-800/80 text-sm"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs mb-1">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-amber-300">
                                  {log.dayLabel}
                                </span>
                                {log.messagingVerified && (
                                  <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                    Mensajería ISP OK
                                  </span>
                                )}
                              </div>
                              <span className="text-slate-500">
                                {formatDateTime(log.createdAt)}
                              </span>
                            </div>
                            <p className="text-slate-300 text-xs leading-relaxed">
                              {log.notes}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Notes */}
                  <div className="border-t border-slate-800 pt-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-300">
                        Notas generales del cliente
                      </label>
                      <button
                        type="button"
                        onClick={() => handleUpdateClient({ notes: notesDraft })}
                        className="text-xs px-3 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
                      >
                        Guardar notas
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={notesDraft}
                      onChange={(e) => setNotesDraft(e.target.value)}
                      placeholder="Accesos, observaciones, horario preferido..."
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700/80 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* New Client Modal */}
      {showNewClient && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111827] border border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">
                Nuevo Cliente a Instalar
              </h2>
              <button
                type="button"
                onClick={() => setShowNewClient(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateClient} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Nombre del ISP / empresa *
                </label>
                <input
                  required
                  type="text"
                  value={newClientForm.businessName}
                  onChange={(e) =>
                    setNewClientForm((p) => ({
                      ...p,
                      businessName: e.target.value,
                    }))
                  }
                  placeholder="Ej: FibraNet Telecom"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Nombre del contacto *
                  </label>
                  <input
                    required
                    type="text"
                    value={newClientForm.contactName}
                    onChange={(e) =>
                      setNewClientForm((p) => ({
                        ...p,
                        contactName: e.target.value,
                      }))
                    }
                    placeholder="Ej: Carlos Méndez"
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Teléfono / WhatsApp *
                  </label>
                  <input
                    required
                    type="text"
                    value={newClientForm.phone}
                    onChange={(e) =>
                      setNewClientForm((p) => ({ ...p, phone: e.target.value }))
                    }
                    placeholder="Ej: +58 412 1234567"
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Plataforma ISP del cliente *
                  </label>
                  <select
                    value={newClientForm.ispPlatform}
                    onChange={(e) =>
                      setNewClientForm((p) => ({
                        ...p,
                        ispPlatform: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                  >
                    {platforms
                      .filter((p) => p.active)
                      .map((p) => (
                        <option key={p.id} value={p.name}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Servicio a instalar
                  </label>
                  <select
                    value={newClientForm.serviceType}
                    onChange={(e) =>
                      setNewClientForm((p) => ({
                        ...p,
                        serviceType: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Bot + Mensajería">Bot + Mensajería</option>
                    <option value="Solo Bot IA">Solo Bot IA</option>
                    <option value="Solo Mensajería">Solo Mensajería</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-900/70 border border-slate-800 rounded-xl p-3">
                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newClientForm.hasSmartOlt}
                    onChange={(e) =>
                      setNewClientForm((p) => ({
                        ...p,
                        hasSmartOlt: e.target.checked,
                      }))
                    }
                    className="rounded border-slate-600"
                  />
                  Usa SmartOLT (agregar verificación)
                </label>

                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newClientForm.hasRegistroMercantil}
                    onChange={(e) =>
                      setNewClientForm((p) => ({
                        ...p,
                        hasRegistroMercantil: e.target.checked,
                      }))
                    }
                    className="rounded border-slate-600"
                  />
                  Tiene Registro Mercantil (Meta)
                </label>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Correo (opcional)
                </label>
                <input
                  type="email"
                  value={newClientForm.email}
                  onChange={(e) =>
                    setNewClientForm((p) => ({ ...p, email: e.target.value }))
                  }
                  placeholder="cliente@empresa.com"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Notas iniciales
                </label>
                <textarea
                  rows={2}
                  value={newClientForm.notes}
                  onChange={(e) =>
                    setNewClientForm((p) => ({ ...p, notes: e.target.value }))
                  }
                  placeholder="Número a conectar, datos de acceso, etc."
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewClient(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm text-slate-200 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingClient}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-medium text-white disabled:opacity-50 cursor-pointer"
                >
                  {savingClient ? "Creando..." : "Crear Instalación"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Templates Modal */}
      {showTemplatesModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111827] border border-slate-800 rounded-2xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Plantilla Maestra de Pasos
                </h2>
                <p className="text-xs text-slate-400">
                  Usa las flechas ↑ ↓ para ordenar los pasos del 1 al N según su
                  importancia.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetTemplates}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700 cursor-pointer"
                  title="Restaurar los 13 pasos estándar"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restaurar ISP
                </button>
                <button
                  type="button"
                  onClick={() => setShowTemplatesModal(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="space-y-2 overflow-y-auto pr-1 flex-1">
              {templates.map((tpl, idx) =>
                editingTemplate?.id === tpl.id ? (
                  <form
                    key={tpl.id}
                    onSubmit={handleSaveTemplateEdit}
                    className="p-3.5 rounded-lg bg-slate-900 border border-indigo-500/60 space-y-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-indigo-400">
                        {idx + 1}.
                      </span>
                      <input
                        type="text"
                        required
                        value={editingTemplate.title}
                        onChange={(e) =>
                          setEditingTemplate((p) => ({
                            ...p,
                            title: e.target.value,
                          }))
                        }
                        placeholder="Título del paso"
                        className="flex-1 px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <input
                      type="text"
                      value={editingTemplate.description}
                      onChange={(e) =>
                        setEditingTemplate((p) => ({
                          ...p,
                          description: e.target.value,
                        }))
                      }
                      placeholder="Descripción breve (opcional)"
                      className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                        <select
                          value={editingTemplate.platformScope || ""}
                          onChange={(e) =>
                            setEditingTemplate((p) => ({
                              ...p,
                              platformScope: e.target.value,
                            }))
                          }
                          className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs text-white"
                        >
                          <option value="">Aplica a: Todas las plataformas</option>
                          {platforms.map((p) => (
                            <option key={p.id} value={p.name}>
                              Solo {p.name}
                            </option>
                          ))}
                        </select>

                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(editingTemplate.requiresSmartOlt)}
                            onChange={(e) =>
                              setEditingTemplate((p) => ({
                                ...p,
                                requiresSmartOlt: e.target.checked,
                              }))
                            }
                          />
                          Solo SmartOLT
                        </label>

                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(
                              editingTemplate.requiresRegistroMercantil
                            )}
                            onChange={(e) =>
                              setEditingTemplate((p) => ({
                                ...p,
                                requiresRegistroMercantil: e.target.checked,
                              }))
                            }
                          />
                          Solo Reg. Mercantil
                        </label>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingTemplate(null)}
                          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          className="px-3 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white cursor-pointer"
                        >
                          Guardar cambios
                        </button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <div
                    key={tpl.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-lg bg-slate-900/80 border border-slate-800"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleTemplate(tpl)}
                      className="flex items-start gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
                    >
                      {tpl.active ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                      ) : (
                        <PauseCircle className="h-4 w-4 text-slate-500 mt-0.5 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-mono text-indigo-400">
                            {idx + 1}.
                          </span>
                          <p
                            className={`text-sm font-medium ${
                              tpl.active
                                ? "text-slate-100"
                                : "text-slate-500 line-through"
                            }`}
                          >
                            {tpl.title}
                          </p>
                          {tpl.platformScope && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                              Solo {tpl.platformScope}
                            </span>
                          )}
                          {tpl.requiresSmartOlt && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/30">
                              Si SmartOLT
                            </span>
                          )}
                          {tpl.requiresRegistroMercantil && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                              Si Reg. Mercantil
                            </span>
                          )}
                        </div>
                        {tpl.description && (
                          <p className="text-xs text-slate-400 mt-0.5">
                            {tpl.description}
                          </p>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingTemplate({
                            id: tpl.id,
                            title: tpl.title,
                            description: tpl.description || "",
                            platformScope: tpl.platformScope || "",
                            requiresSmartOlt: Boolean(tpl.requiresSmartOlt),
                            requiresRegistroMercantil: Boolean(
                              tpl.requiresRegistroMercantil
                            ),
                          })
                        }
                        className="p-1 text-slate-400 hover:text-indigo-300 cursor-pointer"
                        title="Editar paso y condición"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveTemplate(tpl.id, "up")}
                        className="p-1 text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                        title="Subir prioridad"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === templates.length - 1}
                        onClick={() => handleMoveTemplate(tpl.id, "down")}
                        className="p-1 text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                        title="Bajar prioridad"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTemplate(tpl.id)}
                        className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer"
                        title="Eliminar de plantilla"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )
              )}
            </div>

            <form
              onSubmit={handleAddTemplate}
              className="border-t border-slate-800 pt-3 space-y-2"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newTemplateTitle}
                  onChange={(e) => setNewTemplateTitle(e.target.value)}
                  placeholder="Título del nuevo paso..."
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
                <input
                  type="text"
                  value={newTemplateDesc}
                  onChange={(e) => setNewTemplateDesc(e.target.value)}
                  placeholder="Descripción breve (opcional)"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                  <select
                    value={newTemplateScope}
                    onChange={(e) => setNewTemplateScope(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                  >
                    <option value="">Aplica a: Todas las plataformas</option>
                    {platforms.map((p) => (
                      <option key={p.id} value={p.name}>
                        Solo {p.name}
                      </option>
                    ))}
                  </select>

                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newTemplateSmartOlt}
                      onChange={(e) => setNewTemplateSmartOlt(e.target.checked)}
                    />
                    Solo SmartOLT
                  </label>

                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newTemplateRegMerc}
                      onChange={(e) => setNewTemplateRegMerc(e.target.checked)}
                    />
                    Solo Reg. Mercantil
                  </label>
                </div>

                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white cursor-pointer"
                >
                  + Agregar paso
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Platforms Modal */}
      {showPlatformsModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111827] border border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Plataformas ISP Parametrizables
                </h2>
                <p className="text-xs text-slate-400">
                  Administra las plataformas que usan tus clientes (WispHub,
                  Mikrowisp, Domi u otras).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPlatformsModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2 overflow-y-auto pr-1 flex-1">
              {platforms.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg bg-slate-900/80 border border-slate-800"
                >
                  <button
                    type="button"
                    onClick={() => handleTogglePlatform(p)}
                    className="flex items-start gap-2.5 text-left flex-1 cursor-pointer"
                  >
                    {p.active ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                    ) : (
                      <PauseCircle className="h-4 w-4 text-slate-500 mt-0.5 shrink-0" />
                    )}
                    <div>
                      <p
                        className={`text-sm font-medium ${
                          p.active
                            ? "text-slate-100"
                            : "text-slate-500 line-through"
                        }`}
                      >
                        {p.name}
                      </p>
                      {p.description && (
                        <p className="text-xs text-slate-400">
                          {p.description}
                        </p>
                      )}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePlatform(p.id)}
                    className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer"
                    title="Eliminar plataforma"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddPlatform}
              className="border-t border-slate-800 pt-3 space-y-2"
            >
              <input
                type="text"
                value={newPlatformName}
                onChange={(e) => setNewPlatformName(e.target.value)}
                placeholder="Nombre de nueva plataforma (ej: SmartISP, OLTCloud...)"
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newPlatformDesc}
                  onChange={(e) => setNewPlatformDesc(e.target.value)}
                  placeholder="Notas o detalles de conexión (opcional)"
                  className="flex-1 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white cursor-pointer"
                >
                  Agregar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Client Profile Modal */}
      {showProfileModal && selectedClient && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111827] border border-slate-800 rounded-2xl max-w-2xl w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300 shrink-0">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-white">
                    Perfil de {selectedClient.businessName}
                  </h2>
                  <p className="text-xs text-slate-400">
                    Ficha completa del cliente, configuración ISP y progreso
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {!editingProfile && (
                  <button
                    type="button"
                    onClick={() => setEditingProfile(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Editar Perfil
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowProfileModal(false);
                    setEditingProfile(false);
                  }}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {editingProfile ? (
              <form onSubmit={handleSaveProfile} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Empresa / ISP *
                    </label>
                    <input
                      required
                      type="text"
                      value={profileForm.businessName}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          businessName: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Contacto principal *
                    </label>
                    <input
                      required
                      type="text"
                      value={profileForm.contactName}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          contactName: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Teléfono / WhatsApp *
                    </label>
                    <input
                      required
                      type="text"
                      value={profileForm.phone}
                      onChange={(e) =>
                        setProfileForm((p) => ({ ...p, phone: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Correo electrónico
                    </label>
                    <input
                      type="email"
                      value={profileForm.email}
                      onChange={(e) =>
                        setProfileForm((p) => ({ ...p, email: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Plataforma ISP
                    </label>
                    <select
                      value={profileForm.ispPlatform}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          ispPlatform: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                    >
                      {platforms.map((p) => (
                        <option key={p.id} value={p.name}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Servicio
                    </label>
                    <select
                      value={profileForm.serviceType}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          serviceType: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="Bot + Mensajería">Bot + Mensajería</option>
                      <option value="Solo Bot IA">Solo Bot IA</option>
                      <option value="Solo Mensajería">Solo Mensajería</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Fecha de instalación
                    </label>
                    <input
                      type="date"
                      value={profileForm.installDate}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          installDate: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-900/70 border border-slate-800 rounded-xl p-3">
                  <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={profileForm.hasSmartOlt}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          hasSmartOlt: e.target.checked,
                        }))
                      }
                    />
                    Usa SmartOLT
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={profileForm.hasRegistroMercantil}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          hasRegistroMercantil: e.target.checked,
                        }))
                      }
                    />
                    Tiene Registro Mercantil
                  </label>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Notas del cliente
                  </label>
                  <textarea
                    rows={3}
                    value={profileForm.notes}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, notes: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingProfile(false)}
                    className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm text-slate-200 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-medium text-white cursor-pointer"
                  >
                    Guardar Perfil
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <ProfileField
                    label="Empresa / ISP"
                    value={selectedClient.businessName}
                  />
                  <ProfileField
                    label="Contacto principal"
                    value={selectedClient.contactName}
                  />
                  <ProfileField
                    label="Teléfono / WhatsApp"
                    value={selectedClient.phone}
                  />
                  <ProfileField
                    label="Correo electrónico"
                    value={selectedClient.email || "No registrado"}
                  />
                  <ProfileField
                    label="Plataforma ISP"
                    value={selectedClient.ispPlatform}
                  />
                  <ProfileField
                    label="Servicio contratado"
                    value={selectedClient.serviceType}
                  />
                  <ProfileField
                    label="SmartOLT"
                    value={selectedClient.hasSmartOlt ? "Sí utiliza" : "No"}
                  />
                  <ProfileField
                    label="Registro Mercantil (Meta)"
                    value={
                      selectedClient.hasRegistroMercantil ? "Sí posee" : "No"
                    }
                  />
                  <ProfileField
                    label="Fecha de instalación"
                    value={formatDate(selectedClient.installDate)}
                  />
                  <ProfileField
                    label="Estado y seguimiento"
                    value={`${
                      (STATUS_META[selectedClient.status] || STATUS_META.EN_PROCESO)
                        .label
                    } · ${currentStageMeta.label}`}
                  />
                </div>

                <div className="grid grid-cols-3 gap-3 bg-slate-900/70 border border-slate-800 rounded-xl p-3.5 text-center">
                  <div>
                    <div className="text-xs text-slate-400">Pasos hechos</div>
                    <div className="text-lg font-bold text-white mt-0.5">
                      {completedStepsCount}/{totalStepsCount} ({progressPct}%)
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Seguimientos</div>
                    <div className="text-lg font-bold text-white mt-0.5">
                      {selectedClient.followUps.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Próx. contacto</div>
                    <div className="text-sm font-semibold text-amber-300 mt-1">
                      {selectedClient.nextFollowUpDate
                        ? formatDate(selectedClient.nextFollowUpDate)
                        : "Sin programar"}
                    </div>
                  </div>
                </div>

                <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-3.5">
                  <div className="text-xs font-semibold text-slate-400 mb-1">
                    Notas / Observaciones
                  </div>
                  <p className="text-sm text-slate-200 whitespace-pre-wrap">
                    {selectedClient.notes || "Sin notas registradas."}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ProfileField({ label, value }) {
  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-3">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className="text-sm font-medium text-white mt-0.5 break-words">
        {value}
      </div>
    </div>
  );
}

function KpiCard({ label, value, icon, highlight = false }) {
  return (
    <div
      className={`rounded-xl border p-3.5 ${
        highlight
          ? "bg-rose-950/20 border-rose-500/40"
          : "bg-[#111827] border-slate-800"
      }`}
    >
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>{label}</span>
        {icon}
      </div>
      <div className="mt-1.5 text-2xl font-bold text-white">{value}</div>
    </div>
  );
}
