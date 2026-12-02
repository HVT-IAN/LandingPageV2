import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ApiError, graphqlRequest } from "../api/client";
import { GET_METRICS_QUERY } from "../api/operations";
import type {
  GetMetricsQuery,
  GetMetricsQueryVariables,
  MetricsRange,
} from "../generated/graphql";

type MetricsData = GetMetricsQuery["metrics"];
type Breakdown = MetricsData["topProjects"][number];

const RANGE_OPTIONS: Array<{ value: MetricsRange; label: string }> = [
  { value: "LAST_7_DAYS", label: "7 días" },
  { value: "LAST_30_DAYS", label: "30 días" },
  { value: "LAST_365_DAYS", label: "12 meses" },
];

const DEVICE_COLORS: Record<string, string> = {
  desktop: "#0f3d91",
  mobile: "#3b82f6",
  tablet: "#93c5fd",
};

type TotalsNumericKey =
  | "pageViews"
  | "sessions"
  | "projectOpens"
  | "contactSubmissions"
  | "conversionRate";

const KPI_LABELS: Array<{ key: TotalsNumericKey; label: string; suffix?: string }> = [
  { key: "pageViews", label: "Páginas vistas" },
  { key: "sessions", label: "Sesiones" },
  { key: "projectOpens", label: "Proyectos abiertos" },
  { key: "contactSubmissions", label: "Contactos" },
  { key: "conversionRate", label: "Conversión", suffix: "%" },
];

function formatNumber(value: number): string {
  return new Intl.NumberFormat("es-MX").format(value);
}

function buildDelta(current: number, previous: number) {
  if (previous <= 0) {
    if (current <= 0) return { text: "sin datos", tone: "flat" as const };
    return { text: "nuevo", tone: "up" as const };
  }
  const change = ((current - previous) / previous) * 100;
  if (Math.abs(change) < 0.5) return { text: "≈ 0%", tone: "flat" as const };
  return {
    text: `${change > 0 ? "+" : ""}${change.toFixed(0)}%`,
    tone: change > 0 ? ("up" as const) : ("down" as const),
  };
}

function exportCsv(metrics: MetricsData) {
  const rows: Array<Array<string | number>> = [
    ["Mes", "Visitas", "Sesiones", "Proyectos abiertos", "Contactos", "Conversión (%)"],
    ...metrics.monthly.map((month) => [
      month.label,
      month.pageViews,
      month.sessions,
      month.projectOpens,
      month.contactSubmissions,
      month.conversionRate,
    ]),
  ];
  const csv = rows
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `metricas-${metrics.range.toLowerCase()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function BreakdownList({
  items,
  emptyLabel,
}: {
  items: Breakdown[];
  emptyLabel: string;
}) {
  if (items.length === 0) {
    return <p className="metrics-empty">{emptyLabel}</p>;
  }
  return (
    <ul className="metrics-list">
      {items.map((item) => (
        <li key={item.key} className="metrics-list__row">
          <span className="metrics-list__label" title={item.key}>
            {item.label}
          </span>
          <span className="metrics-list__value">{formatNumber(item.value)}</span>
        </li>
      ))}
    </ul>
  );
}

export const MetricsView: React.FC = () => {
  const [range, setRange] = useState<MetricsRange>("LAST_30_DAYS");
  const [metrics, setMetrics] = useState<MetricsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await graphqlRequest<GetMetricsQuery, GetMetricsQueryVariables>(
        GET_METRICS_QUERY,
        { range }
      );
      setMetrics(data.metrics);
      setUpdatedAt(new Date());
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "No se pudieron cargar las métricas."
      );
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    void loadMetrics();
  }, [loadMetrics]);

  const chartData = useMemo(
    () =>
      (metrics?.series ?? []).map((point) => ({
        name: point.label,
        visitas: point.pageViews,
        sesiones: point.sessions,
        proyectos: point.projectOpens,
      })),
    [metrics]
  );

  const deviceData = useMemo(
    () =>
      (metrics?.devices ?? []).map((device) => ({
        ...device,
        color: DEVICE_COLORS[device.key] ?? "#64748b",
      })),
    [metrics]
  );

  const monthlyTotal = useMemo(() => {
    return (metrics?.monthly ?? []).reduce(
      (acc, month) => ({
        pageViews: acc.pageViews + month.pageViews,
        sessions: acc.sessions + month.sessions,
        projectOpens: acc.projectOpens + month.projectOpens,
        contactSubmissions: acc.contactSubmissions + month.contactSubmissions,
      }),
      { pageViews: 0, sessions: 0, projectOpens: 0, contactSubmissions: 0 }
    );
  }, [metrics]);

  const thisMonth = metrics?.monthly?.[metrics.monthly.length - 1];
  const isYearly = metrics?.granularity === "month";
  const hasData = (metrics?.totals.pageViews ?? 0) > 0 || (metrics?.totals.contactSubmissions ?? 0) > 0;

  return (
    <section className="panel-section" aria-labelledby="metrics-heading">
      <header className="section-header">
        <div>
          <span className="mono-badge">SECCIÓN 07 · TRÁFICO</span>
          <h2 id="metrics-heading" className="section-title">
            Métricas de la página
          </h2>
          <p className="section-subtitle">
            Visitas, sesiones y contactos de la landing. Datos propios, sin servicios de
            terceros y sin cookies persistentes.
            {updatedAt && ` · Actualizado ${updatedAt.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}`}
          </p>
        </div>

        <div className="metrics-toolbar">
          <div className="metrics-range" role="group" aria-label="Rango de fechas">
            {RANGE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`metrics-range__button ${
                  range === option.value ? "metrics-range__button--active" : ""
                }`}
                aria-pressed={range === option.value}
                onClick={() => setRange(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn btn--secondary btn--small"
            onClick={() => void loadMetrics()}
            disabled={loading}
          >
            ⟳ Actualizar
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--small"
            onClick={() => metrics && exportCsv(metrics)}
            disabled={!metrics}
          >
            Exportar CSV
          </button>
        </div>
      </header>

      {error && (
        <div className="alert alert--error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="btn btn--small btn--secondary"
            onClick={() => void loadMetrics()}
          >
            Reintentar
          </button>
        </div>
      )}

      {loading && !metrics ? (
        <div className="state-box" role="status" aria-live="polite">
          Cargando métricas…
        </div>
      ) : !metrics ? null : (
        <>
          {!hasData && (
            <div className="alert alert--warning" role="status">
              Todavía no hay eventos registrados en este rango. La landing empezará a
              enviarlos en cuanto reciba visitas.
            </div>
          )}

          <div className="metrics-kpis">
            {KPI_LABELS.map((item) => {
              const current = metrics.totals[item.key];
              const previous = metrics.previousTotals[item.key];
              const delta = buildDelta(current, previous);
              return (
                <article key={item.key} className="metrics-kpi">
                  <span className="metrics-kpi__label">{item.label}</span>
                  <strong className="metrics-kpi__value">
                    {formatNumber(current)}
                    {item.suffix}
                  </strong>
                  <span className={`metrics-kpi__delta metrics-kpi__delta--${delta.tone}`}>
                    {delta.text}
                    <span className="metrics-kpi__hint"> vs. periodo anterior</span>
                  </span>
                </article>
              );
            })}
          </div>

          <div className="metrics-highlights">
            <article className="metrics-highlight">
              <span className="metrics-highlight__label">Este mes</span>
              <p className="metrics-highlight__value">
                {formatNumber(thisMonth?.pageViews ?? 0)} visitas ·{" "}
                {formatNumber(thisMonth?.sessions ?? 0)} sesiones ·{" "}
                {formatNumber(thisMonth?.contactSubmissions ?? 0)} contactos
              </p>
              {thisMonth && (
                <span className="metrics-highlight__hint">
                  Conversión {thisMonth.conversionRate}% en {thisMonth.label}
                </span>
              )}
            </article>
            <article className="metrics-highlight">
              <span className="metrics-highlight__label">Hoy</span>
              <p className="metrics-highlight__value">
                {formatNumber(metrics.today.pageViews)} visitas ·{" "}
                {formatNumber(metrics.today.sessions)} sesiones
              </p>
              <span className="metrics-highlight__hint">
                {formatNumber(metrics.today.contactSubmissions)} contactos hoy
              </span>
            </article>
            <article className="metrics-highlight">
              <span className="metrics-highlight__label">Promedio diario</span>
              <p className="metrics-highlight__value">
                {formatNumber(metrics.avgDaily)} visitas/día
              </p>
              <span className="metrics-highlight__hint">
                {metrics.bestDay
                  ? `Mejor día: ${metrics.bestDay.label} con ${formatNumber(metrics.bestDay.pageViews)}`
                  : "Sin día destacado todavía"}
              </span>
            </article>
          </div>

          <div className="metrics-card metrics-card--chart">
            <header className="metrics-card__header">
              <h3 className="metrics-card__title">Evolución del tráfico</h3>
              <span className="metrics-card__hint">
                {isYearly ? "Agrupado por mes" : "Agrupado por día"}
              </span>
            </header>
            <div className="metrics-chart">
              <ResponsiveContainer width="100%" height={280}>
                {isYearly ? (
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="visitas" name="Visitas" fill="#0f3d91" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="sesiones" name="Sesiones" fill="#3b82f6" radius={[3, 3, 0, 0]} />
                  </BarChart>
                ) : (
                  <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="metrics-visitas" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0f3d91" stopOpacity={0.28} />
                        <stop offset="100%" stopColor="#0f3d91" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="metrics-sesiones" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.24} />
                        <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="visitas"
                      name="Visitas"
                      stroke="#0f3d91"
                      strokeWidth={2}
                      fill="url(#metrics-visitas)"
                    />
                    <Area
                      type="monotone"
                      dataKey="sesiones"
                      name="Sesiones"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      fill="url(#metrics-sesiones)"
                    />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>

          <div className="metrics-grid">
            <div className="metrics-card metrics-card--wide">
              <header className="metrics-card__header">
                <h3 className="metrics-card__title">Detalle mensual</h3>
                <span className="metrics-card__hint">Últimos 12 meses</span>
              </header>
              <div className="metrics-table-wrapper">
                <table className="metrics-table">
                  <thead>
                    <tr>
                      <th scope="col">Mes</th>
                      <th scope="col">Visitas</th>
                      <th scope="col">Sesiones</th>
                      <th scope="col">Proyectos</th>
                      <th scope="col">Contactos</th>
                      <th scope="col">Conversión</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.monthly.map((month) => (
                      <tr key={month.bucket}>
                        <th scope="row">{month.label}</th>
                        <td>{formatNumber(month.pageViews)}</td>
                        <td>{formatNumber(month.sessions)}</td>
                        <td>{formatNumber(month.projectOpens)}</td>
                        <td>{formatNumber(month.contactSubmissions)}</td>
                        <td>{month.conversionRate}%</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row">Total</th>
                      <td>{formatNumber(monthlyTotal.pageViews)}</td>
                      <td>{formatNumber(monthlyTotal.sessions)}</td>
                      <td>{formatNumber(monthlyTotal.projectOpens)}</td>
                      <td>{formatNumber(monthlyTotal.contactSubmissions)}</td>
                      <td>—</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            <div className="metrics-card">
              <header className="metrics-card__header">
                <h3 className="metrics-card__title">Dispositivos</h3>
              </header>
              {deviceData.length === 0 ? (
                <p className="metrics-empty">Sin visitas registradas.</p>
              ) : (
                <>
                  <div className="metrics-chart metrics-chart--donut">
                    <ResponsiveContainer width="100%" height={200}>
                      <PieChart>
                        <Pie
                          data={deviceData}
                          dataKey="value"
                          nameKey="label"
                          innerRadius={50}
                          outerRadius={80}
                          paddingAngle={2}
                        >
                          {deviceData.map((device) => (
                            <Cell key={device.key} fill={device.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="metrics-legend">
                    {deviceData.map((device) => (
                      <li key={device.key}>
                        <span
                          className="metrics-legend__dot"
                          style={{ backgroundColor: device.color }}
                        />
                        {device.label} · {formatNumber(device.value)}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>

            <div className="metrics-card">
              <header className="metrics-card__header">
                <h3 className="metrics-card__title">Top proyectos</h3>
              </header>
              {metrics.topProjects.length === 0 ? (
                <p className="metrics-empty">Nadie ha abierto un proyecto todavía.</p>
              ) : (
                <div className="metrics-chart">
                  <ResponsiveContainer width="100%" height={Math.max(160, metrics.topProjects.length * 38)}>
                    <BarChart
                      data={metrics.topProjects.map((item) => ({
                        nombre: item.label,
                        aperturas: item.value,
                      }))}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                      <YAxis
                        type="category"
                        dataKey="nombre"
                        width={120}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip />
                      <Bar dataKey="aperturas" name="Aperturas" fill="#0f3d91" radius={[0, 3, 3, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="metrics-card">
              <header className="metrics-card__header">
                <h3 className="metrics-card__title">Secciones</h3>
              </header>
              <BreakdownList
                items={metrics.topSections}
                emptyLabel="Sin vistas de sección todavía."
              />
            </div>

            <div className="metrics-card">
              <header className="metrics-card__header">
                <h3 className="metrics-card__title">Referrers</h3>
              </header>
              <BreakdownList
                items={metrics.topReferrers}
                emptyLabel="Sin referrers externos todavía."
              />
            </div>

            <div className="metrics-card">
              <header className="metrics-card__header">
                <h3 className="metrics-card__title">Clics salientes</h3>
              </header>
              <BreakdownList
                items={metrics.topOutbound}
                emptyLabel="Sin clics en redes o correo todavía."
              />
            </div>
          </div>
        </>
      )}
    </section>
  );
};
