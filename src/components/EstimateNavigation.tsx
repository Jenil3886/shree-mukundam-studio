import { NavLink } from 'react-router-dom';

export function EstimateNavigation() {
  const className = ({ isActive }: { isActive: boolean }) =>
    'btn' + (isActive ? ' primary' : '');

  return (
    <nav className="estimate-view-navigation" aria-label="Estimate views">
      <NavLink end to="/estimates" className={className}>
        Client Estimates
      </NavLink>
      <NavLink end to="/estimates/packages" className={className}>
        Packages
      </NavLink>
    </nav>
  );
}
