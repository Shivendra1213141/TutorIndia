import ContentEditor from './ContentEditor.jsx';
import { useSiteContent } from "../lib/content.jsx";
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, fetchFileUrl, qs } from '../lib/api.js';
import { inr, ago } from '../lib/constants.js';
import { useLoad, Alert, StatusBadge, Modal } from '../components/ui.jsx';
import { ChangePassword } from './ParentDashboard.jsx';
import { SETTINGS_UPDATED } from '../components/Layout.jsx';

/** Loads a private file with the admin token and shows it. */
function FileViewer({
  path,
  title,
  onClose,
  children
}) {
  const {
    copy: siteText
  } = useSiteContent();
  const [file, setFile] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let url;
    fetchFileUrl(path).then(f => {
      url = f.url;
      setFile(f);
    }).catch(e => setErr(e.message));
    return () => url && URL.revokeObjectURL(url);
  }, [path]);
  return <Modal title={title} onClose={onClose}>
      {err && <Alert kind="err">{err}</Alert>}
      {!file && !err && <p className="muted">{siteText("Admin.FileViewer.001")}</p>}
      {file && (file.type === 'application/pdf' ? <a className="btn ghost" href={file.url} target="_blank" rel="noreferrer">{siteText("Admin.FileViewer.002")}</a> : <img src={file.url} alt={title} />)}
      {children}
    </Modal>;
}
function DecisionForm({
  onApprove,
  onReject,
  approveLabel = siteText("Admin.DecisionForm.003")
}) {
  const {
    copy: siteText
  } = useSiteContent();
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const run = async fn => {
    setErr('');
    try {
      await fn(note);
    } catch (e) {
      setErr(e.message);
    }
  };
  return <div className="stack" style={{
    gap: 10
  }}>
      <div className="field"><label htmlFor="dn">{siteText("Admin.DecisionForm.004")}</label>
        <input id="dn" value={note} onChange={e => setNote(e.target.value)} placeholder={siteText("Admin.DecisionForm.005")} /></div>
      <Alert kind="err">{err}</Alert>
      <div className="row">
        <button className="btn ok" onClick={() => run(onApprove)}>{approveLabel}</button>
        <button className="btn danger" onClick={() => run(onReject)}>{siteText("Admin.DecisionForm.006")}</button>
      </div>
    </div>;
}
function Overview({
  go
}) {
  const {
    copy: siteText
  } = useSiteContent();
  const {
    data,
    error
  } = useLoad(() => api('/admin/stats'), []);
  if (error) return <Alert kind="err">{error}</Alert>;
  if (!data) return <p className="muted">{siteText("Admin.Overview.007")}</p>;
  const tiles = [[siteText("Admin.Overview.008"), data.paymentsPending, 'payments', data.paymentsPending > 0], [siteText("Admin.Overview.009"), data.aadhaarPending, 'tutors', data.aadhaarPending > 0], [siteText("Admin.Overview.010"), data.tutorsActive, 'tutors'], [siteText("Admin.Overview.011"), data.tutorsReview, 'tutors'], [siteText("Admin.Overview.012"), data.parents, 'users'], [siteText("Admin.Overview.013"), data.reqOpen, 'requirements'], [siteText("Admin.Overview.014"), data.demos], [siteText("Admin.Overview.015"), inr(data.revenue), 'payments']];
  return <div className="stats">
      {tiles.map(([l, v, tab, attn]) => <button key={l} className={`stat ${attn ? 'attn' : ''}`} style={{
      textAlign: 'left',
      cursor: tab ? 'pointer' : 'default'
    }} onClick={() => tab && go(tab)}>
          <span className="eyebrow">{l}</span><b>{v}</b>
        </button>)}
    </div>;
}
function Payments() {
  const {
    copy: siteText
  } = useSiteContent();
  const [status, setStatus] = useState('pending');
  const {
    data,
    error,
    loading,
    reload
  } = useLoad(() => api('/admin/payments' + qs({
    status
  })), [status]);
  const [view, setView] = useState(null);
  const decide = action => async note => {
    await api(`/admin/payments/${view._id}`, {
      method: 'PATCH',
      body: {
        action,
        note
      }
    });
    setView(null);
    reload();
  };
  return <div className="stack">
      <div className="row">
        {['pending', 'approved', 'rejected', ''].map(s => <button key={s} className={`btn sm ${status === s ? '' : 'ghost'}`} onClick={() => setStatus(s)}>{s || siteText("Admin.Payments.016")}</button>)}
      </div>
      {error && <Alert kind="err">{error}</Alert>}
      {loading && <p className="muted">{siteText("Admin.Payments.017")}</p>}
      {data && <div className="table-wrap">
          <table>
            <thead><tr><th>{siteText("Admin.Payments.018")}</th><th>{siteText("Admin.Payments.019")}</th><th>{siteText("Admin.Payments.020")}</th><th>{siteText("Admin.Payments.021")}</th><th>{siteText("Admin.Payments.022")}</th><th>{siteText("Admin.Payments.023")}</th><th></th></tr></thead>
            <tbody>
              {data.items.length === 0 && <tr><td colSpan="7" className="muted">{siteText("Admin.Payments.024")}</td></tr>}
              {data.items.map(p => <tr key={p._id}>
                  <td>{p.user?.name}<br /><span className="muted small">{p.user?.phone}{siteText("Admin.Payments.025")}{p.user?.email}</span></td>
                  <td className="mono">{inr(p.amount)}</td>
                  <td className="mono">{p.upiRef}</td>
                  <td>{p.payerUpi || '—'}</td>
                  <td>{ago(p.createdAt)}</td>
                  <td><StatusBadge s={p.status} />{p.note && <div className="small muted">{p.note}</div>}</td>
                  <td><button className="btn sm ghost" onClick={() => setView(p)}>{p.status === 'pending' ? siteText("Admin.Payments.026") : siteText("Admin.Payments.027")}</button></td>
                </tr>)}
            </tbody>
          </table>
        </div>}
      {view && <FileViewer path={`/admin/files/payment/${view._id}`} title={siteText("Admin.Payments.028", [view.user?.name])} onClose={() => setView(null)}>
          <p>{siteText("Admin.Payments.029")}<b>{inr(view.amount)}</b>{siteText("Admin.Payments.030")}<b className="mono">{view.upiRef}</b>{siteText("Admin.Payments.031")}</p>
          {view.status === 'pending' && <DecisionForm onApprove={decide('approve')} onReject={decide('reject')} approveLabel="Approve payment" />}
        </FileViewer>}
    </div>;
}
function Tutors() {
  const {
    copy: siteText
  } = useSiteContent();
  const [f, setF] = useState({
    status: '',
    aadhaar: 'pending',
    q: ''
  });
  const {
    data,
    error,
    loading,
    reload
  } = useLoad(() => api('/admin/tutors' + qs(f)), [f.status, f.aadhaar, f.q]);
  const [view, setView] = useState(null);
  const [err, setErr] = useState('');
  const verify = action => async note => {
    await api(`/admin/tutors/${view.id}/aadhaar`, {
      method: 'PATCH',
      body: {
        action,
        note,
        version: view.aadhaarVersion || 0
      }
    });
    setView(null);
    reload();
  };
  const setStatus = async (t, action) => {
    setErr('');
    try {
      await api(`/admin/tutors/${t.id}/status`, {
        method: 'PATCH',
        body: {
          action
        }
      });
      reload();
    } catch (e) {
      setErr(e.message);
    }
  };
  return <div className="stack">
      <div className="row">
        <select aria-label={siteText("Admin.Tutors.032")} value={f.aadhaar} onChange={e => setF({
        ...f,
        aadhaar: e.target.value
      })} className="btn ghost sm">
          <option value="">{siteText("Admin.Tutors.033")}</option><option value="pending">{siteText("Admin.Tutors.034")}</option><option value="verified">{siteText("Admin.Tutors.035")}</option><option value="rejected">{siteText("Admin.Tutors.036")}</option><option value="not_submitted">{siteText("Admin.Tutors.037")}</option>
        </select>
        <select aria-label={siteText("Admin.Tutors.038")} value={f.status} onChange={e => setF({
        ...f,
        status: e.target.value
      })} className="btn ghost sm">
          <option value="">{siteText("Admin.Tutors.039")}</option><option value="active">{siteText("Admin.Tutors.040")}</option><option value="under_review">{siteText("Admin.Tutors.041")}</option><option value="payment_pending">{siteText("Admin.Tutors.042")}</option><option value="suspended">{siteText("Admin.Tutors.043")}</option>
        </select>
        <input aria-label={siteText("Admin.Tutors.044")} placeholder={siteText("Admin.Tutors.045")} defaultValue={f.q} onKeyDown={e => e.key === 'Enter' && setF({
        ...f,
        q: e.currentTarget.value
      })} style={{
        border: '1px solid var(--line)',
        borderRadius: 8,
        padding: '6px 10px',
        background: 'var(--card)'
      }} />
      </div>
      <Alert kind="err">{err || error}</Alert>
      {loading && <p className="muted">{siteText("Admin.Tutors.046")}</p>}
      {data && <div className="table-wrap">
          <table>
            <thead><tr><th>{siteText("Admin.Tutors.047")}</th><th>{siteText("Admin.Tutors.048")}</th><th>{siteText("Admin.Tutors.049")}</th><th>{siteText("Admin.Tutors.050")}</th><th>{siteText("Admin.Tutors.051")}</th><th>{siteText("Admin.Tutors.052")}</th><th></th></tr></thead>
            <tbody>
              {data.items.length === 0 && <tr><td colSpan="7" className="muted">{siteText("Admin.Tutors.053")}</td></tr>}
              {data.items.map(t => <tr key={t.id}>
                  <td>{t.status === 'active' ? <Link to={`/tutors/${t.id}`}>{t.name}</Link> : t.name}<br /><span className="muted small">{t.phone}{siteText("Admin.Tutors.054")}{t.email}</span><br /><span className="small">{t.qualification}</span></td>
                  <td className="small">{t.subjects.join(', ')}<br /><span className="muted">{t.boards.join(', ')}</span></td>
                  <td>{t.city}<br /><span className="mono small">{t.pincode}</span></td>
                  <td>{t.feePaid ? <StatusBadge s="approved" /> : t.feeSubmitted ? <StatusBadge s="pending" /> : <span className="badge neutral">{siteText("Admin.Tutors.055")}</span>}</td>
                  <td><StatusBadge s={t.aadhaarStatus} />{t.aadhaarLast4 && <div className="mono small">{siteText("Admin.Tutors.056")}{t.aadhaarLast4}</div>}</td>
                  <td><StatusBadge s={t.status} /></td>
                  <td>
                    <div className="stack" style={{
                gap: 6
              }}>
                      {t.hasAadhaarFile && <button className="btn sm ghost" onClick={() => setView(t)}>{siteText("Admin.Tutors.057")}</button>}
                      {t.status === 'suspended' ? <button className="btn sm ghost" onClick={() => setStatus(t, 'reinstate')}>{siteText("Admin.Tutors.058")}</button> : <button className="btn sm danger" onClick={() => setStatus(t, 'suspend')}>{siteText("Admin.Tutors.059")}</button>}
                    </div>
                  </td>
                </tr>)}
            </tbody>
          </table>
        </div>}
      {view && <FileViewer path={`/admin/files/aadhaar/${view.id}`} title={siteText("Admin.Tutors.060", [view.name])} onClose={() => setView(null)}>
          <p>{siteText("Admin.Tutors.061")}<b>{view.name}</b>{siteText("Admin.Tutors.062")}<b className="mono">{view.aadhaarLast4}</b>{siteText("Admin.Tutors.063")}</p>
          {view.aadhaarStatus !== 'verified' && <DecisionForm onApprove={verify('verify')} onReject={verify('reject')} approveLabel="Mark verified" />}
        </FileViewer>}
    </div>;
}
function Requirements() {
  const {
    copy: siteText
  } = useSiteContent();
  const {
    data,
    error,
    loading,
    reload
  } = useLoad(() => api('/admin/requirements'), []);
  const [confirm, setConfirm] = useState(null);
  const del = async () => {
    await api(`/admin/requirements/${confirm._id}`, {
      method: 'DELETE'
    });
    setConfirm(null);
    reload();
  };
  if (loading) return <p className="muted">{siteText("Admin.Requirements.064")}</p>;
  if (error) return <Alert kind="err">{error}</Alert>;
  return <>
      <div className="table-wrap">
        <table>
          <thead><tr><th>{siteText("Admin.Requirements.065")}</th><th>{siteText("Admin.Requirements.066")}</th><th>{siteText("Admin.Requirements.067")}</th><th>{siteText("Admin.Requirements.068")}</th><th>{siteText("Admin.Requirements.069")}</th><th>{siteText("Admin.Requirements.070")}</th><th></th></tr></thead>
          <tbody>
            {data.items.length === 0 && <tr><td colSpan="7" className="muted">{siteText("Admin.Requirements.071")}</td></tr>}
            {data.items.map(r => <tr key={r._id}>
                <td>{r.studentClass}{siteText("Admin.Requirements.072")}{r.subjects.join(', ')}<br /><span className="muted small">{r.board}{siteText("Admin.Requirements.073")}{ago(r.createdAt)}</span></td>
                <td>{r.parent?.name}<br /><span className="muted small">{r.parent?.phone}</span></td>
                <td>{r.city}<br /><span className="mono small">{r.pincode}</span></td>
                <td className="mono">{inr(r.budget)}</td>
                <td className="mono">{r.applicants}</td>
                <td><StatusBadge s={r.status} /></td>
                <td><button className="btn sm danger" onClick={() => setConfirm(r)}>{siteText("Admin.Requirements.074")}</button></td>
              </tr>)}
          </tbody>
        </table>
      </div>
      {confirm && <Modal title={siteText("Admin.Requirements.075")} onClose={() => setConfirm(null)}>
          <p>{siteText("Admin.Requirements.076")}{confirm.studentClass}{siteText("Admin.Requirements.077")}{confirm.subjects.join(', ')}{siteText("Admin.Requirements.078")}</p>
          <div className="row"><button className="btn danger" onClick={del}>{siteText("Admin.Requirements.079")}</button><button className="btn ghost" onClick={() => setConfirm(null)}>{siteText("Admin.Requirements.080")}</button></div>
        </Modal>}
    </>;
}
function Users() {
  const {
    copy: siteText
  } = useSiteContent();
  const [role, setRole] = useState('parent');
  const {
    data,
    error,
    loading,
    reload
  } = useLoad(() => api('/admin/users' + qs({
    role
  })), [role]);
  const toggle = async u => {
    await api(`/admin/users/${u.id}`, {
      method: 'PATCH',
      body: {
        isBlocked: !u.isBlocked
      }
    });
    reload();
  };
  return <div className="stack">
      <div className="row">{['parent', 'tutor', 'admin'].map(r => <button key={r} className={`btn sm ${role === r ? '' : 'ghost'}`} onClick={() => setRole(r)}>{r}{siteText("Admin.Users.081")}</button>)}</div>
      {error && <Alert kind="err">{error}</Alert>}
      {loading && <p className="muted">{siteText("Admin.Users.082")}</p>}
      {data && <div className="table-wrap">
          <table>
            <thead><tr><th>{siteText("Admin.Users.083")}</th><th>{siteText("Admin.Users.084")}</th><th>{siteText("Admin.Users.085")}</th><th>{siteText("Admin.Users.086")}</th><th></th></tr></thead>
            <tbody>
              {data.items.map(u => <tr key={u.id}>
                  <td>{u.name} {u.isBlocked && <span className="badge err">{siteText("Admin.Users.087")}</span>}</td>
                  <td className="mono">{u.phone}</td><td>{u.email}</td><td>{ago(u.createdAt)}</td>
                  <td>{u.role !== 'admin' && <button className={`btn sm ${u.isBlocked ? 'ghost' : 'danger'}`} onClick={() => toggle(u)}>{u.isBlocked ? siteText("Admin.Users.088") : siteText("Admin.Users.089")}</button>}</td>
                </tr>)}
            </tbody>
          </table>
        </div>}
    </div>;
}
function Settings() {
  const {
    copy: siteText
  } = useSiteContent();
  const {
    data,
    error
  } = useLoad(() => api('/admin/settings'), []);
  const [f, setF] = useState(null);
  const [msg, setMsg] = useState({});
  useEffect(() => {
    if (data) {
      const {
        registrationFee,
        upiId,
        upiName,
        supportPhone,
        supportEmail,
        whatsappGroupUrl = ''
      } = data.settings;
      setF({
        registrationFee,
        upiId,
        upiName,
        supportPhone,
        supportEmail,
        whatsappGroupUrl
      });
    }
  }, [data]);
  if (error) return <Alert kind="err">{error}</Alert>;
  if (!f) return <p className="muted">{siteText("Admin.Settings.090")}</p>;
  const set = k => e => setF({
    ...f,
    [k]: e.target.value
  });
  const save = async e => {
    e.preventDefault();
    setMsg({});
    try {
      await api('/admin/settings', {
        method: 'PUT',
        body: f
      });
      window.dispatchEvent(new Event(SETTINGS_UPDATED));
      setMsg({
        ok: siteText("Admin.Settings.091")
      });
    } catch (err) {
      setMsg({
        err: err.message
      });
    }
  };
  return <div className="stack" style={{
    gap: 24
  }}>
      <form className="panel stack" style={{
      maxWidth: 620
    }} onSubmit={save}>
        <h3>{siteText("Admin.Settings.092")}</h3>
        <div className="form-grid">
          <div className="field"><label htmlFor="sf">{siteText("Admin.Settings.093")}</label>
            <input id="sf" type="number" min="0" required value={f.registrationFee} onChange={set('registrationFee')} /></div>
          <div className="field"><label htmlFor="su">{siteText("Admin.Settings.094")}</label>
            <input id="su" required value={f.upiId} onChange={set('upiId')} placeholder={siteText("Admin.Settings.095")} /></div>
          <div className="field"><label htmlFor="sn">{siteText("Admin.Settings.096")}</label>
            <input id="sn" value={f.upiName} onChange={set('upiName')} /></div>
          <div className="field"><label htmlFor="sp">{siteText("Admin.Settings.097")}</label>
            <input id="sp" value={f.supportPhone} onChange={set('supportPhone')} /></div>
          <div className="field full"><label htmlFor="se">{siteText("Admin.Settings.098")}</label>
            <input id="se" type="email" value={f.supportEmail} onChange={set('supportEmail')} placeholder={siteText("Admin.Settings.099")} /></div>
          <div className="field full"><label htmlFor="whatsappGroup">{siteText("Admin.Settings.100")}</label>
            <input id="whatsappGroup" type="url" value={f.whatsappGroupUrl} onChange={set('whatsappGroupUrl')} placeholder={siteText("Admin.Settings.101")} aria-describedby="group-help" />
            <p id="group-help" className="small muted">{siteText("Admin.Settings.102")}</p></div>
        </div>
        <p className="small muted">{siteText("Admin.Settings.103")}</p>
        <Alert kind="ok">{msg.ok}</Alert>
        <Alert kind="err">{msg.err}</Alert>
        <button className="btn">{siteText("Admin.Settings.104")}</button>
      </form>
      <ChangePassword />
    </div>;
}
const TABS = ['overview', 'payments', 'tutors', 'requirements', 'users', 'settings', 'content'];
export default function Admin() {
  const {
    copy: siteText
  } = useSiteContent();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'overview';
  const go = t => setParams({
    tab: t
  });
  return <div className="wrap page-pad stack" style={{
    gap: 22
  }}>
      <div><p className="eyebrow">{siteText("Admin.Admin.105")}</p><h1 style={{
        fontSize: '1.9rem'
      }}>{siteText("Admin.Admin.106")}</h1></div>
      <div className="tabs" role="tablist">
        {TABS.map(k => <button key={k} role="tab" aria-selected={tab === k} onClick={() => go(k)}>{siteText('admin.tab.' + k)}</button>)}
      </div>
      {tab === 'overview' && <Overview go={go} />}
      {tab === 'payments' && <Payments />}
      {tab === 'tutors' && <Tutors />}
      {tab === 'requirements' && <Requirements />}
      {tab === 'users' && <Users />}
      {tab === 'settings' && <Settings />}
      {tab === 'content' && <ContentEditor />}
    </div>;
}
