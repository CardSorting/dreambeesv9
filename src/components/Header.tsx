"use client";

import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { auth } from "@/lib/firebase";
import { signOut } from "firebase/auth";

export default function Header() {
    const { user } = useAuth();

    const handleLogout = async () => {
        try {
            await signOut(auth);
        } catch (error) {
            console.error("Logout error", error);
        }
    };

    return (
        <header className="bg-paper-white border-b-4 border-soft-sky-blue p-4 mb-8 shadow-cozy rounded-b-[2rem]">
            <div className="container mx-auto flex justify-between items-center px-4">
                <Link href="/" className="text-3xl font-heading tracking-tight text-cozy-charcoal hover:text-cloud-pink transition-colors flex items-center gap-2">
                    <span className="text-4xl">🐾</span> DreamBees
                </Link>
                <nav className="flex items-center space-x-8 font-medium">
                    <Link href="/upload" className="hover:text-cloud-pink transition-colors">
                        Upload
                    </Link>
                    <Link href="/library" className="hover:text-cloud-pink transition-colors">
                        Library
                    </Link>
                    <Link href="/about" className="hover:text-cloud-pink transition-colors">
                        About
                    </Link>
                    {user ? (
                        <div className="flex items-center space-x-6 border-l-2 border-lavender-milk pl-6">
                            <span className="text-sm text-dusty-gray hidden md:block">{user.email}</span>
                            <button
                                onClick={handleLogout}
                                className="text-sm font-bold text-cloud-pink hover:text-cozy-charcoal transition-colors underline decoration-dotted underline-offset-4"
                            >
                                Logout
                            </button>
                        </div>
                    ) : (
                        <Link
                            href="/login"
                            className="bg-cloud-pink text-white px-8 py-2 rounded-full font-bold shadow-cozy hover:brightness-105 active:scale-95 transition-all"
                        >
                            Login
                        </Link>
                    )}
                </nav>
            </div>
        </header>
    );
}

