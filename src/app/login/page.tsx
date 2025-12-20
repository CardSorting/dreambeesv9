"use client";

import { useState } from "react";
import { auth } from "@/lib/firebase";
import {
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signInWithPopup,
    GoogleAuthProvider
} from "firebase/auth";
import { useRouter, useSearchParams } from "next/navigation";

export default function LoginPage() {
    const [isLogin, setIsLogin] = useState(true);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const router = useRouter();
    const searchParams = useSearchParams();
    const redirect = searchParams.get("redirect") || "/";

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        try {
            if (isLogin) {
                await signInWithEmailAndPassword(auth, email, password);
            } else {
                await createUserWithEmailAndPassword(auth, email, password);
            }
            router.push(redirect);
        } catch (err: any) {
            setError(err.message);
        }
    };

    const handleGoogleLogin = async () => {
        try {
            const provider = new GoogleAuthProvider();
            await signInWithPopup(auth, provider);
            router.push(redirect);
        } catch (err: any) {
            setError(err.message);
        }
    };

    return (
        <div className="max-w-md mx-auto mt-20 p-12 bg-paper-white rounded-[3rem] shadow-cozy border-4 border-lavender-milk mb-20">
            <h1 className="text-4xl font-heading text-cozy-charcoal mb-8 text-center">
                {isLogin ? "Welcome" : "Join Us"}
            </h1>

            {error && (
                <div className="bg-cloud-pink/10 text-cloud-pink p-4 rounded-2xl mb-6 text-sm font-bold border-2 border-cloud-pink/20">
                    <span className="mr-2">🐾</span> {error}
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                    <label className="block text-sm font-bold text-cozy-charcoal mb-2 px-2">Email</label>
                    <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full p-4 bg-white border-2 border-transparent rounded-2xl outline-none focus:border-soft-sky-blue focus:ring-4 focus:ring-soft-sky-blue/20 transition-all text-cozy-charcoal font-medium"
                        required
                    />
                </div>
                <div>
                    <label className="block text-sm font-bold text-cozy-charcoal mb-2 px-2">Password</label>
                    <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full p-4 bg-white border-2 border-transparent rounded-2xl outline-none focus:border-soft-sky-blue focus:ring-4 focus:ring-soft-sky-blue/20 transition-all text-cozy-charcoal font-medium"
                        required
                    />
                </div>
                <button
                    type="submit"
                    className="w-full py-4 bg-cloud-pink text-white font-bold rounded-full shadow-cozy hover:brightness-105 active:scale-95 transition-all text-lg"
                >
                    {isLogin ? "Sign In" : "Create Account"}
                </button>
            </form>

            <div className="mt-8">
                <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t-2 border-lavender-milk/30"></div>
                    </div>
                    <div className="relative flex justify-center text-xs">
                        <span className="px-4 bg-paper-white text-dusty-gray font-bold uppercase tracking-widest">Or</span>
                    </div>
                </div>

                <button
                    onClick={handleGoogleLogin}
                    className="mt-6 w-full py-4 bg-white border-2 border-transparent hover:border-soft-sky-blue rounded-full flex items-center justify-center space-x-3 shadow-sm hover:shadow-cozy transition-all font-bold text-cozy-charcoal"
                >
                    <span>Login with Google</span>
                </button>
            </div>

            <p className="mt-10 text-center text-sm text-dusty-gray font-medium">
                {isLogin ? "New to DreamBees?" : "Already a member?"}{" "}
                <button
                    onClick={() => setIsLogin(!isLogin)}
                    className="font-bold text-cloud-pink hover:underline underline-offset-4 decoration-dotted"
                >
                    {isLogin ? "Register now" : "Login instead"}
                </button>
            </p>
        </div>
    );
}
