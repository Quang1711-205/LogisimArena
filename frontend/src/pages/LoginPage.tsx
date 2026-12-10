import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import { setAuthSession } from '../services/authStorage';
import { User } from '../types/auth';

interface Props {
  onLoginSuccess: (user: User, accessToken: string, refreshToken?: string | null) => void;
}

export const LoginPage: React.FC<Props> = ({ onLoginSuccess }) => {
  const [isReg, setIsReg] = useState(false);
  const [busy, setBusy] = useState(false);

  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [loginMsg, setLoginMsg] = useState('');

  const [regName, setRegName] = useState('');
  const [regStudentCode, setRegStudentCode] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPass, setRegPass] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);
  const [regMsg, setRegMsg] = useState('');

  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState('');
  const [otpTimer, setOtpTimer] = useState(300);

  const [toastText, setToastText] = useState('');
  const [isToastOn, setIsToastOn] = useState(false);
  const [badgeOn, setBadgeOn] = useState(false);
  const [badgeName, setBadgeName] = useState('');
  const [artOpen, setArtOpen] = useState(false);
  const [artBad, setArtBad] = useState(false);
  const [mascotClasses, setMascotClasses] = useState<string[]>([]);

  const mascotRef = useRef<SVGSVGElement | null>(null);
  const pupilLeftRef = useRef<SVGCircleElement | null>(null);
  const pupilRightRef = useRef<SVGCircleElement | null>(null);
  const loginUserInputRef = useRef<HTMLInputElement | null>(null);
  const loginPassInputRef = useRef<HTMLInputElement | null>(null);
  const dirRef = useRef<number>(1);
  const toastTimeoutRef = useRef<any>(null);

  const rules = {
    rn: regName.trim().length >= 2,
    rs: /^\S{4,}$/.test(regStudentCode.trim()),
    re: /^\S+@\S+\.\S+$/.test(regEmail.trim()),
    rp: regPass.length >= 6,
  };

  const prevCheckedCount = useRef<number>(0);

  const addMascotClass = (c: string, durationMs?: number) => {
    setMascotClasses((prev) => (prev.includes(c) ? prev : [...prev, c]));
    if (durationMs) {
      setTimeout(() => {
        setMascotClasses((prev) => prev.filter((item) => item !== c));
      }, durationMs);
    }
  };

  const removeMascotClass = (c: string) => {
    setMascotClasses((prev) => prev.filter((item) => item !== c));
  };

  const showToast = (msg: string) => {
    setToastText(msg);
    setIsToastOn(true);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => setIsToastOn(false), 2800);
  };

  const lookAt = (x: number, y: number) => {
    if (!mascotRef.current || !pupilLeftRef.current || !pupilRightRef.current) return;
    const r = mascotRef.current.getBoundingClientRect();
    const cx = r.left + r.width * (dirRef.current === 1 ? 0.34 : 0.66);
    const cy = r.top + r.height * 0.4;
    const dx = (x - cx) * dirRef.current;
    const dy = y - cy;
    const d = Math.hypot(dx, dy) || 1;
    const k = Math.min(d / 14, 6);
    const transformStr = `translate(${(dx / d) * k}px, ${(dy / d) * k}px)`;
    pupilLeftRef.current.style.transform = transformStr;
    pupilRightRef.current.style.transform = transformStr;
  };

  const setMode = (reg: boolean) => {
    if (busy || isReg === reg) return;
    setIsReg(reg);
    if (!reg) {
      setOtpStep(false);
      setOtpError('');
    }
    removeMascotClass('shy');
    addMascotClass('drive');
    setTimeout(() => {
      removeMascotClass('drive');
      dirRef.current = reg ? -1 : 1;
      addMascotClass('hop', 600);
    }, 850);
  };

  useEffect(() => {
    let timer: any = null;
    if (otpStep && otpTimer > 0) {
      timer = setInterval(() => {
        setOtpTimer((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [otpStep, otpTimer]);

  useEffect(() => {
    let count = 0;
    if (rules.rn) count++;
    if (rules.rs) count++;
    if (rules.re) count++;
    if (rules.rp) count++;

    if (count === 4 && prevCheckedCount.current < 4) {
      addMascotClass('hop', 600);
    }
    prevCheckedCount.current = count;
  }, [rules.rn, rules.rs, rules.re, rules.rp]);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      lookAt(e.clientX, e.clientY);
    };
    window.addEventListener('pointermove', handlePointerMove);
    return () => window.removeEventListener('pointermove', handlePointerMove);
  }, []);

  const triggerErrorAnim = () => {
    removeMascotClass('shy');
    addMascotClass('sad', 900);
    setArtBad(true);
    setTimeout(() => setArtBad(false), 1000);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;

    const effectiveUser = (loginUser || loginUserInputRef.current?.value || '').trim();
    const effectivePass = (loginPass || loginPassInputRef.current?.value || '').trim();

    if (effectiveUser !== loginUser) setLoginUser(effectiveUser);
    if (effectivePass !== loginPass) setLoginPass(effectivePass);

    if (!effectiveUser) {
      setLoginMsg('Nhập email hoặc mã sinh viên.');
      triggerErrorAnim();
      return;
    }
    if (effectivePass.length < 3) {
      setLoginMsg('Mật khẩu không được để trống.');
      triggerErrorAnim();
      return;
    }

    setLoginMsg('');
    setBusy(true);
    removeMascotClass('shy');
    addMascotClass('scan');

    try {
      const res = await api.post('/auth/login', {
        emailOrCode: effectiveUser,
        pass: effectivePass,
      });
      const { user, token, accessToken, refreshToken } = res.data;
      const finalAccess = accessToken || token;
      setAuthSession(user, finalAccess, refreshToken);

      removeMascotClass('scan');
      addMascotClass('happy');
      setArtOpen(true);
      showToast('Đăng nhập thành công. Cửa kho đang mở…');

      setTimeout(() => {
        onLoginSuccess(user, finalAccess, refreshToken);
      }, 1600);
    } catch (err: any) {
      removeMascotClass('scan');
      setBusy(false);
      setLoginMsg(err.response?.data?.message || 'Tài khoản hoặc mật khẩu không chính xác');
      triggerErrorAnim();
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;

    if (!rules.rn) {
      setRegMsg('Nhập họ và tên.');
      triggerErrorAnim();
      return;
    }
    if (!rules.rs) {
      setRegMsg('Nhập mã sinh viên hợp lệ (tối thiểu 4 ký tự).');
      triggerErrorAnim();
      return;
    }
    if (!rules.re) {
      setRegMsg('Email chưa đúng định dạng.');
      triggerErrorAnim();
      return;
    }
    if (!rules.rp) {
      setRegMsg('Mật khẩu cần tối thiểu 6 ký tự.');
      triggerErrorAnim();
      return;
    }

    setRegMsg('');
    setBusy(true);
    removeMascotClass('shy');
    addMascotClass('scan');

    try {
      const res = await api.post('/auth/register-otp', {
        email: regEmail.trim(),
        fullName: regName.trim(),
        studentCode: regStudentCode.trim(),
        password: regPass,
      });

      setBusy(false);
      removeMascotClass('scan');
      addMascotClass('nod', 300);

      setOtpStep(true);
      setOtpCode('');
      setOtpError('');
      setOtpTimer(res.data.expiresInSeconds || 300);
      showToast('Đã gửi mã OTP xác thực về email của bạn!');
    } catch (err: any) {
      removeMascotClass('scan');
      setBusy(false);
      setRegMsg(err.response?.data?.message || 'Không thể gửi mã xác nhận OTP');
      triggerErrorAnim();
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;

    if (!otpCode || otpCode.trim().length !== 6) {
      setOtpError('Vui lòng nhập đủ 6 chữ số mã OTP.');
      triggerErrorAnim();
      return;
    }

    setOtpError('');
    setBusy(true);
    removeMascotClass('shy');
    addMascotClass('scan');

    try {
      const res = await api.post('/auth/verify-otp', {
        email: regEmail.trim(),
        otp: otpCode.trim(),
      });

      const { user, token, accessToken, refreshToken } = res.data;
      const finalAccess = accessToken || token;
      setAuthSession(user, finalAccess, refreshToken);

      removeMascotClass('scan');
      addMascotClass('happy');
      setArtOpen(true);
      setBadgeName(regName.trim());
      setBadgeOn(true);
      showToast('Xác thực OTP thành công! Chào mừng sinh viên mới vào đội.');

      setTimeout(() => {
        onLoginSuccess(user, finalAccess, refreshToken);
      }, 1800);
    } catch (err: any) {
      removeMascotClass('scan');
      setBusy(false);
      setOtpError(err.response?.data?.message || 'Mã OTP không hợp lệ hoặc đã hết hạn');
      triggerErrorAnim();
    }
  };

  const handleResendOtp = async () => {
    if (busy || otpTimer > 240) return;
    setBusy(true);
    setOtpError('');
    try {
      const res = await api.post('/auth/resend-otp', { email: regEmail.trim() });
      setBusy(false);
      setOtpTimer(res.data.expiresInSeconds || 300);
      showToast('Đã gửi lại mã OTP mới về email của bạn!');
      addMascotClass('blip', 300);
    } catch (err: any) {
      setBusy(false);
      setOtpError(err.response?.data?.message || 'Không thể gửi lại mã OTP');
      triggerErrorAnim();
    }
  };

  const handleQuickDemo = (account: string, pass: string) => {
    setLoginUser(account);
    setLoginPass(pass);
    setLoginMsg('');
    setTimeout(() => {
      executeQuickLogin(account, pass);
    }, 120);
  };

  const executeQuickLogin = async (acc: string, pass: string) => {
    setBusy(true);
    removeMascotClass('shy');
    addMascotClass('scan');
    try {
      const res = await api.post('/auth/login', {
        emailOrCode: acc,
        pass: pass,
      });
      const { user, token, accessToken, refreshToken } = res.data;
      const finalAccess = accessToken || token;
      setAuthSession(user, finalAccess, refreshToken);

      removeMascotClass('scan');
      addMascotClass('happy');
      setArtOpen(true);
      showToast('Đăng nhập thành công. Cửa kho đang mở…');

      setTimeout(() => {
        onLoginSuccess(user, finalAccess, refreshToken);
      }, 1400);
    } catch (err: any) {
      removeMascotClass('scan');
      setBusy(false);
      setLoginMsg(err.response?.data?.message || 'Lỗi đăng nhập tài khoản dùng thử');
      triggerErrorAnim();
    }
  };

  return (
    <div className="min-h-screen bg-[#eef1f7] text-[#1b2240] font-sans flex items-center justify-center p-3 sm:p-4 antialiased overflow-x-hidden overflow-y-auto">
      <style>{`
        * {
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif !important;
        }
        :root {
          --bg: #eef1f7;
          --card: #fff;
          --ink: #1b2240;
          --mute: #6b7391;
          --line: #dde2f0;
          --field: #f5f7fc;
          --brand: #3b5bdb;
          --brand2: #243a8a;
          --amber: #ffc21a;
          --ok: #12a36b;
          --err: #e5484d;
        }
        .shell {
          position: relative;
          width: min(1040px, 100%);
          height: 640px;
          background: var(--card);
          border-radius: 32px;
          overflow: hidden;
          box-shadow: 0 30px 70px -24px rgba(36, 58, 138, 0.28);
        }
        .art {
          position: absolute;
          top: 0;
          left: 0;
          width: 50%;
          height: 100%;
          z-index: 2;
          overflow: hidden;
          background: linear-gradient(165deg, #fff4d8 0%, #fde8d6 50%, #e4eeff 100%);
          border-radius: 0 32px 32px 0;
          transition: transform 0.8s cubic-bezier(0.77, 0, 0.175, 1), border-radius 0.8s;
        }
        .shell.reg .art {
          transform: translateX(100%);
          border-radius: 32px 0 0 32px;
        }
        .scene { position: absolute; inset: 0; width: 100%; height: 100%; }
        .shutter {
          transform-box: fill-box;
          transform-origin: top;
          transition: transform 1.1s cubic-bezier(0.6, 0, 0.2, 1);
        }
        .art.open .shutter { transform: scaleY(0.08); }
        .dlamp { fill: var(--err); transition: fill 0.3s; }
        .art.open .dlamp { fill: var(--ok); }
        .art.bad .dlamp { animation: fl 0.3s 3; }
        @keyframes fl { 50% { opacity: 0.2; } }
        .glow { opacity: 0; transition: opacity 0.8s 0.3s; }
        .art.open .glow { opacity: 1; }
        .brand {
          position: absolute;
          top: 28px;
          left: 40px;
          font: 600 16px "Inter", sans-serif;
          letter-spacing: -0.01em;
          z-index: 3;
        }
        .copy {
          position: absolute;
          left: 40px;
          right: 40px;
          top: 76px;
          z-index: 3;
          transition: opacity 0.35s, transform 0.6s cubic-bezier(0.77, 0, 0.175, 1);
        }
        .copy h2 {
          font: 600 26px/1.2 "Inter", sans-serif;
          letter-spacing: -0.02em;
          margin-bottom: 10px;
          max-width: 16ch;
        }
        .copy p {
          font-size: 14px;
          line-height: 1.5;
          color: #4a5170;
          max-width: 36ch;
        }
        .c-reg { opacity: 0; transform: translateY(12px); pointer-events: none; }
        .shell.reg .c-log { opacity: 0; transform: translateY(12px); pointer-events: none; }
        .shell.reg .c-reg { opacity: 1; transform: none; pointer-events: auto; transition-delay: 0.3s; }
        .chk {
          list-style: none;
          padding: 0;
          margin-top: 14px;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px 14px;
          font-size: 13.5px;
        }
        .chk li {
          display: flex;
          gap: 8px;
          align-items: center;
          color: #4a5170;
          transition: color 0.2s;
        }
        .chk i {
          width: 20px;
          height: 20px;
          border-radius: 6px;
          border: 2px solid #b9c0d8;
          display: grid;
          place-items: center;
          font: 600 12px "Inter", sans-serif;
          color: transparent;
          background: #fff;
          transition: all 0.25s cubic-bezier(0.3, 1.6, 0.5, 1);
          flex: none;
        }
        .chk li.ok { color: var(--ink); font-weight: 500; }
        .chk li.ok i {
          background: var(--ok);
          border-color: var(--ok);
          color: #fff;
          transform: scale(1.15) rotate(-6deg);
        }
        /* Mascot */
        .mascot {
          position: absolute;
          left: calc(50% - 103px);
          top: 318px;
          width: 300px;
          overflow: visible;
          z-index: 3;
          transform-origin: 34% 50%;
          transition: transform 0.35s cubic-bezier(0.3, 1.5, 0.5, 1) 0.8s;
        }
        .shell.reg .mascot { transform: scaleX(-1); }
        #bob { animation: bob 3.2s ease-in-out infinite; }
        @keyframes bob { 50% { transform: translateY(-4px); } }
        #lean { transform-origin: 130px 292px; transition: transform 0.4s; }
        .drive #lean, .mascot.drive #lean { transform: rotate(7deg); }
        #head { transition: transform 0.1s; }
        .nod #head, .mascot.nod #head { transform: translateY(4px); }
        .pupil { transition: transform 0.08s linear; }
        .eo { transform-box: fill-box; transform-origin: center; animation: bl 5s infinite; }
        @keyframes bl { 0%, 95%, 100% { transform: scaleY(1); } 97% { transform: scaleY(0.08); } }
        .eh, .mouth-s, .stamp, .alert, .confetti, .dust, .beam { opacity: 0; }
        .happy .eo, .mascot.happy .eo { display: none; }
        .happy .eh, .mascot.happy .eh { opacity: 1; }
        .sad .mouth, .mascot.sad .mouth { opacity: 0; }
        .sad .mouth-s, .mascot.sad .mouth-s { opacity: 1; }
        .lamp { animation: lp 1.4s infinite; }
        @keyframes lp { 50% { opacity: 0.25; } }
        .wheel { transform-box: fill-box; transform-origin: center; }
        .drive .wheel, .mascot.drive .wheel { animation: sp 0.35s linear infinite; }
        .scan .wheel, .mascot.scan .wheel { animation: sp 1.2s linear infinite; }
        @keyframes sp { to { transform: rotate(360deg); } }
        .drive .dust circle, .mascot.drive .dust circle { animation: pf 0.6s ease-out infinite; }
        .drive .dust circle:nth-child(2), .mascot.drive .dust circle:nth-child(2) { animation-delay: 0.2s; }
        @keyframes pf {
          0% { opacity: 0.7; transform: translate(0, 0) scale(0.5); }
          100% { opacity: 0; transform: translate(-26px, -10px) scale(1.6); }
        }
        #armL { --a: 135deg; transform: rotate(var(--a)); transition: transform 0.45s cubic-bezier(0.3, 1.35, 0.5, 1); }
        #armB { transform: translate(40px, 0) rotate(calc(var(--a) * -1)); transition: transform 0.45s cubic-bezier(0.3, 1.35, 0.5, 1); }
        #board { transition: transform 0.45s cubic-bezier(0.3, 1.35, 0.5, 1); }
        .shy #armL, .mascot.shy #armL { --a: 315deg; }
        .shy #board, .mascot.shy #board { transform: translate(35.7px, -80.9px) scale(2.2); }
        .scan .beam, .mascot.scan .beam, .blip .beam, .mascot.blip .beam { opacity: 1; }
        .scan .beam, .mascot.scan .beam { animation: bm 0.16s steps(2) infinite; }
        @keyframes bm { 50% { opacity: 0.35; } }
        .led { fill: #9aa3b8; transition: fill 0.1s; }
        .blip .led, .mascot.blip .led, .scan .led, .mascot.scan .led { fill: var(--ok); }
        .happy .stamp, .mascot.happy .stamp { animation: st 0.5s cubic-bezier(0.3, 1.6, 0.5, 1) forwards; }
        .stamp { transform-box: fill-box; transform-origin: center; }
        @keyframes st { 0% { opacity: 0; transform: scale(2.4); } 100% { opacity: 1; transform: scale(1); } }
        .hop #jolt, .mascot.hop #jolt, .happy #jolt, .mascot.happy #jolt { animation: hop 0.6s cubic-bezier(0.3, 0, 0.3, 1); }
        @keyframes hop {
          40% { transform: translateY(-34px); }
          70% { transform: translateY(0) scaleY(0.92); }
          100% { transform: none; }
        }
        .sad #jolt, .mascot.sad #jolt { animation: shk 0.5s; }
        @keyframes shk {
          20% { transform: translateX(-9px) rotate(-3deg); }
          40% { transform: translateX(9px) rotate(3deg); }
          60% { transform: translateX(-6px); }
          80% { transform: translateX(6px); }
        }
        .sad .alert, .mascot.sad .alert { animation: pop 0.4s cubic-bezier(0.3, 1.6, 0.5, 1) forwards; }
        .alert { transform-box: fill-box; transform-origin: center; }
        @keyframes pop { 0% { opacity: 0; transform: scale(0); } 100% { opacity: 1; transform: scale(1); } }
        .happy .confetti circle, .mascot.happy .confetti circle { animation: cf 0.9s ease-out forwards; }
        .confetti circle { transform-box: fill-box; transform-origin: center; }
        @keyframes cf {
          0% { opacity: 1; transform: translate(0, 0) scale(0.4); }
          100% { opacity: 0; transform: translate(var(--x), var(--y)) scale(1); }
        }
        .badge {
          position: absolute;
          right: 26px;
          top: 336px;
          width: 150px;
          padding: 12px 14px;
          border-radius: 14px;
          background: #fff;
          box-shadow: 0 14px 30px -10px rgba(36, 58, 138, 0.4);
          z-index: 4;
          transform: rotate(6deg) scale(0);
          opacity: 0;
          transition: all 0.5s cubic-bezier(0.3, 1.6, 0.5, 1);
          font-size: 12px;
          color: var(--mute);
        }
        .badge::before {
          content: "";
          display: block;
          width: 34px;
          height: 6px;
          border-radius: 3px;
          background: var(--amber);
          margin-bottom: 8px;
        }
        .badge b {
          display: block;
          color: var(--ink);
          font-size: 14px;
          margin: 2px 0 8px;
          word-break: break-word;
        }
        .badge s {
          display: block;
          height: 16px;
          background: repeating-linear-gradient(90deg, var(--ink) 0 2px, #fff 2px 4px, var(--ink) 4px 5px, #fff 5px 8px);
          text-decoration: none;
        }
        .art.badge-on .badge { opacity: 1; transform: rotate(6deg) scale(1); }

        /* Forms */
        .pane {
          position: absolute;
          top: 0;
          width: 50%;
          height: 100%;
          padding: 36px 52px;
          display: flex;
          flex-direction: column;
          justify-content: center;
          transition: opacity 0.4s, transform 0.6s cubic-bezier(0.77, 0, 0.175, 1), visibility 0s 0.6s;
        }
        .pane.login { left: 50%; }
        .pane.register {
          left: 0;
          opacity: 0;
          visibility: hidden;
          transform: translateX(-30px);
        }
        .shell.reg .login {
          opacity: 0;
          visibility: hidden;
          transform: translateX(30px);
        }
        .shell.reg .register {
          opacity: 1;
          visibility: visible;
          transform: none;
          transition-delay: 0.3s, 0.3s, 0s;
        }
        .seg {
          position: relative;
          display: grid;
          grid-template-columns: 1fr 1fr;
          background: var(--field);
          border-radius: 14px;
          padding: 4px;
          margin-bottom: 24px;
        }
        .seg::before {
          content: "";
          position: absolute;
          top: 4px;
          bottom: 4px;
          left: 4px;
          width: calc(50% - 4px);
          background: #fff;
          border-radius: 11px;
          box-shadow: 0 2px 8px rgba(36, 58, 138, 0.15);
          transition: transform 0.5s cubic-bezier(0.77, 0, 0.175, 1);
        }
        .shell.reg .seg::before { transform: translateX(100%); }
        .seg button {
          position: relative;
          border: 0;
          background: none;
          font: 600 14px "Inter", sans-serif;
          color: var(--mute);
          padding: 10px;
          cursor: pointer;
          border-radius: 11px;
          transition: color 0.2s;
        }
        .seg button[aria-selected="true"] { color: var(--ink); }
        .pane h1 {
          font: 600 22px/1.3 "Inter", sans-serif;
          letter-spacing: -0.015em;
          margin-bottom: 6px;
          text-align: center;
        }
        .sub {
          color: var(--mute);
          font-size: 14px;
          margin-bottom: 20px;
          text-align: center;
        }
        .f { position: relative; margin-bottom: 14px; }
        .f input {
          width: 100%;
          height: 56px;
          border: 1.5px solid var(--line);
          background: var(--field);
          border-radius: 14px;
          padding: 24px 16px 6px 16px;
          font: 400 14px/1.35 "Inter", sans-serif;
          color: var(--ink);
          outline: 0;
          transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
        }
        .f:has(.eye) input,
        .f.has-eye input {
          padding-right: 46px;
        }
        .f label {
          position: absolute;
          left: 16px;
          top: 18px;
          font-size: 14px;
          line-height: 1.2;
          color: var(--mute);
          pointer-events: none;
          z-index: 2;
          transition: top 0.18s, font-size 0.18s, color 0.18s;
        }
        .f input:focus + label,
        .f input:not(:placeholder-shown) + label,
        .f.has-val label {
          top: 7px;
          font-size: 11px;
          font-weight: 600;
        }
        .f input:-webkit-autofill + label {
          top: 7px;
          font-size: 11px;
          font-weight: 600;
        }
        .f input:autofill + label {
          top: 7px;
          font-size: 11px;
          font-weight: 600;
        }
        .f input:-webkit-autofill,
        .f input:-webkit-autofill:hover {
          -webkit-box-shadow: 0 0 0 1000px var(--field) inset !important;
          box-shadow: 0 0 0 1000px var(--field) inset !important;
          -webkit-text-fill-color: var(--ink) !important;
          caret-color: var(--ink);
          transition: background-color 9999s ease-in-out 0s;
        }
        .f input:-webkit-autofill:focus {
          -webkit-box-shadow: 0 0 0 1000px #fff inset, 0 0 0 4px rgba(59, 91, 219, 0.15) !important;
          box-shadow: 0 0 0 1000px #fff inset, 0 0 0 4px rgba(59, 91, 219, 0.15) !important;
          -webkit-text-fill-color: var(--ink) !important;
        }
        .f input:autofill {
          box-shadow: 0 0 0 1000px var(--field) inset !important;
          color: var(--ink) !important;
        }
        .f input:focus {
          border-color: var(--brand);
          background: #fff;
          box-shadow: 0 0 0 4px rgba(59, 91, 219, 0.15);
        }
        .f input:focus + label { color: var(--brand); }
        .f.bad input { border-color: var(--err); }
        .msg {
          font-size: 13px;
          color: var(--err);
          max-height: 0;
          opacity: 0;
          overflow: hidden;
          transition: all 0.25s;
        }
        .msg.show {
          max-height: 40px;
          opacity: 1;
          margin: 0 2px 10px;
          text-align: center;
        }
        .eye {
          position: absolute;
          right: 8px;
          top: 9px;
          width: 36px;
          height: 36px;
          border: 0;
          background: none;
          border-radius: 10px;
          cursor: pointer;
          font-size: 17px;
        }
        .eye:hover { background: var(--line); }
        .btn {
          position: relative;
          width: 100%;
          height: 54px;
          border: 0;
          border-radius: 14px;
          color: #fff;
          font: 600 14px "Inter", sans-serif;
          cursor: pointer;
          margin-top: 6px;
          background: linear-gradient(135deg, var(--brand2), var(--brand));
          box-shadow: 0 10px 22px -8px rgba(36, 58, 138, 0.7);
          transition: transform 0.15s, box-shadow 0.2s, background 0.3s;
        }
        .btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 14px 26px -8px rgba(36, 58, 138, 0.75);
        }
        .btn:active { transform: scale(0.99); }
        .btn .sp {
          display: none;
          width: 20px;
          height: 20px;
          border: 2.5px solid rgba(255, 255, 255, 0.4);
          border-top-color: #fff;
          border-radius: 50%;
          margin: auto;
          animation: sp 0.7s linear infinite;
        }
        .btn.load .t, .btn.done .t { display: none; }
        .btn.load .sp { display: block; }
        .btn.done {
          background: var(--ok);
          box-shadow: 0 10px 22px -8px rgba(18, 163, 107, 0.7);
        }
        .btn.done::after { content: "✓ Cửa kho đã mở"; }
        .demo {
          margin-top: 20px;
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          align-items: center;
          justify-content: center;
          font-size: 12.5px;
          color: var(--mute);
        }
        .demo button {
          border: 1px solid var(--line);
          background: none;
          color: var(--ink);
          font: 500 12.5px "Inter", sans-serif;
          padding: 6px 14px;
          border-radius: 99px;
          cursor: pointer;
          transition: all 0.2s;
        }
        .demo button:hover {
          border-color: var(--brand);
          color: var(--brand);
          transform: translateY(-1px);
        }
        .row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .otp-input {
          width: 100%;
          height: 56px;
          border: 1.5px solid var(--line);
          background: var(--field);
          border-radius: 14px;
          text-align: center;
          padding: 0 0 0 14px !important;
          font-family: 'Inter', sans-serif !important;
          font-size: 24px;
          font-weight: 600;
          letter-spacing: 14px;
          color: var(--brand2);
          outline: 0;
          transition: all 0.2s;
        }
        .otp-input:focus {
          border-color: var(--brand);
          background: #fff;
          box-shadow: 0 0 0 4px rgba(59, 91, 219, 0.15);
        }
        .otp-timer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 12px;
          color: var(--mute);
          margin-bottom: 12px;
          padding: 0 4px;
        }
        .otp-resend {
          background: none;
          border: none;
          color: var(--brand);
          font-weight: 600;
          cursor: pointer;
          font-size: 12px;
          padding: 0;
        }
        .otp-resend:hover:not(:disabled) {
          text-decoration: underline;
        }
        .otp-resend:disabled {
          color: var(--mute);
          cursor: not-allowed;
          opacity: 0.5;
        }
        .otp-back {
          background: none;
          border: none;
          color: var(--mute);
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 4px;
          margin-bottom: 14px;
          padding: 0;
          transition: color 0.15s;
        }
        .otp-back:hover {
          color: var(--brand);
        }
        .toast {
          position: fixed;
          left: 50%;
          bottom: 28px;
          transform: translate(-50%, 40px);
          background: var(--ink);
          color: #fff;
          padding: 12px 20px;
          border-radius: 14px;
          font-size: 14px;
          opacity: 0;
          transition: all 0.4s cubic-bezier(0.3, 1.4, 0.5, 1);
          z-index: 99;
          pointer-events: none;
        }
        .toast.on { opacity: 1; transform: translate(-50%, 0); }
        :focus-visible { outline: 3px solid var(--amber); outline-offset: 2px; }
        @media (max-width: 820px) {
          .shell { height: auto; border-radius: 24px; }
          .row { grid-template-columns: 1fr; }
          .art {
            position: relative;
            width: 100%;
            height: 200px;
            transform: none !important;
            border-radius: 0 !important;
          }
          .scene, .copy, .brand, .badge { display: none; }
          .mascot { width: 230px; left: calc(50% - 78px); top: 14px; transform: none !important; }
          .pane, .pane.login, .pane.register {
            position: relative;
            width: 100%;
            left: 0;
            height: auto;
            padding: 26px 22px 30px;
            transform: none !important;
            display: none;
            visibility: visible;
            opacity: 1;
          }
          .pane.login { display: flex; }
          .shell.reg .login { display: none; }
          .shell.reg .register { display: flex; }
        }
        @media (prefers-reduced-motion: reduce) {
          * { animation: none !important; transition-duration: 0.01ms !important; transition-delay: 0s !important; }
        }
      `}</style>

      <main className={`shell ${isReg ? 'reg' : ''}`} id="shell">
        <aside className={`art ${artOpen ? 'open' : ''} ${artBad ? 'bad' : ''} ${badgeOn ? 'badge-on' : ''}`} id="art">
          <svg className="scene" viewBox="0 0 520 640" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
            <defs>
              <pattern id="hz" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="28" height="28" fill="#ffc21a" />
                <rect width="14" height="28" fill="#2b3350" />
              </pattern>
              <pattern id="sl" width="10" height="14" patternUnits="userSpaceOnUse">
                <rect width="10" height="14" fill="#cdd6ea" />
                <rect y="11" width="10" height="3" fill="#aab6d3" />
              </pattern>
              <linearGradient id="gl" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0" stopColor="#fff6c8" />
                <stop offset="1" stopColor="#ffe9a0" />
              </linearGradient>
              <g id="rack">
                <rect x="0" y="0" width="6" height="220" fill="#8d99b8" />
                <rect x="94" y="0" width="6" height="220" fill="#8d99b8" />
                <rect x="0" y="70" width="100" height="6" fill="#8d99b8" />
                <rect x="0" y="146" width="100" height="6" fill="#8d99b8" />
                <rect x="0" y="214" width="100" height="6" fill="#8d99b8" />
                <rect x="10" y="36" width="34" height="34" rx="3" fill="#ffd98a" />
                <rect x="50" y="46" width="34" height="24" rx="3" fill="#bcd6ff" />
                <rect x="12" y="112" width="40" height="34" rx="3" fill="#ffc2a6" />
                <rect x="58" y="120" width="28" height="26" rx="3" fill="#cfeac4" />
                <rect x="10" y="176" width="30" height="38" rx="3" fill="#bcd6ff" />
                <rect x="46" y="184" width="42" height="30" rx="3" fill="#ffd98a" />
              </g>
            </defs>

            <use href="#rack" x="18" y="290" />
            <use href="#rack" x="402" y="290" />
            <rect x="150" y="272" width="220" height="250" rx="8" fill="#b9c4de" />
            <rect x="160" y="284" width="200" height="238" fill="url(#gl)" className="glow" />
            <rect x="160" y="284" width="200" height="238" fill="#7d89aa" />
            <rect x="160" y="284" width="200" height="238" fill="url(#gl)" className="glow" />
            <rect className="shutter" x="160" y="284" width="200" height="238" fill="url(#sl)" />
            <circle className="dlamp" cx="260" cy="262" r="7" />
            <rect x="0" y="520" width="520" height="120" fill="#ebe4d4" />
            <rect x="0" y="520" width="520" height="14" fill="url(#hz)" />
          </svg>

          <div className="brand">LogiSim Arena</div>

          <div className="copy c-log">
            <h2>Kho đang chờ lệnh, đội trưởng.</h2>
            <p>Đăng nhập để tiếp tục ca mô phỏng nhập, xuất và tồn kho của đội bạn.</p>
          </div>

          <div className="copy c-reg">
            <h2>Lập đội, vào kho.</h2>
            <p>Điền hồ sơ bên cạnh, Boxy sẽ đánh dấu từng mục cho bạn.</p>
            <ul className="chk">
              <li className={rules.rn ? 'ok' : ''}><i>✓</i>Họ và tên</li>
              <li className={rules.rs ? 'ok' : ''}><i>✓</i>Mã sinh viên</li>
              <li className={rules.re ? 'ok' : ''}><i>✓</i>Email hợp lệ</li>
              <li className={rules.rp ? 'ok' : ''}><i>✓</i>Mật khẩu từ 6 ký tự</li>
            </ul>
          </div>

          <svg
            className={`mascot ${mascotClasses.join(' ')}`}
            id="mascot"
            ref={mascotRef}
            viewBox="0 0 380 300"
            role="img"
            aria-label="Boxy, robot kho hàng đội mũ bảo hộ"
          >
            <g id="jolt">
              <g id="lean">
                <g id="bob">
                  <g id="parcel">
                    <rect x="282" y="238" width="62" height="46" rx="6" fill="#d9a066" />
                    <rect x="306" y="238" width="14" height="46" fill="#f1d2a5" />
                    <rect x="288" y="264" width="14" height="12" rx="2" fill="#fff" />
                    <circle className="led" cx="334" cy="248" r="4" />
                    <g className="stamp">
                      <circle cx="313" cy="260" r="17" fill="#fff" fillOpacity="0.85" stroke="#12a36b" strokeWidth="4" />
                      <path d="M304 261 l7 7 l13-15" fill="none" stroke="#12a36b" strokeWidth="4.5" strokeLinecap="round" />
                    </g>
                  </g>

                  <g className="dust" fill="#cfc6b0">
                    <circle cx="64" cy="286" r="7" />
                    <circle cx="54" cy="280" r="5" />
                  </g>

                  <g fill="#2b3350">
                    <g className="wheel">
                      <circle cx="88" cy="272" r="21" />
                      <circle cx="88" cy="272" r="8" fill="#ffc21a" />
                      <path d="M88 258v28M74 272h28" stroke="#ffc21a" strokeWidth="3" />
                    </g>
                    <g className="wheel">
                      <circle cx="172" cy="272" r="21" />
                      <circle cx="172" cy="272" r="8" fill="#ffc21a" />
                      <path d="M172 258v28M158 272h28" stroke="#ffc21a" strokeWidth="3" />
                    </g>
                  </g>

                  <rect x="58" y="236" width="144" height="22" rx="11" fill="#39425f" />
                  <defs>
                    <linearGradient id="vg" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#ffd54f" />
                      <stop offset="1" stopColor="#ffb300" />
                    </linearGradient>
                    <clipPath id="vc">
                      <path d="M64 178 Q64 150 92 150 L112 150 L130 188 L148 150 L168 150 Q196 150 196 178 V220 Q196 244 172 244 H88 Q64 244 64 220 Z" />
                    </clipPath>
                  </defs>
                  <rect x="64" y="150" width="132" height="94" rx="26" fill="#2b3350" />
                  <g clipPath="url(#vc)">
                    <rect x="60" y="148" width="140" height="98" fill="url(#vg)" />
                    <rect x="88" y="150" width="11" height="96" fill="#f4f7ff" opacity="0.95" />
                    <rect x="161" y="150" width="11" height="96" fill="#f4f7ff" opacity="0.95" />
                    <rect x="60" y="208" width="140" height="10" fill="#f4f7ff" opacity="0.95" />
                    <rect x="60" y="230" width="140" height="16" fill="#e09a00" opacity="0.4" />
                  </g>

                  <rect x="108" y="222" width="44" height="14" rx="5" fill="#26305a" />
                  <circle cx="119" cy="229" r="2.6" fill="#12e0a0" />
                  <circle cx="130" cy="229" r="2.6" fill="#ffd36a" />
                  <circle cx="141" cy="229" r="2.6" fill="#7aa2ff" />

                  <line x1="192" y1="192" x2="233" y2="210" stroke="#fdfaf3" strokeWidth="13" strokeLinecap="round" />
                  <circle cx="192" cy="192" r="11" fill="#ff8a2a" stroke="#e06f10" strokeWidth="2" />
                  <rect x="226" y="196" width="14" height="32" rx="5" fill="#39425f" />
                  <rect x="222" y="178" width="54" height="22" rx="9" fill="#39425f" />
                  <rect x="230" y="184" width="20" height="8" rx="3" fill="#8fe3c8" />
                  <rect x="270" y="182" width="10" height="14" rx="4" fill="#ff4d4d" />
                  <circle cx="233" cy="211" r="10" fill="#fff" stroke="#e4d9c2" strokeWidth="2" />
                  <line className="beam" x1="282" y1="189" x2="306" y2="244" stroke="#ff3b3b" strokeWidth="3" strokeLinecap="round" />

                  <g id="head">
                    <rect x="32" y="102" width="14" height="30" rx="7" fill="#39425f" />
                    <rect x="214" y="102" width="14" height="30" rx="7" fill="#39425f" />
                    <rect x="44" y="58" width="172" height="104" rx="38" fill="#fdfaf3" stroke="#e4d9c2" strokeWidth="2" />
                    <rect x="60" y="84" width="140" height="68" rx="28" fill="#26305a" />
                    <g className="eo">
                      <circle cx="100" cy="118" r="16" fill="#fff" />
                      <circle cx="160" cy="118" r="16" fill="#fff" />
                      <circle className="pupil" id="pl" ref={pupilLeftRef} cx="100" cy="118" r="8" fill="#26305a" />
                      <circle className="pupil" id="pr" ref={pupilRightRef} cx="160" cy="118" r="8" fill="#26305a" />
                    </g>
                    <g className="eh" fill="none" stroke="#ffd36a" strokeWidth="6" strokeLinecap="round">
                      <path d="M84 126 q16-26 32 0" />
                      <path d="M144 126 q16-26 32 0" />
                    </g>
                    <path className="mouth" d="M118 140 q12 9 24 0" fill="none" stroke="#ffd36a" strokeWidth="4" strokeLinecap="round" />
                    <path className="mouth-s" d="M118 146 q12-9 24 0" fill="none" stroke="#ffd36a" strokeWidth="4" strokeLinecap="round" />
                    <circle cx="76" cy="140" r="6" fill="#ff9aa8" opacity="0.55" />
                    <circle cx="184" cy="140" r="6" fill="#ff9aa8" opacity="0.55" />
                    <path d="M50 74 C50 14 210 14 210 74 Z" fill="#ff8a2a" />
                    <rect x="38" y="68" width="184" height="12" rx="6" fill="#ff9d47" />
                    <rect x="122" y="18" width="16" height="52" rx="7" fill="#ff9d47" />
                    <circle className="lamp" cx="130" cy="26" r="6" fill="#fff2b0" />
                  </g>

                  <g transform="translate(66 194)">
                    <g id="armL">
                      <rect x="0" y="-6.5" width="40" height="13" rx="6.5" fill="#fdfaf3" />
                      <g id="armB">
                        <g id="board">
                          <rect x="-21" y="-4" width="42" height="40" rx="6" fill="#fff" stroke="#cfd6e6" strokeWidth="2" />
                          <rect x="-9" y="-9" width="18" height="9" rx="3" fill="#ff8a2a" />
                          <rect x="-14" y="8" width="28" height="3" fill="#b9c0d8" />
                          <rect x="-14" y="17" width="28" height="3" fill="#b9c0d8" />
                          <rect x="-14" y="26" width="16" height="3" fill="#b9c0d8" />
                          <circle cx="10" cy="27.5" r="3.5" fill="#12a36b" />
                        </g>
                        <circle r="10" fill="#fff" stroke="#e4d9c2" strokeWidth="2" />
                      </g>
                    </g>
                    <circle r="11" fill="#ff8a2a" stroke="#e06f10" strokeWidth="2" />
                  </g>

                  <g className="alert">
                    <circle cx="226" cy="40" r="17" fill="#e5484d" />
                    <rect x="224" y="29" width="4" height="12" rx="2" fill="#fff" />
                    <circle cx="226" cy="47" r="2.6" fill="#fff" />
                  </g>

                  <g className="confetti">
                    <circle cx="130" cy="30" r="5" fill="#ffc21a" style={{ '--x': '-90px', '--y': '-30px' } as any} />
                    <circle cx="130" cy="30" r="5" fill="#3b5bdb" style={{ '--x': '-40px', '--y': '-70px' } as any} />
                    <circle cx="130" cy="30" r="5" fill="#12a36b" style={{ '--x': '30px', '--y': '-76px' } as any} />
                    <circle cx="130" cy="30" r="5" fill="#ff8a2a" style={{ '--x': '90px', '--y': '-40px' } as any} />
                    <circle cx="130" cy="30" r="5" fill="#e5484d" style={{ '--x': '120px', '--y': '-6px' } as any} />
                  </g>
                </g>
              </g>
            </g>
          </svg>

          <div className="badge">
            <span>Thẻ ra vào kho</span>
            <b id="bn">{badgeName || 'Tên của bạn'}</b>
            <s />
          </div>
        </aside>

        <section className="pane login">
          <div className="seg" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={!isReg}
              id="tLog"
              onClick={() => setMode(false)}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isReg}
              id="tReg"
              onClick={() => setMode(true)}
            >
              Đăng ký
            </button>
          </div>

          <h1>Chào mừng trở lại</h1>
          <p className="sub">Đăng nhập bằng email hoặc mã sinh viên.</p>

          <form id="fLogin" onSubmit={handleLoginSubmit} noValidate>
            <div className={`f ${loginUser ? 'has-val' : ''} ${loginMsg && !loginUser ? 'bad' : ''}`}>
              <input
                ref={loginUserInputRef}
                id="lu"
                placeholder=" "
                autoComplete="username"
                value={loginUser}
                onChange={(e) => {
                  setLoginUser(e.target.value);
                  setLoginMsg('');
                  addMascotClass('nod', 140);
                  addMascotClass('blip', 180);
                }}
                onFocus={(e) => {
                  removeMascotClass('shy');
                  const r = e.target.getBoundingClientRect();
                  lookAt(r.left + 40, r.top);
                }}
              />
              <label htmlFor="lu">Email hoặc mã sinh viên</label>
            </div>

            <div className={`f has-eye ${loginPass ? 'has-val' : ''} ${loginMsg && !loginPass ? 'bad' : ''}`}>
              <input
                ref={loginPassInputRef}
                id="lp"
                type={showLoginPass ? 'text' : 'password'}
                placeholder=" "
                autoComplete="current-password"
                value={loginPass}
                onChange={(e) => {
                  setLoginPass(e.target.value);
                  setLoginMsg('');
                }}
                onFocus={() => {
                  if (!showLoginPass) addMascotClass('shy');
                }}
                onBlur={() => removeMascotClass('shy')}
              />
              <label htmlFor="lp">Mật khẩu</label>
              <button
                type="button"
                className="eye"
                aria-label={showLoginPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                onClick={() => {
                  const next = !showLoginPass;
                  setShowLoginPass(next);
                  if (next) removeMascotClass('shy');
                  else addMascotClass('shy');
                }}
              >
                {showLoginPass ? '🙈' : '👁'}
              </button>
            </div>

            <div className={`msg ${loginMsg ? 'show' : ''}`} role="alert">
              {loginMsg}
            </div>

            <button className={`btn ${busy ? 'load' : ''}`} type="submit">
              <span className="t">Đăng nhập</span>
              <span className="sp" />
            </button>
          </form>
        </section>

        <section className="pane register">
          <div className="seg" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={!isReg}
              id="tLog2"
              onClick={() => setMode(false)}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isReg}
              id="tReg2"
              onClick={() => setMode(true)}
            >
              Đăng ký
            </button>
          </div>

          {otpStep ? (
            <>
              <button
                type="button"
                className="otp-back"
                onClick={() => {
                  setOtpStep(false);
                  setOtpError('');
                }}
              >
                ← Quay lại sửa thông tin
              </button>

              <h1>Xác thực mã OTP</h1>
              <p className="sub">
                Nhập mã 6 chữ số đã gửi về email <strong>{regEmail}</strong>
              </p>

              <form id="fOtp" onSubmit={handleVerifyOtp} noValidate>
                <div className={`f ${otpError ? 'bad' : ''}`}>
                  <input
                    id="ro"
                    type="text"
                    maxLength={6}
                    placeholder="· · · · · ·"
                    autoComplete="one-time-code"
                    value={otpCode}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                      setOtpCode(val);
                      setOtpError('');
                      addMascotClass('nod', 120);
                      addMascotClass('blip', 140);
                    }}
                    className="otp-input"
                    autoFocus
                  />
                </div>

                <div className="otp-timer">
                  <span>
                    ⏱️ Hết hạn sau:{' '}
                    <strong>
                      {Math.floor(otpTimer / 60)}:{('0' + (otpTimer % 60)).slice(-2)}
                    </strong>
                  </span>
                  <button
                    type="button"
                    className="otp-resend"
                    onClick={handleResendOtp}
                    disabled={otpTimer > 240}
                  >
                    Gửi lại mã OTP
                  </button>
                </div>

                <div className={`msg ${otpError ? 'show' : ''}`} role="alert">
                  {otpError}
                </div>

                <button className={`btn ${busy ? 'load' : ''}`} type="submit">
                  <span className="t">Xác minh & Hoàn tất</span>
                  <span className="sp" />
                </button>
              </form>
            </>
          ) : (
            <>
              <h1>Tạo tài khoản sinh viên</h1>
              <p className="sub">Mất chưa đến một phút.</p>

              <form id="fReg" onSubmit={handleRegisterSubmit} noValidate>
                <div className="row">
                  <div className={`f ${regMsg && !rules.rn ? 'bad' : ''}`}>
                    <input
                      id="rn"
                      placeholder=" "
                      autoComplete="name"
                      value={regName}
                      onChange={(e) => {
                        setRegName(e.target.value);
                        setRegMsg('');
                        addMascotClass('nod', 140);
                        addMascotClass('blip', 180);
                      }}
                      onFocus={(e) => {
                        removeMascotClass('shy');
                        const r = e.target.getBoundingClientRect();
                        lookAt(r.left + 40, r.top);
                      }}
                    />
                    <label htmlFor="rn">Họ và tên</label>
                  </div>

                  <div className={`f ${regMsg && !rules.rs ? 'bad' : ''}`}>
                    <input
                      id="rs"
                      placeholder=" "
                      value={regStudentCode}
                      onChange={(e) => {
                        setRegStudentCode(e.target.value);
                        setRegMsg('');
                        addMascotClass('nod', 140);
                        addMascotClass('blip', 180);
                      }}
                      onFocus={(e) => {
                        removeMascotClass('shy');
                        const r = e.target.getBoundingClientRect();
                        lookAt(r.left + 40, r.top);
                      }}
                    />
                    <label htmlFor="rs">Mã sinh viên</label>
                  </div>
                </div>

                <div className={`f ${regMsg && !rules.re ? 'bad' : ''}`}>
                  <input
                    id="re"
                    type="email"
                    placeholder=" "
                    autoComplete="email"
                    value={regEmail}
                    onChange={(e) => {
                      setRegEmail(e.target.value);
                      setRegMsg('');
                      addMascotClass('nod', 140);
                      addMascotClass('blip', 180);
                    }}
                    onFocus={(e) => {
                      removeMascotClass('shy');
                      const r = e.target.getBoundingClientRect();
                      lookAt(r.left + 40, r.top);
                    }}
                  />
                  <label htmlFor="re">Email</label>
                </div>

                <div className={`f has-eye ${regMsg && !rules.rp ? 'bad' : ''}`}>
                  <input
                    id="rp"
                    type={showRegPass ? 'text' : 'password'}
                    placeholder=" "
                    autoComplete="new-password"
                    value={regPass}
                    onChange={(e) => {
                      setRegPass(e.target.value);
                      setRegMsg('');
                    }}
                    onFocus={() => {
                      if (!showRegPass) addMascotClass('shy');
                    }}
                    onBlur={() => removeMascotClass('shy')}
                  />
                  <label htmlFor="rp">Mật khẩu</label>
                  <button
                    type="button"
                    className="eye"
                    aria-label={showRegPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    onClick={() => {
                      const next = !showRegPass;
                      setShowRegPass(next);
                      if (next) removeMascotClass('shy');
                      else addMascotClass('shy');
                    }}
                  >
                    {showRegPass ? '🙈' : '👁'}
                  </button>
                </div>

                <div className={`msg ${regMsg ? 'show' : ''}`} role="alert">
                  {regMsg}
                </div>

                <button className={`btn ${busy ? 'load' : ''}`} type="submit">
                  <span className="t">Tạo tài khoản</span>
                  <span className="sp" />
                </button>
              </form>
            </>
          )}
        </section>
      </main>

      <div className={`toast ${isToastOn ? 'on' : ''}`} id="toast" role="status">
        {toastText}
      </div>
    </div>
  );
};
