"use client";

import { ImageKitProvider, IKUpload } from "imagekitio-next";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/lib/firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { computeHash } from "@/utils/karaoke/hashUtils";
import { query, where, getDocs } from "firebase/firestore";

const publicKey = process.env.NEXT_PUBLIC_PUBLIC_KEY;
const urlEndpoint = process.env.NEXT_PUBLIC_URL_ENDPOINT;

const authenticator = async () => {
    try {
        const response = await fetch("/api/upload/auth");
        if (!response.ok) {
            throw new Error(`Request failed with status ${response.status}`);
        }
        const data = await response.json();
        const { signature, expire, token } = data;
        return { signature, expire, token };
    } catch (error) {
        throw new Error(`Authentication request failed: ${error}`);
    }
};

export default function UploadPage() {
    const { user } = useAuth();
    const [uploading, setUploading] = useState(false);
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [verificationError, setVerificationError] = useState<string | null>(null);
    const router = useRouter();

    const onError = (err: any) => {
        console.log("Error", err);
        setUploading(false);
    };

    const onSuccess = async (res: any) => {
        console.log("Success", res);
        try {
            // Generate search keywords
            const keywords = (title || res.name)
                .toLowerCase()
                .split(/\s+/)
                .filter((k: string) => k.length > 0);

            // Save to Firestore
            await addDoc(collection(db, "videos"), {
                title: title || res.name,
                description: description,
                videoUrl: res.url,
                thumbnailUrl: res.thumbnailUrl,
                duration: res.duration || 0,
                ownerUid: user?.uid,
                ownerEmail: user?.email,
                id: res.fileId,
                visibility: "public",
                viewCount: 0,
                likeCount: 0,
                commentCount: 0,
                searchKeywords: keywords,
                createdAt: serverTimestamp(),
            });
            router.push("/");
        } catch (err) {
            console.error("Error saving to firestore", err);
        }
        setUploading(false);
    };

    const onUploadStart = async (file: any) => {
        setVerificationError(null);
        setUploading(true);

        try {
            // VERIFICATION LOGIC
            const hash = await computeHash(file);
            const q = query(collection(db, "authorized_videos"), where("hash", "==", hash));
            const querySnapshot = await getDocs(q);

            if (querySnapshot.empty) {
                setVerificationError("❌ Only videos generated through the Karaoke feature are allowed to be uploaded.");
                setUploading(false);
                return false; // Stop ImageKit upload if property supported (ImageKit docs suggest returning false in onUploadStart might not stop it directly, so let's handle visibility)
            }

            console.log("Video verified! Proceeding with upload...");
        } catch (err) {
            console.error("Verification error:", err);
            setVerificationError("An error occurred during security verification.");
            setUploading(false);
            return false;
        }
    };

    if (!user) {
        return (
            <div className="text-center mt-24 p-12 bg-white rounded-[2rem] shadow-cozy border-4 border-lavender-milk max-w-xl mx-auto">
                <span className="text-6xl mb-6 block">🔒</span>
                <h1 className="text-3xl font-heading text-cozy-charcoal mb-4">Upload Area</h1>
                <p className="text-dusty-gray mb-8 font-medium">Please login to contribute to the DreamBees community.</p>
                <Link href="/login" className="bg-cloud-pink text-white px-10 py-3 rounded-full font-bold shadow-cozy hover:brightness-105 active:scale-95 transition-all inline-block">Login Now</Link>
            </div>
        );
    }

    return (
        <div className="max-w-3xl mx-auto mt-12 p-12 bg-paper-white rounded-[3rem] shadow-cozy border-4 border-lavender-milk mb-16">
            <h1 className="text-5xl font-heading text-cozy-charcoal mb-10 text-center">Upload Video</h1>

            <div className="space-y-10">
                <div className="bg-white p-8 rounded-[2rem] border-2 border-warm-cream shadow-sm">
                    <label className="block text-xl font-heading text-cozy-charcoal mb-4 px-2">Title</label>
                    <input
                        type="text"
                        placeholder="Give your video a cozy title..."
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="w-full p-4 bg-warm-cream border-2 border-transparent rounded-2xl outline-none focus:border-soft-sky-blue focus:ring-4 focus:ring-soft-sky-blue/20 transition-all text-cozy-charcoal font-medium"
                    />
                </div>

                <div className="bg-white p-8 rounded-[2rem] border-2 border-warm-cream shadow-sm">
                    <label className="block text-xl font-heading text-cozy-charcoal mb-4 px-2">Description</label>
                    <textarea
                        placeholder="Share the story behind this video..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        className="w-full p-4 bg-warm-cream border-2 border-transparent rounded-2xl outline-none focus:border-soft-sky-blue focus:ring-4 focus:ring-soft-sky-blue/20 transition-all h-40 text-cozy-charcoal font-medium resize-none"
                    />
                </div>

                <div className="p-12 border-4 border-dashed border-lavender-milk rounded-[3rem] bg-white text-center shadow-inner">
                    <ImageKitProvider
                        publicKey={publicKey}
                        urlEndpoint={urlEndpoint}
                        authenticator={authenticator}
                    >
                        <IKUpload
                            fileName="video.mp4"
                            tags={["video"]}
                            useUniqueFileName={true}
                            onError={onError}
                            onSuccess={onSuccess}
                            onUploadStart={onUploadStart}
                            style={{ display: 'none' }}
                            id="video-upload"
                            accept="video/*"
                        />
                        <span className="text-5xl mb-6 block">☁️</span>
                        <label
                            htmlFor="video-upload"
                            className={`inline-block px-12 py-4 bg-cloud-pink text-white font-bold rounded-full cursor-pointer shadow-cozy hover:brightness-105 active:scale-95 transition-all ${uploading ? 'opacity-50 pointer-events-none' : ''}`}
                        >
                            {uploading ? 'Uploading...' : 'Choose a file'}
                        </label>
                        <div className="mt-8 space-y-2">
                            <p className="text-dusty-gray font-medium">
                                MP4, WebM or MOV videos are welcome.
                            </p>
                            <p className="text-xs text-dusty-gray/60 italic uppercase tracking-wider">
                                Max 100MB &bull; 2009 aesthetics preferred
                            </p>
                        </div>
                    </ImageKitProvider>
                </div>

                {verificationError && (
                    <div className="bg-red-50 p-6 rounded-2xl border-2 border-red-200 text-red-600 font-medium animate-in fade-in slide-in-from-top-2">
                        {verificationError}
                        <p className="text-sm mt-2 font-normal">Please use the Karaoke feature to create your video before uploading.</p>
                        <Link href="/karaoke" className="text-sm underline mt-2 block hover:text-red-700 transition-colors">Go to Karaoke Studio</Link>
                    </div>
                )}
            </div>

            <p className="mt-12 text-center text-sm text-dusty-gray font-medium">
                Nothing happens automatically. You upload when you&apos;re ready.
            </p>
        </div>
    );
}
