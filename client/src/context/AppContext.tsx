import type { AxiosInstance } from "axios";
import axios from "axios";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

interface User {
    id: string;
    name: string;
    email: string;
    plan: string;
    analysisCount?: number;
    dailyLimit?: number | null;
    subscription?: {
        status: "none" | "active" | "canceled";
        cardBrand: string | null;
        cardLast4: string | null;
        startedAt: string | null;
        currentPeriodEnd: string | null;
    };
}

interface AppContextType {
    user: User | null;
    token: string | null;
    loading: boolean;
    api: AxiosInstance;
    login: (email: string, password: string) => Promise<{ success: boolean; message?: string }>;
    register: (name: string, email: string, password: string) => Promise<{ success: boolean; message?: string }>;
    logout: () => void;
    refreshUser: () => Promise<void>;
    setUser: (user: User | null) => void;
}

// Production: same origin (Vercel routes /api/* to the server service).
// Local dev: VITE_BACKEND_URL from client/.env.development.
const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || (import.meta.env.DEV ? "http://localhost:5000" : "")

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {

    const [user, setUser] = useState<User | null>(null);
    const [token, setToken] = useState<string | null>(localStorage.getItem("token"));
    const [loading, setLoading] = useState(true);

    // Axios instance with auth header
    const api = axios.create({
        baseURL: BACKEND_URL,
    })

    // Update axios headers when token changes
    api.interceptors.request.use((config) => {
        const token = localStorage.getItem("token")

        if (token) {
            config.headers.Authorization = `Bearer ${token}`
        }

        return config;
    })


    // Without a token the server returns the shared Guest user (guest mode).
    const loadUser = async () => {
        try {
            const { data } = await api.get('/api/auth/user')
            if (data.success) {
                setUser(data.user)
            }
        } catch (error) {
            if (localStorage.getItem("token")) {
                // Bad token: drop it and fall back to guest
                localStorage.removeItem("token");
                setToken(null)
                return loadUser()
            }
            setUser(null)
        }
        setLoading(false)
    }

    useEffect(() => {
        loadUser()
    }, [])

    const login = async (email: string, password: string) => {
        try {
            const res = await axios.post(`${BACKEND_URL}/api/auth/login`, { email, password })
            if (res.data.success) {
                setToken(res.data.token)
                setUser(res.data.user)
                localStorage.setItem("token", res.data.token)
                return { success: true }
            }
            return { success: false, message: res.data.message }
        } catch (error: any) {
            return { success: false, message: error.response?.data?.message || "Login failed" }
        }
    }

    const register = async (name: string, email: string, password: string) => {
        try {
            const res = await axios.post(`${BACKEND_URL}/api/auth/register`, { name, email, password })
            if (res.data.success) {
                setToken(res.data.token)
                setUser(res.data.user)
                localStorage.setItem("token", res.data.token)
                return { success: true }
            }
            return { success: false, message: res.data.message }
        } catch (error: any) {
            return { success: false, message: error.response?.data?.message || "Registration failed" }
        }
    }


    const logout = async () => {
        setToken(null)
        setUser(null)
        localStorage.removeItem("token")
        loadUser() // back to guest
    }

    const refreshUser = async () => {
        try {
            const { data } = await api.get('/api/auth/user')
            if (data.success) setUser(data.user)
        } catch {
            // keep current user on transient errors
        }
    }

    const value = { user, token, loading, api, login, register, logout, refreshUser, setUser }

    return <AppContext.Provider value={value}>
        {children}
    </AppContext.Provider>
}

export function useApp() {
    const context = useContext(AppContext)
    if (!context) throw new Error("useApp must be used within AppProvider");
    return context;
}
