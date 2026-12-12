import type { ReactNode } from 'react';
import { APP_NAME } from '../../config';
import { Notice, useOnline } from '../../components/ui';

export function AuthLayout({ title, lead, children, footer }: { title: string; lead?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  const online = useOnline();
  return (
    <main className="auth">
      <div className="brand">
        <img src="/icons/icon-192.png" alt="" />
        <h1>{APP_NAME}</h1>
        <p>For survey crews</p>
      </div>
      <h2>{title}</h2>
      {lead && <p className="lead">{lead}</p>}
      {!online && (
        <Notice kind="warn">
          You’re offline. Signing in needs a connection. Once you’re signed in, the app opens and saves reports without signal.
        </Notice>
      )}
      {children}
      {footer && <div className="links">{footer}</div>}
    </main>
  );
}
