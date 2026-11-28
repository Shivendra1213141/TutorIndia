import { useSiteContent } from "../lib/content.jsx";
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../lib/api.js';
import { uploadFile, confirmFileUpload } from '../lib/uploads.js';
import { useAuth } from '../lib/auth.jsx';
import { inr, ago } from '../lib/constants.js';
import { useLoad, Alert, StatusBadge, Avatar } from '../components/ui.jsx';
import TutorProfileFields, { toPayload, checkProfile } from '../components/TutorProfileFields.jsx';
import { ChangePassword } from './ParentDashboard.jsx';
function CopyText({
  text
}) {
  const {
    copy: siteText
  } = useSiteContent();
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    } catch {
      /* clipboard blocked; text is selectable */
    }
  };
  return <button type="button" className="btn ghost sm" onClick={copy}>{done ? siteText("TutorDashboard.CopyText.001") : siteText("TutorDashboard.CopyText.002")}</button>;
}
function AadhaarStep({
  profile,
  reload
}) {
  const {
    copy: siteText
  } = useSiteContent();
  const [last4, setLast4] = useState('');
  const [file, setFile] = useState(null);
  const [uploaded, setUploaded] = useState(null);
  const [msg, setMsg] = useState({});
  const [busy, setBusy] = useState(false);
  const s = profile.aadhaarStatus;
  const submit = async e => {
    e.preventDefault();
    setBusy(true);
    setMsg({});
    try {
      let ticket = uploaded;
      if (!ticket) {
        ticket = await uploadFile({ file, purpose: 'aadhaar', request: api });
        setUploaded(ticket);
      }
      await confirmFileUpload({ uploadId: ticket.uploadId, purpose: 'aadhaar', metadata: { last4 }, request: api });
      await reload();
    } catch (err) {
      if (err.status === 410) setUploaded(null);
      setMsg({
        err: err.message
      });
    } finally {
      setBusy(false);
    }
  };
  return <div className={`check ${s === 'verified' ? 'done' : s === 'pending' ? 'pending' : ''}`}>
      <span className="dot">{s === 'verified' ? '✓' : '2'}</span>
      <div className="stack" style={{
      gap: 10
    }}>
        <div className="row between"><h3>{siteText("TutorDashboard.AadhaarStep.003")}</h3><StatusBadge s={s} /></div>
        {s === 'verified' && <p className="muted">{siteText("TutorDashboard.AadhaarStep.004")}</p>}
        {s === 'pending' && <p className="muted">{siteText("TutorDashboard.AadhaarStep.005")}{profile.aadhaarLast4}{siteText("TutorDashboard.AadhaarStep.006")}</p>}
        {s === 'rejected' && <Alert kind="err">{siteText("TutorDashboard.AadhaarStep.007")}{profile.aadhaarNote || siteText("TutorDashboard.AadhaarStep.008")}{siteText("TutorDashboard.AadhaarStep.009")}</Alert>}
        {(s === 'not_submitted' || s === 'rejected') && <form className="stack" onSubmit={submit}>
            <p className="muted small">{siteText("TutorDashboard.AadhaarStep.010")}</p>
            <div className="form-grid">
              <div className="field"><label htmlFor="a4">{siteText("TutorDashboard.AadhaarStep.011")}</label>
                <input id="a4" required inputMode="numeric" pattern="\d{4}" maxLength={4} value={last4} onChange={e => setLast4(e.target.value)} /></div>
              <div className="field"><label htmlFor="af">{siteText("TutorDashboard.AadhaarStep.012")}</label>
                <input id="af" required type="file" accept="image/jpeg,image/png,image/webp,application/pdf" disabled={busy} onChange={e => { setFile(e.target.files[0]); setUploaded(null); }} /></div>
            </div>
            <Alert kind="err">{msg.err}</Alert>
            <button className="btn" disabled={busy}>{busy ? siteText("TutorDashboard.AadhaarStep.013") : siteText("TutorDashboard.AadhaarStep.014")}</button>
          </form>}
      </div>
    </div>;
}
function PaymentStep({
  profile,
  payments,
  fee,
  reload
}) {
  const {
    copy: siteText
  } = useSiteContent();
  const [f, setF] = useState({
    upiRef: '',
    payerUpi: ''
  });
  const [file, setFile] = useState(null);
  const [msg, setMsg] = useState({});
  const [busy, setBusy] = useState(false);
  const pending = payments.find(p => p.status === 'pending');
  const [uploaded, setUploaded] = useState(null);
  const lastRejected = !pending && payments.find(p => p.status === 'rejected');
  const upiLink = `upi://pay?pa=${encodeURIComponent(fee.upiId)}&pn=${encodeURIComponent(fee.upiName || siteText("TutorDashboard.PaymentStep.015"))}&am=${fee.amount}&cu=INR&tn=${encodeURIComponent(siteText("TutorDashboard.PaymentStep.016"))}`;
  const submit = async e => {
    e.preventDefault();
    setBusy(true);
    setMsg({});
    try {
      let ticket = uploaded;
      if (!ticket) {
        ticket = await uploadFile({ file, purpose: 'payment-proof', context: { amount: fee.amount }, request: api });
        setUploaded(ticket);
      }
      await confirmFileUpload({
        uploadId: ticket.uploadId, purpose: 'payment-proof', metadata: { upiRef: f.upiRef.trim(), payerUpi: f.payerUpi.trim() }, request: api,
      });
      await reload();
    } catch (err) {
      if (err.status === 410) setUploaded(null);
      setMsg({
        err: err.message
      });
    } finally {
      setBusy(false);
    }
  };
  const state = profile.feePaid ? 'done' : pending ? 'pending' : '';
  return <div className={`check ${state}`}>
      <span className="dot">{profile.feePaid ? '✓' : '3'}</span>
      <div className="stack" style={{
      gap: 12
    }}>
        <div className="row between"><h3>{siteText("TutorDashboard.PaymentStep.017")}</h3>{profile.feePaid ? <StatusBadge s="approved" /> : pending ? <StatusBadge s="pending" /> : <span className="badge warn">{inr(fee.amount)}{siteText("TutorDashboard.PaymentStep.018")}</span>}</div>
        {profile.feePaid && <p className="muted">{siteText("TutorDashboard.PaymentStep.019")}</p>}
        {pending && <p className="muted">{siteText("TutorDashboard.PaymentStep.020")}<span className="mono">{pending.upiRef}</span>{siteText("TutorDashboard.PaymentStep.021")}{ago(pending.createdAt)}{siteText("TutorDashboard.PaymentStep.022")}</p>}
        {!profile.feePaid && !pending && <>
            {lastRejected && <Alert kind="err">{siteText("TutorDashboard.PaymentStep.023")}{lastRejected.note}{siteText("TutorDashboard.PaymentStep.024")}</Alert>}
            <div className="paybox">
              <div className="qr"><QRCodeSVG value={upiLink} size={148} /></div>
              <div className="stack" style={{
            gap: 6,
            minWidth: 0
          }}>
                <span className="eyebrow">{siteText("TutorDashboard.PaymentStep.025")}</span>
                <b style={{
              fontFamily: 'var(--f-display)',
              fontSize: '2rem'
            }}>{inr(fee.amount)}</b>
                <span className="eyebrow">{siteText("TutorDashboard.PaymentStep.026")}</span>
                <div className="row"><span className="upi-id">{fee.upiId}</span><CopyText text={fee.upiId} /></div>
                {fee.upiName && <span className="small muted">{siteText("TutorDashboard.PaymentStep.027")}{fee.upiName}</span>}
                <a className="btn sm" href={upiLink} style={{
              alignSelf: 'flex-start'
            }}>{siteText("TutorDashboard.PaymentStep.028")}</a>
                <span className="small muted">{siteText("TutorDashboard.PaymentStep.029")}</span>
              </div>
            </div>
            <form className="stack" onSubmit={submit}>
              <p className="small muted">{siteText("TutorDashboard.PaymentStep.030")}</p>
              <div className="form-grid">
                <div className="field"><label htmlFor="utr">{siteText("TutorDashboard.PaymentStep.031")}</label>
                  <input id="utr" required pattern="[A-Za-z0-9]{8,30}" title={siteText("TutorDashboard.PaymentStep.032")} value={f.upiRef} onChange={e => setF({
                ...f,
                upiRef: e.target.value
              })} placeholder={siteText("TutorDashboard.PaymentStep.033")} /></div>
                <div className="field"><label htmlFor="pupi">{siteText("TutorDashboard.PaymentStep.034")}</label>
                  <input id="pupi" value={f.payerUpi} onChange={e => setF({
                ...f,
                payerUpi: e.target.value
              })} placeholder={siteText("TutorDashboard.PaymentStep.035")} /></div>
                <div className="field full"><label htmlFor="shot">{siteText("TutorDashboard.PaymentStep.036")}</label>
                  <input id="shot" required type="file" disabled={busy} accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => { setFile(e.target.files[0]); setUploaded(null); }} /></div>
              </div>
              <Alert kind="err">{msg.err}</Alert>
              <button className="btn" disabled={busy}>{busy ? siteText("TutorDashboard.PaymentStep.037") : siteText("TutorDashboard.PaymentStep.038")}</button>
            </form>
          </>}
      </div>
    </div>;
}
function Overview({
  data,
  reload
}) {
  const {
    copy: siteText
  } = useSiteContent();
  const {
    profile,
    payments,
    fee
  } = data;
  return <div className="stack">
      {profile.status === 'active' && <Alert kind="ok">{siteText("TutorDashboard.Overview.039")}<Link to="/tuitions">{siteText("TutorDashboard.Overview.040")}</Link>{siteText("TutorDashboard.Overview.041")}<Link to={`/tutors/${profile.id}`}>{siteText("TutorDashboard.Overview.042")}</Link>{siteText("TutorDashboard.Overview.043")}</Alert>}
      {profile.status === 'suspended' && <Alert kind="err">{siteText("TutorDashboard.Overview.044")}</Alert>}
      {profile.status !== 'active' && profile.status !== 'suspended' && <Alert kind="warn">{siteText("TutorDashboard.Overview.045")}</Alert>}
      <div className="check done"><span className="dot">{siteText("TutorDashboard.Overview.046")}</span><div className="row between"><h3>{siteText("TutorDashboard.Overview.047")}</h3><StatusBadge s="completed" /></div></div>
      <AadhaarStep profile={profile} reload={reload} />
      <PaymentStep profile={profile} payments={payments} fee={fee} reload={reload} />
    </div>;
}
function Applications() {
  const {
    copy: siteText,
    modeLabel
  } = useSiteContent();
  const {
    data,
    error,
    loading
  } = useLoad(() => api('/applications/mine'), []);
  if (loading) return <p className="muted">{siteText("TutorDashboard.Applications.048")}</p>;
  if (error) return <Alert kind="err">{error}</Alert>;
  if (!data.items.length) return <div className="empty">{siteText("TutorDashboard.Applications.049")}<Link to="/tuitions">{siteText("TutorDashboard.Applications.050")}</Link>{siteText("TutorDashboard.Applications.051")}</div>;
  return <div className="list">
      {data.items.map(a => <div className="list-item" key={a.id}>
          <div className="stack" style={{
        gap: 4
      }}>
            <h4>{a.requirement.studentClass}{siteText("TutorDashboard.Applications.052")}{a.requirement.subjects.join(', ')}{siteText("TutorDashboard.Applications.053")}{a.requirement.board}</h4>
            <p className="sub">{[a.requirement.area, a.requirement.city].filter(Boolean).join(', ')}{siteText("TutorDashboard.Applications.054")}{modeLabel(a.requirement.mode)}{siteText("TutorDashboard.Applications.055")}{ago(a.at)}</p>
            {a.parent ? <Alert kind="ok">{siteText("TutorDashboard.Applications.056")}{a.parent.name}{siteText("TutorDashboard.Applications.057")}<b className="mono">{a.parent.phone}</b></Alert> : a.status === 'applied' ? <p className="small muted">{siteText("TutorDashboard.Applications.058")}</p> : null}
            {a.requirement.status === 'closed' && <p className="small muted">{siteText("TutorDashboard.Applications.059")}</p>}
          </div>
          <div className="stack" style={{
        gap: 8,
        alignItems: 'flex-end'
      }}>
            <div className="fee">{inr(a.requirement.budget)}<small>{siteText("TutorDashboard.Applications.060")}</small></div>
            <StatusBadge s={a.status} />
          </div>
        </div>)}
    </div>;
}
function Demos() {
  const {
    copy: siteText
  } = useSiteContent();
  const {
    data,
    error,
    loading,
    reload
  } = useLoad(() => api('/demos/mine'), []);
  const [err, setErr] = useState('');
  const act = async (id, status) => {
    setErr('');
    try {
      await api(`/demos/${id}`, {
        method: 'PATCH',
        body: {
          status
        }
      });
      reload();
    } catch (e) {
      setErr(e.message);
    }
  };
  if (loading) return <p className="muted">{siteText("TutorDashboard.Demos.061")}</p>;
  if (error) return <Alert kind="err">{error}</Alert>;
  if (!data.items.length) return <div className="empty">{siteText("TutorDashboard.Demos.062")}</div>;
  return <div className="stack">
      <Alert kind="err">{err}</Alert>
      <div className="list">
        {data.items.map(d => <div className="list-item" key={d.id}>
            <div className="stack" style={{
          gap: 4
        }}>
              <h4>{d.parent?.name}{siteText("TutorDashboard.Demos.063")}{d.studentClass} {d.subject}</h4>
              <p className="sub">{siteText("TutorDashboard.Demos.064")}<b className="mono">{d.parent?.phone}</b>{d.preferredTime ? siteText("TutorDashboard.Demos.065", [d.preferredTime]) : ''}{siteText("TutorDashboard.Demos.066")}{ago(d.at)}</p>
              {d.message && <p className="small">{siteText("TutorDashboard.Demos.067")}{d.message}{siteText("TutorDashboard.Demos.068")}</p>}
            </div>
            <div className="stack" style={{
          gap: 8,
          alignItems: 'flex-end'
        }}>
              <StatusBadge s={d.status} />
              {d.status === 'requested' && <div className="row"><button className="btn sm ok" onClick={() => act(d.id, 'accepted')}>{siteText("TutorDashboard.Demos.069")}</button><button className="btn sm danger" onClick={() => act(d.id, 'declined')}>{siteText("TutorDashboard.Demos.070")}</button></div>}
              {d.status === 'accepted' && <button className="btn sm ghost" onClick={() => act(d.id, 'completed')}>{siteText("TutorDashboard.Demos.071")}</button>}
            </div>
          </div>)}
      </div>
    </div>;
}
function EditProfile({
  profile,
  reload
}) {
  const {
    copy: siteText
  } = useSiteContent();
  const [p, setP] = useState({
    ...profile,
    servicePincodes: (profile.servicePincodes || []).join(', ')
  });
  const [msg, setMsg] = useState({});
  const [busy, setBusy] = useState(false);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoTicket, setPhotoTicket] = useState(null);
  const save = async e => {
    e.preventDefault();
    const problem = checkProfile(p);
    if (problem) return setMsg({
      err: problem
    });
    setBusy(true);
    setMsg({});
    try {
      if (photoFile) {
        let ticket = photoTicket;
        if (!ticket) {
          ticket = await uploadFile({ file: photoFile, purpose: 'profile-photo', request: api });
          setPhotoTicket(ticket);
        }
        await confirmFileUpload({ uploadId: ticket.uploadId, purpose: 'profile-photo', request: api });
        setPhotoFile(null);
        setPhotoTicket(null);
      }
      const {
        gender,
        qualification,
        experienceYears,
        about,
        subjects,
        levels,
        boards,
        city,
        area,
        pincode,
        servicePincodes,
        mode,
        feeMin
      } = p;
      await api('/tutors/me/profile', {
        method: 'PUT',
        body: toPayload({
          gender,
          qualification,
          experienceYears,
          about,
          subjects,
          levels,
          boards,
          city,
          area,
          pincode,
          servicePincodes,
          mode,
          feeMin
        })
      });
      setMsg({
        ok: siteText("TutorDashboard.EditProfile.072")
      });
      reload();
    } catch (err) {
      if (err.status === 410) setPhotoTicket(null);
      setMsg({
        err: err.message
      });
    } finally {
      setBusy(false);
    }
  };
  return <form className="panel stack" onSubmit={save}>
      <div className="row" style={{
      gap: 16
    }}>
        <Avatar name={profile.name} photo={profile.photo} size="lg" />
        <div className="field"><label htmlFor="ph">{siteText("TutorDashboard.EditProfile.074")}</label>
          <input id="ph" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e => { setPhotoFile(e.target.files[0]); setPhotoTicket(null); }} /></div>
      </div>
      <TutorProfileFields p={p} setP={setP} />
      <Alert kind="ok">{msg.ok}</Alert>
      <Alert kind="err">{msg.err}</Alert>
      <button className="btn" disabled={busy}>{busy ? siteText("TutorDashboard.EditProfile.075") : siteText("TutorDashboard.EditProfile.076")}</button>
    </form>;
}
const TABS = [['overview', 'Overview'], ['applications', 'My applications'], ['demos', 'Demo requests'], ['profile', 'Edit profile'], ['account', 'Account']];
export default function TutorDashboard() {
  const {
    copy: siteText,
    LEVEL_LABEL
  } = useSiteContent();
  const {
    user
  } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'overview';
  const {
    data,
    error,
    loading,
    reload
  } = useLoad(() => api('/tutors/me/profile'), []);
  return <div className="wrap page-pad stack" style={{
    gap: 22
  }}>
      <div className="row between">
        <div><p className="eyebrow">{siteText("TutorDashboard.TutorDashboard.077")}</p><h1 style={{
          fontSize: '1.9rem'
        }}>{siteText("TutorDashboard.TutorDashboard.078")}{user.name.split(' ')[0]}</h1></div>
        {data && <StatusBadge s={data.profile.status} />}
      </div>
      {params.get('welcome') && <Alert kind="ok">{siteText("TutorDashboard.TutorDashboard.079")}</Alert>}
      <div className="tabs" role="tablist">
        {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setParams({
        tab: k
      })}>{l}</button>)}
      </div>
      {loading && !data && <p className="muted">{siteText("TutorDashboard.TutorDashboard.080")}</p>}
      {error && <Alert kind="err">{error}</Alert>}
      {data && tab === 'overview' && <Overview data={data} reload={reload} />}
      {data && tab === 'applications' && <Applications />}
      {data && tab === 'demos' && <Demos />}
      {data && tab === 'profile' && <EditProfile profile={data.profile} reload={reload} />}
      {tab === 'account' && <ChangePassword />}
      {data && tab === 'overview' && data.profile.levels && <p className="small muted">{siteText("TutorDashboard.TutorDashboard.081")}{data.profile.subjects.join(', ')}{siteText("TutorDashboard.TutorDashboard.082")}{data.profile.levels.map(l => LEVEL_LABEL[l]).join(', ')}{siteText("TutorDashboard.TutorDashboard.083")}{data.profile.city}</p>}
    </div>;
}
