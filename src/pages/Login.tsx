import { useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

export const Login = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const { login } = useContext(AuthContext);
    const navigate = useNavigate();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const res = await fetch('http://localhost:5000/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password }),
            });
            const data = await res.json();
            if (res.ok) {
                setEmail('');
                setPassword('');
                login(data);
                if (data.role === 'admin') navigate('/admin');
                else if (data.role === 'driver') navigate('/driver');
                else navigate('/customer');
            } else {
                alert(data.message);
            }
        } catch (err) {
            console.error(err);
            alert('Login failed');
        }
    };

    return (
        <div className="flex justify-center items-center h-[80vh]">
            <div className="bg-slate-900 p-8 rounded-xl shadow-lg w-96 text-white border border-slate-800">
                <h2 className="text-2xl font-bold mb-6 text-center text-indigo-400">Login</h2>
                <form onSubmit={handleSubmit} className="flex flex-col gap-4" autoComplete="off">
                    <input
                        type="email"
                        placeholder="Email"
                        className="p-3 rounded bg-slate-800 border-none outline-none focus:ring-2 focus:ring-indigo-500"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="off"
                        required
                    />
                    <input
                        type="password"
                        placeholder="Password"
                        className="p-3 rounded bg-slate-800 border-none outline-none focus:ring-2 focus:ring-indigo-500"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="off"
                        required
                    />
                    <button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded transition-colors">
                        Login
                    </button>
                </form>
                <p className="mt-4 text-center text-slate-400">
                    Don't have an account? <span onClick={() => navigate('/register')} className="text-indigo-400 cursor-pointer hover:underline">Register</span>
                </p>
            </div>
        </div>
    );
};
