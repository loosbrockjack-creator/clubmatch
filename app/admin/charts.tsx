"use client";

/** Chart drawing adapted from Kestrel by Code and Chill (MIT). See admin.css. */

import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject } from "react";
import { motion } from "motion/react";
import { Table2 } from "lucide-react";
import { EASE } from "./ui";
import { dayLabel, int } from "./format";

export type Series = { key: string; name: string; color: string; values: number[] };

function useWidth(ref: RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

/** Round ticks from zero. `smallest` keeps counts from getting half-student gridlines. */
function niceTicks(max: number, count: number, smallest: number) {
  const rough = Math.max(max, smallest) / count;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(smallest, [1, 2, 2.5, 5, 10].map((s) => s * pow).find((s) => s >= rough) ?? 10 * pow);
  const whole = Number.isInteger(step / smallest) ? step : Math.ceil(step / smallest) * smallest;
  const ticks: number[] = [];
  for (let v = 0; ticks.length < 2 || ticks[ticks.length - 1] < max; v += whole) ticks.push(v);
  return ticks;
}

export function Legend({ series, hidden, onToggle }: { series: Series[]; hidden: string[]; onToggle: (key: string) => void }) {
  return (
    <ul className="-mx-1.5 mb-3 flex flex-wrap gap-x-2 gap-y-1" aria-label="Show or hide lines">
      {series.map((s) => (
        <li key={s.key}>
          <button
            type="button"
            className="adm-legend"
            aria-pressed={!hidden.includes(s.key)}
            onClick={() => onToggle(s.key)}
            style={{ "--c": s.color } as CSSProperties}
          >
            <i aria-hidden />
            {s.name}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function TableToggle({ on, onChange }: { on: boolean; onChange: () => void }) {
  return (
    <button type="button" className="adm-pill" aria-pressed={on} onClick={onChange}>
      <Table2 size={14} aria-hidden />
      Table
    </button>
  );
}

export function DataTable({ head, rows, height = 270 }: { head: string[]; rows: (string | number)[][]; height?: number }) {
  return (
    <div className="adm-scroll overflow-auto" style={{ maxHeight: height }} tabIndex={0} role="region" aria-label="Chart data">
      <table className="adm-num w-full border-collapse text-[14px]">
        <thead className="sticky top-0 bg-surface">
          <tr>
            {head.map((h, i) => (
              <th key={h} scope="col" className={`border-b border-line-strong px-2 py-2 text-[13px] font-semibold text-ink-muted ${i ? "text-right" : "text-left"}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={String(row[0])} className="border-b border-line last:border-0">
              {row.map((cell, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className="px-2 py-1.5 text-left font-medium">
                    {cell}
                  </th>
                ) : (
                  <td key={i} className="px-2 py-1.5 text-right">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const PAD = { left: 40, right: 44, top: 12, bottom: 28 };

/** Counts over calendar days. Hover or arrow keys read a day. */
export function LineChart({ days, series, hidden, label, height = 270 }: { days: string[]; series: Series[]; hidden: string[]; label: string; height?: number }) {
  const wrap = useRef<HTMLDivElement>(null);
  const width = useWidth(wrap);
  const [active, setActive] = useState<number | null>(null);
  const visible = useMemo(() => series.filter((s) => !hidden.includes(s.key)), [series, hidden]);
  const last = days.length - 1;
  const plotW = Math.max(10, width - PAD.left - PAD.right);
  const plotH = height - PAD.top - PAD.bottom;
  const ticks = niceTicks(Math.max(0, ...visible.flatMap((s) => s.values)), 4, 1);
  const top = ticks[ticks.length - 1];
  const x = (i: number) => PAD.left + (last === 0 ? 0 : (i / last) * plotW);
  const y = (v: number) => PAD.top + (1 - v / top) * plotH;

  // A shorter range can leave the pointer past the end.
  const at = active === null ? null : Math.min(active, last);

  // Evenly spaced dates, counted back from today.
  const every = Math.max(1, Math.ceil(last / Math.max(1, Math.min(6, Math.floor(plotW / 80)))));
  const labelled = days.map((_, i) => i).filter((i) => (last - i) % every === 0);

  // End labels, nudged apart so they never sit on each other.
  const ends = visible
    .map((s) => ({ key: s.key, color: s.color, value: s.values[last], dot: y(s.values[last]), text: y(s.values[last]) }))
    .sort((a, b) => a.text - b.text);
  for (let i = 1; i < ends.length; i += 1) ends[i].text = Math.max(ends[i].text, ends[i - 1].text + 16);
  const overflow = ends.length ? ends[ends.length - 1].text - (PAD.top + plotH) : 0;
  if (overflow > 0) for (const end of ends) end.text -= overflow;

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") setActive(null);
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const from = at ?? last;
    setActive(Math.max(0, Math.min(last, at === null ? from : from + (event.key === "ArrowRight" ? 1 : -1))));
  }

  return (
    <div
      ref={wrap}
      className="relative"
      style={{ height }}
      tabIndex={0}
      role="group"
      aria-label={`${label}. Use the left and right arrow keys to read a day.`}
      onKeyDown={onKeyDown}
      onBlur={() => setActive(null)}
    >
      {width > 0 && (
        <svg width={width} height={height} className="block overflow-visible" aria-hidden>
          {ticks.map((t) => (
            <g key={t} transform={`translate(0 ${y(t)})`}>
              <line x1={PAD.left} x2={PAD.left + plotW} stroke={t === 0 ? "var(--color-line-strong)" : "var(--color-line)"} />
              <text x={PAD.left - 10} y={4} textAnchor="end" className="adm-axis">
                {int(t)}
              </text>
            </g>
          ))}
          {labelled.map((i) => (
            <text key={i} x={x(i)} y={height - 6} textAnchor="middle" className="adm-axis">
              {dayLabel(days[i])}
            </text>
          ))}
          {at !== null && <line x1={x(at)} x2={x(at)} y1={PAD.top} y2={PAD.top + plotH} stroke="var(--color-line-strong)" />}
          {visible.map((s) => (
            <motion.path
              key={`${s.key}-${days.length}`}
              d={s.values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("")}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.7, ease: EASE }}
            />
          ))}
          {ends.map((end) => (
            <g key={end.key}>
              <circle cx={x(last)} cy={end.dot} r={4} fill={end.color} stroke="var(--color-surface)" strokeWidth={2} />
              <text x={x(last) + 10} y={end.text + 4} className="adm-num" fill="var(--color-ink)" fontSize={12} fontWeight={600}>
                {int(end.value)}
              </text>
            </g>
          ))}
          {at !== null &&
            visible.map((s) => (
              <circle key={s.key} cx={x(at)} cy={y(s.values[at])} r={4.5} fill={s.color} stroke="var(--color-surface)" strokeWidth={2} />
            ))}
          <rect
            x={PAD.left}
            width={plotW}
            height={height}
            fill="transparent"
            onPointerMove={(event) => {
              const box = event.currentTarget.getBoundingClientRect();
              const i = Math.round(((event.clientX - box.left) / box.width) * last);
              setActive(Math.max(0, Math.min(last, i)));
            }}
            onPointerLeave={() => setActive(null)}
          />
        </svg>
      )}
      {at !== null && visible.length > 0 && (
        <Tip x={x(at)} width={width} title={dayLabel(days[at])} rows={visible.map((s) => ({ ...s, value: int(s.values[at]) }))} />
      )}
    </div>
  );
}

function Tip({ x, width, title, rows }: { x: number; width: number; title: string; rows: { key: string; name: string; color: string; value: string }[] }) {
  const left = x + 180 > width ? Math.max(0, x - 176) : x + 14;
  return (
    <div className="adm-tip" role="status" style={{ transform: `translate(${left}px, 8px)` }}>
      <p className="mb-1 font-medium text-ink-muted">{title}</p>
      {rows.map((row) => (
        <p key={row.key} className="flex items-center gap-2 py-0.5">
          <span className="h-0.5 w-3 rounded-sm" style={{ background: row.color }} aria-hidden />
          <strong className="adm-num text-[14px] font-semibold">{row.value}</strong>
          <span className="ml-auto text-ink-muted">{row.name}</span>
        </p>
      ))}
    </div>
  );
}

/** One series, so one color and no legend. The title says what it is. */
export function BarChart({ bars, name, format, label, height = 240 }: { bars: { label: string; value: number }[]; name: string; format: (v: number) => string; label: string; height?: number }) {
  const wrap = useRef<HTMLDivElement>(null);
  const width = useWidth(wrap);
  const [hot, setHot] = useState<number | null>(null);
  const left = 56;
  const plotW = Math.max(10, width - left - 8);
  const plotH = height - PAD.top - PAD.bottom;
  // Money ticks land on whole dollars.
  const ticks = niceTicks(Math.max(0, ...bars.map((bar) => bar.value)), 3, 100);
  const top = ticks[ticks.length - 1];
  const slot = plotW / bars.length;
  const barW = Math.min(28, slot * 0.6);
  const every = Math.max(1, Math.ceil(36 / slot));
  const y = (v: number) => PAD.top + (1 - v / top) * plotH;

  return (
    <div ref={wrap} className="relative" style={{ height }} role="img" aria-label={label}>
      {width > 0 && (
        <svg width={width} height={height} className="block overflow-visible" aria-hidden>
          {ticks.map((t) => (
            <g key={t} transform={`translate(0 ${y(t)})`}>
              <line x1={left} x2={left + plotW} stroke={t === 0 ? "var(--color-line-strong)" : "var(--color-line)"} />
              <text x={left - 10} y={4} textAnchor="end" className="adm-axis">
                {format(t)}
              </text>
            </g>
          ))}
          {bars.map((bar, i) => {
            const h = y(0) - y(bar.value);
            const r = Math.min(4, h);
            const x0 = left + slot * (i + 0.5) - barW / 2;
            return (
              <g key={bar.label}>
                {hot === i && <rect x={left + slot * i + 2} y={PAD.top} width={slot - 4} height={plotH} rx={8} fill="var(--color-muted)" />}
                {h > 0 && (
                  <path
                    d={`M${x0} ${y(0)}V${y(0) - h + r}Q${x0} ${y(0) - h} ${x0 + r} ${y(0) - h}H${x0 + barW - r}Q${x0 + barW} ${y(0) - h} ${x0 + barW} ${y(0) - h + r}V${y(0)}Z`}
                    fill="var(--color-cardinal)"
                  />
                )}
                {(bars.length - 1 - i) % every === 0 && (
                  <text x={left + slot * (i + 0.5)} y={height - 6} textAnchor="middle" className="adm-axis">
                    {bar.label}
                  </text>
                )}
                <rect x={left + slot * i} width={slot} height={height} fill="transparent" onPointerEnter={() => setHot(i)} onPointerLeave={() => setHot(null)} />
              </g>
            );
          })}
        </svg>
      )}
      {hot !== null && (
        <Tip
          x={left + slot * (hot + 0.5)}
          width={width}
          title={bars[hot].label}
          rows={[{ key: name, name, color: "var(--color-cardinal)", value: format(bars[hot].value) }]}
        />
      )}
    </div>
  );
}
