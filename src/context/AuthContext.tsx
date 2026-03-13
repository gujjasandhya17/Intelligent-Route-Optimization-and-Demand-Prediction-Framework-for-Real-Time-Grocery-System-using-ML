/* eslint-disable react-refresh/only-export-components */
import type { ReactNode } from 'react';
import { createContext, useState } from 'react';

type User = {
    _id: string;
    name: string;
    email: string;
    role: string;
    token: string;
};

interface AuthContextType {
    user: User | null;
    login: (userData: User) => void;
    logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType>({
    user: null,
    login: () => { },
    logout: async () => { },
});

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [user, setUser] = useState<User | null>(() => {
        const storedUser = localStorage.getItem('userInfo');
        return storedUser ? JSON.parse(storedUser) : null;
    });

    const login = (userData: User) => {
        setUser(userData);
        localStorage.setItem('userInfo', JSON.stringify(userData));
    };

    const logout = async () => {
        try {
            const current = user || (localStorage.getItem('userInfo') ? JSON.parse(localStorage.getItem('userInfo') as string) : null);
            if (current?.token) {
                await fetch('http://localhost:5000/api/auth/logout', {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${current.token}`,
                    },
                });
            }
        } catch (error) {
            console.error(error);
        }

        setUser(null);
        localStorage.removeItem('userInfo');
    };

    return (
        <AuthContext.Provider value={{ user, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
};
