import { db } from "@/lib/firebase";
import {
    doc,
    setDoc,
    getDoc,
    serverTimestamp,
    Timestamp
} from "firebase/firestore";
import { User } from "firebase/auth";

export interface UserProfile {
    uid: string;
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
    createdAt: Timestamp;
    updatedAt: Timestamp;
}

export class UserService {
    private static collectionName = "users";

    static async syncUser(user: User) {
        const userRef = doc(db, this.collectionName, user.uid);
        const docSnap = await getDoc(userRef);

        if (!docSnap.exists()) {
            await setDoc(userRef, {
                uid: user.uid,
                displayName: user.displayName,
                email: user.email,
                photoURL: user.photoURL,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });
        } else {
            await setDoc(userRef, {
                displayName: user.displayName,
                email: user.email,
                photoURL: user.photoURL,
                updatedAt: serverTimestamp()
            }, { merge: true });
        }
    }

    static async getProfile(uid: string): Promise<UserProfile | null> {
        const docRef = doc(db, this.collectionName, uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
            return docSnap.data() as UserProfile;
        }
        return null;
    }
}
