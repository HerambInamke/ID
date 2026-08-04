import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const demoAccounts = {
  patient: ['patient1@example.com', 'Patient123!'],
  insurer: ['insurer@example.com', 'Insurer123!'],
};

export default function Login() {
  const [role, setRole] = useState('patient');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const loginDemo = async (selectedRole) => {
    const [demoEmail, demoPassword] = demoAccounts[selectedRole];
    setRole(selectedRole);
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError('');

    try {
      const user = await login(demoEmail, demoPassword);
      navigate(user.role === 'patient' ? '/patient' : '/insurer');
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || 'Unable to sign in. Ensure the backend is running.');
    }
  };

  const submit = async (event) => {
    event.preventDefault();

    try {
      setError('');
      const user = await login(email, password);

      if (user.role !== role) {
        setError(`This account is an ${user.role} account. Select the correct tab.`);
        return;
      }

      navigate(user.role === 'patient' ? '/patient' : '/insurer');
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || 'Unable to sign in. Ensure the backend is running.');
    }
  };

  return (
    <main className="login-page">
      <section className="login-card">
        <p className="page-eyebrow">Secure reimbursement portal</p>
        <h1 className="page-title login-title">Claims Management</h1>
        <p className="page-subtitle">Submit or review reimbursement claims.</p>

        <div className="tabs">
          <button type="button" className={role === 'patient' ? 'active' : ''} onClick={() => setRole('patient')}>
            Patient
          </button>
          <button type="button" className={role === 'insurer' ? 'active' : ''} onClick={() => setRole('insurer')}>
            Insurer
          </button>
        </div>

        <form onSubmit={submit}>
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          {error && <p className="error">{error}</p>}

          <button className="button button-primary full-width" type="submit">
            Sign in
          </button>
        </form>

        <div className="demo">
          <p className="demo-title">Demo account quick login</p>
          <div className="demo-actions">
            <button className="demo-button" type="button" onClick={() => loginDemo('patient')}>
              Log in as Patient (Demo)
            </button>
            <button className="demo-button" type="button" onClick={() => loginDemo('insurer')}>
              Log in as Insurer (Demo)
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}