import { useState } from 'react';
import './LoginScreen.css';

const API_URL = import.meta.env.PROD ? '' : (import.meta.env.VITE_API_URL || 'http://localhost:8080');

interface LoginScreenProps {
    onLogin: (password: string) => void;
}

function LoginScreen({ onLogin }: LoginScreenProps) {
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);

        const trimmedPassword = password.trim();
        console.log('[Login] Password length:', trimmedPassword.length);

        try {
            const response = await fetch(`${API_URL}/api/auth`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ password: trimmedPassword }),
            });

            if (response.ok) {
                onLogin(trimmedPassword);
            } else {
                // 显示更详细的错误信息帮助调试
                setError(`密码错误 (输入长度: ${trimmedPassword.length}, 期望: 11)`);
            }
        } catch (err) {
            setError('Connection error. Please make sure the server is running.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="login-screen">
            <div className="login-card">
                <div className="login-header">
                    <div className="logo-icon">🎤</div>
                    <h1>Team 1on1 Recorder</h1>
                    <p>Secure Your Meeting Notes</p>
                </div>

                <form onSubmit={handleSubmit} className="login-form">
                    <div className="input-group">
                        <label htmlFor="password">Enter Password</label>
                        <input
                            type="password"
                            id="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            disabled={isLoading}
                            autoFocus
                            autoCapitalize="none"
                        />
                    </div>

                    {error && <div className="error-message">{error}</div>}

                    <button type="submit" disabled={isLoading || !password}>
                        {isLoading ? 'Authenticating...' : 'Unlock'}
                    </button>
                </form>

                <div className="login-footer">
                    <p>🔒 Your data is encrypted and secure</p>
                    <p style={{ fontSize: '0.8rem', color: '#888', marginTop: '10px' }}>v2.0 (Fix Cache)</p>
                </div>
            </div>
        </div>
    );
}

export default LoginScreen;
