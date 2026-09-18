import { createContext, PropsWithChildren, useContext, useEffect, useState } from "react";
import { createUserWithEmailAndPassword, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, User, UserCredential } from 'firebase/auth'
import { doc, getDoc } from "firebase/firestore";
import fireDB, { auth } from "../firebase/initFirebase";

interface AuthContextData {
  user: User | null;
  userData: any | null;
  loadingUser: boolean;
  login: (email: string, password: string) => Promise<UserCredential>
  signup: (email: string, password: string) => Promise<UserCredential>
  logout(): void;
  forgotPassword: (email: string) => Promise<void>
}

const AuthContext = createContext<AuthContextData>({} as AuthContextData)
export const useAuth = () => useContext(AuthContext)

export const AuthContextProvider = ({ children }: PropsWithChildren) => {
  const [user, setUser] = useState<User | null>(null)
  const [userData, setUserData] = useState<any | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingUser, setLoadingUser] = useState(true)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUser(user)
        setLoadingUser(true)
      } else {
        setUser(null)
        setUserData(null)
        setLoadingUser(false)
      }
      setLoading(false)
    })

    return () => unsubscribe()
  }, [])

  // 🔑 Busca o doc em users/{uid} UMA vez por sessão.
  // Dependência é user?.uid (não user) para não refazer fetch
  // a cada refresh de token do Firebase.
  useEffect(() => {
    if (!user?.uid) return
    let alive = true

    ;(async () => {
      try {
        const snap = await getDoc(doc(fireDB, "users", user.uid))
        if (!alive) return
        setUserData(snap.exists() ? { id: snap.id, ...snap.data() } : null)
      } catch (err) {
        console.error("[AuthContext] erro ao buscar userData:", err)
        if (alive) setUserData(null)
      } finally {
        if (alive) setLoadingUser(false)
      }
    })()

    return () => { alive = false }
  }, [user?.uid])

  const signup = (email: string, password: string) => {
    return createUserWithEmailAndPassword(auth, email, password)
  }

  const login = (email: string, password: string) => {
    return signInWithEmailAndPassword(auth, email, password)
  }

  const logout = async () => {
    setUser(null)
    setUserData(null)
    await signOut(auth)
  }

  const forgotPassword = (email: string) => {
    return sendPasswordResetEmail(auth, email)
  }

  return (
    <AuthContext.Provider value={{ user, userData, loadingUser, login, signup, logout, forgotPassword }}>
      {loading ? null : children}
    </AuthContext.Provider>
  )
}