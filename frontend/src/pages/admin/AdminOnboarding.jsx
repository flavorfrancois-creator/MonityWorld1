import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import API from '../../utils/api';
import { toast } from 'sonner';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';

export default function AdminOnboarding() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token');
  const [onboardingToken, setOnboardingToken] = useState(token);
  const [loading, setLoading] = useState(true);
  const [invitation, setInvitation] = useState(null);
  const [stage, setStage] = useState('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [continuationToken, setContinuationToken] = useState('');
  const [personal, setPersonal] = useState({
    last_name: '', first_name: '', date_of_birth: '', place_of_birth: '', residence_address: ''
  });
  const [documentType, setDocumentType] = useState('national_id');
  const [documentComplete, setDocumentComplete] = useState(false);

  useEffect(() => {
    if (!token) {
      API.get('/admin/onboarding/resume')
        .then(r => {
          if (r.data.complete) { navigate('/admin'); return; }
          setOnboardingToken(r.data.token);
          setInvitation({ email: 'Compte administrateur', country: '', stage: r.data.stage });
          setContinuationToken(r.data.continuation_token);
          setStage(r.data.stage === 'document' ? 'document' : 'personal');
        })
        .catch(e => toast.error(e.response?.data?.detail || 'Aucun enregistrement à reprendre'))
        .finally(() => setLoading(false));
      return;
    }
    API.get(`/admin/administrators/invitations/${onboardingToken}`)
      .then(r => { setInvitation(r.data); setStage('phone'); })
      .catch(e => toast.error(e.response?.data?.detail || 'Lien invalide ou expiré'))
      .finally(() => setLoading(false));
  }, [token]);

  const sendOtp = async () => {
    if (!phone) return toast.error('Entrez votre numéro de téléphone');
    try {
      await API.post(`/admin/administrators/invitations/${onboardingToken}/send-otp`, { phone });
      toast.success('Code envoyé par WhatsApp/SMS');
      setStage('otp');
    } catch (e) { toast.error(e.response?.data?.detail || 'Erreur d\'envoi'); }
  };

  const verifyOtp = async () => {
    try {
      const r = await API.post(`/admin/administrators/invitations/${onboardingToken}/verify-otp`, { otp });
      setContinuationToken(r.data.continuation_token);
      setStage('password');
    } catch (e) { toast.error(e.response?.data?.detail || 'Code incorrect'); }
  };

  const savePassword = async () => {
    if (password.length < 8) return toast.error('Le mot de passe doit contenir au moins 8 caractères');
    try {
      await API.post(`/admin/administrators/invitations/${onboardingToken}/password`, {
        password, continuation_token: continuationToken
      });
      toast.success('Mot de passe enregistré');
      setStage('personal');
    } catch (e) { toast.error(e.response?.data?.detail || 'Impossible d\'enregistrer'); }
  };

  const savePersonal = async () => {
    try {
      await API.post(`/admin/administrators/invitations/${onboardingToken}/personal-info`, {
        ...personal, continuation_token: continuationToken
      });
      toast.success('Informations enregistrées');
      setStage('document');
    } catch (e) { toast.error(e.response?.data?.detail || 'Informations incomplètes'); }
  };

  const uploadDocument = async (side, file) => {
    if (!file) return;
    const form = new FormData();
    form.append('document_type', documentType);
    form.append('side', side);
    form.append('continuation_token', continuationToken);
    form.append('file', file);
    try {
      const r = await API.post(`/admin/administrators/invitations/${onboardingToken}/document`, form, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setDocumentComplete(r.data.complete);
      toast.success(r.data.complete ? 'Enregistrement terminé' : 'Photo enregistrée');
    } catch (e) { toast.error(e.response?.data?.detail || 'Envoi impossible'); }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center">Chargement...</div>;
  if (!invitation) return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-md text-center space-y-4">
        <h1 className="text-xl font-bold">Lien indisponible</h1>
        <p className="text-muted-foreground">Ce lien est expiré, déjà utilisé ou invalide.</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background">
      <div className="w-full max-w-lg rounded-xl border border-border bg-card p-6 space-y-5">
        <div>
          <h1 className="text-xl font-bold">Finaliser mon compte administrateur</h1>
          <p className="text-sm text-muted-foreground">{invitation.email} · {invitation.country}</p>
        </div>

        {stage === 'phone' && (
          <div className="space-y-3">
            <label className="text-sm font-medium">Numéro de téléphone *</label>
            <Input value={phone} onChange={e => setPhone(e.target.value)} placeholder="+243..." />
            <Button className="w-full" onClick={sendOtp}>Envoyer le code</Button>
          </div>
        )}
        {stage === 'otp' && (
          <div className="space-y-3">
            <label className="text-sm font-medium">Code reçu par WhatsApp/SMS *</label>
            <Input value={otp} onChange={e => setOtp(e.target.value)} inputMode="numeric" />
            <Button className="w-full" onClick={verifyOtp}>Valider le code</Button>
          </div>
        )}
        {stage === 'password' && (
          <div className="space-y-3">
            <label className="text-sm font-medium">Nouveau mot de passe *</label>
            <Input type="password" value={password} onChange={e => setPassword(e.target.value)} />
            <Button className="w-full" onClick={savePassword}>Enregistrer le mot de passe</Button>
          </div>
        )}
        {stage === 'personal' && (
          <div className="space-y-3">
            <Input placeholder="Nom" value={personal.last_name} onChange={e => setPersonal(p => ({ ...p, last_name: e.target.value }))} />
            <Input placeholder="Prénoms" value={personal.first_name} onChange={e => setPersonal(p => ({ ...p, first_name: e.target.value }))} />
            <Input type="date" value={personal.date_of_birth} onChange={e => setPersonal(p => ({ ...p, date_of_birth: e.target.value }))} />
            <Input placeholder="Lieu de naissance" value={personal.place_of_birth} onChange={e => setPersonal(p => ({ ...p, place_of_birth: e.target.value }))} />
            <Input placeholder="Adresse de résidence" value={personal.residence_address} onChange={e => setPersonal(p => ({ ...p, residence_address: e.target.value }))} />
            <Button className="w-full" onClick={savePersonal}>Continuer</Button>
          </div>
        )}
        {stage === 'document' && (
          <div className="space-y-4">
            <select value={documentType} onChange={e => setDocumentType(e.target.value)} className="w-full h-10 px-3 rounded-md border border-border bg-secondary">
              <option value="national_id">Carte nationale d'identité</option>
              <option value="health_card">Carte santé</option>
              <option value="voter_card">Carte d'électeur</option>
              <option value="passport">Passeport</option>
            </select>
            <div className="space-y-2">
              <label className="text-sm font-medium">{documentType === 'passport' ? 'Photo de la page d\'information' : 'Photo recto'}</label>
              <input className="block w-full text-sm" type="file" accept="image/*,application/pdf" capture="environment" onChange={e => uploadDocument('front', e.target.files?.[0])} />
            </div>
            {documentType !== 'passport' && (
              <div className="space-y-2">
                <label className="text-sm font-medium">Photo verso</label>
                <input className="block w-full text-sm" type="file" accept="image/*,application/pdf" capture="environment" onChange={e => uploadDocument('back', e.target.files?.[0])} />
              </div>
            )}
            {documentComplete && (
              <Button className="w-full" onClick={() => navigate('/admin')}>Terminer et ouvrir le tableau de bord</Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
