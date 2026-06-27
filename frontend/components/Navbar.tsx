'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { clearAuthToken, getAuthToken, getAuthUserName } from '../lib/auth';

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [userName, setUserName] = useState<string | null>(null);

  useEffect(() => {
    const token = getAuthToken();
    const name = getAuthUserName();
    setUserName(token ? name || 'Account' : null);
  }, [pathname]);

  if (pathname === '/login') {
    return null;
  }

  function handleLogout() {
    clearAuthToken();
    router.push('/login');
  }

  return (
    <nav className="border-b border-white/10 bg-slate-950/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="text-lg font-semibold tracking-tight text-white">
          Linkr
        </Link>

        <div className="flex items-center gap-3">
          {userName ? (
            <>
              <span className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-sm text-cyan-200">
                {userName}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-full border border-white/10 px-3 py-1 text-sm text-slate-300 transition hover:border-rose-400/40 hover:text-rose-300"
              >
                Logout
              </button>
            </>
          ) : (
            <Link href="/login" className="text-sm font-medium text-cyan-300 transition hover:text-cyan-200">
              Sign in
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}
