"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/lib/firebase";
import { collection, query, where, orderBy, getDocs } from "firebase/firestore";
import VideoCard from "@/components/VideoCard";
import Link from "next/link";
import ProtectedRoute from "@/components/ProtectedRoute";
import { Loader2 } from "lucide-react";

export default function LibraryPage() {
    const { user } = useAuth();
    const [videos, setVideos] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchUserVideos = async () => {
            if (!user) {
                setLoading(false);
                return;
            }
            try {
                const vQuery = query(
                    collection(db, "videos"),
                    where("ownerUid", "==", user.uid),
                    orderBy("createdAt", "desc")
                );
                const querySnapshot = await getDocs(vQuery);
                setVideos(querySnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })));
            } catch (error) {
                console.error("Error fetching user videos", error);
            } finally {
                setLoading(false);
            }
        };
        fetchUserVideos();
    }, [user]);

    return (
        <ProtectedRoute>
            <div className="pt-8">
                <h1 className="text-5xl font-heading text-cozy-charcoal mb-12">My Library</h1>

                {loading ? (
                    <div className="flex items-center gap-3 text-dusty-gray font-medium italic animate-pulse">
                        <Loader2 className="w-6 h-6 animate-spin text-soft-sky-blue" /> Loading your collection...
                    </div>
                ) : videos.length === 0 ? (
                    <div className="text-center py-24 bg-paper-white border-4 border-dashed border-soft-sky-blue rounded-[3rem] shadow-cozy">
                        <span className="text-6xl mb-6 block">📼</span>
                        <p className="text-dusty-gray font-medium text-xl mb-10 italic">Your library is currently empty.</p>
                        <Link href="/upload" className="bg-lavender-milk text-cozy-charcoal px-10 py-4 rounded-full font-bold shadow-cozy hover:brightness-105 active:scale-95 transition-all inline-block">
                            Upload your first video
                        </Link>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-8 gap-y-12">
                        {videos.map((video) => (
                            <VideoCard key={video.id} video={video} />
                        ))}
                    </div>
                )}
            </div>
        </ProtectedRoute>
    );
}
