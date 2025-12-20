import { db } from "@/lib/firebase";
import {
    collection,
    addDoc,
    updateDoc,
    doc,
    getDoc,
    getDocs,
    query,
    where,
    orderBy,
    serverTimestamp,
    Timestamp
} from "firebase/firestore";
import { Scene } from "@/types/karaoke";

export interface ProjectData {
    id?: string;
    userId: string;
    audioHash?: string;
    title: string;
    lrcContent: string;
    scenes: Scene[];
    aspectRatio: '16:9' | '9:16';
    selectedStyle: string;
    createdAt: Timestamp;
    updatedAt: Timestamp;
    lastModifiedAt: Timestamp;
}

export class ProjectService {
    private static collectionName = "projects";

    static async createProject(data: Omit<ProjectData, 'id' | 'createdAt' | 'updatedAt' | 'lastModifiedAt'>) {
        const docRef = await addDoc(collection(db, this.collectionName), {
            ...data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            lastModifiedAt: serverTimestamp()
        });
        return docRef.id;
    }

    static async updateProject(projectId: string, data: Partial<ProjectData>) {
        const docRef = doc(db, this.collectionName, projectId);
        await updateDoc(docRef, {
            ...data,
            updatedAt: serverTimestamp(),
            lastModifiedAt: serverTimestamp()
        });
    }

    static async getProject(projectId: string): Promise<ProjectData | null> {
        const docRef = doc(db, this.collectionName, projectId);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
            return { id: docSnap.id, ...docSnap.data() } as ProjectData;
        }
        return null;
    }

    static async getUserProjects(userId: string): Promise<ProjectData[]> {
        const q = query(
            collection(db, this.collectionName),
            where("userId", "==", userId),
            orderBy("lastModifiedAt", "desc")
        );
        const querySnapshot = await getDocs(q);
        return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ProjectData));
    }
}
