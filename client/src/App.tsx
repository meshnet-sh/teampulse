import { useState, useEffect } from 'react';
import './App.css';
import LoginScreen from './components/LoginScreen';
import Dashboard from './components/Dashboard';

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');

  useEffect(() => {
    // Check if already authenticated in sessionStorage
    const savedAuth = sessionStorage.getItem('authenticated');
    const savedPassword = sessionStorage.getItem('password');
    if (savedAuth === 'true' && savedPassword) {
      setIsAuthenticated(true);
      setPassword(savedPassword);
    }
  }, []);

  const handleLogin = (pwd: string) => {
    setPassword(pwd);
    setIsAuthenticated(true);
    sessionStorage.setItem('authenticated', 'true');
    sessionStorage.setItem('password', pwd);
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setPassword('');
    sessionStorage.removeItem('authenticated');
    sessionStorage.removeItem('password');
  };

  return (
    <div className="app">
      {!isAuthenticated ? (
        <LoginScreen onLogin={handleLogin} />
      ) : (
        <Dashboard password={password} onLogout={handleLogout} />
      )}
    </div>
  );
}

export default App;
