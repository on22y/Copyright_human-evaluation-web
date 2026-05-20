import { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import './App.css';

const BASE_URL = 'https://copyrighthuman-evaluation-production-df30.up.railway.app';
const ANNOTATORS = ['A', 'B', 'C'];

const FIXED_CATEGORIES = ['ALL', 'business', 'entertainment', 'politics', 'sport', 'tech'];

const STATUS_LABELS = {
  confirmed: { text: '✅ Confirmed (All O)', color: '#16a34a' },
  discussion_resolved: { text: '✅ Disagreement Resolved', color: '#2563eb' },
  needs_discussion: { text: '⚠️ Disagreement', color: '#d97706' },
  in_progress: { text: '⬜ In Progress', color: '#9ca3af' },
  excluded: { text: '🚫 Excluded', color: '#6b7280' },
};

function DecisionRulePanel() {
  return (
    <div className="guideline-panel">
      <div className="guideline-header">
        Decision Rule — What should be preserved in this sentence, and what should be rewritten?
      </div>
      <div className="guideline-body">
        <div style={{ flex: 1, minWidth: 200, fontSize: 12, color: '#4b5563', lineHeight: 1.6 }}>
          <div style={{ fontWeight: 700, color: '#3b82f6', marginBottom: 3 }}>F → Factual information is central</div>
          The core of the sentence is publicly verifiable factual information, and the meaning can be maintained even if
          the expression is changed.
        </div>
        <div style={{ flex: 1, minWidth: 200, fontSize: 12, color: '#4b5563', lineHeight: 1.6 }}>
          <div style={{ fontWeight: 700, color: '#ef4444', marginBottom: 3 }}>E → Expressive elements are central</div>
          The core of the sentence lies in subjective judgment, evaluative tone, rhetorical expression, or a distinctive
          narrative style.
        </div>
        <div style={{ flex: 1, minWidth: 200, fontSize: 12, color: '#4b5563', lineHeight: 1.6 }}>
          <div style={{ fontWeight: 700, color: '#f59e0b', marginBottom: 3 }}>M → Fact + Expression combined</div>
          The sentence contains both factual information that should be preserved and expressive elements that should be
          rewritten.
        </div>
      </div>
    </div>
  );
}

function LabelGuidePanel() {
  const cols = [
    {
      id: 'safe',
      title: 'F (Factual / Preserve)',
      titleColor: '#2563eb',
      borderColor: '#3b82f6',
      bg: '#eff6ff',
      desc: (
        <>
          Sentences centered on <strong>publicly verifiable factual information</strong>. Key information such as names,
          organizations, dates, figures, locations, and events constitutes the main content of the sentence.
        </>
      ),
      sub: '→ Factual information should be preserved; only minimal expression changes are permitted when necessary.',
    },
    {
      id: 'risky',
      title: 'E (Expressive / Rewrite)',
      titleColor: '#dc2626',
      borderColor: '#ef4444',
      bg: '#fef2f2',
      desc: (
        <>
          Sentences centered on{' '}
          <strong>subjective, evaluative, rhetorical, or stylistically distinctive expressions</strong>. Tone, narrative
          style, and emphatic expressions play an important role in conveying meaning.
        </>
      ),
      sub: '→ Expressive elements should be actively rewritten to reduce expressive similarity to the original.',
    },
    {
      id: 'mixed',
      title: 'M (Mixed / Preserve + Rewrite)',
      titleColor: '#d97706',
      borderColor: '#f59e0b',
      bg: '#fffbeb',
      desc: (
        <>
          Sentences containing{' '}
          <strong>both factual information to be preserved and expressive elements to be rewritten</strong> — e.g.,
          names or dates combined with evaluative expressions or narrative framing.
        </>
      ),
      sub: '→ Preserve factual parts; selectively rewrite expressive and subjective elements.',
    },
  ];

  return (
    <div className="card" style={{ flex: 2, display: 'flex', flexDirection: 'column' }}>
      <h2 style={{ margin: '0 0 14px 0', fontSize: 16, color: '#111827' }}>Annotation Guideline (Copyright-aware)</h2>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gridTemplateRows: 'auto 1fr auto',
          columnGap: 14,
          rowGap: 0,
          flex: 1,
        }}
      >
        {/* Row 1: Titles */}
        {cols.map((col) => (
          <div
            key={`t-${col.id}`}
            style={{
              background: col.bg,
              borderLeft: `4px solid ${col.borderColor}`,
              borderRadius: '8px 8px 0 0',
              padding: '14px 16px 10px',
              fontWeight: 700,
              fontSize: 14,
              color: col.titleColor,
            }}
          >
            {col.title}
          </div>
        ))}
        {/* Row 2: Descriptions */}
        {cols.map((col) => (
          <div
            key={`d-${col.id}`}
            style={{
              background: col.bg,
              borderLeft: `4px solid ${col.borderColor}`,
              padding: '0 16px',
              fontSize: 13,
              lineHeight: 1.8,
              color: '#111827',
            }}
          >
            {col.desc}
          </div>
        ))}
        {/* Row 3: Sub-notes — all in the same grid row, so they share the same height */}
        {cols.map((col) => (
          <div
            key={`s-${col.id}`}
            style={{
              background: col.bg,
              borderLeft: `4px solid ${col.borderColor}`,
              borderRadius: '0 0 8px 8px',
              padding: '10px 16px 14px',
              fontSize: 12,
              lineHeight: 1.7,
              color: '#69696c',
            }}
          >
            {col.sub}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   Disagreement Set Page
   ═══════════════════════════════════════════════════════════════ */
function DiscussionPage({ onBack, allSamples }) {
  const [discussionData, setDiscussionData] = useState({ samples: [], total: 0, resolved_count: 0 });
  const [selected, setSelected] = useState(null);
  const [sampleDetail, setSampleDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [decidedLabel, setDecidedLabel] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchDiscussion = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${BASE_URL}/discussion_samples`);
      setDiscussionData(res.data);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchDiscussion();
  }, [fetchDiscussion]);

  const selectSample = async (item) => {
    setSelected(item);
    setDecidedLabel(item.decided_label || '');
    const found = allSamples.find((s) => s.sample_id === item.sample_id);
    if (found) {
      const catList = allSamples.filter((s) => s.category === found.category);
      const idx = catList.findIndex((s) => s.sample_id === item.sample_id);
      try {
        const res = await axios.get(`${BASE_URL}/sample?index=${idx >= 0 ? idx : 0}&category=${found.category}`);
        setSampleDetail(res.data);
      } catch {
        setSampleDetail(null);
      }
    }
  };

  const submitDecision = async () => {
    if (!decidedLabel || !selected || saving) return;
    setSaving(true);
    try {
      const res = await axios.post(`${BASE_URL}/set_final_label`, {
        sample_id: selected.sample_id,
        final_label: decidedLabel,
      });

      if (res.data.status === 'error') {
        alert(`❌ Save failed: ${res.data.message}`);
        setSaving(false);
        return;
      }

      const listRes = await axios.get(`${BASE_URL}/discussion_samples`);
      setDiscussionData(listRes.data);
      const updated = listRes.data.samples.find((s) => s.sample_id === selected.sample_id);
      if (updated) {
        setSelected(updated);
        setDecidedLabel(updated.decided_label || '');
      }
      alert(`✅ ${selected.sample_id} → ${decidedLabel} confirmed`);
    } catch (e) {
      alert(`❌ Save failed: ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const cancelDecision = async () => {
    if (!selected) return;
    try {
      await axios.delete(`${BASE_URL}/set_final_label?sample_id=${encodeURIComponent(selected.sample_id)}`);
      alert('Decision cancelled');
      await fetchDiscussion();
      setSelected((prev) => ({ ...prev, resolved: false, decided_label: null, status: 'needs_discussion' }));
      setDecidedLabel('');
    } catch {
      alert('Cancellation failed');
    }
  };

  const pendingItems = discussionData.samples.filter((s) => !s.resolved);
  const resolvedItems = discussionData.samples.filter((s) => s.resolved);

  return (
    <div className="container">
      <div className="header">
        <h1>📋 Disagreement Set</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 12, color: '#6b7280' }}>
            Resolved {discussionData.resolved_count} / Needs Discussion {discussionData.total}
          </span>
          <button onClick={fetchDiscussion} className="nav-btn" style={{ padding: '4px 10px', fontSize: 11 }}>
            ↻ Refresh
          </button>
          <button onClick={onBack} className="nav-btn">
            ← Back to Main
          </button>
        </div>
      </div>

      <div
        style={{
          background: '#fef9c3',
          border: '1px solid #fde047',
          borderRadius: 8,
          padding: '10px 14px',
          marginBottom: 16,
          fontSize: 12,
          color: '#854d0e',
        }}
      >
        ⚠️ The samples below <strong>did not reach majority agreement</strong> and require a manual final label
        decision. Samples that reach majority consensus are automatically removed from this list.
      </div>

      <div className="main">
        <div className="card relabel-list">
          {loading ? (
            <p style={{ color: '#9ca3af' }}>Loading...</p>
          ) : discussionData.total === 0 ? (
            <p style={{ color: '#16a34a' }}>🎉 No samples require manual processing!</p>
          ) : (
            <div style={{ overflowY: 'auto' }}>
              {pendingItems.length > 0 && (
                <>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: '#d97706',
                      padding: '6px 0 4px',
                      borderBottom: '1px solid #e5e7eb',
                      marginBottom: 4,
                    }}
                  >
                    ⚠️ Needs Discussion ({pendingItems.length})
                  </div>
                  {pendingItems.map((item) => (
                    <div
                      key={item.sample_id}
                      onClick={() => selectSample(item)}
                      className={`relabel-item ${selected?.sample_id === item.sample_id ? 'active' : ''}`}
                    >
                      <div style={{ fontWeight: 600, fontSize: 12, color: '#111827' }}>{item.sample_id}</div>
                      <div style={{ fontSize: 10, color: '#6b7280', marginTop: 2 }}>
                        LLM: <strong>{item.predicted}</strong> &nbsp;|&nbsp;
                        {item.annotations.map((a) => `${a.annotator}:${a.is_correct ? 'O' : 'X'}`).join(' ')}
                      </div>
                    </div>
                  ))}
                </>
              )}
              {resolvedItems.length > 0 && (
                <>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: '#2563eb',
                      padding: '10px 0 4px',
                      borderBottom: '1px solid #e5e7eb',
                      marginBottom: 4,
                    }}
                  >
                    ✅ Manually Resolved ({resolvedItems.length})
                  </div>
                  {resolvedItems.map((item) => (
                    <div
                      key={item.sample_id}
                      onClick={() => selectSample(item)}
                      className={`relabel-item done ${selected?.sample_id === item.sample_id ? 'active' : ''}`}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ fontWeight: 600, fontSize: 12, color: '#111827' }}>{item.sample_id}</div>
                        <span style={{ fontSize: 11, fontWeight: 700, color: '#2563eb' }}>→ {item.decided_label}</span>
                      </div>
                      <div style={{ fontSize: 10, color: '#6b7280', marginTop: 2 }}>
                        {item.annotations
                          .map((a) => `${a.annotator}:${a.q1 === 1 ? 'O' : 'X'}${a.label ? `(${a.label})` : ''}`)
                          .join(' ')}
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}
        </div>

        <div className="card" style={{ flex: 1 }}>
          {!selected ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: '#9ca3af' }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>📋</div>
              <p>Select a sample from the list.</p>
            </div>
          ) : (
            <>
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 11, color: '#9ca3af' }}>Sample ID</div>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#111827' }}>{selected.sample_id}</div>
                <div style={{ fontSize: 12, color: '#6b7280', marginTop: 4 }}>
                  LLM Predicted Label: <strong style={{ color: '#dc2626' }}>{selected.predicted}</strong>
                </div>
              </div>

              <div
                style={{
                  background: '#f9fafb',
                  border: '1px solid #e5e7eb',
                  borderRadius: 8,
                  padding: 12,
                  marginBottom: 16,
                }}
              >
                <div style={{ fontWeight: 700, color: '#374151', marginBottom: 8, fontSize: 13 }}>
                  Annotator Responses
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                  <thead>
                    <tr style={{ background: '#f1f5f9' }}>
                      <th style={{ padding: '5px 8px', textAlign: 'left' }}>Annotator</th>
                      <th style={{ padding: '5px 8px', textAlign: 'center' }}>O/X</th>
                      <th style={{ padding: '5px 8px', textAlign: 'center' }}>Selected Label</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.annotations.map((a, i) => (
                      <tr
                        key={i}
                        style={{ borderBottom: '1px solid #f1f5f9', background: a.q1 === 0 ? '#fef2f2' : 'white' }}
                      >
                        <td style={{ padding: '5px 8px', fontWeight: 600 }}>Annotator {a.annotator}</td>
                        <td
                          style={{
                            padding: '5px 8px',
                            textAlign: 'center',
                            color: a.q1 === 1 ? '#16a34a' : '#dc2626',
                            fontWeight: 700,
                          }}
                        >
                          {a.q1 === 1 ? 'O' : 'X'}
                        </td>
                        <td
                          style={{
                            padding: '5px 8px',
                            textAlign: 'center',
                            fontWeight: 700,
                            color: a.label === 'C' ? '#dc2626' : a.label === 'M' ? '#d97706' : '#2563eb',
                          }}
                        >
                          {a.label || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {selected.resolved ? (
                  <div
                    style={{
                      marginTop: 10,
                      padding: '8px 12px',
                      background: '#eff6ff',
                      borderRadius: 6,
                      fontSize: 12,
                      color: '#1e40af',
                      fontWeight: 600,
                    }}
                  >
                    ✅ Manually Confirmed Label: <span style={{ fontSize: 14 }}>{selected.decided_label}</span>
                  </div>
                ) : (
                  <div
                    style={{
                      marginTop: 10,
                      padding: '8px 12px',
                      background: '#fef9c3',
                      borderRadius: 6,
                      fontSize: 12,
                      color: '#854d0e',
                    }}
                  >
                    ⚠️ No majority agreement — please manually decide the final label below
                  </div>
                )}
              </div>

              {sampleDetail && (
                <div style={{ marginBottom: 16 }}>
                  <p className="label">Previous Sentence</p>
                  <p style={{ fontSize: 13, color: '#6b7280' }}>{sampleDetail.previous || '—'}</p>
                  <p className="label">Target Sentence</p>
                  <p className="target">{sampleDetail.target}</p>
                  <p className="label">Next Sentence</p>
                  <p style={{ fontSize: 13, color: '#6b7280' }}>{sampleDetail.next || '—'}</p>
                </div>
              )}

              <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: 12 }}>
                <p style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>
                  Final Label Decision
                  {selected.resolved && (
                    <span style={{ fontSize: 11, color: '#2563eb', marginLeft: 8 }}>
                      (Current: {selected.decided_label})
                    </span>
                  )}
                </p>
                <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                  {['F', 'C', 'M'].map((l) => (
                    <button
                      key={l}
                      onClick={() => setDecidedLabel(l)}
                      className={`label-btn ${decidedLabel === l ? 'active' : ''}`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    className="submit-btn"
                    onClick={submitDecision}
                    disabled={!decidedLabel || saving}
                    style={{
                      flex: 1,
                      opacity: !decidedLabel || saving ? 0.5 : 1,
                      cursor: !decidedLabel || saving ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {saving ? 'Saving...' : selected.resolved ? 'Change Label' : 'Confirm'}
                  </button>
                  {selected.resolved && (
                    <button
                      onClick={cancelDecision}
                      style={{
                        background: '#fee2e2',
                        color: '#dc2626',
                        border: 'none',
                        borderRadius: 8,
                        padding: '8px 14px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        fontSize: 13,
                      }}
                    >
                      Cancel Decision
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   Admin (Dashboard) Page
   ═══════════════════════════════════════════════════════════════ */
function AdminPage({ onBack }) {
  const [adminData, setAdminData] = useState(null);
  const [dbQuery, setDbQuery] = useState({
    open: false,
    sampleId: '',
    annotator: '',
    data: [],
    total: 0,
    loading: false,
  });

  const runDbQuery = async () => {
    setDbQuery((prev) => ({ ...prev, loading: true }));
    try {
      const params = new URLSearchParams();
      if (dbQuery.sampleId) params.append('sample_id', dbQuery.sampleId);
      if (dbQuery.annotator) params.append('annotator', dbQuery.annotator);
      params.append('limit', '100');
      const res = await axios.get(`${BASE_URL}/db_query?${params.toString()}`);
      setDbQuery((prev) => ({ ...prev, data: res.data.data, total: res.data.total, loading: false }));
    } catch {
      setDbQuery((prev) => ({ ...prev, loading: false }));
    }
  };

  useEffect(() => {
    axios.get(`${BASE_URL}/admin`).then((res) => setAdminData(res.data));
  }, []);

  if (!adminData)
    return (
      <div className="container">
        <p style={{ color: '#6b7280' }}>Loading...</p>
      </div>
    );

  const clf = adminData.classification || {};
  const clfTotal = Object.values(clf).reduce((a, b) => a + b, 0);
  const STATUS_DISPLAY = [
    { key: 'confirmed', label: 'Confirmed', color: '#16a34a' },
    { key: 'discussion_resolved', label: 'Disagreement Resolved', color: '#2563eb' },
    { key: 'needs_discussion', label: 'Disagreement', color: '#d97706' },
    { key: 'in_progress', label: 'In Progress', color: '#9ca3af' },
  ];

  return (
    <div className="container">
      <div className="header">
        <h1>📊 Progress Dashboard</h1>
        <button onClick={onBack} className="nav-btn">
          ← Back
        </button>
      </div>
      <div style={{ maxWidth: 960, margin: '0 auto' }}>
        <div className="card">
          <h2 className="dash-section-title">Overall Progress (Total: {adminData.total_samples})</h2>
          {ANNOTATORS.map((a) => {
            const p = adminData.progress[a] || { done: 0, total: 1, percent: 0 };
            return (
              <div key={a} style={{ marginBottom: 10, display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ width: 90, fontSize: 13, fontWeight: 600, color: '#374151' }}>Annotator {a}</span>
                <div className="mini-bar" style={{ flex: 1, maxWidth: 280 }}>
                  <div className="mini-fill" style={{ width: `${p.percent}%` }} />
                </div>
                <span style={{ fontSize: 12, color: '#6b7280', minWidth: 130 }}>
                  {p.done} / {p.total} ({p.percent}%)
                </span>
                {(adminData.excluded_by_annotator?.[a] || 0) > 0 && (
                  <span style={{ fontSize: 11, color: '#6b7280' }}>
                    🚫 {adminData.excluded_by_annotator[a]} excluded
                  </span>
                )}
              </div>
            );
          })}
          {(adminData.excluded_sample_count || 0) > 0 && (
            <div
              style={{
                marginTop: 6,
                fontSize: 12,
                color: '#6b7280',
                padding: '6px 10px',
                background: '#f9fafb',
                borderRadius: 6,
              }}
            >
              🚫 Excluded Samples (at least 1 annotator excluded): <strong>{adminData.excluded_sample_count}</strong>
              <span style={{ marginLeft: 6, color: '#9ca3af' }}></span>
            </div>
          )}

          <h2 className="dash-section-title" style={{ marginTop: 28 }}>
            IAA (Inter-Annotator Agreement)
          </h2>
          <div style={{ fontSize: 11, color: '#9ca3af', marginBottom: 10, lineHeight: 1.6 }}>
            • <strong>Label agreement</strong>: O → LLM label, X → manually selected label (excluded samples not
            counted)
          </div>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 12 }}>
            {[
              ['Fleiss κ (Label)', adminData.iaa.fleiss_kappa, 'Label (F/C/M) categorical agreement'],
              ['Krippendorff α (Label)', adminData.iaa.alpha_label, 'Label (F/C/M) agreement'],
            ].map(([lbl, val, desc]) => (
              <div key={lbl} className="dashboard-card">
                <div className="dashboard-metric-label">{lbl}</div>
                <div className="dashboard-metric-value">{typeof val === 'number' ? val.toFixed(3) : '-'}</div>
                <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 2 }}>{desc}</div>
              </div>
            ))}
          </div>

          <h2 className="dash-section-title" style={{ marginTop: 28 }}>
            Sample Classification Status
          </h2>
          {clfTotal > 0 ? (
            <>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
                {STATUS_DISPLAY.map(({ key, label, color }) => (
                  <div key={key} className="dashboard-card" style={{ minWidth: 130 }}>
                    <div style={{ fontSize: 11, color, fontWeight: 600, marginBottom: 2 }}>● {label}</div>
                    <div style={{ fontSize: 20, fontWeight: 700, color: '#111827' }}>{clf[key] || 0}</div>
                    <div style={{ fontSize: 11, color: '#9ca3af' }}>
                      {clfTotal ? Math.round(((clf[key] || 0) / clfTotal) * 100) : 0}%
                    </div>
                  </div>
                ))}
              </div>
              <div className="stacked-bar" style={{ marginBottom: 4 }}>
                {STATUS_DISPLAY.map(({ key, color }) => {
                  const pct = clfTotal ? ((clf[key] || 0) / clfTotal) * 100 : 0;
                  return pct > 0 ? (
                    <div key={key} style={{ width: `${pct}%`, background: color }} title={`${key}: ${clf[key] || 0}`} />
                  ) : null;
                })}
              </div>
              <div className="classification-guide">
                <div style={{ fontWeight: 600, marginBottom: 4, fontSize: 12 }}>Classification Guide</div>
                <div>
                  • <strong>Confirmed</strong>: Majority same label → auto-confirmed (not shown in Disagreement Set)
                </div>
                <div>
                  • <strong>Disagreement Set</strong>: No majority → manual resolution required
                </div>
                <div>
                  • <strong>Disagreement Resolved</strong>: Manual label decision completed
                </div>
                <div>
                  • <strong>In Progress</strong>: Fewer than 3 annotators have submitted
                </div>
              </div>
            </>
          ) : (
            <p style={{ color: '#9ca3af', fontSize: 13 }}>
              No classifiable samples yet (at least 3 annotations required)
            </p>
          )}

          <h2 className="dash-section-title" style={{ marginTop: 28 }}>
            Progress by Category
          </h2>
          {Object.entries(adminData.category_progress).map(([cat, data]) => (
            <div key={cat} style={{ marginBottom: 14 }}>
              <strong style={{ fontSize: 13 }}>{cat}</strong>
              <span style={{ fontSize: 12, color: '#9ca3af', marginLeft: 6 }}>(Total: {data.total})</span>
              <div style={{ display: 'flex', gap: 14, marginTop: 4, flexWrap: 'wrap' }}>
                {ANNOTATORS.map((a) => (
                  <span key={a} style={{ fontSize: 12, color: '#6b7280' }}>
                    {a}: {data.by_annotator[a] || 0}/{data.total}
                  </span>
                ))}
              </div>
            </div>
          ))}

          <h2 className="dash-section-title" style={{ marginTop: 28 }}>
            DB Query
          </h2>
          <div style={{ marginBottom: 16 }}>
            <button
              onClick={() => setDbQuery((prev) => ({ ...prev, open: !prev.open }))}
              className="nav-btn"
              style={{ background: '#374151', marginBottom: 8 }}
            >
              🔍 Direct DB Query {dbQuery.open ? '▲' : '▼'}
            </button>
            {dbQuery.open && (
              <div style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 8, padding: 12 }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                  <input
                    placeholder="Sample ID (partial search)"
                    value={dbQuery.sampleId}
                    onChange={(e) => setDbQuery((prev) => ({ ...prev, sampleId: e.target.value }))}
                    style={{
                      flex: 1,
                      padding: 6,
                      borderRadius: 6,
                      border: '1px solid #d1d5db',
                      fontSize: 12,
                      minWidth: 140,
                    }}
                  />
                  <select
                    value={dbQuery.annotator}
                    onChange={(e) => setDbQuery((prev) => ({ ...prev, annotator: e.target.value }))}
                    style={{ padding: 6, borderRadius: 6, border: '1px solid #d1d5db', fontSize: 12 }}
                  >
                    <option value="">All Annotators</option>
                    {ANNOTATORS.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                  <button onClick={runDbQuery} className="nav-btn" style={{ background: '#4f83f3', fontSize: 12 }}>
                    {dbQuery.loading ? 'Searching...' : 'Search'}
                  </button>
                </div>
                {dbQuery.data.length > 0 && (
                  <>
                    <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 4 }}>Total: {dbQuery.total}</div>
                    <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
                        <thead>
                          <tr style={{ background: '#f1f5f9' }}>
                            {['Sample ID', 'Ann', 'O/X', 'Label'].map((h) => (
                              <th
                                key={h}
                                style={{ padding: '4px 6px', textAlign: 'left', borderBottom: '1px solid #e5e7eb' }}
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {dbQuery.data.map((row, i) => (
                            <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                              <td style={{ padding: '3px 6px' }}>{row.sample_id}</td>
                              <td style={{ padding: '3px 6px' }}>{row.annotator}</td>
                              <td
                                style={{
                                  padding: '3px 6px',
                                  fontWeight: 700,
                                  color: row.q1 === 1 ? '#16a34a' : row.q1 === 0 ? '#dc2626' : '#9ca3af',
                                }}
                              >
                                {row.q1 === 1 ? 'O' : row.q1 === 0 ? 'X' : '🚫 Excluded'}
                              </td>
                              <td
                                style={{
                                  padding: '3px 6px',
                                  fontWeight: 600,
                                  color:
                                    row.final_label === 'C'
                                      ? '#dc2626'
                                      : row.final_label === 'M'
                                        ? '#d97706'
                                        : '#2563eb',
                                }}
                              >
                                {row.final_label || '-'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          <h2 className="dash-section-title" style={{ marginTop: 28 }}>
            Data Export
          </h2>
          <div className="classification-guide" style={{ marginBottom: 12 }}>
            <div style={{ fontWeight: 700, marginBottom: 4, fontSize: 12, color: '#111827' }}>
              📊 Final Dataset (Confirmed + Disagreement Resolved samples)
            </div>
            <div>Includes majority auto-confirmed + manually confirmed labels. Excluded samples are not included.</div>
            <div style={{ marginTop: 4, fontSize: 11, color: '#6b7280' }}>
              Format: sample_id, target_sentence, label, prev_sentence, next_sentence
            </div>
            <div style={{ marginTop: 8 }}>
              <a
                href={`${BASE_URL}/export/final_dataset`}
                download
                className="nav-btn"
                style={{ textDecoration: 'none', background: '#059669', fontSize: 12, padding: '6px 12px' }}
              >
                📥 Final Dataset JSON
              </a>
            </div>
          </div>
          <div className="classification-guide">
            <div style={{ fontWeight: 700, marginBottom: 4, fontSize: 12, color: '#111827' }}>
              🗂️ Raw Annotations (All Individual Responses)
            </div>
            <div>All annotator responses (q1: 1=Agree, 0=Disagree, absent=Excluded)</div>
            <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
              <a
                href={`${BASE_URL}/export/csv`}
                download
                className="nav-btn"
                style={{ textDecoration: 'none', background: '#374151', fontSize: 12, padding: '6px 12px' }}
              >
                📥 Raw CSV
              </a>
              <a
                href={`${BASE_URL}/export/json`}
                download
                className="nav-btn"
                style={{ textDecoration: 'none', background: '#374151', fontSize: 12, padding: '6px 12px' }}
              >
                📥 Raw JSON
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   Main App
   ═══════════════════════════════════════════════════════════════ */
function App() {
  const [annotator, setAnnotator] = useState(() => localStorage.getItem('annotator') || null);
  const [isCorrect, setIsCorrect] = useState(null);
  const [label, setLabel] = useState('');
  const [sample, setSample] = useState(null);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [currentStep, setCurrentStep] = useState(1);
  const [total, setTotal] = useState(1);
  const [category, setCategory] = useState('ALL');
  const [submittedSampleIds, setSubmittedSampleIds] = useState(new Set());
  const [excludedSampleIds, setExcludedSampleIds] = useState(new Set());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [allSamples, setAllSamples] = useState([]);
  const [jumpOpen, setJumpOpen] = useState(false);
  const [jumpCategory, setJumpCategory] = useState('ALL');
  const skipCategoryReset = useRef(false);
  const [page, setPage] = useState('main');
  const [sampleClassification, setSampleClassification] = useState({});
  const [discussionCount, setDiscussionCount] = useState(0);

  const currentStatus = sample ? sampleClassification[sample.sample_id] || null : null;

  const resetState = () => {
    setIsCorrect(null);
    setLabel('');
  };

  const buildAnnotatorSets = useCallback(async (ann, samplesSnapshot) => {
    if (!ann) {
      setSubmittedSampleIds(new Set());
      setExcludedSampleIds(new Set());
      return;
    }
    try {
      const [submittedRes, excludedRes] = await Promise.all([
        axios.get(`${BASE_URL}/submitted_ids?annotator=${ann}&category=ALL`),
        axios.get(`${BASE_URL}/excluded_ids?annotator=${ann}&category=ALL`),
      ]);
      const submittedIndices = new Set(submittedRes.data.submitted_indices);
      const excludedIndices = new Set(excludedRes.data.excluded_indices);
      setSubmittedSampleIds(new Set(samplesSnapshot.filter((_, i) => submittedIndices.has(i)).map((s) => s.sample_id)));
      setExcludedSampleIds(new Set(samplesSnapshot.filter((_, i) => excludedIndices.has(i)).map((s) => s.sample_id)));
    } catch {
      setSubmittedSampleIds(new Set());
      setExcludedSampleIds(new Set());
    }
  }, []);

  const loadAnnotation = useCallback(
    async (sampleData, ann) => {
      const a = ann ?? annotator;
      if (!a || !sampleData) {
        resetState();
        return;
      }
      try {
        const res = await axios.get(`${BASE_URL}/annotation`, {
          params: { sample_id: sampleData.sample_id, annotator: a, round_num: 1 },
        });
        const { is_correct, final_label } = res.data;
        if (is_correct === null || is_correct === undefined) {
          resetState();
        } else if (is_correct === true) {
          setIsCorrect(true);
          setLabel('');
        } else {
          setIsCorrect(false);
          setLabel(final_label || '');
        }
      } catch {
        resetState();
      }
    },
    [annotator],
  );

  const fetchSampleByIndex = async (index, cat) => {
    const res = await axios.get(`${BASE_URL}/sample`, { params: { index, category: cat } });
    const data = res.data;
    setSample(data);
    setCurrentIndex(data.current_index - 1);
    setCurrentStep(data.current_index);
    setTotal(data.total);
    return data;
  };

  const fetchProgress = useCallback(
    async (ann, cat) => {
      const res = await axios.get(
        `${BASE_URL}/progress?annotator=${ann ?? annotator ?? ''}&category=${cat ?? category ?? 'ALL'}`,
      );
      setProgress(res.data);
    },
    [annotator, category],
  );

  const fetchAllSamples = useCallback(async () => {
    const res = await axios.get(`${BASE_URL}/samples`);
    setAllSamples(res.data);
    return res.data;
  }, []);

  const fetchClassification = useCallback(async () => {
    try {
      const res = await axios.get(`${BASE_URL}/sample_classification`);
      setSampleClassification(res.data);
    } catch {}
  }, []);

  const fetchDiscussionCount = useCallback(async () => {
    try {
      const res = await axios.get(`${BASE_URL}/discussion_samples`);
      setDiscussionCount((res.data.samples || []).filter((s) => !s.resolved).length);
    } catch {}
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem('annotator');
    fetchClassification();
    fetchDiscussionCount();
    fetchAllSamples().then((samples) => {
      if (saved) buildAnnotatorSets(saved, samples);
    });
    if (saved) {
      fetchProgress(saved, 'ALL');
      axios.get(`${BASE_URL}/last_index?annotator=${saved}&category=ALL`).then((res) => {
        fetchSampleByIndex(res.data.last_index, 'ALL').then((data) => loadAnnotation(data, saved));
      });
    } else {
      fetchSampleByIndex(0, 'ALL');
    }
  }, []);

  useEffect(() => {
    if (skipCategoryReset.current) {
      skipCategoryReset.current = false;
      return;
    }
    fetchSampleByIndex(0, category);
    if (annotator) fetchProgress(annotator, category);
  }, [category]);

  const handleAnnotatorSelect = async (a) => {
    setAnnotator(a);
    localStorage.setItem('annotator', a);
    fetchProgress(a, category);
    await buildAnnotatorSets(a, allSamples);
    const res = await axios.get(`${BASE_URL}/last_index?annotator=${a}&category=${category}`);
    const data = await fetchSampleByIndex(res.data.last_index, category);
    await loadAnnotation(data, a);
  };

  const nextSample = async () => {
    if (currentStep >= total) return;
    const data = await fetchSampleByIndex(currentIndex + 1, category);
    await loadAnnotation(data, annotator);
  };
  const prevSample = async () => {
    if (currentStep <= 1) return;
    const data = await fetchSampleByIndex(currentIndex - 1, category);
    await loadAnnotation(data, annotator);
  };

  const submit = async () => {
    if (!annotator) {
      alert('Please select an Annotator');
      return;
    }
    if (isCorrect === null) {
      alert('Please select O or X');
      return;
    }
    if (isCorrect === false && label === '') {
      alert('Please select a Final Label when choosing X');
      return;
    }
    try {
      await axios.post(`${BASE_URL}/submit`, {
        sample_id: sample.sample_id,
        annotator,
        is_correct: isCorrect,
        final_label: isCorrect === false ? label : null,
        round: 1,
      });
      setSubmittedSampleIds((prev) => {
        const s = new Set(prev);
        s.add(sample.sample_id);
        return s;
      });
      fetchProgress(annotator, category);
      fetchClassification();
      fetchDiscussionCount();
      if (currentStep < total) {
        await nextSample();
      } else {
        const pRes = await axios.get(`${BASE_URL}/progress?annotator=${annotator}&category=${category}`);
        const remaining = pRes.data.total - pRes.data.done;
        if (remaining > 0) {
          const sRes = await axios.get(`${BASE_URL}/submitted_ids?annotator=${annotator}&category=${category}`);
          const sSet = new Set(sRes.data.submitted_indices);
          const first = [...Array(pRes.data.total).keys()].find((i) => !sSet.has(i));
          if (
            window.confirm(`⚠️ ${remaining} unsubmitted sample(s) remaining!\nWould you like to navigate to them?`) &&
            first !== undefined
          ) {
            const data = await fetchSampleByIndex(first, category);
            await loadAnnotation(data, annotator);
          }
        } else {
          alert('🎉 All samples completed!');
        }
      }
    } catch (err) {
      console.error(err);
      alert('Submission failed');
    }
  };

  const excludeSample = async () => {
    if (!annotator) {
      alert('Please select an Annotator');
      return;
    }
    if (!window.confirm('Exclude this sample?\nExcluded samples will not be included in the final dataset.')) return;
    try {
      await axios.post(`${BASE_URL}/exclude`, { sample_id: sample.sample_id, annotator });
      setExcludedSampleIds((prev) => {
        const s = new Set(prev);
        s.add(sample.sample_id);
        return s;
      });
      fetchProgress(annotator, category);
      fetchClassification();
      resetState();
      if (currentStep < total) await nextSample();
      else alert('Exclusion completed');
    } catch {
      alert('Exclusion failed');
    }
  };

  const jumpList = jumpCategory === 'ALL' ? allSamples : allSamples.filter((s) => s.category === jumpCategory);

  if (page === 'admin') return <AdminPage onBack={() => setPage('main')} />;
  if (page === 'discussion')
    return (
      <DiscussionPage
        onBack={() => {
          setPage('main');
          fetchClassification();
          fetchDiscussionCount();
        }}
        allSamples={allSamples}
      />
    );
  if (!sample) return null;

  const progressPct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div className="container">
      <div className="header">
        <h1>News Sentence Human Evaluation</h1>
        <div className="header-actions">
          {annotator && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 12, color: '#6b7280' }}>My Progress</span>
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
              <span style={{ fontSize: 12, color: '#374151', fontWeight: 600 }}>
                {progress.done}/{progress.total}
              </span>
            </div>
          )}
          <span style={{ fontSize: 12, color: '#9ca3af' }}>
            {currentStep} / {total}
          </span>
          <button onClick={() => setPage('admin')} className="nav-btn" style={{ background: '#4f83f3', fontSize: 12 }}>
            📊 Dashboard
          </button>
          <button
            onClick={() => setPage('discussion')}
            className="nav-btn"
            style={{
              background: discussionCount > 0 ? '#f59e0b' : '#e5e7eb',
              color: discussionCount > 0 ? '#fff' : '#6b7280',
              fontSize: 12,
              position: 'relative',
            }}
          >
            📋 Disagreement Set
            {discussionCount > 0 && (
              <span className="badge-count">{discussionCount > 99 ? '99+' : discussionCount}</span>
            )}
          </button>
        </div>
      </div>

      <div className="sample-top-card">
        <div className="sample-top-meta">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, color: '#6b7280' }}>
              ID: <strong style={{ color: '#111827' }}>{sample.sample_id}</strong>
            </span>
            <span style={{ fontSize: 13, color: '#6b7280' }}>Article: {sample.article_id}</span>
            <span className="llm-big">LLM: {sample.predicted}</span>
            {currentStatus && STATUS_LABELS[currentStatus.status] && (
              <span
                className="status-badge"
                style={{
                  background: `${STATUS_LABELS[currentStatus.status].color}15`,
                  color: STATUS_LABELS[currentStatus.status].color,
                }}
              >
                {STATUS_LABELS[currentStatus.status].text}
                {currentStatus.confirmed_label && ` (${currentStatus.confirmed_label})`}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button onClick={prevSample} className="nav-btn" disabled={currentStep === 1}>
              ← Prev
            </button>
            <span style={{ fontSize: 12, color: '#9ca3af', minWidth: 60, textAlign: 'center' }}>
              {currentStep}/{total}
            </span>
            <button onClick={nextSample} className="nav-btn" disabled={currentStep === total}>
              Next →
            </button>
          </div>
        </div>
        <div className="sample-sentences">
          <div className="sentence-block">
            <span className="sentence-label">Previous</span>
            <span className="sentence-text muted">{sample.previous || 'No previous sentence.'}</span>
          </div>
          <div className="sentence-block target-block">
            <span className="sentence-label">Target</span>
            <span className="sentence-text target-text">{sample.target}</span>
          </div>
          <div className="sentence-block">
            <span className="sentence-label">Next</span>
            <span className="sentence-text muted">{sample.next || 'No next sentence.'}</span>
          </div>
        </div>
      </div>

      <DecisionRulePanel />

      <div className="main" style={{ alignItems: 'stretch' }}>
        <LabelGuidePanel />
        <div className="card" style={{ flex: 1, paddingBottom: 14, display: 'flex', flexDirection: 'column' }}>
          <div style={{ flex: 1 }}>
            <h2 style={{ margin: '0 0 12px 0', fontSize: 16, color: '#111827' }}>Evaluation</h2>

            <div className="category-group">
              {FIXED_CATEGORIES.map((c) => (
                <button key={c} onClick={() => setCategory(c)} className={category === c ? 'selected' : ''}>
                  {c}
                </button>
              ))}
            </div>

            <div style={{ marginBottom: 12 }}>
              <button
                onClick={() => setJumpOpen(!jumpOpen)}
                className="nav-btn"
                style={{ width: '100%', marginBottom: 6, background: '#e5e7eb', color: '#374151' }}
              >
                📋 Sample List {jumpOpen ? '▲' : '▼'}
              </button>
              {jumpOpen && (
                <div style={{ border: '1px solid #e5e7eb', borderRadius: 8, padding: 10, background: '#f9fafb' }}>
                  <div style={{ marginBottom: 6, display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {FIXED_CATEGORIES.map((c) => (
                      <button
                        key={c}
                        onClick={() => setJumpCategory(c)}
                        className={jumpCategory === c ? 'selected' : ''}
                        style={{ fontSize: 11, padding: '2px 6px' }}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                  <select
                    style={{
                      width: '100%',
                      padding: 8,
                      background: 'white',
                      color: '#111827',
                      border: '1px solid #d1d5db',
                      borderRadius: 6,
                      fontSize: 12,
                    }}
                    size={8}
                    onChange={async (e) => {
                      const globalIdx = parseInt(e.target.value);
                      const clicked = allSamples[globalIdx];
                      if (!clicked) return;
                      const cat = clicked.category;
                      const catList = allSamples.filter((s) => s.category === cat);
                      const catIdx = catList.findIndex((s) => s.sample_id === clicked.sample_id);
                      skipCategoryReset.current = true;
                      setCategory(cat);
                      const data = await fetchSampleByIndex(catIdx, cat);
                      await loadAnnotation(data, annotator);
                      fetchProgress(annotator, cat);
                      setJumpOpen(false);
                    }}
                  >
                    {jumpList.map((s) => {
                      const globalIdx = allSamples.findIndex((o) => o.sample_id === s.sample_id);
                      const isMyExcluded = annotator && excludedSampleIds.has(s.sample_id);
                      const isMySubmitted = annotator && submittedSampleIds.has(s.sample_id);
                      const clf = sampleClassification[s.sample_id];
                      const mark = isMyExcluded
                        ? '🚫'
                        : isMySubmitted
                          ? '✅'
                          : clf?.status === 'needs_discussion'
                            ? '⚠️'
                            : clf?.status === 'discussion_resolved'
                              ? '💬'
                              : '⬜';
                      return (
                        <option key={s.sample_id} value={globalIdx}>
                          {mark} {s.sample_id}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}
            </div>

            <div style={{ marginBottom: 14 }}>
              <p style={{ fontWeight: 600, fontSize: 14, color: '#374151', marginBottom: 6 }}>
                Annotator <span className="required">*</span>
              </p>
              <div className="annotator-group">
                {ANNOTATORS.map((a) => (
                  <button
                    key={a}
                    onClick={() => handleAnnotatorSelect(a)}
                    className={`annotator-chip ${annotator === a ? 'active' : ''}`}
                  >
                    Annotator {a}
                  </button>
                ))}
              </div>
            </div>

            <div className="question" style={{ marginTop: 20 }}>
              <p>
                Q. Is the LLM label correct? <span className="required">*</span>
              </p>
              <div className="label-group">
                <button
                  onClick={() => setIsCorrect(true)}
                  className={`label-btn ${isCorrect === true ? 'active' : ''}`}
                >
                  O
                </button>
                <button
                  onClick={() => setIsCorrect(false)}
                  className={`label-btn ${isCorrect === false ? 'active' : ''}`}
                >
                  X
                </button>
              </div>
            </div>

            {isCorrect === false && (
              <div className="question">
                <p>
                  Final Label <span className="required">*</span>
                  <span style={{ fontSize: 11, color: '#d97706', marginLeft: 6 }}>(Disagree → select your label)</span>
                </p>
                <div className="label-group">
                  {['F', 'C', 'M'].map((l) => (
                    <button key={l} onClick={() => setLabel(l)} className={`label-btn ${label === l ? 'active' : ''}`}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button className="submit-btn" onClick={submit} style={{ flex: 1, marginTop: 0 }}>
              Submit
            </button>
            <button
              onClick={excludeSample}
              style={{
                background: '#fee2e2',
                color: '#dc2626',
                border: 'none',
                borderRadius: 8,
                padding: '11px 14px',
                fontWeight: 600,
                cursor: 'pointer',
                fontSize: 13,
              }}
            >
              🚫 Exclude
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
