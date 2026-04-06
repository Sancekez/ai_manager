import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { logout } from '../../api/auth.api';
import styles from './Sidebar.module.css';

const navItems = [
  { to: '/', label: 'Dashboard', icon: '\u25A6' },
  { to: '/clients', label: 'Clients', icon: '\u25CB' },
  { to: '/settings', label: 'Settings', icon: '\u2699' },
];

export function Sidebar() {
  const [open, setOpen] = useState(false);
  const { user, clearAuth } = useAuthStore();
  const navigate = useNavigate();

  async function handleLogout() {
    try {
      await logout();
    } catch {
      // ignore
    }
    clearAuth();
    navigate('/login');
  }

  return (
    <>
      <button
        className={styles.hamburger}
        onClick={() => setOpen(true)}
        type="button"
        aria-label="Menu"
      >
        &#9776;
      </button>

      {open && (
        <div className={styles.overlay} onClick={() => setOpen(false)} />
      )}

      <aside
        className={`${styles.sidebar} ${open ? styles.sidebarOpen : ''}`}
      >
        <div className={styles.logo}>InstaBot</div>

        <nav className={styles.nav}>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `${styles.navItem} ${isActive ? styles.navItemActive : ''}`
              }
              onClick={() => setOpen(false)}
            >
              <span className={styles.navIcon}>{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className={styles.footer}>
          <div className={styles.userName}>
            {user?.name ?? user?.email ?? ''}
          </div>
          <button
            type="button"
            className={styles.logoutBtn}
            onClick={handleLogout}
          >
            Выйти
          </button>
        </div>
      </aside>
    </>
  );
}
