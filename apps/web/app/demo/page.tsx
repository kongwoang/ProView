import { notFound } from 'next/navigation';
import Link from 'next/link';
import { DemoPicker } from '@/components/demo';
import { ProViewBrand } from '@/components/proview-brand';
import { WorkspaceFooter } from '@/components/workspace-footer';
import { demoEnabled } from '@/lib/demo';

export const metadata = { title: 'Classroom demo' };
export default function DemoPage() {
  if (!demoEnabled) notFound();
  return (
    <div className="login-page">
      <header className="site-header">
        <div className="topbar">
          <Link className="brand" href="/" aria-label="ProView home">
            <ProViewBrand />
          </Link>
          <Link className="header-login" href="/login">
            Login
          </Link>
        </div>
      </header>
      <main id="main-content" className="demo-page">
        <DemoPicker full />
      </main>
      <WorkspaceFooter />
    </div>
  );
}
