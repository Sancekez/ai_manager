import { useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getClients } from '../../api/clients.api';
import { useClientStore } from '../../store/clientStore';
import styles from './Header.module.css';

const routeNames: Record<string, string> = {
  '/': 'Dashboard',
  '/clients': 'Clients',
  '/settings': 'Settings',
};

function getBreadcrumb(pathname: string): string[] {
  if (routeNames[pathname]) return [routeNames[pathname]];
  if (pathname.startsWith('/clients/') && pathname.includes('/conversations')) {
    return ['Clients', 'Messages'];
  }
  if (pathname.startsWith('/clients/')) return ['Clients', 'Detail'];
  return ['Dashboard'];
}

export function Header() {
  const location = useLocation();
  const parts = getBreadcrumb(location.pathname);

  const { selectedClientId, setSelectedClientId } = useClientStore();

  const { data: clients } = useQuery({
    queryKey: ['clients'],
    queryFn: getClients,
  });

  return (
    <header className={styles.header}>
      <div className={styles.breadcrumb}>
        {parts.map((part, idx) => (
          <span key={part}>
            {idx > 0 && <span className={styles.breadcrumbSeparator}>/</span>}
            <span
              className={idx === parts.length - 1 ? styles.breadcrumbCurrent : ''}
            >
              {part}
            </span>
          </span>
        ))}
      </div>

      {clients && clients.length > 0 && (
        <select
          className={styles.clientSelect}
          value={selectedClientId ?? ''}
          onChange={(e) => setSelectedClientId(e.target.value || null)}
        >
          <option value="">Выберите клиента</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              @{c.igUsername} - {c.shopName}
            </option>
          ))}
        </select>
      )}
    </header>
  );
}
