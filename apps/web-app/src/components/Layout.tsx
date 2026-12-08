import { Outlet } from 'react-router-dom';
import PortalShell from './PortalShell';

export default function Layout() {
  return (
    <PortalShell>
      <div className="w-full">
        <Outlet />
      </div>
    </PortalShell>
  );
}
