"use client";

import React, { useEffect, useSyncExternalStore } from 'react';
import { Sidebar } from './Sidebar';
import { useAuthStore } from '@/store/useAuthStore';
import { useRouter, usePathname } from 'next/navigation';

const subscribeNoop = () => () => {};

export const DashboardLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const router = useRouter();
  const pathname = usePathname();

  // Allow access to 'plans' without authentication
  const isPublicRoute = pathname === '/plans';

  // false during server render and hydration, true once running in the browser
  const isMounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );

  useEffect(() => {
    if (isMounted && !isAuthenticated && !isPublicRoute) {
      router.replace('/login');
    }
  }, [isAuthenticated, isPublicRoute, router, isMounted]);

  if (!isMounted) {
    return null;
  }

  if (!isAuthenticated && !isPublicRoute) {
    return null;
  }

  return (
    <div className="flex min-h-screen bg-dark">
      <Sidebar />
      <main className="flex-1 ml-64 p-8">
        <div className="max-w-6xl mx-auto animate-fade-in">
          {children}
        </div>
      </main>
    </div>
  );
};
