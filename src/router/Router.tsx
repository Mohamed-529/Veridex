import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export type AppRoute =
  | '/'
  | '/onboarding'
  | '/dashboard'
  | '/contracts'
  | '/marketplace'
  | '/intelligence'
  | '/ledger'
  | '/timeline'
  | '/reviews'
  | '/trust'
  | '/disputes'
  | '/settings'
  | '/profile'
  | '/developers'
  | '/docs'
  | '/jury-sandbox';

export const VALID_APP_ROUTES: ReadonlySet<string> = new Set<string>([
  '/',
  '/onboarding',
  '/dashboard',
  '/contracts',
  '/marketplace',
  '/intelligence',
  '/ledger',
  '/timeline',
  '/reviews',
  '/trust',
  '/disputes',
  '/settings',
  '/profile',
  '/developers',
  '/docs',
  '/jury-sandbox',
]);

function normalizePath(raw: string): string {
  const cleaned = (raw || '/').split('?')[0].trim();
  if (!cleaned || cleaned === '#' || cleaned === '#/') return '/';
  const withoutHash = cleaned.startsWith('#') ? cleaned.slice(1) : cleaned;
  const withSlash = withoutHash.startsWith('/') ? withoutHash : `/${withoutHash}`;
  return withSlash.length > 1 && withSlash.endsWith('/') ? withSlash.slice(0, -1) : withSlash;
}

function readCurrentRoute(): string {
  if (typeof window === 'undefined') return '/';
  if (window.location.hash && window.location.hash.length > 1) {
    return normalizePath(window.location.hash);
  }
  if (window.location.pathname && window.location.pathname !== '/') {
    return normalizePath(window.location.pathname);
  }
  return '/';
}

interface RouterContextType {
  currentPath: string;
  navigate: (to: string) => void;
}

const RouterContext = createContext<RouterContextType>({
  currentPath: '/',
  navigate: () => {},
});

export function useRouter(): RouterContextType {
  return useContext(RouterContext);
}

export function useNavigate(): (to: string) => void {
  const { navigate } = useRouter();
  return navigate;
}

export function usePathname(): string {
  const { currentPath } = useRouter();
  return currentPath;
}

interface RouterProviderProps {
  children: React.ReactNode;
}

export function RouterProvider({ children }: RouterProviderProps) {
  const [currentPath, setCurrentPath] = useState<string>(() => readCurrentRoute());

  // Normalize any non-root pathname into hash form on static hosts so F5 Refresh never 404s
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.pathname !== '/' && !window.location.hash) {
      const target = normalizePath(window.location.pathname);
      window.history.replaceState({}, '', `/#${target}`);
      setCurrentPath(target);
    }
  }, []);

  const navigate = useCallback((to: string) => {
    if (typeof window === 'undefined') return;
    const target = normalizePath(to);
    const nextHash = target === '/' ? '#/' : `#${target}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    setCurrentPath(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const syncRoute = () => {
      setCurrentPath(readCurrentRoute());
    };
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  return (
    <RouterContext.Provider value={{ currentPath, navigate }}>
      {children}
    </RouterContext.Provider>
  );
}

interface LinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  to: string;
  children: React.ReactNode;
  className?: string;
  activeClassName?: string;
}

export function Link({ to, children, className = '', activeClassName = '', ...props }: LinkProps) {
  const { currentPath, navigate } = useRouter();
  const normalizedTo = normalizePath(to);
  const isActive = currentPath === normalizedTo;

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    navigate(normalizedTo);
  };

  const combinedClass = `${className} ${isActive ? activeClassName : ''}`.trim();

  return (
    <a href={`#${normalizedTo}`} onClick={handleClick} className={combinedClass} {...props}>
      {children}
    </a>
  );
}
