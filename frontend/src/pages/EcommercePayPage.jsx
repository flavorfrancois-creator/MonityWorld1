import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import API from '../utils/api';
import { toast } from 'sonner';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { 
  Link2, ArrowDownLeft, ArrowUpRight, Phone, Mail,
  DollarSign, Send, Shield, CheckCircle, Loader2
} from 'lucide-react';

const CURRENCY_SYMBOLS = { USD: '$', EUR: '€', XAF: 'FCFA', XOF: 'FCFA', GBP: '£', CNY: '¥', CDF: 'FC', NGN: '₦', GHS: '₵', RUB: '₽', CAD: 'C$', MXN: '$' };

const b64urlToBuf = (v) => {
  const b64 = v.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(b64 + '='.repeat((4 - b64.length % 4) % 4)), (c) => c.charCodeAt(0));
};
const bufToB64url = (buf) => {
  let bin = '';
  new Uint8Array(buf).forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
};

export default function EcommercePayPage() {
  const { linkCode } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const orderRef = searchParams.get('ref') || '';
  
  const [link, setLink] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Form state
  const [step, setStep] = useState(1); // 1: phone, 2: amount (if needed), 3: code
  const [senderPhone, setSenderPhone] = useState(searchParams.get('phone') || '');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [senderEmail, setSenderEmail] = useState(searchParams.get('email') || '');
  const [channel, setChannel] = useState('auto');
  const [currency, setCurrency] = useState('');
  const [failure, setFailure] = useState(null);
  const [amount, setAmount] = useState('');
  const [validationCode, setValidationCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [success, setSuccess] = useState(false);
  const [txResult, setTxResult] = useState(null);
  const [codeSentTo, setCodeSentTo] = useState('');

  // Tell the API which merchant site is using this link (checked against the registered site)
  useEffect(() => {
    let site = searchParams.get('site') || '';
    if (!site) {
      try { site = new URL(document.referrer).origin; } catch (e) { /* no referrer */ }
    }
    const id = API.interceptors.request.use((config) => {
      if (site) config.headers['X-Merchant-Site'] = site;
      return config;
    });
    return () => API.interceptors.request.eject(id);
  }, [searchParams]);

  const fetchLink = useCallback(async () => {
    try {
      const res = await API.get(`/ecommerce-links/public/${linkCode}`);
      setLink(res.data);
      if (res.data.requires_amount) {
        const qAmount = parseFloat(searchParams.get('amount'));
        if (qAmount > 0) setAmount(String(qAmount));
        const qCur = (searchParams.get('currency') || '').toUpperCase();
        setCurrency(qCur || res.data.currency);
      } else {
        setCurrency(res.data.currency);
      }
    } catch (e) {
      setError(e.response?.data?.detail || 'Lien non trouvé ou expiré');
    } finally {
      setLoading(false);
    }
  }, [linkCode]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    fetchLink();
  }, [fetchLink]);

  const requestCode = async () => {
    if (link.link_type === 'send') {
      if (!receiverPhone || receiverPhone.length < 8) {
        toast.error('Numéro de téléphone invalide');
        return;
      }
    } else if (!senderPhone && !senderEmail) {
      toast.error('Numéro de téléphone ou adresse e-mail requis');
      return;
    }
    
    // For send links, we need the sender's phone (link creator) to receive the code
    // But the external site provides the receiver's phone
    // Actually, for send links, the validation code should be sent to the link creator
    // Let's adjust: for send links, we need to request code differently
    
    setProcessing(true);
    try {
      if (link.link_type === 'receive' && channel === 'biometric') {
        await confirmWithFingerprint();
        return;
      }
      if (link.link_type === 'receive') {
        // For receive links, code is sent to the payer (senderPhone)
        const res = await API.post(`/ecommerce-links/${linkCode}/request-code`, null, {
          params: {
            ...(senderPhone ? { sender_phone: senderPhone } : {}),
            ...(senderEmail ? { sender_email: senderEmail } : {}),
            channel: senderPhone || channel !== 'auto' ? channel : 'email'
          }
        });
        setCodeSentTo(res.data.sent_to);
        toast.success('Code de validation envoyé !');
      } else {
        // For send links, we need to handle it differently
        // The code should be requested by the site and sent to the link creator
        await API.post(`/ecommerce-links/${linkCode}/request-code`, null, {
          params: { channel: 'auto' }
        });
        toast.success('Code de validation envoyé au propriétaire du lien !');
      }
      setCodeSent(true);
      setStep(3);
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Erreur d\'envoi du code');
    } finally {
      setProcessing(false);
    }
  };

  // Tell the merchant page that opened this window (see generated embed code) the outcome.
  const notifyMerchantSite = (result) => {
    if (!window.opener) return;
    let target = '*';
    try { target = new URL(document.referrer).origin; } catch (e) { /* no referrer */ }
    window.opener.postMessage({ type: 'monity:result', result }, target);
  };

  // Fingerprint / face confirmation replaces the code: the server returns a one-time code after WebAuthn succeeds.
  const confirmWithFingerprint = async () => {
    try {
      const identity = { ...(senderPhone ? { sender_phone: senderPhone } : {}), ...(senderEmail ? { sender_email: senderEmail } : {}) };
      const { data: opts } = await API.post(`/ecommerce-links/${linkCode}/biometric/options`, null, { params: identity });
      const cred = await navigator.credentials.get({
        publicKey: {
          challenge: b64urlToBuf(opts.challenge),
          timeout: opts.timeout,
          rpId: opts.rpId,
          allowCredentials: opts.allowCredentials.map((c) => ({ ...c, id: b64urlToBuf(c.id) })),
          userVerification: opts.userVerification
        }
      });
      const { data } = await API.post(`/ecommerce-links/${linkCode}/biometric/verify`, {
        user_id: opts.user_id,
        id: cred.id,
        rawId: bufToB64url(cred.rawId),
        response: {
          clientDataJSON: bufToB64url(cred.response.clientDataJSON),
          authenticatorData: bufToB64url(cred.response.authenticatorData),
          signature: bufToB64url(cred.response.signature),
          userHandle: cred.response.userHandle ? bufToB64url(cred.response.userHandle) : null
        },
        type: cred.type
      });
      await processPayment(data.validation_code);
    } catch (e) {
      const reason = e.name === 'NotAllowedError' ? 'Empreinte annulée ou refusée' : (e.response?.data?.detail || e.message || 'Erreur biométrique');
      toast.error(reason);
      setFailure(String(reason));
      setProcessing(false);
    }
  };

  const processPayment = async (biometricCode) => {
    const code = typeof biometricCode === 'string' ? biometricCode : validationCode;
    if (!code || code.length < 6) {
      toast.error('Code de validation requis (6 chiffres)');
      return;
    }
    
    if (link.requires_amount && (!amount || parseFloat(amount) <= 0)) {
      toast.error('Montant invalide');
      return;
    }
    
    setProcessing(true);
    try {
      let res;
      if (link.link_type === 'receive') {
        res = await API.post(`/ecommerce-links/${linkCode}/receive`, {
          sender_phone: senderPhone || null,
          sender_email: senderEmail || null,
          amount: link.requires_amount ? parseFloat(amount) : null,
          currency: link.requires_amount ? currency : null,
          order_ref: orderRef || null,
          validation_code: code
        });
      } else {
        res = await API.post(`/ecommerce-links/${linkCode}/send`, {
          receiver_phone: receiverPhone,
          amount: link.requires_amount ? parseFloat(amount) : null,
          validation_code: validationCode
        });
      }
      
      setTxResult(res.data);
      setSuccess(true);
      notifyMerchantSite({ ...res.data, status: 'succeeded' });
      toast.success('Transaction effectuée avec succès !');
    } catch (e) {
      const reason = e.response?.data?.detail || 'Erreur de transaction';
      toast.error(reason);
      setFailure(String(reason));
      // A wrong code can be retried; the merchant is only told about final failures.
      if (link.link_type === 'receive' && e.response?.status !== 401) {
        notifyMerchantSite({ status: 'failed', reason: String(reason), order_ref: orderRef });
      }
    } finally {
      setProcessing(false);
    }
  };

  const goToNextStep = () => {
    if (step === 1) {
      if (link.link_type === 'receive' ? (!senderPhone && !senderEmail) : (!receiverPhone || receiverPhone.length < 8)) {
        toast.error('Numéro de téléphone ou adresse e-mail requis');
        return;
      }
      
      if (link.requires_amount && !(parseFloat(amount) > 0)) {
        setStep(2);
      } else {
        requestCode();
      }
    } else if (step === 2) {
      if (!amount || parseFloat(amount) <= 0) {
        toast.error('Montant invalide');
        return;
      }
      requestCode();
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin text-primary">
          <Loader2 size={32} />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="bg-card border border-border rounded-2xl p-8 max-w-md w-full text-center">
          <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mx-auto mb-4">
            <Link2 size={32} className="text-red-400" />
          </div>
          <h1 className="text-xl font-bold text-foreground mb-2">Lien non valide</h1>
          <p className="text-muted-foreground">{error}</p>
          <Button className="mt-6" onClick={() => navigate('/')}>
            Retour à l'accueil
          </Button>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="bg-card border border-border rounded-2xl p-8 max-w-md w-full text-center animate-fade-in-up">
          <div className="w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center mx-auto mb-4">
            <CheckCircle size={32} className="text-green-400" />
          </div>
          <h1 className="text-xl font-bold text-foreground mb-2">Transaction Réussie !</h1>
          <p className="text-muted-foreground mb-4">
            {link.link_type === 'receive' 
              ? `Paiement de ${CURRENCY_SYMBOLS[txResult.currency]}${txResult.amount.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} effectué`
              : `Envoi de ${CURRENCY_SYMBOLS[txResult.currency]}${txResult.amount.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} effectué`
            }
          </p>
          <div className="bg-secondary rounded-lg p-4 text-left text-sm">
            <p><span className="text-muted-foreground">ID Transaction:</span> <span className="font-mono text-xs">{txResult.transaction_id}</span></p>
            <p className="mt-2"><span className="text-muted-foreground">Montant:</span> {CURRENCY_SYMBOLS[txResult.currency]}{txResult.amount.toFixed(2)}</p>
            <p><span className="text-muted-foreground">Frais:</span> {CURRENCY_SYMBOLS[txResult.currency]}{txResult.fee.toFixed(2)}</p>
            <p><span className="text-muted-foreground">Total débité:</span> {CURRENCY_SYMBOLS[txResult.currency]}{txResult.total_debited.toFixed(2)}</p>
          </div>
          <Button className="mt-6" onClick={() => {
            if (link.return_url && !window.opener) { window.location.href = link.return_url; } else { window.close(); }
          }}>
            {link.return_url && !window.opener ? 'Retourner au site' : 'Fermer'}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="bg-card border border-border rounded-2xl p-6 max-w-md w-full animate-fade-in-up">
        {/* Header */}
        <div className="text-center mb-6">
          <div className={`w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-3 ${
            link.link_type === 'receive' ? 'bg-green-500/10' : 'bg-blue-500/10'
          }`}>
            {link.link_type === 'receive' 
              ? <ArrowDownLeft size={28} className="text-green-400" />
              : <ArrowUpRight size={28} className="text-blue-400" />
            }
          </div>
          <h1 className="text-xl font-bold text-foreground">
            {link.link_type === 'receive' ? 'Paiement E-commerce' : 'Recevoir un Paiement'}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">{link.description}</p>
          <p className="text-xs text-muted-foreground mt-1">par {link.creator_name}</p>
        </div>

        {/* Amount Display */}
        {link.fixed_amount && (
          <div className="text-center mb-6">
            <p className="text-3xl font-bold text-primary">
              {CURRENCY_SYMBOLS[link.currency]}{link.fixed_amount.toLocaleString('fr-FR', { minimumFractionDigits: 2 })}
            </p>
          </div>
        )}

        {/* Steps */}
        <div className="flex items-center justify-center gap-2 mb-6">
          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
            step >= 1 ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'
          }`}>1</div>
          <div className={`h-0.5 w-8 ${step >= 2 || (step === 1 && !link.requires_amount) ? 'bg-primary' : 'bg-border'}`}></div>
          {link.requires_amount && (
            <>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                step >= 2 ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'
              }`}>2</div>
              <div className={`h-0.5 w-8 ${step >= 3 ? 'bg-primary' : 'bg-border'}`}></div>
            </>
          )}
          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
            step >= 3 ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'
          }`}>{link.requires_amount ? '3' : '2'}</div>
        </div>

        {/* Step 1: Customer identification */}
        {step === 1 && (
          <div className="space-y-4">
            {link.link_type === 'receive' ? (
              <>
                <div>
                  <label className="text-sm text-muted-foreground flex items-center gap-2">
                    <Phone size={14} /> Votre numéro de téléphone
                  </label>
                  <Input type="tel" placeholder="+243..." value={senderPhone}
                    onChange={(e) => setSenderPhone(e.target.value)} className="mt-1" data-testid="phone-input" />
                </div>
                <div>
                  <label className="text-sm text-muted-foreground flex items-center gap-2">
                    <Mail size={14} /> Votre adresse e-mail
                  </label>
                  <Input type="email" placeholder="vous@exemple.com" value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)} className="mt-1" data-testid="email-input" />
                  <p className="text-xs text-muted-foreground mt-1">
                    Le téléphone ou l'e-mail doit correspondre à votre compte Monity. Sans numéro, le code est envoyé par e-mail.
                  </p>
                </div>
                <div>
                  <label className="text-sm text-muted-foreground">Recevoir le code par</label>
                  <select value={channel} onChange={(e) => setChannel(e.target.value)}
                    className="mt-1 w-full h-10 rounded-md border border-border bg-background px-3 text-sm" data-testid="channel-select">
                    <option value="auto">Automatique</option>
                    <option value="email">E-mail</option>
                    <option value="sms" disabled={!senderPhone}>SMS</option>
                    <option value="whatsapp" disabled={!senderPhone}>WhatsApp</option>
                    <option value="app">Application Monity</option>
                    {window.PublicKeyCredential && <option value="biometric">Empreinte digitale / visage</option>}
                  </select>
                </div>
              </>
            ) : (
              <div>
                <label className="text-sm text-muted-foreground flex items-center gap-2">
                  <Phone size={14} /> Numéro du bénéficiaire
                </label>
                <Input type="tel" placeholder="+243..." value={receiverPhone}
                  onChange={(e) => setReceiverPhone(e.target.value)} className="mt-1" data-testid="phone-input" />
                <p className="text-xs text-muted-foreground mt-1">Le bénéficiaire doit avoir un compte Monity</p>
              </div>
            )}
            <Button className="w-full" onClick={goToNextStep} data-testid="next-btn">
              Continuer
            </Button>
          </div>
        )}

        {/* Step 2: Amount (for permanent links) */}
        {step === 2 && link.requires_amount && (
          <div className="space-y-4">
            <div>
              <label className="text-sm text-muted-foreground flex items-center gap-2">
                <DollarSign size={14} />
                Montant ({currency || link.currency})
              </label>
              <Input
                type="number"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="mt-1"
                data-testid="amount-input"
              />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setStep(1)}>
                Retour
              </Button>
              <Button className="flex-1" onClick={goToNextStep} disabled={processing}>
                {processing ? <Loader2 className="animate-spin" size={16} /> : 'Continuer'}
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Validation Code */}
        {step === 3 && codeSent && (
          <div className="space-y-4">
            <div className="bg-secondary/50 rounded-lg p-3 text-sm">
              <div className="flex items-center gap-2 text-foreground font-medium mb-1">
                <Shield size={14} className="text-primary" />
                Code de validation envoyé
              </div>
              <p className="text-xs text-muted-foreground">
                {link.link_type === 'receive'
                  ? `Un code à 6 chiffres a été envoyé à ${codeSentTo || 'votre compte Monity'} (aussi visible dans l'application Monity).`
                  : "Un code à 6 chiffres a été envoyé dans le compte Monity du propriétaire du lien."}
                {' '}Le code a une durée de validité limitée.
              </p>
            </div>
            
            <div>
              <label className="text-sm text-muted-foreground">Code de validation</label>
              <Input
                type="text"
                placeholder="000000"
                maxLength={6}
                value={validationCode}
                onChange={(e) => setValidationCode(e.target.value.replace(/\D/g, ''))}
                className="mt-1 text-center text-2xl font-mono tracking-widest"
                data-testid="code-input"
              />
            </div>

            {failure && <p className="text-sm text-red-400" data-testid="pay-error">{failure}</p>}

            {link.requires_amount && (
              <div className="bg-secondary rounded-lg p-3 text-sm">
                <p className="text-muted-foreground">Montant: <span className="text-foreground font-medium">{CURRENCY_SYMBOLS[currency || link.currency] || currency}{parseFloat(amount).toFixed(2)}</span></p>
              </div>
            )}
            
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setStep(link.requires_amount ? 2 : 1)}>
                Retour
              </Button>
              <Button className="flex-1" onClick={processPayment} disabled={processing}>
                {processing ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : (
                  <>
                    <Send size={16} className="mr-2" />
                    Confirmer
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="mt-6 text-center">
          <p className="text-xs text-muted-foreground">
            Transaction sécurisée par <span className="text-primary font-medium">Monity World</span>
          </p>
        </div>
      </div>
    </div>
  );
}
