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
      <strong>Claims Management Platform</strong>
      <div className="nav-user">
        <span>{user.name} · {user.role}</span>
        <button className="button button-secondary" type="button" onClick={handleLogout}>Log out</button>
      </div>
    </header>
  );
}