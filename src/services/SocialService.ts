import { db } from "@/lib/firebase";
import {
    doc,
    setDoc,
    deleteDoc,
    getDoc,
    collection,
    query,
    where,
    getDocs,
    serverTimestamp,
    increment,
    updateDoc
} from "firebase/firestore";

export class SocialService {
    // Follow logic
    static async followUser(followerUid: string, targetUid: string) {
        const followerRef = doc(db, `following/${followerUid}/userFollowing`, targetUid);
        const targetRef = doc(db, `followers/${targetUid}/userFollowers`, followerUid);

        await Promise.all([
            setDoc(followerRef, { createdAt: serverTimestamp() }),
            setDoc(targetRef, { createdAt: serverTimestamp() })
        ]);
    }

    static async unfollowUser(followerUid: string, targetUid: string) {
        const followerRef = doc(db, `following/${followerUid}/userFollowing`, targetUid);
        const targetRef = doc(db, `followers/${targetUid}/userFollowers`, followerUid);

        await Promise.all([
            deleteDoc(followerRef),
            deleteDoc(targetRef)
        ]);
    }

    // Like logic
    static async likeVideo(userId: string, videoId: string) {
        const likeId = `${userId}_${videoId}`;
        const likeRef = doc(db, "likes", likeId);
        const videoRef = doc(db, "videos", videoId);

        await Promise.all([
            setDoc(likeRef, { userId, videoId, createdAt: serverTimestamp() }),
            updateDoc(videoRef, { likeCount: increment(1) })
        ]);
    }

    static async unlikeVideo(userId: string, videoId: string) {
        const likeId = `${userId}_${videoId}`;
        const likeRef = doc(db, "likes", likeId);
        const videoRef = doc(db, "videos", videoId);

        await Promise.all([
            deleteDoc(likeRef),
            updateDoc(videoRef, { likeCount: increment(-1) })
        ]);
    }

    static async hasLiked(userId: string, videoId: string): Promise<boolean> {
        const likeId = `${userId}_${videoId}`;
        const likeRef = doc(db, "likes", likeId);
        const docSnap = await getDoc(likeRef);
        return docSnap.exists();
    }
}
