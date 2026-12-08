import { Container, Dropdown } from 'react-bootstrap';
import { Droplet, LogOut, Moon, ShieldCheck, Sun } from 'lucide-react';
import { Avatar } from './ui';

const ROLES = {
  cliente: { nombre: 'Cliente', subtitulo: 'Estudio de tatuaje con IA' },
  tatuador: { nombre: 'Tatuador', subtitulo: 'Espacio del tatuador' },
  admin: { nombre: 'Administrador', subtitulo: 'Administración del estudio' },
};

// Barra superior. En pantallas grandes muestra la navegación como control segmentado;
// en celular y tablet la navegación vive en la barra de pestañas inferior (TabBar).
export default function AppNavbar({
  user,
  tabs,
  activeTab,
  onNavigate,
  onHome,
  onLogout,
  onSeguridad,
  colorMode,
  onToggleColorMode,
}) {
  const rol = ROLES[user?.rol] || ROLES.cliente;

  return (
    <header className="app-navbar">
      <Container className="h-100 d-flex align-items-center justify-content-between gap-3">
        <button type="button" className="brand" onClick={onHome} aria-label="InkBrain, ir al inicio">
          <span className="brand-mark"><Droplet size={18} strokeWidth={2.5} /></span>
          <span className="text-start">
            <span className="brand-name d-block">InkBrain</span>
            <span className="brand-sub d-none d-sm-block">{rol.subtitulo}</span>
          </span>
        </button>

        {tabs.length > 1 && (
          <nav aria-label="Secciones" className="d-none d-lg-block">
            <div className="nav-segmented">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`seg-btn ${activeTab === tab.id ? 'active' : ''}`}
                  aria-current={activeTab === tab.id ? 'page' : undefined}
                  onClick={() => onNavigate(tab.id)}
                >
                  {tab.label}
                  {tab.count != null && <span className="count-pill">{tab.count}</span>}
                </button>
              ))}
            </div>
          </nav>
        )}

        <div className="d-flex align-items-center gap-1 gap-sm-2">
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleColorMode}
            aria-label={colorMode === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            title={colorMode === 'dark' ? 'Modo claro' : 'Modo oscuro'}
          >
            {colorMode === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
          </button>

          {user && (
            <Dropdown align="end">
              <Dropdown.Toggle as="button" type="button" className="account-toggle" aria-label={`Cuenta de ${user.nombre}`}>
                <Avatar nombre={user.nombre} size={32} />
                <span className="d-none d-sm-inline">{user.nombre}</span>
              </Dropdown.Toggle>
              <Dropdown.Menu className="shadow">
                <Dropdown.Header>
                  <div className="t-headline text-body">{user.nombre}</div>
                  <div className="t-footnote">{rol.nombre}{user.email ? ` · ${user.email}` : ''}</div>
                </Dropdown.Header>
                <Dropdown.Divider />
                {onSeguridad && (
                  <Dropdown.Item as="button" onClick={onSeguridad} className="d-flex align-items-center gap-2">
                    <ShieldCheck size={18} /> Verificación en dos pasos
                  </Dropdown.Item>
                )}
                <Dropdown.Item as="button" onClick={onLogout} className="d-flex align-items-center gap-2 text-danger-emphasis">
                  <LogOut size={18} /> Cerrar sesión
                </Dropdown.Item>
              </Dropdown.Menu>
            </Dropdown>
          )}
        </div>
      </Container>
    </header>
  );
}

export function TabBar({ tabs, activeTab, onNavigate }) {
  return (
    <nav className="tab-bar d-lg-none" aria-label="Secciones">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const activo = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            className={`tab-item ${activo ? 'active' : ''}`}
            aria-current={activo ? 'page' : undefined}
            onClick={() => onNavigate(tab.id)}
          >
            <Icon size={24} strokeWidth={activo ? 2.25 : 1.75} aria-hidden="true" />
            <span>{tab.shortLabel || tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
