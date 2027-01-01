import { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  createAdminCredentials,
  getStoredAdminId,
  hasStoredAdminCredentials,
  verifyAdminCredentials,
} from '../utils/adminAuth';

type AuthStep = 'generate' | 'login';

interface AdminLockModalProps {
  open: boolean;
  initialMode?: 'auto' | 'generate';
  onClose: () => void;
  onUnlocked: () => void;
  onGoogleUnlock: () => Promise<boolean>;
}

export function AdminLockModal({
  open,
  initialMode = 'auto',
  onClose,
  onUnlocked,
  onGoogleUnlock,
}: AdminLockModalProps) {
  const [step, setStep] = useState<AuthStep>('generate');
  const [adminId, setAdminId] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);

  useEffect(() => {
    if (!open) return;
    const exists = hasStoredAdminCredentials();
    if (initialMode === 'generate' || !exists) {
      setStep('generate');
      setAdminId(initialMode === 'generate' ? getStoredAdminId() : '');
    } else {
      setStep('login');
      setAdminId('');
    }
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setError('');
    setNotice('');
    setFailedAttempts(0);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, initialMode, onClose]);

  if (!open) return null;

  const isUpdateMode = initialMode === 'generate' && hasStoredAdminCredentials();

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    const cleanId = adminId.trim();
    if (cleanId.length < 3) {
      setError('Please enter an Admin ID of at least 3 characters.');
      return;
    }
    if (password.length < 6) {
      setError('Please create a password of at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await createAdminCredentials(cleanId, password);
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
      if (isUpdateMode) {
        onUnlocked();
        return;
      }
      setStep('login');
      setAdminId(cleanId);
      setNotice('Admin ID & Password generated! Please log in below to open the edit page.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save Admin ID & Password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!adminId.trim() || !password) {
      setError('Please enter both Admin ID and Password.');
      return;
    }

    setSubmitting(true);
    try {
      const valid = await verifyAdminCredentials(adminId, password);
      if (!valid) {
        const nextCount = failedAttempts + 1;
        setFailedAttempts(nextCount);
        setError(
          nextCount >= 5
            ? 'Incorrect Admin ID or Password. Please double-check your saved credentials.'
            : 'Incorrect Admin ID or Password.',
        );
        return;
      }
      setPassword('');
      setFailedAttempts(0);
      onUnlocked();
    } catch {
      setError('Could not verify credentials on this browser.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const ok = await onGoogleUnlock();
      if (!ok) {
        setError('Google login did not match the store admin account.');
      }
    } catch {
      setError('Google Sign-In could not open on this domain. Use your Admin ID & Password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#072e23]/65 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-lock-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-[#c7dbd1] overflow-hidden">
        {/* Header */}
        <div className="bg-[#072e23] text-white px-5 py-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              {step === 'generate' ? (
                <KeyRound className="w-5 h-5 text-[#5ee0a8]" aria-hidden="true" />
              ) : (
                <Lock className="w-5 h-5 text-[#5ee0a8]" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2 id="admin-lock-title" className="text-lg font-bold leading-tight">
                {step === 'generate'
                  ? isUpdateMode
                    ? 'Change Admin ID & Password'
                    : 'Generate Admin ID & Password'
                  : 'Admin Lock — Login'}
              </h2>
              <p className="text-[12px] text-[#b8dccb] mt-0.5 leading-snug">
                {step === 'generate'
                  ? 'First create your Admin ID & Password to protect stock editing.'
                  : 'Enter your Admin ID & Password to unlock medicine editing.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Admin Lock"
            className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6">
          {notice && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#e7f5ee] border border-[#b4d6c5] text-[12.5px] font-medium text-[#074231] flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0b6b4f] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{notice}</span>
            </div>
          )}

          {error && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#fdf3f3] border border-[#ecc3c6] text-[12.5px] font-medium text-[#b4232c]">
              {error}
            </div>
          )}

          {step === 'generate' ? (
            <form onSubmit={handleGenerate} className="space-y-3.5">
              <div>
                <label className="block text-[12px] font-semibold text-[#072e23] mb-1">
                  Create Admin ID *
                </label>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={adminId}
                  onChange={(e) => setAdminId(e.target.value)}
                  placeholder="e.g., gupta-admin"
                  className="w-full px-3.5 py-2.5 bg-[#f7faf8] border border-[#c7dbd1] rounded-xl text-[14px] text-[#0f261f] placeholder:text-[#6c857d] focus:bg-white focus:border-[#0b6b4f] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#072e23] mb-1">
                  Create Password *
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full pl-3.5 pr-10 py-2.5 bg-[#f7faf8] border border-[#c7dbd1] rounded-xl text-[14px] text-[#0f261f] placeholder:text-[#6c857d] focus:bg-white focus:border-[#0b6b4f] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#557068] hover:text-[#072e23] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#072e23] mb-1">
                  Confirm Password *
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full px-3.5 py-2.5 bg-[#f7faf8] border border-[#c7dbd1] rounded-xl text-[14px] text-[#0f261f] placeholder:text-[#6c857d] focus:bg-white focus:border-[#0b6b4f] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-1 py-2.5 bg-[#0b6b4f] hover:bg-[#08563f] text-white text-[14px] font-semibold rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? 'Saving…'
                  : isUpdateMode
                    ? 'Save New ID & Password'
                    : 'Generate ID & Password'}
              </button>

              <p className="text-[11.5px] text-[#557068] text-center leading-relaxed pt-1">
                Remember your Admin ID &amp; Password. After generating, you will log in to edit medicine stock on this device.
              </p>
            </form>
          ) : (
            <div className="space-y-4">
              <form onSubmit={handleLogin} className="space-y-3.5">
                <div>
                  <label className="block text-[12px] font-semibold text-[#072e23] mb-1">
                    Admin ID
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={adminId}
                    onChange={(e) => setAdminId(e.target.value)}
                    placeholder="Enter your Admin ID"
                    className="w-full px-3.5 py-2.5 bg-[#f7faf8] border border-[#c7dbd1] rounded-xl text-[14px] text-[#0f261f] placeholder:text-[#6c857d] focus:bg-white focus:border-[#0b6b4f] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#072e23] mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-3.5 pr-10 py-2.5 bg-[#f7faf8] border border-[#c7dbd1] rounded-xl text-[14px] text-[#0f261f] placeholder:text-[#6c857d] focus:bg-white focus:border-[#0b6b4f] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#557068] hover:text-[#072e23] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#0b6b4f] hover:bg-[#08563f] text-white text-[14px] font-semibold rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  {submitting ? 'Checking…' : 'Login & Edit Stock'}
                </button>
              </form>

              <div className="relative flex items-center justify-center">
                <span className="border-t border-[#e1ece6] w-full" />
                <span className="bg-white px-3 text-[11px] font-medium text-[#6c857d] uppercase">
                  or
                </span>
                <span className="border-t border-[#e1ece6] w-full" />
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleLogin}
                className="w-full py-2.5 px-4 border border-[#c7dbd1] bg-[#f7faf8] hover:bg-[#e9f4ee] text-[#072e23] text-[13px] font-semibold rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
              >
                Unlock with Store Admin Google Account
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
