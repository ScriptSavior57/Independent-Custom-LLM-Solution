import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Shield } from 'lucide-react';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import toast from 'react-hot-toast';
import LanguageSelector from '../components/LanguageSelector';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';

export default function VerifyPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuthStore();
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const phoneNumber = location.state?.phoneNumber || '';

  useEffect(() => {
    if (!phoneNumber) {
      navigate('/register');
    }
  }, [phoneNumber, navigate]);

  const handleCodeChange = (index, value) => {
    if (value.length > 1) return;
    const newCode = [...code];
    newCode[index] = value;
    setCode(newCode);

    // Auto-focus next input
    if (value && index < 5) {
      document.getElementById(`code-${index + 1}`)?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !code[index] && index > 0) {
      document.getElementById(`code-${index - 1}`)?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').trim().slice(0, 6);
    if (/^\d+$/.test(pastedData)) {
      const newCode = [...code];
      pastedData.split('').forEach((char, idx) => {
        if (idx < 6) newCode[idx] = char;
      });
      setCode(newCode);
      if (pastedData.length === 6) {
        document.getElementById(`code-5`)?.focus();
      } else {
        document.getElementById(`code-${pastedData.length}`)?.focus();
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const verificationCode = code.join('');
    
    if (verificationCode.length !== 6) {
      toast.error(t('auth.verify.codeLabel') + ' - ' + t('common.error'));
      return;
    }

    setLoading(true);

    try {
      const response = await api.post('/auth/verify', {
        phoneNumber,
        code: verificationCode
      });

      if (response.data.success) {
        login(response.data.token, response.data.user);
        toast.success(t('success.verified'));
        navigate('/dashboard');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || t('errors.generic'));
      setCode(['', '', '', '', '', '']);
      document.getElementById('code-0')?.focus();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full">
        <div className="flex items-center justify-between mb-8">
          <Link
            to="/register"
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-sm font-medium">{t('common.back')}</span>
          </Link>
          <LanguageSelector />
        </div>

        <Card className="shadow-xl">
          <CardContent className="pt-6">
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-success rounded-2xl mb-4">
                <Shield className="w-8 h-8 text-success-foreground" />
              </div>
              <h2 className="text-3xl font-bold text-foreground mb-2">
                {t('auth.verify.title')}
              </h2>
              <p className="text-muted-foreground">
                {t('auth.verify.subtitle')}
              </p>
              <p className="text-foreground font-semibold mt-1">{phoneNumber}</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <Label className="block text-center mb-4">{t('auth.verify.codeLabel')}</Label>
                <div className="flex justify-center gap-3">
                  {code.map((digit, index) => (
                    <Input
                      key={index}
                      id={`code-${index}`}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleCodeChange(index, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(index, e)}
                      onPaste={handlePaste}
                      className="w-14 h-14 text-center text-2xl font-bold"
                      disabled={loading}
                      autoFocus={index === 0}
                    />
                  ))}
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading || code.join('').length !== 6}
                className="w-full text-lg py-4"
              >
                {loading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-primary-foreground" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    {t('auth.verify.verifying')}
                  </>
                ) : (
                  t('auth.verify.submit')
                )}
              </Button>
            </form>

            <div className="mt-6 pt-6 border-t border-border">
              <p className="text-center text-sm text-muted-foreground mb-4">
                {t('auth.verify.resend')}
              </p>
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                onClick={async () => {
                  try {
                    await api.post('/auth/login', { phoneNumber });
                    toast.success(t('success.codeSent'));
                  } catch (error) {
                    toast.error(t('errors.generic'));
                  }
                }}
              >
                {t('auth.verify.resendButton')}
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="mt-6 text-center">
          <p className="text-sm text-muted-foreground">
            {t('auth.verify.help')}
          </p>
        </div>
      </div>
    </div>
  );
}
