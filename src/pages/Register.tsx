import { useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

export const Register = () => {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [role, setRole] = useState('user');
    const { login } = useContext(AuthContext);
    const navigate = useNavigate();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const res = await fetch('http://localhost:5000/api/auth/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, password, role }),
            });
            const data = await res.json();
            if (res.ok) {
                setName('');
                setEmail('');
                setPassword('');
                setRole('user');
                login(data);
                if (data.role === 'admin') navigate('/admin');
                else if (data.role === 'driver') navigate('/driver');
                else navigate('/customer');
            } else {
                alert(data.message);
            }
        } catch (err) {
            console.error(err);
            alert('Registration failed');
        }
    };

    return (
        <div className="flex justify-center items-center h-[80vh]">
            <div className="bg-slate-900 p-8 rounded-xl shadow-lg w-96 text-white border border-slate-800">
                <h2 className="text-2xl font-bold mb-6 text-center text-indigo-400">Register</h2>
                <form onSubmit={handleSubmit} className="flex flex-col gap-4" autoComplete="off">
                    <input
                        type="text"
                        placeholder="Name"
                        className="p-3 rounded bg-slate-800 border-none outline-none focus:ring-2 focus:ring-indigo-500"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        autoComplete="off"
                        required
                    />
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
                    <select
                        className="p-3 rounded bg-slate-800 border-none outline-none focus:ring-2 focus:ring-indigo-500 text-white"
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                    >
                        <option value="user">User</option>
                        <option value="admin">Admin</option>
                        <option value="driver">Driver</option>
                    </select>
                    <button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded transition-colors">
                        Register
                    </button>
                </form>
                <p className="mt-4 text-center text-slate-400">
                    Already have an account? <span onClick={() => navigate('/login')} className="text-indigo-400 cursor-pointer hover:underline">Login</span>
                </p>
            </div>
        </div>
    );
};
