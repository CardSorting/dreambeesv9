import { db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import Link from "next/link";
import { Metadata } from "next";

interface WatchPageProps {
    params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: WatchPageProps): Promise<Metadata> {
    const { id } = await params;
    const docRef = doc(db, "videos", id);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
        const video = docSnap.data();
        return {
            title: `${video.title} - DreamBees v9`,
            description: video.description || "Watch this video on DreamBees v9",
        };
    }

    return {
        title: "Video Not Found - DreamBees v9",
    };
}

export default async function WatchPage({ params }: WatchPageProps) {
    const { id } = await params;
    let video = null;

    try {
        const docRef = doc(db, "videos", id);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
            video = docSnap.data();
        }
    } catch (error) {
        console.error("Error fetching video", error);
    }

    if (!video) {
        return (
            <div className="text-center mt-24 p-12 bg-white rounded-[2rem] shadow-cozy border-4 border-lavender-milk max-w-xl mx-auto">
                <span className="text-6xl mb-6 block">🍂</span>
                <h1 className="text-3xl font-heading text-cozy-charcoal mb-4">Video Not Found</h1>
                <p className="text-dusty-gray mb-8 font-medium">This video might have been removed or never existed.</p>
                <Link href="/" className="bg-soft-sky-blue text-white px-10 py-3 rounded-full font-bold shadow-cozy hover:brightness-105 active:scale-95 transition-all inline-block">Return Home</Link>
            </div>
        );
    }

    return (
        <div className="max-w-5xl mx-auto pt-10 pb-20">
            <div className="bg-paper-white rounded-[4rem] p-4 shadow-cozy border-8 border-white overflow-hidden aspect-video">
                <video
                    src={video.videoUrl}
                    controls
                    className="w-full h-full rounded-[3rem] bg-black"
                    poster={video.thumbnailUrl}
                />
            </div>

            <div className="mt-12 px-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-8 pb-10 border-b-4 border-lavender-milk/30">
                    <div className="flex-1">
                        <h1 className="text-5xl font-heading text-cozy-charcoal leading-tight mb-6">
                            {video.title}
                        </h1>
                        <div className="flex items-center space-x-4">
                            <div className="w-16 h-16 bg-cloud-pink rounded-[1.5rem] flex items-center justify-center font-heading text-white text-2xl shadow-sm">
                                {video.ownerEmail?.[0].toUpperCase() || '?'}
                            </div>
                            <div>
                                <p className="font-bold text-cozy-charcoal text-xl">
                                    {video.ownerEmail?.split('@')[0] || 'anonymous'}
                                </p>
                                <p className="text-sm text-dusty-gray font-medium uppercase tracking-wider">
                                    Dreamed on {video.createdAt?.toDate?.() ? video.createdAt.toDate().toLocaleDateString() : 'recently'}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {video.description && (
                    <div className="mt-12 bg-paper-white rounded-[3rem] p-10 border-4 border-white shadow-cozy">
                        <h2 className="text-xs font-bold text-dusty-gray uppercase tracking-[0.2em] mb-6 flex items-center gap-2">
                            <span className="w-2 h-2 bg-cloud-pink rounded-full"></span> Description
                        </h2>
                        <div className="text-cozy-charcoal leading-relaxed text-xl font-medium whitespace-pre-wrap">
                            {video.description}
                        </div>
                    </div>
                )}
            </div>

            <div className="mt-20 pt-12 border-t-2 border-lavender-milk/20 text-center">
                <p className="text-dusty-gray font-medium mb-2 italic">This is a window, not a trap.</p>
                <div className="text-[10px] text-dusty-gray/40 font-bold uppercase tracking-[0.4em]">
                    DreamBees v9 &bull; ID: {id}
                </div>
            </div>
        </div>
    );
}
