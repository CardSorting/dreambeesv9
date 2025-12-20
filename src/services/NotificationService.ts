import { db } from "@/lib/firebase";
import {
    collection,
    addDoc,
    updateDoc,
    doc,
    getDocs,
    query,
    where,
    orderBy,
    limit,
    serverTimestamp,
    Timestamp
} from "firebase/firestore";

export interface NotificationData {
    id?: string;
    recipientId: string;
    senderId: string;
    type: 'like' | 'comment' | 'follow';
    videoId?: string;
    read: boolean;
    createdAt: Timestamp;
}

export class NotificationService {
    private static collectionName = "notifications";

    static async sendNotification(data: Omit<NotificationData, 'id' | 'read' | 'createdAt'>) {
        await addDoc(collection(db, this.collectionName), {
            ...data,
            read: false,
            createdAt: serverTimestamp()
        });
    }

    static async getNotifications(userId: string, limitCount = 20): Promise<NotificationData[]> {
        const q = query(
            collection(db, this.collectionName),
            where("recipientId", "==", userId),
            orderBy("createdAt", "desc"),
            limit(limitCount)
        );
        const querySnapshot = await getDocs(q);
        return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as NotificationData));
    }

    static async markAsRead(notificationId: string) {
        const docRef = doc(db, this.collectionName, notificationId);
        await updateDoc(docRef, { read: true });
    }
}
