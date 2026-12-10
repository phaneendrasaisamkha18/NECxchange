/**
 * @file Shared public page layout wrapper with skip link, offline banner, header banner, and main focus landmark.
 * @description Ensures Welcome, Login, SignUp, and ForgotPasskey share consistent accessibility landmarks and document titles.
 * @module @necxchange/frontend/ui/components/PublicShell
 */

import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from './BrandLogo.jsx';
import { OfflineBanner } from './OfflineBanner.jsx';

/**
 * Renders the top header bar and main landmark for unauthenticated public routes.
 * @param {object} props - Document title, optional brand subtitle, header right actions, and main body.
 * @returns {JSX.Element} Accessible public route shell.
 */
export function PublicShell(props) {
  const { title, brandSubtitle, headerRight, maxWidth = 'max-w-5xl', children } = props;

  useEffect(() => {
    const base = 'NECxchange — NEC Campus Academic Gear Exchange';
    document.title = title ? `${title} — NECxchange` : base;
  }, [title]);

  return (
    <div className="relative z-10 flex min-h-screen flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-navy focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <header role="banner" className="border-b border-hairline bg-white">
        <OfflineBanner />
        <div
          className={`mx-auto flex min-h-16 ${maxWidth} flex-wrap items-center justify-between gap-2.5 px-4 py-2`}
        >
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-2.5 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-fill"
          >
            <BrandLogo subtitle={brandSubtitle} />
          </Link>
          {headerRight}
        </div>
      </header>

      <main
        id="main-content"
        role="main"
        tabIndex={-1}
        className={`mx-auto flex w-full ${maxWidth} flex-1 flex-col px-4 py-6 focus:outline-none`}
      >
        {children}
      </main>
    </div>
  );
}
