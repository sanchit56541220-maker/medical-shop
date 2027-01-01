import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  ShieldCheck,
} from 'lucide-react';
import {
  createAdminCredentials,
  getStoredAdminId,
  hasStoredAdminCredentials,
  verifyAdminCredentials,
} from '../utils/adminAuth';

type AuthStep = 'create' | 'login';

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
  const [step, setStep] = useState<AuthStep>('create');
  const [hasCreds, setHasCreds] = useState(false);
  const [adminId, setAdminId] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);

  // Keep latest onClose in a ref so parent re-renders NEVER reset form inputs while typing
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Reset form strictly when transitioning from closed -> open (never on unrelated re-renders)
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      const exists = hasStoredAdminCredentials();
      setHasCreds(exists);
      if (initialMode === 'generate' || !exists) {
        setStep('create');
        setAdminId(initialMode === 'generate' && exists ? getStoredAdminId() : '');
      } else {
        setStep('login');
        setAdminId(getStoredAdminId());
      }
      setCurrentPassword('');
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
      setError('');
      setNotice('');
      setFailedAttempts(0);
    }
    wasOpenRef.current = open;
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!open) return null;

  const isUnlockedUpdate = initialMode === 'generate' && hasCreds;
  const requiresCurrentPass = hasCreds && !isUnlockedUpdate;

  const switchTab = (next: AuthStep) => {
    setStep(next);
    setError('');
    setNotice('');
    setCurrentPassword('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    if (next === 'login') {
      setAdminId(getStoredAdminId());
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    const cleanId = adminId.trim();
    if (cleanId.length < 3) {
      setError('Admin ID kam se kam 3 letters ki honi chahiye.');
      return;
    }
    if (requiresCurrentPass) {
      if (!currentPassword) {
        setError('Nayi ID/Password banane ke liye pehle purana password dalen.');
        return;
      }
      const okCurrent = await verifyAdminCredentials(getStoredAdminId(), currentPassword);
      if (!okCurrent) {
        setError('Purana password galat hai.');
        return;
      }
    }
    if (password.length < 6) {
      setError('Password kam se kam 6 characters ka rakhein.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password aur Confirm Password match nahi kar rahe.');
      return;
    }

    setSubmitting(true);
    try {
      await createAdminCredentials(cleanId, password);
      setHasCreds(true);
      setCurrentPassword('');
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
      if (isUnlockedUpdate) {
        onUnlocked();
        return;
      }
      setStep('login');
      setAdminId(cleanId);
      setNotice(
        `Admin ID "${cleanId}" aur password ban gaya! Ab neeche apna password daal kar Login karein.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ID aur password save nahi ho sake.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!adminId.trim() || !password) {
      setError('Kripya Admin ID aur Password dono dalen.');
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
            ? 'Admin ID ya Password galat hai. Sahi ID/Password dubara check karein ya Google se unlock karein.'
            : 'Admin ID ya Password galat hai.',
        );
        return;
      }
      setPassword('');
      setFailedAttempts(0);
      onUnlocked();
    } catch {
      setError('Is browser par login verify nahi ho saka.');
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
        setError('Yeh Google account store admin se match nahi hua.');
      }
    } catch {
      setError('Google Sign-In is domain par open nahi hua. Apni Admin ID aur Password se login karein.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#eef4f1] overflow-y-auto flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-lock-title"
    >
      {/* Top Bar */}
      <div className="sticky top-0 z-10 bg-white border-b border-[#d4e4dc] px-4 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 text-[13.5px] sm:text-sm font-semibold text-[#072e23] hover:text-[#0b6b4f] transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Store
        </button>

        <span className="inline-flex items-center gap-1.5 text-[12px] sm:text-xs font-semibold text-[#0b6b4f]">
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          Gupta Medical Admin
        </span>
      </div>

      {/* Centered Full-Page Form */}
      <div className="flex-1 flex items-start sm:items-center justify-center px-4 py-6 sm:py-10">
        <div className="bg-white w-full max-w-md rounded-2xl shadow-lg border border-[#c7dbd1] overflow-hidden">
          {/* Header */}
          <div className="bg-[#072e23] text-white px-5 sm:px-6 py-5 flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              {step === 'create' ? (
                <KeyRound className="w-5 h-5 text-[#5ee0a8]" aria-hidden="true" />
              ) : (
                <Lock className="w-5 h-5 text-[#5ee0a8]" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2 id="admin-lock-title" className="text-[19px] sm:text-xl font-bold leading-tight">
                {step === 'create'
                  ? isUnlockedUpdate
                    ? 'Change ID & Password'
                    : 'Create Admin ID & Password'
                  : 'Admin Login'}
              </h2>
              <p className="text-[12.5px] text-[#b8dccb] mt-1 leading-snug">
                {step === 'create'
                  ? 'Pehle apni Admin ID aur Password banayein, phir login karke dawai stock edit karein.'
                  : 'Stock Add, Edit aur Remove karne ke liye apni ID aur Password dalen.'}
              </p>
            </div>
          </div>

          {/* Switch Tabs */}
          {!isUnlockedUpdate && (
            <div className="grid grid-cols-2 bg-[#f3f8f5] border-b border-[#d4e4dc] p-1.5 gap-1.5">
              <button
                type="button"
                onClick={() => switchTab('login')}
                className={`py-2.5 text-[13px] font-semibold rounded-xl transition-all cursor-pointer ${
                  step === 'login'
                    ? 'bg-white text-[#072e23] shadow-xs border border-[#d4e4dc]'
                    : 'text-[#557068] hover:text-[#072e23]'
                }`}
              >
                Admin Login
              </button>
              <button
                type="button"
                onClick={() => switchTab('create')}
                className={`py-2.5 text-[13px] font-semibold rounded-xl transition-all cursor-pointer ${
                  step === 'create'
                    ? 'bg-white text-[#072e23] shadow-xs border border-[#d4e4dc]'
                    : 'text-[#557068] hover:text-[#072e23]'
                }`}
              >
                Create ID / Pass
              </button>
            </div>
          )}

          {/* Form Area */}
          <div className="p-5 sm:p-6">
            {notice && (
              <div className="mb-4 px-3.5 py-3 rounded-xl bg-[#e7f5ee] border border-[#b4d6c5] text-[13px] font-medium text-[#074231] flex items-start gap-2 leading-snug">
                <ShieldCheck className="w-4 h-4 text-[#0b6b4f] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{notice}</span>
              </div>
            )}

            {error && (
              <div className="mb-4 px-3.5 py-3 rounded-xl bg-[#fdf3f3] border border-[#ecc3c6] text-[13px] font-medium text-[#b4232c] leading-snug">
                {error}
              </div>
            )}

            {step === 'create' ? (
              <form onSubmit={handleCreate} className="space-y-4">
                {requiresCurrentPass && (
                  <div>
                    <label
                      htmlFor="admin-current-pass"
                      className="block text-[13px] font-semibold text-[#072e23] mb-1.5"
                    >
                      Current Password *
                    </label>
                    <input
                      id="admin-current-pass"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Purana password dalen"
                      className="w-full px-4 py-3 bg-[#f7faf8] border border-[#bfd5ca] rounded-xl text-[16px] text-[#0f261f] placeholder:text-[#6c857d] focus:bg-white focus:border-[#0b6b4f] focus:ring-2 focus:ring-[#0b6b4f]/15 focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="admin-create-id"
                    className="block text-[13px] font-semibold text-[#072e23] mb-1.5"
                  >
                    New Admin ID *
                  </label>
                  <input
                    id="admin-create-id"
                    type="text"
                    required
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={adminId}
                    onChange={(e) => setAdminId(e.target.value)}
                    placeholder="e.g. gupta-admin"
                    className="w-full px-4 py-3 bg-[#f7faf8] border border-[#bfd5ca] rounded-xl text-[16px] text-[#0f261f] placeholder:text-[#6c857d] focus:bg-white focus:border-[#0b6b4f] focus:ring-2 focus:ring-[#0b6b4f]/15 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-create-pass"
                    className="block text-[13px] font-semibold text-[#072e23] mb-1.5"
                  >
                    New Password *
                  </label>
                  <div className="relative">
                    <input
                      id="admin-create-pass"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Kam se kam 6 characters"
                      className="w-full pl-4 pr-12 py-3 bg-[#f7faf8] border border-[#bfd5ca] rounded-xl text-[16px] text-[#0f261f] placeholder:text-[#6c857d] focus:bg-white focus:border-[#0b6b4f] focus:ring-2 focus:ring-[#0b6b4f]/15 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-[#557068] hover:text-[#072e23] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-confirm-pass"
                    className="block text-[13px] font-semibold text-[#072e23] mb-1.5"
                  >
                    Confirm Password *
                  </label>
                  <input
                    id="admin-confirm-pass"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Wahi password dubara likhein"
                    className="w-full px-4 py-3 bg-[#f7faf8] border border-[#bfd5ca] rounded-xl text-[16px] text-[#0f261f] placeholder:text-[#6c857d] focus:bg-white focus:border-[#0b6b4f] focus:ring-2 focus:ring-[#0b6b4f]/15 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 bg-[#0b6b4f] hover:bg-[#08563f] text-white text-[15px] font-semibold rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {submitting
                    ? 'Saving…'
                    : isUnlockedUpdate
                      ? 'Save New ID & Password'
                      : 'Create ID & Password'}
                </button>

                <p className="text-[12px] text-[#557068] text-center leading-relaxed pt-1">
                  Apni Admin ID aur Password yaad rakhein. Banane ke baad isse login karke full stock edit access milega.
                </p>
              </form>
            ) : (
              <div className="space-y-4">
                {!hasCreds && (
                  <div className="px-3.5 py-3 rounded-xl bg-[#fff8e6] border border-[#ebd399] text-[12.5px] font-medium text-[#7a4b00] leading-snug">
                    Abhi koi Admin ID &amp; Password nahi bani hai. Pehle{' '}
                    <button
                      type="button"
                      onClick={() => switchTab('create')}
                      className="underline font-bold cursor-pointer"
                    >
                      Create ID / Pass
                    </button>{' '}
                    par click karke apni ID aur password banayein.
                  </div>
                )}

                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label
                      htmlFor="admin-login-id"
                      className="block text-[13px] font-semibold text-[#072e23] mb-1.5"
                    >
                      Admin ID
                    </label>
                    <input
                      id="admin-login-id"
                      type="text"
                      required
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      value={adminId}
                      onChange={(e) => setAdminId(e.target.value)}
                      placeholder="Apni Admin ID likhein"
                      className="w-full px-4 py-3 bg-[#f7faf8] border border-[#bfd5ca] rounded-xl text-[16px] text-[#0f261f] placeholder:text-[#6c857d] focus:bg-white focus:border-[#0b6b4f] focus:ring-2 focus:ring-[#0b6b4f]/15 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="admin-login-pass"
                      className="block text-[13px] font-semibold text-[#072e23] mb-1.5"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="admin-login-pass"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Apna password likhein"
                        className="w-full pl-4 pr-12 py-3 bg-[#f7faf8] border border-[#bfd5ca] rounded-xl text-[16px] text-[#0f261f] placeholder:text-[#6c857d] focus:bg-white focus:border-[#0b6b4f] focus:ring-2 focus:ring-[#0b6b4f]/15 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-[#557068] hover:text-[#072e23] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !hasCreds}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 bg-[#0b6b4f] hover:bg-[#08563f] text-white text-[15px] font-semibold rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    {submitting ? 'Checking…' : 'Login & Open Admin Panel'}
                  </button>
                </form>

                <div className="relative flex items-center justify-center pt-1">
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
                  className="w-full py-3 px-4 border border-[#bfd5ca] bg-[#f7faf8] hover:bg-[#e9f4ee] text-[#072e23] text-[13.5px] font-semibold rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                >
                  Unlock with Store Admin Google Account
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
