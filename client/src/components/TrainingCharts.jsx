import { useEffect, useState } from 'react';
import { loadApi, readinessApi } from '../services/api';
import { localToday } from '../utils/date';

// Charts are plain SVG (no chart library): one bar chart for weekly load, one line chart for readiness.
const WIDTH = 320;
const HEIGHT = 170;
const PAD = { top: 22, right: 12, bottom: 28, left: 12 };

// "2026-11-16" -> "11-16"
const shortDate = (dateStr) => dateStr.slice(5);

function LoadBarChart({ weeks }) {
  const maxLoad = Math.max(...weeks.map((w) => w.load), 1);
  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const slot = plotWidth / weeks.length;
  const barWidth = slot * 0.6;
  const baseline = PAD.top + plotHeight;

  return (
    <svg className="chart" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Weekly training load for the last weeks">
      <line className="chart-axis" x1={PAD.left} y1={baseline} x2={WIDTH - PAD.right} y2={baseline} />
      {weeks.map((week, i) => {
        const barHeight = (week.load / maxLoad) * plotHeight;
        const x = PAD.left + slot * i + (slot - barWidth) / 2;
        const centerX = x + barWidth / 2;
        return (
          <g key={week.weekStart}>
            <rect className="chart-bar" x={x} y={baseline - barHeight} width={barWidth} height={barHeight} rx="3" />
            <text className="chart-value" x={centerX} y={baseline - barHeight - 5} textAnchor="middle">{week.load}</text>
            <text className="chart-label" x={centerX} y={HEIGHT - 8} textAnchor="middle">{shortDate(week.weekStart)}</text>
          </g>
        );
      })}
    </svg>
  );
}

function ReadinessLineChart({ history }) {
  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const baseline = PAD.top + plotHeight;
  const yFor = (score) => PAD.top + plotHeight - (score / 100) * plotHeight;
  const xFor = (i) =>
    history.length === 1 ? PAD.left + plotWidth / 2 : PAD.left + (plotWidth * i) / (history.length - 1);

  const points = history.map((entry, i) => `${xFor(i)},${yFor(entry.score)}`).join(' ');
  const last = history.length - 1;

  return (
    <svg className="chart" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Readiness score over recent check-ins">
      <line className="chart-axis" x1={PAD.left} y1={baseline} x2={WIDTH - PAD.right} y2={baseline} />
      {/* Level thresholds: below 40 is low, 70 and above is high. */}
      <line className="chart-ref" x1={PAD.left} y1={yFor(40)} x2={WIDTH - PAD.right} y2={yFor(40)} />
      <line className="chart-ref" x1={PAD.left} y1={yFor(70)} x2={WIDTH - PAD.right} y2={yFor(70)} />
      <text className="chart-label" x={WIDTH - PAD.right} y={yFor(40) - 3} textAnchor="end">40</text>
      <text className="chart-label" x={WIDTH - PAD.right} y={yFor(70) - 3} textAnchor="end">70</text>
      {history.length > 1 && <polyline className="chart-line" points={points} />}
      {history.map((entry, i) => (
        <circle key={entry.date} className="chart-dot" cx={xFor(i)} cy={yFor(entry.score)} r="3.5" />
      ))}
      <text className="chart-value" x={xFor(last)} y={yFor(history[last].score) - 8} textAnchor="middle">{history[last].score}</text>
      <text className="chart-label" x={PAD.left} y={HEIGHT - 8} textAnchor="start">{shortDate(history[0].date)}</text>
      {history.length > 1 && (
        <text className="chart-label" x={WIDTH - PAD.right} y={HEIGHT - 8} textAnchor="end">{shortDate(history[last].date)}</text>
      )}
    </svg>
  );
}

// Re-fetches whenever refreshKey changes (after any session or check-in change).
export default function TrainingCharts({ refreshKey }) {
  const [weeks, setWeeks] = useState(null);
  const [history, setHistory] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      loadApi.history({ today: localToday(), tzOffset: new Date().getTimezoneOffset(), weeks: 4 }),
      readinessApi.get(),
    ])
      .then(([loadResult, readinessResult]) => {
        setWeeks(loadResult.weeks);
        setHistory(readinessResult.history);
        setError('');
      })
      .catch((err) => setError(err.message));
  }, [refreshKey]);

  if (error) return <p className="error">{error}</p>;
  if (!weeks || !history) return <section className="card"><p className="muted">Loading charts...</p></section>;

  return (
    <section className="card">
      <h2>Trends</h2>
      <h3>Weekly load (last 4 weeks, week starting Monday)</h3>
      <LoadBarChart weeks={weeks} />
      <h3>Readiness (recent check-ins)</h3>
      {history.length === 0 ? (
        <p className="muted">Submit daily check-ins to see your readiness trend.</p>
      ) : (
        <>
          <ReadinessLineChart history={history} />
          {history.length === 1 && <p className="muted">Check in on more days to draw a trend line.</p>}
        </>
      )}
    </section>
  );
}
