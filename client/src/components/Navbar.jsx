import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="navbar-brand">Claims Management Platform</div>
      <div className="navbar-user">
        <span className="navbar-meta">{user.name} · {user.role}</span>
        <button className="button button-secondary" type="button" onClick={handleLogout}>
          Log out
        </button>
      </div>
    </header>
  );
}